import type { WorkoutLog } from "./firebase";
import { allExercises, fromISO, mondayOf, parseTarget, plansFor, shiftDate, trainingWeek, type Phase } from "./plans";

export type Tier = "bronze" | "silver" | "gold" | "platinum";
export type Trophy = { id: string; metric: string; goal: number; tier: Tier; icon: string; name: string; about: string };
type Step = [goal: number, tier: "B" | "S" | "G", icon: string, name: string, about: string];
const TIER: Record<Step[1], Tier> = { B: "bronze", S: "silver", G: "gold" };

/**
 * One line of trophies for each thing that is counted. Only the next step of a line shows, and a line itself shows
 * once `opens` trophies are won. Lines with no `opens` are secret: they show up only when won.
 */
type Line = { metric: string; opens?: number; unit?: string; steps: Step[] };
const day = (date: string, step: Step): Line => ({ metric: `date-${date}`, steps: [step] });
const LINES: Line[] = [
  { metric: "workouts", opens: 0, unit: "workouts", steps: [
    [1, "B", "🃏", "Deck Shuffled", "Log your first workout"], [5, "B", "✋", "High Five", "Log 5 workouts"], [10, "B", "🖐️", "Ten-Card Hand", "Log 10 workouts"],
    [25, "S", "⚓", "Quarterdeck", "Log 25 workouts"], [52, "G", "♠️", "Playing With a Full Deck", "Log 52 workouts"], [100, "G", "💯", "100 Continue", "Log 100 workouts"], [200, "G", "✅", "200 OK", "Log 200 workouts"]] },
  { metric: "clear-upper", opens: 0, unit: "times", steps: [
    [1, "B", "👕", "T-Shirt Negotiations", "Clear every set on Upper day"], [5, "S", "🧵", "Size Up", "Clear Upper day 5 times"], [12, "G", "🪡", "Custom Tailoring Required", "Clear Upper day 12 times"]] },
  { metric: "clear-lower", opens: 0, unit: "times", steps: [
    [1, "B", "💾", "Low-Level Programming", "Clear every set on Lower day"], [5, "S", "🔑", "Kernel Access", "Clear Lower day 5 times"], [12, "G", "🔩", "Bare Metal", "Clear Lower day 12 times"]] },
  { metric: "clear-core", opens: 0, unit: "times", steps: [
    [1, "B", "🧯", "Core Dumped", "Clear every set on Core day"], [5, "S", "🧑‍💻", "Core Contributor", "Clear Core day 5 times"], [12, "G", "🧠", "Multi-Core Processor", "Clear Core day 12 times"]] },
  { metric: "clear-push", opens: 0, unit: "times", steps: [
    [1, "B", "🚪", "The Door Said Pull", "Clear every set on Push day"], [5, "S", "🎡", "Revolving Door", "Clear Push day 5 times"], [12, "G", "🚧", "Doors Fear You", "Clear Push day 12 times"]] },
  { metric: "clear-pull", opens: 0, unit: "times", steps: [
    [1, "B", "🔀", "Pull Request Merged", "Clear every set on Pull day"], [5, "S", "🥪", "Squash and Merge", "Clear Pull day 5 times"], [12, "G", "🌳", "Main Branch Maintainer", "Clear Pull day 12 times"]] },
  { metric: "clear-legs", opens: 0, unit: "times", steps: [
    [1, "B", "🪜", "Stairs Are Cancelled", "Clear every set on Legs day"], [5, "S", "🛗", "Elevator Enthusiast", "Clear Legs day 5 times"], [12, "G", "🗑️", "Stairs Uninstalled", "Clear Legs day 12 times"]] },
  { metric: "bests", opens: 0, unit: "new bests", steps: [
    [1, "B", "⬆️", "Version Bump", "Beat your best weight on a lift"], [5, "B", "📦", "Five Minor Releases", "Set 5 new bests"], [10, "S", "📈", "Continuous Improvement", "Set 10 new bests"],
    [25, "G", "🎉", "Major Version", "Set 25 new bests"], [50, "G", "🏛️", "Long-Term Support", "Set 50 new bests"]] },
  { metric: "heaviest", opens: 4, unit: "lb", steps: [
    [100, "B", "🔢", "Triple Digits", "Lift 100 lb on anything"], [135, "B", "🌋", "Plate Tectonics", "Lift 135 lb on anything"], [185, "S", "🍽️", "Plate and a Side", "Lift 185 lb on anything"],
    [225, "S", "🥘", "Two-Plate Special", "Lift 225 lb on anything"], [315, "G", "🍱", "Three-Plate Buffet", "Lift 315 lb on anything"]] },
  { metric: "streak", opens: 6, unit: "weeks", steps: [
    [2, "B", "🌱", "It Compiles Twice", "Train 2 weeks in a row"], [4, "S", "🟢", "4 Weeks Uptime", "Train 4 weeks in a row"], [8, "S", "🔋", "8 Weeks Uptime", "Train 8 weeks in a row"],
    [12, "G", "🛰️", "12 Weeks Uptime", "Train 12 weeks in a row"], [26, "G", "🌍", "Half a Year of Uptime", "Train 26 weeks in a row"], [52, "G", "☀️", "Zero-Downtime Year", "Train 52 weeks in a row"]] },
  { metric: "cardio", opens: 5, unit: "min", steps: [[20, "B", "📡", "20-Minute Ping", "Finish 20 minutes of cardio in one go"]] },
  { metric: "day-volume", opens: 9, unit: "lb", steps: [
    [5000, "B", "🦏", "Rhino Rumble", "Lift 5,000 lb in one workout, about one rhino"],
    [12000, "S", "🐘", "Elephant in the Room", "Lift 12,000 lb in one workout, about one elephant"], [18000, "G", "🦖", "Rex Appeal", "Lift 18,000 lb in one workout, about one T. rex"], [25000, "G", "🏋️", "Forklift Certified", "Lift 25,000 lb in one workout"]] },
  { metric: "sets", opens: 11, unit: "sets", steps: [[250, "B", "🧮", "Set Theory", "Finish 250 sets"], [1000, "S", "🪨", "Set in Stone", "Finish 1,000 sets"], [3000, "G", "🗄️", "The Whole Data Set", "Finish 3,000 sets"]] },
  { metric: "week-variety", opens: 8, unit: "workouts", steps: [
    [4, "B", "🎴", "Four of a Kind", "Train 4 different workouts in one week"], [5, "S", "🖖", "Straight Five", "Train 5 different workouts in one week"], [6, "G", "🥞", "Full Stack", "Train 6 different workouts in one week"]] },
  { metric: "volume", opens: 14, unit: "lb", steps: [
    [25000, "B", "🚌", "Bus Driver", "Lift 25,000 lb in total, about one school bus"], [50000, "S", "🚒", "Truck Day", "Lift 50,000 lb in total, about one fire truck"],
    [100000, "S", "🏗️", "Six-Figure Lifter", "Lift 100,000 lb in total"], [250000, "G", "🐋", "Whale, Hello There", "Lift 250,000 lb in total, about one blue whale"],
    [500000, "G", "🚂", "Freight Trained", "Lift 500,000 lb in total"], [1000000, "G", "🌕", "Seven Figures", "Lift 1,000,000 lb in total"], [2000000, "G", "🪐", "Moved a Small Planet", "Lift 2,000,000 lb in total"]] },
  { metric: "reps", opens: 17, unit: "reps", steps: [
    [1000, "B", "🎛️", "Kilorep", "Do 1,000 reps"], [5000, "S", "🔁", "While Loop", "Do 5,000 reps"], [10000, "S", "🌀", "Stack Overflow", "Do 10,000 reps"], [25000, "G", "♾️", "Infinite Loop", "Do 25,000 reps"]] },
  { metric: "growth", opens: 20, unit: "%", steps: [
    [10, "B", "🌡️", "Ten Percent Better", "Lift 10% more than your first log on any lift"], [25, "G", "🚀", "Level Cap Raised", "Lift 25% more than your first log on any lift"],
    [50, "G", "🔥", "Overclocked", "Lift 50% more than your first log on any lift"], [100, "G", "✌️", "Double or Nothing", "Double your first log on any lift"]] },
  { metric: "exercises", opens: 23, unit: "exercises", steps: [[10, "B", "🍢", "Tasting Menu", "Log 10 different exercises"], [25, "S", "📖", "Well Read", "Log 25 different exercises"], [40, "G", "📚", "Standard Library", "Log 40 different exercises"]] },
  { metric: "bests-in-one", opens: 26, unit: "new bests", steps: [[3, "S", "🎯", "Triple Release", "Set 3 new bests in one workout"], [5, "G", "💥", "Breaking Changes", "Set 5 new bests in one workout"]] },
  { metric: "phase-two", opens: 12, unit: "workouts", steps: [[6, "S", "🌗", "Phase Shift", "Clear all 6 Phase 2 workouts at least once"]] },
  { metric: "busy-weeks", opens: 30, unit: "weeks", steps: [[4, "G", "📋", "Coach Approved", "Train at least 4 times a week, 4 weeks in a row"], [8, "G", "🧢", "Coach’s Favorite", "Train at least 4 times a week, 8 weeks in a row"]] },
  { metric: "cardio-total", opens: 33, unit: "min", steps: [[100, "B", "🏃", "Keep-Alive", "Do 100 minutes of cardio in total"], [300, "S", "⚡", "Low Latency", "Do 300 minutes of cardio in total"], [1000, "G", "🛣️", "Long Poll", "Do 1,000 minutes of cardio in total"]] },
  { metric: "phase-two-each", opens: 36, unit: "times", steps: [[4, "G", "🔒", "Phase Locked", "Clear each Phase 2 workout 4 times"]] },
  // Secret from here on.
  { metric: "unstuck", steps: [[1, "S", "🔧", "Hotfix", "Beat a lift that was stuck for 3 sessions"], [5, "G", "🦸", "On-Call Hero", "Beat a stuck lift 5 times"]] },
  { metric: "bonus", steps: [[1, "B", "🐛", "Off by One", "Do one set more than coach asked for"], [10, "S", "🫗", "Buffer Overflow", "Do 10 bonus sets"]] },
  { metric: "early", steps: [[1, "B", "🌅", "Cron Job", "Train before 7 in the morning"], [5, "S", "🐓", "Scheduled Task", "Train before 7 in the morning 5 times"]] },
  { metric: "late", steps: [[1, "B", "🌙", "Nightly Build", "Train after 9 at night"], [5, "S", "🦉", "Overnight Batch", "Train after 9 at night 5 times"]] },
  { metric: "weekend", steps: [[5, "S", "🛋️", "Weekend Deploy", "Train on 5 weekend days"]] },
  { metric: "comeback", steps: [[1, "B", "🧊", "Cold Start", "Come back after 2 weeks away"]] },
  { metric: "january-legs", steps: [[1, "S", "🍑", "Happy New Rear", "Clear a lower-body day in January"]] },
  day("12-31", [1, "S", "🎆", "Last Rep of the Year", "Train on December 31"]),
  day("01-01", [1, "S", "🥂", "New Year, Same Gym", "Train on January 1"]),
  day("02-14", [1, "S", "💘", "Date With a Barbell", "Train on Valentine’s Day"]),
  day("03-14", [1, "S", "🥧", "Pi-ceps", "Train on Pi Day, March 14"]),
  day("04-01", [1, "S", "🤡", "No Joke", "Train on April 1"]),
  day("05-04", [1, "S", "🌌", "May the Fourth Set", "Train on May 4"]),
  day("07-01", [1, "S", "🍁", "True North Strong", "Train on Canada Day"]),
  day("10-31", [1, "S", "🎃", "Skeleton Crew", "Train on Halloween"]),
  day("friday-13", [1, "S", "🐈‍⬛", "Unlucky for the Weights", "Train on a Friday the 13th"]),
];
/** Trophies from before there were lines keep their id, so nobody is told about them twice. */
const OLD_ID: Record<string, string> = { "workouts-1": "first", "clear-push-1": "push", "clear-pull-1": "pull", "clear-upper-1": "upper", "clear-lower-1": "lower", "clear-legs-1": "legs", "clear-core-1": "core", "bests-1": "best", "heaviest-135": "plate", "bonus-1": "bonus", "early-1": "early", "late-1": "late", "unstuck-1": "unstuck", "date-12-31-1": "year-end", "january-legs-1": "january" };
const LIST: Trophy[] = LINES.flatMap(({ metric, steps }) => steps.map(([goal, tier, icon, name, about]) => ({ id: OLD_ID[`${metric}-${goal}`] ?? `${metric}-${goal}`, metric, goal, tier: TIER[tier], icon, name, about })));
export const TROPHIES: Trophy[] = [...LIST, { id: "all", metric: "all", goal: LIST.length, tier: "platinum", icon: "👑", name: "Royal Flush", about: "Win every other trophy" }];
const UNIT = new Map(LINES.map((line) => [line.metric, line.unit ?? ""])).set("all", "trophies");

type Workout = { date: string; session: string; logs: Map<string, WorkoutLog> };
type Stats = Map<string, number>;

function asked(date: string, session: string, exerciseId: string) {
  return Math.max(0, ...([1, 2] as const).map((phase) => { const exercise = plansFor(phase).find((plan) => plan.id === session)?.exercises.find((item) => item.id === exerciseId); return exercise ? parseTarget(exercise.targets[trainingWeek(date, phase)]).sets : 0; }));
}
/** Which phases' version of this workout was finished, set for set. Logs from before set tracking count as done. */
function clearedIn({ date, session, logs }: Workout): Phase[] {
  return ([1, 2] as const).filter((phase) => {
    const plan = plansFor(phase).find((item) => item.id === session); if (!plan) return false;
    return plan.exercises.every((exercise) => { const log = logs.get(exercise.id); return !!log && (!log.setLog || log.setLog.length >= parseTarget(exercise.targets[trainingWeek(date, phase)]).sets); });
  });
}
function longestRun(weeks: string[]) {
  let best = 0; let run = 0; let previous = "";
  [...weeks].sort().forEach((week) => { run = previous && shiftDate(previous, 7) === week ? run + 1 : 1; previous = week; best = Math.max(best, run); });
  return best;
}
const hourOf = (at: number) => new Date(at).getHours();
const isEarly = (at: number) => hourOf(at) >= 4 && hourOf(at) < 7;
const isLate = (at: number) => hourOf(at) >= 21;
const timesOf = ({ logs }: Workout) => [...logs.values()].flatMap((log) => (log.setLog ?? []).flatMap((set) => (set.at ? [{ at: set.at, id: log.exerciseId }] : []))).sort((a, b) => a.at - b.at);
const volumeOf = ({ logs }: Workout) => [...logs.values()].reduce((sum, log) => sum + (log.exerciseId === "cardio" ? 0 : (log.setLog ?? []).reduce((inner, set) => inner + (set.weight ?? 0) * (set.reps ?? 0), 0)), 0);
const extraSets = ({ date, session, logs }: Workout) => [...logs.values()].map((log) => ({ id: log.exerciseId, done: log.setLog?.length ?? 0, plan: asked(date, session, log.exerciseId) })).filter((item) => item.id !== "cardio" && item.plan && item.done > item.plan);

function workoutsFrom(history: WorkoutLog[]): Workout[] {
  const all = new Map<string, Workout>();
  history.forEach((log) => { const key = `${log.date}_${log.session}`; if (!all.has(key)) all.set(key, { date: log.date, session: log.session, logs: new Map() }); all.get(key)!.logs.set(log.exerciseId, log); });
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Every number only grows as workouts are added; cabinet() relies on that. */
function statsFrom(workouts: Workout[]): Stats {
  const stats: Stats = new Map([["workouts", workouts.length]]);
  const add = (metric: string, amount = 1) => stats.set(metric, (stats.get(metric) ?? 0) + amount);
  const top = (metric: string, value: number) => stats.set(metric, Math.max(stats.get(metric) ?? 0, value));
  const lifts = new Map<string, { first: number; best: number; since: number }>(); const tried = new Set<string>();
  const weeks = new Map<string, { days: Set<string>; sessions: Set<string> }>(); const phaseTwo = new Map<string, number>(); const weekend = new Set<string>();
  workouts.forEach((workout, index) => {
    const { date, session, logs } = workout; const done = clearedIn(workout); const times = timesOf(workout); let bests = 0;
    if (done.length) { add(`clear-${session}`); if (date.slice(5, 7) === "01" && (session === "legs" || session === "lower")) top("january-legs", 1); }
    if (done.includes(2)) phaseTwo.set(session, (phaseTwo.get(session) ?? 0) + 1);
    if (times.some((time) => isEarly(time.at))) add("early");
    if (times.some((time) => isLate(time.at))) add("late");
    extraSets(workout).forEach((item) => add("bonus", item.done - item.plan));
    add("volume", volumeOf(workout)); top("day-volume", volumeOf(workout));
    logs.forEach((log) => {
      tried.add(log.exerciseId);
      if (log.exerciseId === "cardio") { top("cardio", log.weight ?? 0); add("cardio-total", log.weight ?? 0); return; }
      add("sets", log.setLog?.length ?? 0); add("reps", (log.setLog ?? []).reduce((sum, set) => sum + (set.reps ?? 0), 0));
      if (!log.weight) return;
      top("heaviest", log.weight);
      const lift = lifts.get(log.exerciseId);
      if (!lift) { lifts.set(log.exerciseId, { first: log.weight, best: log.weight, since: 0 }); return; }
      if (log.weight <= lift.best) { lift.since += 1; return; }
      bests += 1; if (lift.since >= 3) add("unstuck");
      lift.best = log.weight; lift.since = 0; top("growth", Math.floor((lift.best / lift.first - 1) * 100));
    });
    add("bests", bests); top("bests-in-one", bests);
    top(`date-${date.slice(5)}`, 1);
    const weekday = fromISO(date).getDay();
    if (weekday === 5 && date.endsWith("-13")) top("date-friday-13", 1);
    if (weekday === 0 || weekday === 6) weekend.add(date);
    if (index && shiftDate(workouts[index - 1].date, 14) <= date) top("comeback", 1);
    const monday = mondayOf(date); const week = weeks.get(monday) ?? { days: new Set(), sessions: new Set() };
    week.days.add(date); week.sessions.add(session); weeks.set(monday, week);
  });
  stats.set("exercises", tried.size); stats.set("weekend", weekend.size);
  stats.set("phase-two", phaseTwo.size); stats.set("phase-two-each", phaseTwo.size === plansFor(2).length ? Math.min(...phaseTwo.values()) : 0);
  stats.set("streak", longestRun([...weeks.keys()]));
  stats.set("busy-weeks", longestRun([...weeks].filter(([, week]) => week.days.size >= 4).map(([monday]) => monday)));
  stats.set("week-variety", Math.max(0, ...[...weeks.values()].map((week) => week.sessions.size)));
  stats.set("all", LIST.filter((trophy) => (stats.get(trophy.metric) ?? 0) >= trophy.goal).length);
  return stats;
}

const isWon = (trophy: Trophy, stats: Stats) => (stats.get(trophy.metric) ?? 0) >= trophy.goal;
/** The trophies to chase now: the next step of every line that is open. */
function upNext(stats: Stats): Trophy[] {
  return LINES.filter((line) => line.opens !== undefined && line.opens <= (stats.get("all") ?? 0)).flatMap((line) => TROPHIES.find((trophy) => trophy.metric === line.metric && !isWon(trophy, stats)) ?? []);
}

/** What this one workout won, and which face-down trophies it turned over. */
export function wonBy(history: WorkoutLog[], date: string, session: string): { won: Trophy[]; revealed: Trophy[] } {
  const workouts = workoutsFrom(history); const after = statsFrom(workouts);
  const before = statsFrom(workouts.filter((item) => item.date !== date || item.session !== session));
  const known = new Set(upNext(before));
  return { won: TROPHIES.filter((trophy) => isWon(trophy, after) && !isWon(trophy, before)), revealed: upNext(after).filter((trophy) => !known.has(trophy)) };
}

const nameOf = (id: string) => allExercises.find((item) => item.id === id)?.name ?? id;
export function sessionName(id: string) { return [...plansFor(2), ...plansFor(1)].find((plan) => plan.id === id)?.name ?? id; }
const number = (value: number) => Math.round(value).toLocaleString();

/** What in the last of these workouts won the trophy, in words. */
function proofOf({ metric }: Trophy, workouts: Workout[], stats: Stats): string {
  const last = workouts.at(-1)!; const earlier = workouts.slice(0, -1); const logs = [...last.logs.values()]; const have = stats.get(metric) ?? 0;
  const lifts = logs.filter((log) => log.weight && log.exerciseId !== "cardio").map((log) => {
    const past = earlier.flatMap((workout) => workout.logs.get(log.exerciseId)?.weight ?? []);
    return { name: nameOf(log.exerciseId), now: log.weight!, first: past[0] ?? 0, best: Math.max(0, ...past), wait: past.length - 1 - past.indexOf(Math.max(0, ...past)) };
  });
  const bests = lifts.filter((lift) => lift.best && lift.now > lift.best); const listed = bests.map((lift) => `${lift.name} ${lift.best} → ${lift.now} lb`).join(", ");
  const at = (time?: { at: number; id: string }) => (time ? `${nameOf(time.id)} at ${new Date(time.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.` : "");
  const sets = logs.reduce((sum, log) => sum + (log.setLog?.length ?? 0), 0); const volume = volumeOf(last);
  const summary = sets ? `${sets} sets done${volume ? `, ${number(volume)} lb lifted` : ""}.` : `${logs.length} exercises logged.`;
  if (metric.startsWith("clear-")) return have > 1 ? `Clear number ${have}. ${summary}` : summary;
  switch (metric) {
    case "workouts": return have === 1 ? "This is the workout that started it all." : `This was workout number ${have}.`;
    case "bests": case "bests-in-one": return `${listed}.`;
    case "unstuck": { const lift = bests.find((item) => item.wait >= 3); return lift ? `${lift.name} finally moved, ${lift.best} → ${lift.now} lb.` : ""; }
    case "heaviest": { const lift = [...lifts].sort((a, b) => b.now - a.now)[0]; return `${lift.name} at ${lift.now} lb.`; }
    case "growth": { const lift = lifts.filter((item) => item.first).sort((a, b) => b.now / b.first - a.now / a.first)[0]; return `${lift.name} went from ${lift.first} to ${lift.now} lb.`; }
    case "bonus": { const extra = extraSets(last)[0]; return `${extra.done} sets of ${nameOf(extra.id)}. Coach asked for ${extra.plan}.`; }
    case "early": return at(timesOf(last).find((time) => isEarly(time.at)));
    case "late": return at(timesOf(last).find((time) => isLate(time.at)));
    case "cardio": return `${have} minutes in one go.`;
    case "day-volume": return `${number(volume)} lb in this one workout.`;
    case "volume": case "sets": case "reps": case "cardio-total": case "exercises": return `This workout took your total to ${number(have)} ${UNIT.get(metric)}.`;
    case "streak": case "busy-weeks": return `This workout made it ${have} weeks in a row.`;
    case "week-variety": return `${[...new Set(workouts.filter((workout) => mondayOf(workout.date) === mondayOf(last.date)).map((workout) => sessionName(workout.session)))].join(", ")}, all in one week.`;
    case "phase-two": case "phase-two-each": return `${sessionName(last.session)} was the last one you needed.`;
    case "comeback": return `Your last workout was ${longDate(earlier.at(-1)!.date)}.`;
    case "all": return "This workout won the last one missing.";
    default: return summary;
  }
}

export type CabinetItem = Trophy & { have: number; unit: string; won: { date: string; session: string; proof: string } | null };
/** Won trophies, the ones to chase now, and how many are still face down. */
export function cabinet(history: WorkoutLog[]): { won: CabinetItem[]; next: CabinetItem[]; hidden: number } {
  const workouts = workoutsFrom(history); const cache = new Map<number, Stats>();
  const upTo = (count: number) => { if (!cache.has(count)) cache.set(count, statsFrom(workouts.slice(0, count))); return cache.get(count)!; };
  const now = upTo(workouts.length); const item = (trophy: Trophy) => ({ ...trophy, have: now.get(trophy.metric) ?? 0, unit: UNIT.get(trophy.metric) ?? "" });
  const won = TROPHIES.filter((trophy) => isWon(trophy, now)).map((trophy) => {
    let low = 1; let high = workouts.length; // the first workout that reached the goal, searched by halves
    while (low < high) { const middle = (low + high) >> 1; if (isWon(trophy, upTo(middle))) high = middle; else low = middle + 1; }
    const { date, session } = workouts[low - 1];
    return { ...item(trophy), won: { date, session, proof: proofOf(trophy, workouts.slice(0, low), upTo(low)) } };
  });
  const next = upNext(now).map((trophy) => ({ ...item(trophy), won: null }));
  return { won, next, hidden: TROPHIES.length - won.length - next.length };
}
export function longDate(value: string) { return fromISO(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
export function fullDate(value: string) { return fromISO(value).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }); }
