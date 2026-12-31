import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { parseTarget, type Exercise, type Session } from "./plans";
import type { SetLog, WorkoutLog } from "./firebase";

/** A card that can be thrown left (next) or right (back), with the rest of the deck showing behind it. */
export function SwipeCard({ id, color, behind, onNext, onPrevious, children }: {
  id: string; color: string; behind: string[]; onNext?: () => void; onPrevious?: () => void; children: ReactNode;
}) {
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  function move(dx: number, animate: boolean) {
    const node = card.current; if (!node) return;
    node.style.transition = animate ? "transform .22s ease-out" : "none";
    node.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 22}deg)` : "";
  }
  function down(event: PointerEvent) { if (event.isPrimary && event.button === 0) drag.current = { x: event.clientX, y: event.clientY, moved: false }; }
  function drive(event: PointerEvent) {
    const start = drag.current; if (!start) return;
    const dx = event.clientX - start.x;
    if (!start.moved) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(event.clientY - start.y)) return;
      start.moved = true;
      card.current?.setPointerCapture(event.pointerId); // from here on, a button under the finger is not a tap
    }
    const allowed = dx < 0 ? onNext : onPrevious;
    move(allowed ? dx : dx / 5, false);
  }
  function up(event: PointerEvent) {
    const start = drag.current; drag.current = null;
    if (!start?.moved) return;
    const dx = event.clientX - start.x;
    const go = dx < 0 ? onNext : onPrevious;
    if (Math.abs(dx) > 60 && go) { move(Math.sign(dx) * window.innerWidth * 1.2, true); window.setTimeout(go, 170); }
    else move(0, true);
  }

  return <div className="stack">
    {behind.slice(0, 2).map((shade, index) => <i key={index} className={`under under-${index + 1} ${shade}`} aria-hidden="true" />)}
    <div key={id} ref={card} className={`card ${color}`} onPointerDown={down} onPointerMove={drive} onPointerUp={up} onPointerCancel={() => { drag.current = null; move(0, true); }}>{children}</div>
  </div>;
}

/** Plus or minus. Holding it keeps going. */
function Step({ label, onStep, children }: { label: string; onStep: () => void; children: ReactNode }) {
  const latest = useRef(onStep);
  const timer = useRef(0);
  const held = useRef(false);
  useEffect(() => { latest.current = onStep; });
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  function start() {
    held.current = false;
    const again = () => { held.current = true; latest.current(); timer.current = window.setTimeout(again, 90); };
    timer.current = window.setTimeout(again, 420);
  }
  return <button className="step-button" aria-label={label} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
    onContextMenu={(event) => event.preventDefault()} onClick={() => { if (!held.current) onStep(); held.current = false; }}>{children}</button>;
}

function clock(ms: number) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

const REST_OPTIONS = [45, 60, 90, 120];
function savedRest() { try { const value = Number(localStorage.getItem("rest")); return REST_OPTIONS.includes(value) ? value : 60; } catch { return 60; } }

let audio: AudioContext | undefined;
/** Browsers allow sound only after a tap, so the tap that starts a timer also wakes the audio. */
function wakeAudio() { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* no sound here */ } }
function alertDone() {
  navigator.vibrate?.([180, 90, 180]);
  if (!audio) return;
  [0, 0.2].forEach((delay) => {
    const tone = audio!.createOscillator(); const volume = audio!.createGain(); const at = audio!.currentTime + delay;
    tone.frequency.value = delay ? 1175 : 880; volume.gain.setValueAtTime(0.18, at); volume.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    tone.connect(volume).connect(audio!.destination); tone.start(at); tone.stop(at + 0.2);
  });
}

type Timer = { kind: "rest" | "cardio"; startedAt: number; endsAt: number; total: number };
function newTimer(kind: Timer["kind"], seconds: number): Timer {
  const startedAt = Date.now();
  return { kind, startedAt, endsAt: startedAt + seconds * 1000, total: seconds * 1000 };
}
type Props = {
  session: Session; week: number;
  entryOf: (exerciseId: string) => WorkoutLog | undefined;
  lastOf: (exerciseId: string) => WorkoutLog | undefined;
  bestOf: (exerciseId: string) => number;
  onSets: (exerciseId: string, sets: SetLog[]) => void;
  onClose: () => void;
};

export function Deck({ session, week, entryOf, lastOf, bestOf, onSets, onClose }: Props) {
  const { exercises } = session;
  const targets = exercises.map((exercise) => parseTarget(exercise.targets[week]));
  const setsOf = (index: number) => entryOf(exercises[index].id)?.setLog ?? [];
  const isDone = (index: number) => setsOf(index).length >= targets[index].sets;
  const firstOpen = exercises.findIndex((_, index) => !isDone(index));
  const started = exercises.some((_, index) => setsOf(index).length > 0);

  const FINISH = exercises.length;
  const WARMUP = -1;
  const first = session.warmup ? WARMUP : 0;
  const [at, setAt] = useState(() => (started ? (firstOpen < 0 ? FINISH : firstOpen) : first));
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [restLength, setRestLength] = useState(savedRest);
  const [working, setWorking] = useState<Record<string, SetLog>>({});
  const [record, setRecord] = useState<{ name: string; weight: number } | null>(null);

  // Keep the screen on for the whole workout.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined; let closed = false;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((next) => { if (closed) void next.release(); else lock = next; }).catch(() => {}); };
    hold(); document.addEventListener("visibilitychange", hold);
    return () => { closed = true; document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, []);

  useEffect(() => { if (!record) return; const id = window.setTimeout(() => setRecord(null), 2600); return () => window.clearTimeout(id); }, [record]);

  const finishCardio = useCallback((run: Timer) => {
    setTimer(null);
    const minutes = Math.max(1, Math.round((Math.min(Date.now(), run.endsAt) - run.startedAt) / 60000));
    const id = exercises[at]?.id; if (!id) return;
    onSets(id, [{ weight: minutes, reps: null }]);
    setAt(at + 1);
  }, [at, exercises, onSets]);

  useEffect(() => {
    if (!timer) return;
    const id = window.setInterval(() => {
      if (Date.now() < timer.endsAt) { setNow(Date.now()); return; }
      window.clearInterval(id); alertDone();
      if (timer.kind === "cardio") finishCardio(timer); else setTimer(null);
    }, 200);
    return () => window.clearInterval(id);
  }, [timer, finishCardio]);

  function startTimer(kind: Timer["kind"], seconds: number) {
    wakeAudio(); const next = newTimer(kind, seconds);
    setNow(next.startedAt); setTimer(next);
  }
  const goTo = useCallback((index: number) => { setTimer(null); setAt(Math.min(FINISH, Math.max(first, index))); }, [FINISH, first]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (timer?.kind === "cardio") return;
      if (event.key === "ArrowRight") goTo(at + 1);
      if (event.key === "ArrowLeft") goTo(at - 1);
    };
    window.addEventListener("keydown", keys); return () => window.removeEventListener("keydown", keys);
  }, [at, goTo, onClose, timer]);

  /** What to load on the bar now: what was picked, else today's last set, else last time. */
  function loadOf(index: number): SetLog {
    const id = exercises[index].id; const today = setsOf(index).at(-1);
    return working[id] ?? { weight: today?.weight ?? entryOf(id)?.weight ?? lastOf(id)?.weight ?? null, reps: targets[index].reps };
  }
  function adjust(index: number, change: { weight?: number; reps?: number }) {
    const load = loadOf(index);
    setWorking((all) => ({ ...all, [exercises[index].id]: {
      weight: change.weight ? Math.max(0, (load.weight ?? 0) + change.weight) || null : load.weight,
      reps: change.reps ? Math.max(1, (load.reps ?? 0) + change.reps) : load.reps,
    } }));
  }

  function finishSet(index: number) {
    const load = loadOf(index); const id = exercises[index].id; const previousBest = bestOf(id);
    const earlier = setsOf(index);
    onSets(id, [...earlier, load]);
    navigator.vibrate?.(30);
    if (load.weight && previousBest && load.weight > previousBest && !earlier.some((set) => (set.weight ?? 0) >= load.weight!)) setRecord({ name: exercises[index].name, weight: load.weight });

    const left = (i: number) => targets[i].sets - setsOf(i).length - (i === index ? 1 : 0);
    const group = exercises.flatMap((exercise, i) => (i === index || (exercise.superset && exercise.superset === exercises[index].superset) ? [i] : []));
    const partner = group.find((i) => i > index && left(i) > 0);
    if (partner !== undefined) { goTo(partner); return; } // straight into the superset partner, no rest
    const next = group.find((i) => left(i) > 0)
      ?? exercises.findIndex((_, i) => i > index && left(i) > 0);
    const wrapped = next >= 0 ? next : exercises.findIndex((_, i) => left(i) > 0);
    if (wrapped < 0) { goTo(FINISH); return; }
    goTo(wrapped);
    if (!targets[wrapped].minutes) startTimer("rest", restLength);
  }
  function undo(index: number) { setTimer(null); onSets(exercises[index].id, setsOf(index).slice(0, -1)); }
  function changeRest() {
    const next = REST_OPTIONS[(REST_OPTIONS.indexOf(restLength) + 1) % REST_OPTIONS.length];
    setRestLength(next); try { localStorage.setItem("rest", String(next)); } catch { /* not kept */ }
  }

  const total = targets.reduce((sum, target) => sum + target.sets, 0);
  const finished = exercises.reduce((sum, _, index) => sum + Math.min(setsOf(index).length, targets[index].sets), 0);
  const exercise: Exercise | undefined = exercises[at];
  const target = targets[at];
  const cards = [...exercises.map((item) => item.color), "mint"];
  const behind = cards.slice(at + 1, at + 3);

  function exerciseCard(item: Exercise) {
    const sets = setsOf(at); const load = loadOf(at); const last = lastOf(item.id);
    const complete = sets.length >= target.sets;
    const partner = item.superset ? exercises.find((other) => other !== item && other.superset === item.superset) : undefined;
    const beatIt = !sets.length && !working[item.id] && last?.weight && last.reps != null && target.reps != null && last.reps >= target.reps ? last.weight + 5 : null;
    return <>
      <div className="card-top">
        <span className="card-icon">{item.icon}</span>
        <div className="set-dots" role="img" aria-label={`${sets.length} of ${target.sets} sets done`}>{Array.from({ length: Math.max(target.sets, sets.length) }, (_, index) => <i key={index} className={index < sets.length ? "on" : index === sets.length ? "now" : ""} />)}</div>
        {item.video && <a className="card-video" href={item.video} target="_blank" rel="noreferrer" aria-label={`How to do ${item.name}`}>▶<span> How to</span></a>}
      </div>
      <h2>{item.name}</h2>
      <p className="card-target">{target.minutes ? `${target.minutes} minutes, your pick` : complete ? "All sets done" : `Set ${sets.length + 1} of ${target.sets}`}{!target.minutes && target.reps ? ` · ${target.reps} reps${target.perSide ? " each side" : ""}` : ""}</p>
      <p className="card-hint">{partner ? `Superset with ${partner.name}` : beatIt ? <button className="nudge" onClick={() => adjust(at, { weight: 5 })}>You hit {last!.weight} × {last!.reps} last time. Try {beatIt}?</button> : last?.weight ? `Last time ${last.weight} ${target.minutes ? "min" : "lb"}${last.reps ? ` × ${last.reps}` : ""}` : "First time on this one"}</p>
      {target.minutes
        ? <div className="card-actions"><button className="main-action" onClick={() => startTimer("cardio", target.minutes! * 60)}>{complete ? "Go again" : `Start ${target.minutes}:00`}</button>{complete && <button className="round" aria-label="Undo" onClick={() => undo(at)}>↶</button>}</div>
        : <>
          <div className="steppers">
            <div className="stepper weight"><Step label="Less weight" onStep={() => adjust(at, { weight: -5 })}>−</Step><strong>{load.weight ?? "—"}<small>lb</small></strong><Step label="More weight" onStep={() => adjust(at, { weight: 5 })}>+</Step></div>
            <div className="stepper"><Step label="Fewer reps" onStep={() => adjust(at, { reps: -1 })}>−</Step><strong>{load.reps ?? "—"}<small>reps</small></strong><Step label="More reps" onStep={() => adjust(at, { reps: 1 })}>+</Step></div>
          </div>
          <div className="card-actions"><button className="main-action" onClick={() => finishSet(at)}>{complete ? "Add a bonus set" : "Set done"}</button>{sets.length > 0 && <button className="round" aria-label="Undo last set" onClick={() => undo(at)}>↶</button>}</div>
        </>}
    </>;
  }

  const lifted = exercises.reduce((sum, _, index) => sum + (targets[index].minutes ? 0 : setsOf(index).reduce((inner, set) => inner + (set.weight ?? 0) * (set.reps ?? 0), 0)), 0);
  const records = exercises.filter((item, index) => { const best = bestOf(item.id); return !targets[index].minutes && best > 0 && setsOf(index).some((set) => (set.weight ?? 0) > best); });

  let content: ReactNode; let color = "paper"; let key = `${at}`;
  if (timer?.kind === "rest" && exercise) {
    key = "rest"; color = "purple";
    content = <div className="timer-card">
      <p className="card-label">Rest</p>
      <div className="big-clock" role="timer">{clock(timer.endsAt - now)}</div>
      <div className="clock-bar"><i style={{ width: `${Math.max(0, (timer.endsAt - now) / timer.total) * 100}%` }} /></div>
      <p className="up-next">Next: <b>{exercise.name}</b>, set {setsOf(at).length + 1} of {target.sets}</p>
      <div className="card-actions"><button className="round wide" onClick={() => setTimer({ ...timer, endsAt: timer.endsAt + 15000, total: timer.total + 15000 })}>+15 s</button><button className="main-action" onClick={() => setTimer(null)}>I’m ready</button></div>
    </div>;
  } else if (timer?.kind === "cardio" && exercise) {
    key = "cardio"; color = "purple";
    content = <div className="timer-card">
      <p className="card-label">{exercise.name}</p>
      <div className="big-clock" role="timer">{clock(timer.endsAt - now)}</div>
      <div className="clock-bar"><i style={{ width: `${Math.max(0, (timer.endsAt - now) / timer.total) * 100}%` }} /></div>
      <div className="card-actions"><button className="round wide" onClick={() => setTimer(null)}>Cancel</button><button className="main-action" onClick={() => finishCardio(timer)}>Finish now</button></div>
    </div>;
  } else if (at === WARMUP) {
    color = "yellow";
    content = <><div className="card-top"><span className="card-icon">🔥</span></div><h2>Warm up</h2><p className="card-target">{session.warmup}</p><p className="card-hint">Then {exercises[0].name}</p><div className="card-actions push-down"><button className="main-action" onClick={() => goTo(0)}>I’m warm</button></div></>;
  } else if (exercise) {
    color = exercise.color; content = exerciseCard(exercise);
  } else {
    color = "mint"; const open = firstOpen >= 0;
    content = <><div className="card-top"><span className="card-icon">{open ? "🃏" : "🏆"}</span></div>
      <h2>{open ? `${total - finished} sets left` : "Deck cleared!"}</h2>
      <p className="card-target">{finished} of {total} sets{lifted > 0 ? ` · ${Math.round(lifted).toLocaleString()} lb moved` : ""}</p>
      <p className="card-hint">{records.length ? `New best on ${records.map((item) => item.name).join(", ")}` : open ? "You can stop here. What you did is saved." : "Everything is saved."}</p>
      <div className="card-actions push-down">{open && <button className="round wide" onClick={() => goTo(firstOpen)}>Go back</button>}<button className="main-action" onClick={onClose}>{open ? "Stop here" : "Finish"}</button></div></>;
  }

  return <section className="player" role="dialog" aria-modal="true" aria-label={`${session.name} workout`}>
    <header className="player-bar">
      <button className="player-close" onClick={onClose} aria-label="Close workout">✕</button>
      <div className="segments">{exercises.map((item, index) => <button key={item.id} aria-label={`${item.name}, ${setsOf(index).length} of ${targets[index].sets} sets`} aria-current={index === at} onClick={() => goTo(index)}><i style={{ "--fill": `${Math.min(1, setsOf(index).length / targets[index].sets) * 100}%` } as CSSProperties} /></button>)}</div>
      <button className="rest-setting" onClick={changeRest} aria-label={`Rest between sets, ${restLength} seconds. Tap to change.`}>⏱ {restLength}s</button>
    </header>
    <SwipeCard id={key} color={color} behind={behind}
      onNext={timer?.kind === "cardio" || at >= FINISH ? undefined : () => goTo(timer ? at : at + 1)}
      onPrevious={timer?.kind === "cardio" || (at <= first && !timer) ? undefined : () => goTo(timer ? at : at - 1)}>{content}</SwipeCard>
    {(record || (at === FINISH && firstOpen < 0)) && <div className="confetti" aria-hidden="true">{Array.from({ length: 26 }, (_, index) => <i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 7) * 70}ms` }} />)}</div>}
    {record && <div className="record" role="status">New best: {record.weight} lb!</div>}
  </section>;
}
