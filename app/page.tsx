import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Deck, SwipeCard } from "../src/Deck";
import { Progress } from "../src/Progress";
import { TrophyPopup, Trophies } from "../src/TrophyCabinet";
import { wonBy, type Trophy } from "../src/trophyRules";
import { wakeAudio } from "../src/sound";
import { saveWorkoutEntry, signInWithGoogle, signOutWorkoutAccount, subscribeWorkoutAccount, subscribeWorkoutLogs, type SetLog, type WorkoutAccount, type WorkoutLog } from "../src/firebase";
import { fromISO, localISO, mondayOf, parseTarget, phaseFor, plansFor, scheduledSession, setCount, shiftDate, trainingWeek, type Phase, type Session } from "../src/plans";

type Entry = Pick<WorkoutLog, "weight" | "reps" | "setLog">;
type Status = "loading" | "idle" | "saving" | "saved" | "offline" | "error";

/**
 * Flip phone cover screens: small and close to square. A normal phone is far taller than wide, or far wider than tall on its side.
 * A Galaxy Z Flip8 cover is about 562 × 430 with the browser bars and 562 × 621 without them.
 */
const FLIP_SCREEN = "(max-width:720px) and (max-height:720px) and (min-aspect-ratio:4/5) and (max-aspect-ratio:8/5)";
let flip = window.matchMedia(FLIP_SCREEN).matches;
function watchFlip(changed: () => void) {
  const query = window.matchMedia(FLIP_SCREEN);
  // The on-screen keyboard can make a normal phone look square, so hold the layout while someone types.
  const check = () => { if (!(document.activeElement instanceof HTMLInputElement) && flip !== query.matches) { flip = query.matches; changed(); } };
  const later = () => window.setTimeout(check, 400);
  query.addEventListener("change", check); document.addEventListener("focusout", later);
  return () => { query.removeEventListener("change", check); document.removeEventListener("focusout", later); };
}

const keyOf = (date: string, session: string, exerciseId: string) => `${date}_${session}_${exerciseId}`;
const same = (a: Entry, b?: Entry) => !!b && a.weight === b.weight && a.reps === b.reps && JSON.stringify(a.setLog ?? []) === JSON.stringify(b.setLog ?? []);
const isTraining = (log: WorkoutLog) => !log.setLog || log.setLog.length > 0;
const isEmpty = (entry?: Entry) => !entry || (entry.weight == null && entry.reps == null && !entry.setLog?.length);
function shortDate(value: string) { return fromISO(value).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
function weekday(value: string, style: "short" | "long" = "long") { return fromISO(value).toLocaleDateString("en-US", { weekday: style }); }

/** Changes that have not reached the log yet, kept on this device in case the app closes first. */
const UNSAVED = "rep-quest-unsaved"; const SEEN = "rep-quest-trophies-seen";
function read<T>(key: string, empty: T): T { try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? empty; } catch { return empty; } }
function keep(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off */ } }
/** Marks the sets after the first `from` with the time they were done. */
function stamp(sets: SetLog[], from: number): SetLog[] { return sets.map((set, index) => (index < from || set.at ? set : { ...set, at: Date.now() })); }

/** Heaviest set; more reps break a tie. */
function bestSet(sets: SetLog[]): { weight: number | null; reps: number | null } {
  const { weight, reps } = sets.reduce<SetLog>((best, set) => ((set.weight ?? 0) > (best.weight ?? 0) || ((set.weight ?? 0) === (best.weight ?? 0) && (set.reps ?? 0) > (best.reps ?? 0)) ? set : best), { weight: null, reps: null });
  return { weight, reps };
}

/** Weeks in a row with a workout, counting back from this week. An empty current week does not break it. */
function weekStreak(dates: Set<string>, today: string) {
  const weeks = new Set([...dates].map(mondayOf));
  let monday = mondayOf(today); let count = 0;
  if (!weeks.has(monday)) monday = shiftDate(monday, -7);
  while (weeks.has(monday)) { count += 1; monday = shiftDate(monday, -7); }
  return count;
}

function NumberField({ value, placeholder, label, unit, onCommit }: { value: number | null; placeholder: string; label: string; unit: string; onCommit: (value: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  return <div className="input-shell"><input inputMode="decimal" aria-label={label} placeholder={placeholder} value={text ?? value ?? ""}
    onFocus={(event) => { setText(value?.toString() ?? ""); event.target.select(); }} onBlur={() => setText(null)}
    onChange={(event) => { const next = event.target.value.replace(",", "."); if (!/^\d{0,4}(\.\d{0,2})?$/.test(next)) return; setText(next); onCommit(next && next !== "." ? Number(next) : null); }} /><b>{unit}</b></div>;
}

export default function Home() {
  const compact = useSyncExternalStore(watchFlip, () => flip);
  const [view, setView] = useState<"log" | "progress" | "trophies">("log");
  const [today, setToday] = useState(localISO);
  const [date, setDate] = useState(localISO);
  const [picks, setPicks] = useState<Record<string, { phase?: Phase; session?: string }>>({});
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [edits, setEdits] = useState<Record<string, WorkoutLog>>(() => read(UNSAVED, {}));
  const [status, setStatus] = useState<Status>("loading");
  const [playing, setPlaying] = useState(false);
  const [won, setWon] = useState<Trophy[]>([]);
  const [revealed, setRevealed] = useState<Trophy[]>([]);
  const clearWon = useCallback(() => setWon([]), []);
  const [account, setAccount] = useState<WorkoutAccount | null>(null);
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);
  const waiting = useRef(new Map<string, { timer: number; entry: WorkoutLog }>());

  useEffect(() => {
    let disposed = false; let stop: (() => void) | undefined;
    subscribeWorkoutLogs(
      (next) => {
        if (disposed) return;
        setLogs(next); setStatus((current) => (current === "loading" ? "idle" : current));
        // An edit has done its job once the log says the same.
        const stored = new Map(next.map((log) => [keyOf(log.date, log.session, log.exerciseId), log]));
        setEdits((all) => { const open = Object.entries(all).filter(([key, edit]) => !(isEmpty(edit) ? !stored.has(key) : same(edit, stored.get(key)))); return open.length === Object.keys(all).length ? all : Object.fromEntries(open); });
      },
      () => { if (!disposed) setStatus("error"); },
    ).then((unsubscribe) => { if (disposed) unsubscribe(); else stop = unsubscribe; }).catch(() => { if (!disposed) setStatus("error"); });
    return () => { disposed = true; stop?.(); };
  }, []);
  useEffect(() => subscribeWorkoutAccount(setAccount), []);

  const write = useCallback((entry: WorkoutLog) => {
    setStatus(navigator.onLine ? "saving" : "offline");
    saveWorkoutEntry(entry).then(() => setStatus("saved")).catch(() => setStatus("error"));
  }, []);
  useEffect(() => keep(UNSAVED, edits), [edits]);
  const resend = useCallback(() => Object.values(read<Record<string, WorkoutLog>>(UNSAVED, {})).forEach(write), [write]);
  const loaded = status !== "loading";
  // Whatever did not make it last time goes out once the log is open, and again when the signal is back.
  useEffect(() => { if (!loaded) return; const id = window.setTimeout(resend, 1500); window.addEventListener("online", resend); return () => { window.clearTimeout(id); window.removeEventListener("online", resend); }; }, [loaded, resend]);
  const flush = useCallback(() => { waiting.current.forEach(({ timer, entry }) => { window.clearTimeout(timer); write(entry); }); waiting.current.clear(); }, [write]);

  useEffect(() => {
    // Leaving the app saves at once. Coming back on a new day moves to that day.
    const seen = () => {
      if (document.visibilityState === "hidden") { flush(); return; }
      const next = localISO(); if (next !== today) { setToday(next); setDate((current) => (current === today ? next : current)); }
    };
    const back = () => setPlaying(false);
    document.addEventListener("visibilitychange", seen); window.addEventListener("popstate", back);
    return () => { document.removeEventListener("visibilitychange", seen); window.removeEventListener("popstate", back); };
  }, [flush, today]);

  // What was saved, with changes that are still on their way on top.
  const allLogs = useMemo(() => {
    const merged = new Map(logs.map((log) => [keyOf(log.date, log.session, log.exerciseId), log]));
    Object.entries(edits).forEach(([key, edit]) => { if (isEmpty(edit)) merged.delete(key); else merged.set(key, edit); });
    return merged;
  }, [logs, edits]);
  // A weight that was picked with no set done stays on its card, but it is not a workout yet.
  const history = useMemo(() => [...allLogs.values()].filter(isTraining).sort((a, b) => a.date.localeCompare(b.date)), [allLogs]);

  const pick = picks[date];
  const phase = pick?.phase ?? phaseFor(date);
  const plans = plansFor(phase);
  const week = trainingWeek(date, phase);
  const loggedSession = history.findLast((log) => log.date === date && plans.some((plan) => plan.id === log.session))?.session;
  const planned = phase === phaseFor(date) ? scheduledSession(date) : null;
  const restDay = phase === 2 && !pick?.session && !loggedSession && !planned;
  const session: Session | undefined = restDay ? undefined : plans.find((plan) => plan.id === (pick?.session ?? loggedSession ?? planned)) ?? plans[0];

  const entryOf = (exerciseId: string) => (session ? allLogs.get(keyOf(date, session.id, exerciseId)) : undefined);
  const before = (exerciseId: string) => history.filter((log) => log.exerciseId === exerciseId && log.date < date && log.weight != null);
  const lastOf = (exerciseId: string) => before(exerciseId).at(-1);
  const bestOf = (exerciseId: string) => Math.max(0, ...before(exerciseId).map((log) => log.weight ?? 0));

  function change(exerciseId: string, patch: Partial<Entry>, wait = 0) {
    if (!session) return;
    const key = keyOf(date, session.id, exerciseId); const current = allLogs.get(key);
    const entry: WorkoutLog = { date, session: session.id, exerciseId, weight: current?.weight ?? null, reps: current?.reps ?? null, setLog: current?.setLog, ...patch };
    setEdits((all) => ({ ...all, [key]: entry }));
    window.clearTimeout(waiting.current.get(key)?.timer); waiting.current.delete(key);
    if (wait) waiting.current.set(key, { entry, timer: window.setTimeout(() => { waiting.current.delete(key); write(entry); award(entry); }, wait) });
    else { write(entry); award(entry); }
  }
  /** Pops up what this workout won: once its last set is in, or when the deck closes. Each trophy pops up once. */
  function award(latest?: WorkoutLog) {
    if (!session) return;
    const next = new Map(allLogs); if (latest) { const key = keyOf(latest.date, latest.session, latest.exerciseId); if (isEmpty(latest)) next.delete(key); else next.set(key, latest); }
    if (latest && doneIn(session, next) < setCount(session, week)) return;
    const seen = read<string[]>(SEEN, []);
    const result = wonBy([...next.values()].filter(isTraining), date, session.id);
    const fresh = result.won.filter((trophy) => !seen.includes(trophy.id));
    if (!fresh.length) return;
    keep(SEEN, [...seen, ...fresh.map((trophy) => trophy.id)]); setWon((all) => [...all, ...fresh]); setRevealed(result.revealed);
  }
  const setSets = (exerciseId: string, sets: SetLog[]) => change(exerciseId, { ...bestSet(sets), setLog: date === today ? stamp(sets, entryOf(exerciseId)?.setLog?.length ?? 0) : sets });
  const doneIn = (plan: Session, logs = allLogs) => plan.exercises.reduce((sum, exercise) => { const entry = logs.get(keyOf(date, plan.id, exercise.id)); const goal = parseTarget(exercise.targets[week]).sets; return sum + (entry?.setLog ? Math.min(goal, entry.setLog.length) : isEmpty(entry) ? 0 : goal); }, 0);

  function choose(change: { phase?: Phase; session?: string }) { setPicks((all) => ({ ...all, [date]: { ...all[date], ...change } })); }
  function play() { flush(); window.scrollTo(0, 0); window.history.pushState({ deck: true }, ""); setPlaying(true); } // so the phone's Back button closes the deck
  const leaveDeck = useCallback(() => { if (window.history.state?.deck) window.history.back(); else setPlaying(false); }, []);
  const stopPlaying = () => { flush(); award(); leaveDeck(); };

  async function handleAccount() {
    if (accountBusy) return;
    if (account && !account.isAnonymous) { setAccountMenuOpen((open) => !open); return; }
    setAccountBusy(true);
    try { await signInWithGoogle(); setEdits({}); }
    catch (error) { if ((error as { code?: string }).code !== "auth/popup-closed-by-user") setStatus("error"); }
    finally { setAccountBusy(false); }
  }
  async function handleSignOut() {
    if (accountBusy) return;
    setAccountBusy(true); flush();
    try { await signOutWorkoutAccount(); setEdits({}); setAccountMenuOpen(false); }
    catch { setStatus("error"); }
    finally { setAccountBusy(false); }
  }

  const signedIn = !!account && !account.isAnonymous;
  const accountName = account?.displayName ?? account?.email ?? "Google user";
  const saveText = { loading: "Loading your log…", idle: "Changes save by themselves", saving: "Saving…", saved: "Saved", offline: "Saved on this phone. It syncs when you’re back online.", error: "Not in your log yet, but kept on this phone." }[status];

  const topbar = <header className="topbar">
    <button className="brand" onClick={() => { setView("log"); setDate(today); }}>Rep Quest</button>
    <nav aria-label="Main navigation"><button className={`nav-link ${view === "log" ? "active" : ""}`} onClick={() => setView("log")}>Workout</button><button className={`nav-link ${view === "progress" ? "active" : ""}`} onClick={() => setView("progress")}>Progress</button><button className={`nav-link ${view === "trophies" ? "active" : ""}`} onClick={() => setView("trophies")}>Trophies</button></nav>
    <div className="account-area">
      <button className={`account-button ${signedIn ? "signed-in" : ""}`} onClick={handleAccount} disabled={accountBusy} aria-expanded={signedIn ? accountMenuOpen : undefined} aria-haspopup={signedIn ? "menu" : undefined} aria-label={signedIn ? `Account menu for ${accountName}` : "Sign in with Google"}><span className="account-mark">{accountBusy ? "…" : signedIn ? accountName.slice(0, 2).toUpperCase() : "G"}</span><span>{signedIn ? accountName.split(" ")[0] : "Sign in"}</span></button>
      {signedIn && accountMenuOpen && <div className="account-menu" role="menu"><small>Signed in as</small><strong>{accountName}</strong>{account?.email && account.email !== accountName && <span>{account.email}</span>}<button role="menuitem" onClick={handleSignOut} disabled={accountBusy}>{accountBusy ? "Signing out…" : "Sign out"}</button></div>}
    </div>
  </header>;

  const popup = won.length > 0 && <TrophyPopup trophies={won} revealed={revealed} onClose={clearWon} />;

  if (playing && session) return <main className={compact ? "app-shell compact" : "app-shell"}>
    <Deck key={`${date}-${session.id}`} session={session} week={week} entryOf={entryOf} lastOf={lastOf} bestOf={bestOf} onSets={setSets} onDial={(exerciseId, load) => change(exerciseId, { weight: load.weight, reps: load.reps, setLog: [] }, 700)} onClose={stopPlaying} saveText={saveText} saveFailed={status === "error"} onRetry={resend} />{popup}
  </main>;

  const phaseSwitch = <div className="phase-switch" role="group" aria-label="Training phase">{([1, 2] as const).map((option) => <button key={option} aria-pressed={phase === option} className={phase === option ? "active" : ""} onClick={() => choose({ phase: option, session: undefined })}>Phase {option}</button>)}</div>;

  if (compact && view === "log") {
    const at = session ? plans.indexOf(session) : -1;
    const done = session ? doneIn(session) : 0; const total = session ? setCount(session, week) : 0;
    const turn = (step: number) => choose({ session: plans[(at + step + plans.length) % plans.length].id });
    return <main className="app-shell compact">{topbar}{popup}
      <div className="deck-home">
        <div className="deck-meta"><span>{date === today ? "Today" : shortDate(date)} · Week {week + 1}</span>{phaseSwitch}</div>
        <SwipeCard id={`${date}-${phase}-${session?.id ?? "rest"}`} color={session?.color ?? "mint"} behind={[plans[(at + 1) % plans.length].color, plans[(at + 2) % plans.length].color]} onNext={() => turn(1)} onPrevious={at < 0 ? undefined : () => turn(-1)}>
          {session ? <><div className="session-card"><img src={session.icon} alt="" draggable={false} /><div><p className="card-label">{planned === session.id ? `${weekday(date)}’s plan` : "Workout"}</p><h2>{session.name}</h2><p className="card-target">{session.exercises.length} exercises · {done ? `${done} of ${total}` : total} sets</p></div></div>
            <div className="card-actions push-down"><button className="main-action" onClick={play}>{done >= total ? "Open deck" : done ? "Resume" : "Start"}</button></div></>
            : <><div className="card-top"><span className="card-icon">🚶</span></div><h2>Rest day</h2><p className="card-target">Walk, 12k steps</p><p className="card-hint">Swipe if you want to train anyway.</p></>}
        </SwipeCard>
        <div className="pips">{plans.map((plan) => <button key={plan.id} aria-label={plan.name} aria-current={plan === session} onClick={() => choose({ session: plan.id })} />)}</div>
      </div>
    </main>;
  }

  if (view === "progress") return <main className={compact ? "app-shell compact" : "app-shell"}>{topbar}<Progress history={history} today={today} onStart={() => setView("log")} /></main>;

  if (view === "trophies") return <main className={compact ? "app-shell compact" : "app-shell"}>{topbar}<Trophies history={history} onOpen={(day, id) => { setDate(day); setPicks((all) => ({ ...all, [day]: { session: id, phase: plansFor(phaseFor(day)).some((plan) => plan.id === id) ? undefined : phaseFor(day) === 2 ? 1 : 2 } })); setView("log"); window.scrollTo(0, 0); }} /></main>;

  const monday = mondayOf(date);
  const days = Array.from({ length: 7 }, (_, index) => shiftDate(monday, index));
  const workoutDates = new Set(history.map((log) => log.date));
  const streak = weekStreak(workoutDates, today);
  const doneDays = days.filter((day) => workoutDates.has(day)).length;
  const done = session ? doneIn(session) : 0; const total = session ? setCount(session, week) : 0;

  return <main className="app-shell">{topbar}{popup}
    <section className="content">
      <div className={`today-card ${session?.color ?? "mint"}`}>
        <div className="today-text">
          <p className="card-label">{date === today ? "Today" : `${weekday(date)}, ${shortDate(date)}`} · Week {week + 1}</p>
          <h1>{session ? (planned === session.id ? `${weekday(date)} is ${session.name.toLowerCase()} day` : `${session.name} day`) : "Rest day"}</h1>
          <p>{session ? `${session.exercises.length} exercises, ${total} sets.${session.warmup ? ` Warm up first: ${session.warmup}.` : ""}` : "Coach says walk, 12k steps. Pick a workout below if you want to train anyway."}</p>
          {session && <button className="main-action" onClick={play}>{done >= total ? "Open workout" : done ? `Resume, ${total - done} sets left` : "Start workout"}</button>}
        </div>
        {session && <img src={session.icon} alt="" />}
      </div>

      <div className="date-card">
        <button className="circle-button" onClick={() => setDate(shiftDate(date, -7))} aria-label="Previous week">‹</button>
        <div className="day-strip">{days.map((day) => { const plan = scheduledSession(day); const name = plansFor(2).find((item) => item.id === plan)?.name ?? (phaseFor(day) === 2 ? "Rest" : ""); return <button key={day} className={`day ${day === date ? "active" : ""} ${day === today ? "today" : ""}`} aria-current={day === date ? "date" : undefined} onClick={() => setDate(day)}><span>{weekday(day, "short")}</span><strong>{fromISO(day).getDate()}</strong><small>{workoutDates.has(day) ? "✓" : name}</small></button>; })}</div>
        <button className="circle-button" onClick={() => setDate(shiftDate(date, 7))} aria-label="Next week">›</button>
        <button className="calendar-button" aria-label="Choose any date" onClick={() => dateInput.current?.showPicker()}>📅<input ref={dateInput} tabIndex={-1} aria-hidden="true" type="date" value={date} onChange={(event) => { if (event.target.value) setDate(event.target.value); }} /></button>
      </div>
      <p className="week-line">{doneDays} {doneDays === 1 ? "workout" : "workouts"} this week{streak > 1 ? ` · ${streak} weeks in a row` : ""}</p>

      <div className="section-heading"><h2>Workouts</h2>{phaseSwitch}</div>
      <div className="missions">{plans.map((plan) => { const count = doneIn(plan); return <button key={plan.id} onClick={() => choose({ session: plan.id })} aria-pressed={session === plan} className={`mission ${session === plan ? "selected" : ""}`}><span className="mission-icon"><img src={plan.icon} alt="" /></span><span><b>{plan.name}</b><small>{count ? `${count} of ${setCount(plan, week)} sets` : plan.subtitle}</small></span></button>; })}</div>

      {session && <>
        <div className="section-heading"><h2>{session.name} exercises</h2><p className={`save-state ${status}`} role="status">{saveText}{status === "error" && <button onClick={resend}>Try again</button>}</p></div>
        <div className="exercise-list">{session.exercises.map((exercise) => {
          const target = parseTarget(exercise.targets[week]); const entry = entryOf(exercise.id); const last = lastOf(exercise.id);
          const sets = entry?.setLog ?? []; const unit = target.minutes ? "min" : "lb";
          const full = entry?.setLog ? sets.length >= target.sets : !isEmpty(entry);
          const tapSet = (index: number) => { wakeAudio(); setSets(exercise.id, index < sets.length ? sets.slice(0, index) : [...sets, ...Array.from({ length: index + 1 - sets.length }, () => ({ weight: sets.at(-1)?.weight ?? entry?.weight ?? (target.minutes || last?.weight) ?? null, reps: target.reps }))]); };
          return <article className={`exercise ${full ? "full" : ""}`} key={exercise.id}>
            <span className={`exercise-icon ${exercise.color}`}>{exercise.icon}</span>
            <div className="exercise-name"><h3>{exercise.name}</h3><p>{exercise.targets[week]}{exercise.superset ? " · superset" : ""}{last?.weight ? ` · last ${last.weight} ${unit}` : ""}</p>{exercise.video && <a className="how-to" href={exercise.video} target="_blank" rel="noreferrer" aria-label={`How to do ${exercise.name}`}>▶ How to</a>}</div>
            <div className="set-taps" role="group" aria-label={`${exercise.name} sets`}>{Array.from({ length: Math.max(target.sets, sets.length) }, (_, index) => <button key={index} aria-label={`Set ${index + 1}`} aria-pressed={index < sets.length} className={index < sets.length ? "on" : ""} onClick={() => tapSet(index)}>{index < sets.length ? "✓" : index + 1}</button>)}</div>
            <div className="fields"><NumberField value={entry?.weight ?? null} placeholder={last?.weight?.toString() ?? "–"} unit={unit} label={`${exercise.name} ${target.minutes ? "minutes" : "best weight"}`} onCommit={(weight) => change(exercise.id, { weight }, 700)} />
              {!target.minutes && <NumberField value={entry?.reps ?? null} placeholder={target.reps?.toString() ?? "–"} unit="reps" label={`${exercise.name} reps`} onCommit={(reps) => change(exercise.id, { reps }, 700)} />}</div>
          </article>;
        })}</div>
      </>}
    </section>
  </main>;
}
