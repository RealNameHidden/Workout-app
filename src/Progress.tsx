import { useState } from "react";
import type { WorkoutLog } from "./firebase";
import { allExercises, fromISO, mondayOf, MUSCLES, muscleOf, parseTarget, phaseFor, plansFor, shiftDate, trainingWeek, type Target } from "./plans";

type Point = { date: string; weight: number; reps: number | null };
type Status = "up" | "stuck" | "new" | "steady";
type Lift = { id: string; name: string; icon: string; color: string; points: Point[]; best: Point; status: Status; change: number | null; next: string | null; inPlan: boolean };
const STATUS_TEXT: Record<Status, string> = { up: "Going up", stuck: "Stuck", new: "New", steady: "Steady" };

function shortDate(value: string) { return fromISO(value).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
function plural(count: number, word: string) { return `${count} ${word}${count === 1 ? "" : "s"}`; }

/** Estimated one-rep max (Epley). It lets 90 × 12 count for more than 90 × 8. */
function oneRepMax(point: Point) { return point.reps ? point.weight * (1 + point.reps / 30) : point.weight; }
/** Growth from a to b. Without reps on both sides only the weights can be compared. */
function growth(a: Point, b: Point) { return a.reps && b.reps ? oneRepMax(b) / oneRepMax(a) - 1 : b.weight / a.weight - 1; }
function strongest(points: Point[]) { return points.reduce((best, point) => (growth(best, point) > 0 ? point : best)); }

function statusOf(points: Point[]): Status {
  if (points.length < 2) return "new";
  if (points.length < 4) return growth(points[0], points.at(-1)!) > 0 ? "up" : "steady";
  return growth(strongest(points.slice(0, -3)), strongest(points.slice(-3))) > 0 ? "up" : "stuck";
}

/** The same rule as the deck: hit the target reps and the weight goes up. */
function nextSet(last: Point, target: Target | undefined) {
  if (!target?.reps) return null;
  return last.reps != null && last.reps >= target.reps ? `${last.weight + 5} lb × ${target.reps}` : `${last.weight} lb × ${target.reps}`;
}

function liftsFrom(history: WorkoutLog[], today: string): Lift[] {
  const targets = new Map(plansFor(phaseFor(today)).flatMap((plan) => plan.exercises.map((exercise) => [exercise.id, parseTarget(exercise.targets[trainingWeek(today, phaseFor(today))])] as const)));
  return allExercises.flatMap((exercise) => {
    if (exercise.metric === "duration") return [];
    const byDate = new Map<string, Point>();
    history.forEach((log) => {
      if (log.exerciseId !== exercise.id || !log.weight) return;
      const point = { date: log.date, weight: log.weight, reps: log.reps }; const other = byDate.get(log.date);
      byDate.set(log.date, other ? strongest([other, point]) : point);
    });
    const points = [...byDate.values()]; const last = points.at(-1); if (!last) return [];
    return [{ id: exercise.id, name: exercise.name, icon: exercise.icon, color: exercise.color, points, best: strongest(points), status: statusOf(points),
      change: points.length > 1 ? growth(points[0], last) : null, next: nextSet(last, targets.get(exercise.id)), inPlan: targets.has(exercise.id) }];
  }).sort((a, b) => Number(b.inPlan) - Number(a.inPlan) || b.points.at(-1)!.date.localeCompare(a.points.at(-1)!.date));
}

function Trend({ points }: { points: Point[] }) {
  if (points.length < 2) return <span className="trend" />;
  const values = points.slice(-8).map((point) => point.weight); const low = Math.min(...values); const span = Math.max(...values) - low || 1;
  const spots = values.map((value, index) => [4 + (index / (values.length - 1)) * 64, Math.max(...values) === low ? 14 : 24 - ((value - low) / span) * 20] as const);
  return <svg className="trend" viewBox="0 0 72 28" aria-hidden="true"><polyline points={spots.map((spot) => spot.join(",")).join(" ")} /><circle cx={spots.at(-1)![0]} cy={spots.at(-1)![1]} r="3.5" /></svg>;
}

function LiftDetail({ lift }: { lift: Lift }) {
  const shown = lift.points.slice(-10); const top = Math.max(...shown.map((point) => point.weight));
  const since = lift.points.length - 1 - lift.points.indexOf(lift.best);
  return <div className="lift-detail">
    <dl>
      <div><dt>Best set</dt><dd>{lift.best.weight} lb{lift.best.reps ? ` × ${lift.best.reps}` : ""}</dd></div>
      {lift.best.reps && <div><dt>Estimated 1-rep max</dt><dd>{Math.round(oneRepMax(lift.best))} lb</dd></div>}
      {lift.change !== null && <div><dt>Since {shortDate(lift.points[0].date)}</dt><dd>{lift.change >= 0 ? "+" : "−"}{Math.abs(Math.round(lift.change * 100))}%</dd></div>}
    </dl>
    {lift.status === "stuck" && <p className="stuck-note">No new best in {plural(since, "session")}. One more rep at the same weight counts as a win.</p>}
    <div className="bar-chart" role="img" aria-label={shown.map((point) => `${shortDate(point.date)}: ${point.weight} lb${point.reps ? ` for ${point.reps}` : ""}`).join(", ")}>{shown.map((point) => <div className="bar-column" key={point.date}><div className="bar-value">{point.weight}{point.reps ? <small>×{point.reps}</small> : null}</div><div className={`bar ${point === lift.best ? "best" : ""}`} style={{ height: `calc((100% - 62px) * ${point.weight / top})` }} /><span>{shortDate(point.date)}</span></div>)}</div>
  </div>;
}

export function Progress({ history, today, onStart }: { history: WorkoutLog[]; today: string; onStart: () => void }) {
  const [filter, setFilter] = useState<"all" | "up" | "stuck">("all");
  const [open, setOpen] = useState<string | null>(null);
  if (!history.length) return <section className="content progress-view"><div className="empty"><span aria-hidden="true">🃏</span><h1>No workouts yet</h1><p>Log a set and this page tracks your strength, stuck lifts and what to lift next. If you have logged before, sign in to see it.</p><button className="main-action" onClick={onStart}>Go to today’s workout</button></div></section>;

  const lifts = liftsFrom(history, today);
  const compared = lifts.filter((lift) => lift.change !== null);
  const stronger = compared.length ? Math.round((compared.reduce((sum, lift) => sum + lift.change!, 0) / compared.length) * 100) : 0;
  const monthAgo = shiftDate(today, -30);
  const newBests = lifts.filter((lift) => lift.points.length > 1 && lift.best !== lift.points[0] && lift.best.date > monthAgo).length;
  const count = (status: Status) => lifts.filter((lift) => lift.status === status).length;
  const headline = !compared.length ? "Your strength trend is warming up" : stronger > 0 ? `You’re ${stronger}% stronger` : stronger < 0 ? `Your lifts are down ${-stronger}%` : "Your lifts are holding steady";

  // This week against coach's plan.
  const monday = mondayOf(today); const phase = phaseFor(today); const week = trainingWeek(today, phase); const plans = plansFor(phase);
  const goal = new Map<string, number>(); const done = new Map<string, number>();
  const add = (map: Map<string, number>, key: string | undefined, amount: number) => { if (key) map.set(key, (map.get(key) ?? 0) + amount); };
  const setsIn = new Map<string, number>();
  plans.forEach((plan) => plan.exercises.forEach((exercise) => { const target = parseTarget(exercise.targets[week]); setsIn.set(exercise.id, target.sets); add(goal, muscleOf.get(exercise.id), target.sets); }));
  const thisWeek = history.filter((log) => log.date >= monday && log.date <= today);
  thisWeek.forEach((log) => add(done, muscleOf.get(log.exerciseId), log.setLog ? log.setLog.length : setsIn.get(log.exerciseId) ?? 1)); // older logs hold no set count, so take the plan's
  const cardio = thisWeek.filter((log) => log.exerciseId === "cardio").reduce((sum, log) => sum + (log.weight ?? 0), 0);

  const workoutsIn = (start: string) => new Set(history.filter((log) => log.date >= start && log.date <= shiftDate(start, 6)).map((log) => `${log.date}-${log.session}`)).size;
  const weeks = Array.from({ length: 8 }, (_, index) => { const start = shiftDate(monday, (index - 7) * 7); return { start, count: workoutsIn(start) }; });
  const tallest = Math.max(plans.length, ...weeks.map((item) => item.count));
  const shown = lifts.filter((lift) => filter === "all" || lift.status === filter);

  return <section className="content progress-view">
    <div className={`strength-card ${compared.length && stronger >= 0 ? "mint" : "yellow"}`}>
      <h1>{headline}</h1>
      <p>{compared.length ? `Average change across ${plural(compared.length, "lift")} since you first logged each one.${newBests ? ` ${plural(newBests, "new best")} in the last 30 days.` : ""}` : "It shows up once you’ve logged the same lift on two days."}</p>
    </div>

    <div className="progress-pair">
      <div className="panel"><div className="panel-title"><h2>This week</h2><p>{weeks[7].count} of {plans.length} workouts</p></div>
        <ul className="muscles">{MUSCLES.filter((muscle) => goal.has(muscle)).map((muscle) => { const sets = done.get(muscle) ?? 0; const wanted = goal.get(muscle)!; return <li key={muscle}><span>{muscle}</span><i><b className={sets >= wanted ? "met" : ""} style={{ width: `${Math.min(1, sets / wanted) * 100}%` }} /></i><em>{sets}/{wanted}</em></li>; })}</ul>
        <p className="panel-note">Sets done out of coach’s plan.{cardio ? ` Plus ${cardio} min of cardio.` : ""}</p>
      </div>
      <div className="panel"><div className="panel-title"><h2>Workouts per week</h2><p>Goal {plans.length}</p></div>
        <div className="week-bars" role="img" aria-label={weeks.map((item) => `Week of ${shortDate(item.start)}: ${item.count}`).join(", ")}>{weeks.map((item, index) => <div key={item.start}><b>{item.count}</b><i className={item.count >= plans.length ? "met" : index === 7 ? "current" : ""} style={{ height: `calc((100% - 44px) * ${item.count / tallest} + 3px)` }} /><span>{index === 7 ? "Now" : shortDate(item.start)}</span></div>)}</div>
      </div>
    </div>

    {lifts.length > 0 && <>
      <div className="section-heading"><h2>Your lifts</h2><div className="phase-switch" role="group" aria-label="Show lifts">{(["all", "up", "stuck"] as const).map((option) => <button key={option} aria-pressed={filter === option} className={filter === option ? "active" : ""} onClick={() => setFilter(option)}>{option === "all" ? "All" : `${STATUS_TEXT[option]} ${count(option)}`}</button>)}</div></div>
      <div className="lifts">{shown.map((lift) => { const last = lift.points.at(-1)!; return <article key={lift.id} className={open === lift.id ? "open" : ""}>
        <button className="lift" aria-expanded={open === lift.id} onClick={() => setOpen(open === lift.id ? null : lift.id)}>
          <span className={`tiny-icon ${lift.color}`}>{lift.icon}</span>
          <span className="lift-name"><b>{lift.name}</b><small>{lift.next ? <>Next: <strong>{lift.next}</strong></> : `Last ${last.weight} lb${last.reps ? ` × ${last.reps}` : ""}${lift.inPlan ? "" : ", not in this phase"}`}</small></span>
          <Trend points={lift.points} />
          <span className={`status ${lift.status}`}>{STATUS_TEXT[lift.status]}</span>
        </button>
        {open === lift.id && <LiftDetail lift={lift} />}
      </article>; })}{!shown.length && <p className="no-lifts">{filter === "stuck" ? "Nothing is stuck. Keep it that way." : "Nothing is climbing yet. Beat one set to change that."}</p>}</div>
    </>}
  </section>;
}
