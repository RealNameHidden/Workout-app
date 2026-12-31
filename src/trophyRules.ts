import type { WorkoutLog } from "./firebase";
import { fromISO, mondayOf, parseTarget, plansFor, shiftDate, trainingWeek, type Phase } from "./plans";

export type Tier = "bronze" | "silver" | "gold" | "platinum";
type Stats = {
  workouts: number; cleared: Set<string>; clearedPhaseTwo: Set<string>; bests: number; bestsInOne: number; unstuck: number; bonus: number;
  heaviest: number; growth: number; dayVolume: number; volume: number; streak: number; busyWeeks: number; fullWeek: number;
  cardio: number; early: number; late: number; yearEnd: number; januaryLegs: number;
};
export type Trophy = { id: string; name: string; about: string; tier: Tier; icon: string; secret?: boolean; goal: number; value: (stats: Stats) => number };

const cleared = (id: string) => (stats: Stats) => Number(stats.cleared.has(id));
const LIST: Trophy[] = [
  { id: "first", name: "Deck Shuffled", about: "Log your first workout", tier: "bronze", icon: "🃏", goal: 1, value: (s) => s.workouts },
  { id: "push", name: "The Door Said Pull", about: "Clear every set on Push day", tier: "bronze", icon: "🚪", goal: 1, value: cleared("push") },
  { id: "pull", name: "Pull Request Merged", about: "Clear every set on Pull day", tier: "bronze", icon: "🔀", goal: 1, value: cleared("pull") },
  { id: "upper", name: "T-Shirt Negotiations", about: "Clear every set on Upper day", tier: "bronze", icon: "👕", goal: 1, value: cleared("upper") },
  { id: "lower", name: "Low-Level Programming", about: "Clear every set on Lower day", tier: "bronze", icon: "💾", goal: 1, value: cleared("lower") },
  { id: "legs", name: "Stairs Are Cancelled", about: "Clear every set on Legs day", tier: "bronze", icon: "🪜", goal: 1, value: cleared("legs") },
  { id: "core", name: "Core Dumped", about: "Clear every set on Core day", tier: "bronze", icon: "🧯", goal: 1, value: cleared("core") },
  { id: "cardio", name: "20-Minute Ping", about: "Finish 20 minutes of cardio in one go", tier: "bronze", icon: "📡", goal: 20, value: (s) => s.cardio },
  { id: "best", name: "Version Bump", about: "Beat your best weight on a lift", tier: "bronze", icon: "⬆️", goal: 1, value: (s) => s.bests },
  { id: "plate", name: "Plate Tectonics", about: "Lift 135 lb on anything", tier: "bronze", icon: "🌋", goal: 135, value: (s) => s.heaviest },
  { id: "ten", name: "Ten-Card Hand", about: "Log 10 workouts", tier: "bronze", icon: "🖐️", goal: 10, value: (s) => s.workouts },
  { id: "bonus", name: "Off by One", about: "Do one set more than coach asked for", tier: "bronze", icon: "🐛", secret: true, goal: 1, value: (s) => s.bonus },
  { id: "early", name: "Cron Job", about: "Finish a set before 7 in the morning", tier: "bronze", icon: "🌅", secret: true, goal: 1, value: (s) => s.early },
  { id: "late", name: "Nightly Build", about: "Finish a set after 9 at night", tier: "bronze", icon: "🌙", secret: true, goal: 1, value: (s) => s.late },
  { id: "three-bests", name: "Triple Release", about: "Set 3 new bests in one workout", tier: "silver", icon: "🎯", goal: 3, value: (s) => s.bestsInOne },
  { id: "unstuck", name: "Hotfix", about: "Beat a lift that was stuck for 3 sessions", tier: "silver", icon: "🔧", goal: 1, value: (s) => s.unstuck },
  { id: "ten-bests", name: "Continuous Improvement", about: "Set 10 new bests", tier: "silver", icon: "📈", goal: 10, value: (s) => s.bests },
  { id: "phase-two", name: "Phase Shift", about: "Clear all 6 Phase 2 workouts at least once", tier: "silver", icon: "🌗", goal: 6, value: (s) => s.clearedPhaseTwo.size },
  { id: "month", name: "4 Weeks Uptime", about: "Train 4 weeks in a row", tier: "silver", icon: "🟢", goal: 4, value: (s) => s.streak },
  { id: "quarter", name: "Quarterdeck", about: "Log 25 workouts", tier: "silver", icon: "⚓", goal: 25, value: (s) => s.workouts },
  { id: "bus", name: "Bus Driver", about: "Lift 25,000 lb in total, about one school bus", tier: "silver", icon: "🚌", goal: 25000, value: (s) => s.volume },
  { id: "year-end", name: "Last Rep of the Year", about: "Train on December 31", tier: "silver", icon: "🎆", secret: true, goal: 1, value: (s) => s.yearEnd },
  { id: "january", name: "Happy New Rear", about: "Clear a lower-body day in January", tier: "silver", icon: "🍑", secret: true, goal: 1, value: (s) => s.januaryLegs },
  { id: "full-week", name: "Full Stack", about: "Train 6 different workouts in one week", tier: "gold", icon: "🥞", goal: 6, value: (s) => s.fullWeek },
  { id: "coach", name: "Coach Approved", about: "Train at least 4 times a week, 4 weeks in a row", tier: "gold", icon: "📋", goal: 4, value: (s) => s.busyWeeks },
  { id: "elephant", name: "Elephant in the Room", about: "Lift 12,000 lb in one workout, about one elephant", tier: "gold", icon: "🐘", goal: 12000, value: (s) => s.dayVolume },
  { id: "growth", name: "Level Cap Raised", about: "Lift 25% more than your first log on any lift", tier: "gold", icon: "🚀", goal: 25, value: (s) => s.growth },
  { id: "quarter-year", name: "12 Weeks Uptime", about: "Train 12 weeks in a row", tier: "gold", icon: "🛰️", goal: 12, value: (s) => s.streak },
  { id: "deck", name: "Playing With a Full Deck", about: "Log 52 workouts", tier: "gold", icon: "♠️", goal: 52, value: (s) => s.workouts },
];
const PLATINUM: Trophy = { id: "all", name: "Royal Flush", about: "Earn every other trophy", tier: "platinum", icon: "👑", goal: LIST.length, value: (s) => LIST.filter((trophy) => trophy.value(s) >= trophy.goal).length };
export const TROPHIES = [...LIST, PLATINUM];

/** Which phases' version of this workout was finished, set for set. Logs from before set tracking count as done. */
function clearedIn(date: string, session: string, logs: Map<string, WorkoutLog>): Phase[] {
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

type Workout = { date: string; session: string; logs: Map<string, WorkoutLog> };
function workoutsFrom(history: WorkoutLog[]): Workout[] {
  const all = new Map<string, Workout>();
  history.forEach((log) => { const key = `${log.date}_${log.session}`; if (!all.has(key)) all.set(key, { date: log.date, session: log.session, logs: new Map() }); all.get(key)!.logs.set(log.exerciseId, log); });
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function statsFrom(workouts: Workout[]): Stats {
  const s: Stats = { workouts: workouts.length, cleared: new Set(), clearedPhaseTwo: new Set(), bests: 0, bestsInOne: 0, unstuck: 0, bonus: 0, heaviest: 0, growth: 0, dayVolume: 0, volume: 0, streak: 0, busyWeeks: 0, fullWeek: 0, cardio: 0, early: 0, late: 0, yearEnd: 0, januaryLegs: 0 };
  const lifts = new Map<string, { first: number; best: number; since: number }>();
  const weeks = new Map<string, { days: Set<string>; sessions: Set<string> }>();
  workouts.forEach(({ date, session, logs }) => {
    let bests = 0; let volume = 0;
    const done = clearedIn(date, session, logs);
    if (done.length) { s.cleared.add(session); if (date.slice(5, 7) === "01" && (session === "legs" || session === "lower")) s.januaryLegs = 1; }
    if (done.includes(2)) s.clearedPhaseTwo.add(session);
    logs.forEach((log) => {
      const sets = log.setLog ?? [];
      sets.forEach((set) => { if (!set.at) return; const hour = new Date(set.at).getHours(); if (hour >= 4 && hour < 7) s.early = 1; if (hour >= 21) s.late = 1; });
      if (log.exerciseId === "cardio") { s.cardio = Math.max(s.cardio, log.weight ?? 0); return; }
      const asked = Math.max(0, ...([1, 2] as const).map((phase) => { const exercise = plansFor(phase).find((plan) => plan.id === session)?.exercises.find((item) => item.id === log.exerciseId); return exercise ? parseTarget(exercise.targets[trainingWeek(date, phase)]).sets : 0; }));
      if (asked && sets.length > asked) s.bonus = 1;
      volume += sets.reduce((sum, set) => sum + (set.weight ?? 0) * (set.reps ?? 0), 0);
      if (!log.weight) return;
      s.heaviest = Math.max(s.heaviest, log.weight);
      const lift = lifts.get(log.exerciseId);
      if (!lift) { lifts.set(log.exerciseId, { first: log.weight, best: log.weight, since: 0 }); return; }
      if (log.weight > lift.best) { bests += 1; if (lift.since >= 3) s.unstuck = 1; lift.best = log.weight; lift.since = 0; s.growth = Math.max(s.growth, Math.floor((lift.best / lift.first - 1) * 100)); }
      else lift.since += 1;
    });
    s.bests += bests; s.bestsInOne = Math.max(s.bestsInOne, bests); s.volume += volume; s.dayVolume = Math.max(s.dayVolume, volume);
    if (date.endsWith("-12-31")) s.yearEnd = 1;
    const monday = mondayOf(date); const week = weeks.get(monday) ?? { days: new Set(), sessions: new Set() };
    week.days.add(date); week.sessions.add(session); weeks.set(monday, week);
  });
  s.streak = longestRun([...weeks.keys()]);
  s.busyWeeks = longestRun([...weeks].filter(([, week]) => week.days.size >= 4).map(([monday]) => monday));
  s.fullWeek = Math.max(0, ...[...weeks.values()].map((week) => week.sessions.size));
  return s;
}
function earnedFrom(workouts: Workout[]) { const stats = statsFrom(workouts); return TROPHIES.filter((trophy) => trophy.value(stats) >= trophy.goal); }

/** Trophies that would not be there without this one workout. */
export function wonBy(history: WorkoutLog[], date: string, session: string): Trophy[] {
  const workouts = workoutsFrom(history);
  const before = new Set(earnedFrom(workouts.filter((item) => item.date !== date || item.session !== session)));
  return earnedFrom(workouts).filter((trophy) => !before.has(trophy));
}

export type CabinetItem = Trophy & { have: number; earnedOn: string | null };
/** Every trophy with its progress. Values only grow with each workout, so the day it was earned can be searched for by halves. */
export function cabinet(history: WorkoutLog[]): CabinetItem[] {
  const workouts = workoutsFrom(history); const cache = new Map<number, Stats>();
  const upTo = (count: number) => { if (!cache.has(count)) cache.set(count, statsFrom(workouts.slice(0, count))); return cache.get(count)!; };
  return TROPHIES.map((trophy) => {
    const have = trophy.value(upTo(workouts.length));
    if (have < trophy.goal) return { ...trophy, have, earnedOn: null };
    let low = 1; let high = workouts.length;
    while (low < high) { const middle = (low + high) >> 1; if (trophy.value(upTo(middle)) >= trophy.goal) high = middle; else low = middle + 1; }
    return { ...trophy, have, earnedOn: workouts[low - 1].date };
  });
}
export function longDate(value: string) { return fromISO(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
