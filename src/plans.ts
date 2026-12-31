export type Exercise = {
  id: string; name: string; targets: [string, string, string, string]; icon: string; color: string;
  metric?: "duration"; video?: string;
  /** Exercises that share a letter are done back to back, one set of each at a time. */
  superset?: string;
};
export type Session = { id: string; name: string; subtitle: string; icon: string; color: string; warmup?: string; exercises: Exercise[] };
export type Phase = 1 | 2;

const phaseOnePlans: Session[] = [
  { id:"upper", name:"Upper", subtitle:"Balanced upper body", icon:"/icons/workout-upper.webp", color:"coral", warmup:"10 min incline treadmill walk", exercises:[
    { id:"machine-chest-press", name:"Machine chest press", targets:["3 × 10","3 × 12","4 × 10","4 × 12"], icon:"💊", color:"coral" },
    { id:"chest-supported-row", name:"Chest supported row", targets:["3 × 10","3 × 12","3 × 12","4 × 10"], icon:"🚣", color:"blue" },
    { id:"wide-grip-lat-pulldown", name:"Wide grip lat pulldown", targets:["3 × 10","3 × 12","3 × 15","4 × 12"], icon:"🪂", color:"mint" },
    { id:"db-incline-press", name:"DB incline press", targets:["3 × 10","3 × 12","3 × 12","4 × 10"], icon:"🎯", color:"yellow" },
    { id:"overhead-shoulder-press", name:"Overhead shoulder press", targets:["3 × 10","3 × 12","3 × 12","4 × 10"], icon:"⚡", color:"coral" },
    { id:"tricep-pushdown", name:"Tricep pushdown", targets:["3 × 10","3 × 12","3 × 12","3 × 15"], icon:"🦾", color:"blue" },
    { id:"alternating-bicep-curls", name:"Alternating bicep curls", targets:["3 × 10","3 × 12","3 × 12","3 × 15"], icon:"💪", color:"mint" },
  ]},
  { id:"lower", name:"Lower", subtitle:"Lower body & core", icon:"/icons/workout-lower.webp", color:"yellow", warmup:"Bodyweight squats", exercises:[
    { id:"barbell-squats", name:"Barbell squats", targets:["3 × 12","3 × 15","3 × 12","3 × 12"], icon:"🏆", color:"yellow" },
    { id:"single-leg-deadlift", name:"Single leg deadlift", targets:["3 × 10","3 × 12","3 × 10","4 × 10"], icon:"🌲", color:"mint" },
    { id:"leg-extension", name:"Leg extension", targets:["3 × 10","3 × 12","3 × 15","4 × 10"], icon:"⬆️", color:"blue" },
    { id:"step-ups", name:"Step ups", targets:["2 × 10 L–R","2 × 20","2 × 20","2 × 20"], icon:"🪜", color:"coral" },
    { id:"standing-calf-raise", name:"Standing calf raise", targets:["3 × 15","2 × 20","3 × 15","4 × 12"], icon:"🦶", color:"yellow" },
    { id:"lying-leg-raises", name:"Lying leg raises", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🔥", color:"coral" },
    { id:"cable-crunches", name:"Cable crunches", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🎯", color:"blue" },
  ]},
  { id:"push", name:"Push", subtitle:"Chest, triceps & shoulders", icon:"/icons/workout-push.webp", color:"coral", warmup:"Push-ups · 2 × 10", exercises:[
    { id:"bench-press", name:"Bench press", targets:["3 × 10","3 × 12","3 × 10","3 × 12"], icon:"💊", color:"coral" },
    { id:"pec-deck-fly", name:"Pec deck fly", targets:["3 × 12","3 × 15","3 × 15","4 × 10"], icon:"🦾", color:"mint" },
    { id:"overhead-shoulder-press", name:"Overhead shoulder press", targets:["3 × 12","3 × 15","4 × 10","4 × 10"], icon:"⚡", color:"yellow" },
    { id:"lateral-raises", name:"Lateral raises", targets:["3 × 12","3 × 12","4 × 10","3 × 10"], icon:"💫", color:"blue" },
    { id:"tricep-overhead-extensions", name:"Tricep overhead extensions", targets:["3 × 10","3 × 12","3 × 15","4 × 10"], icon:"🚀", color:"coral" },
    { id:"rope-pushdown", name:"Rope pushdown", targets:["4 × 12","4 × 15","4 × 10","4 × 12"], icon:"🪢", color:"mint" },
    { id:"tricep-kickbacks", name:"Tricep kickbacks", targets:["3 × 8","3 × 10","3 × 12","3 × 10"], icon:"⚡", color:"yellow" },
  ]},
  { id:"pull", name:"Pull", subtitle:"Back & biceps", icon:"/icons/workout-pull.webp", color:"blue", warmup:"10 min incline treadmill walk", exercises:[
    { id:"seated-cable-row", name:"Seated cable row", targets:["3 × 12","3 × 15","3 × 10","4 × 10"], icon:"🚣", color:"blue" },
    { id:"wide-grip-lat-pulldown", name:"Wide grip lat pulldown", targets:["3 × 12","3 × 15","3 × 10","4 × 10"], icon:"🪂", color:"mint" },
    { id:"machine-row", name:"Machine row", targets:["3 × 10","4 × 10","3 × 10","3 × 12"], icon:"⚙️", color:"yellow" },
    { id:"rear-delt-fly", name:"Rear delt fly", targets:["3 × 15","3 × 15","4 × 12","4 × 15"], icon:"🦾", color:"coral" },
    { id:"barbell-shrugs", name:"Barbell shrugs", targets:["3 × 10","4 × 10","3 × 10","3 × 12"], icon:"🏔️", color:"blue" },
    { id:"bicep-curls", name:"Bicep curls", targets:["3 × 15","3 × 15","3 × 12","4 × 10"], icon:"💪", color:"coral" },
    { id:"hammer-curls", name:"Hammer curls", targets:["3 × 15","3 × 15","3 × 12","4 × 10"], icon:"🔨", color:"yellow" },
  ]},
];


const phaseTwoPlans: Session[] = [
  { id:"upper", name:"Upper", subtitle:"Upper body", icon:"/icons/workout-upper.webp", color:"coral", exercises:[
    { id:"db-incline-press", name:"DB incline press", targets:["4 × 10","3 × 15","4 × 10","3 × 12"], icon:"🏋️", color:"coral", video:"https://www.youtube.com/watch?v=8iPEnn-ltC8" },
    { id:"high-to-low-cable-fly", name:"High to low cable fly", targets:["3 × 10","4 × 12","3 × 12","4 × 10"], icon:"🦋", color:"blue", video:"https://www.youtube.com/watch?v=Iwe6AmxVf7o" },
    { id:"pec-deck-fly", name:"Pec deck machine", targets:["4 × 10","4 × 12","4 × 10","4 × 12"], icon:"🦋", color:"mint", video:"https://www.youtube.com/watch?v=eGjt4lk6g34" },
    { id:"seated-cable-row", name:"Seated cable row", targets:["4 × 12","3 × 12","4 × 10","4 × 12"], icon:"🚣", color:"yellow", video:"https://www.youtube.com/watch?v=xQNrFHEMhI4" },
    { id:"reverse-grip-pulldown", name:"Reverse grip pulldown", targets:["3 × 12","4 × 12","3 × 15","3 × 10"], icon:"🪂", color:"coral", video:"https://www.youtube.com/watch?v=SNiwpA13ZLU" },
    { id:"chest-supported-row", name:"Chest supported row", targets:["4 × 12","3 × 12","3 × 12","3 × 12"], icon:"🚣", color:"blue", video:"https://www.youtube.com/watch?v=_FrrYQxA6kc" },
    { id:"preacher-curl", name:"Preacher curl", targets:["4 × 10","3 × 12","3 × 12","3 × 12"], icon:"💪", color:"mint", video:"https://www.youtube.com/watch?v=Zbs3ko8ycyg" },
  ]},
  { id:"lower", name:"Lower", subtitle:"Lower body", icon:"/icons/workout-lower.webp", color:"yellow", warmup:"Squats · 2 × 10", exercises:[
    { id:"pulse-squat", name:"Pulse squat", targets:["3 × 10","3 × 12","4 × 10","4 × 12"], icon:"🦵", color:"coral", video:"https://www.youtube.com/watch?v=6Hk8ZOK4JBw" },
    { id:"leg-press", name:"Leg press", targets:["3 × 10","3 × 12","4 × 10","4 × 12"], icon:"🦿", color:"blue", video:"https://www.youtube.com/watch?v=JhCwsEC4cw8" },
    { id:"bulgarian-split-squat", name:"Bulgarian split squat", targets:["3 × 10 L–R","2 × 12","3 × 10","3 × 12"], icon:"🦵", color:"mint", video:"https://www.youtube.com/watch?v=r3jzvjt-0l8" },
    { id:"hip-thrust", name:"Hip thrust", targets:["3 × 12","3 × 15","4 × 10","4 × 12"], icon:"🍑", color:"yellow", video:"https://www.youtube.com/watch?v=Zp26q4BY5HE" },
    { id:"hamstring-curl", name:"Hamstring curl", targets:["3 × 10","3 × 12","3 × 10","3 × 12"], icon:"🦵", color:"coral", video:"https://www.youtube.com/watch?v=SbSNUXPRkc8" },
    { id:"seated-calf-raise", name:"Seated calf raise", targets:["3 × 15","2 × 20","3 × 15","3 × 15"], icon:"🦶", color:"blue", video:"https://www.youtube.com/watch?v=2Q-HQ3mnePg" },
  ]},
  { id:"core", name:"Core", subtitle:"Cardio & core", icon:"/icons/workout-core.svg", color:"mint", exercises:[
    { id:"leg-raise-thrust", name:"Leg raise + thrust", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🔥", color:"coral", video:"https://www.youtube.com/watch?v=5VbyA9P2eLc", superset:"a" },
    { id:"jackknife", name:"Jackknife", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🔪", color:"blue", video:"https://www.youtube.com/watch?v=8a8UpEABFmk", superset:"a" },
    { id:"butterfly-sit-up", name:"Butterfly sit-up", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🦋", color:"mint", video:"https://www.youtube.com/results?search_query=butterfly%20sit%20ups%20how%20to", superset:"b" },
    { id:"flutter-kicks", name:"Flutter kicks", targets:["3 × 10","3 × 10","3 × 10","3 × 10"], icon:"🌊", color:"yellow", video:"https://www.youtube.com/watch?v=K5wuM_gNWyw", superset:"b" },
    { id:"clapping-crunch", name:"Clapping crunch", targets:["3 × 10 L–R","3 × 10 L–R","3 × 10 L–R","3 × 10 L–R"], icon:"👏", color:"coral", video:"https://www.youtube.com/watch?v=LUQt2wSOFNM", superset:"c" },
    { id:"alt-toe-touch", name:"Alt. toe touch", targets:["3 × 5 L–R","3 × 5 L–R","3 × 5 L–R","3 × 5 L–R"], icon:"🦶", color:"blue", video:"https://www.youtube.com/watch?v=XKW5jru5pGo", superset:"c" },
    { id:"cardio", name:"Cardio, your pick", targets:["20 min","20 min","20 min","20 min"], icon:"🏃", color:"mint", metric:"duration" },
  ]},
  { id:"push", name:"Push", subtitle:"Push day", icon:"/icons/workout-push.webp", color:"coral", warmup:"Push-ups · 2 × 6", exercises:[
    { id:"incline-bench-press", name:"Incline bench press", targets:["3 × 10","4 × 10","4 × 12","4 × 12"], icon:"🏋️", color:"coral", video:"https://www.youtube.com/watch?v=7UB2HQg5FNY" },
    { id:"weighted-dips", name:"Weighted dips", targets:["3 × 12","3 × 15","4 × 10","4 × 12"], icon:"⚓", color:"blue", video:"https://www.youtube.com/watch?v=mjCANZ9s_1M" },
    { id:"low-to-high-crossover", name:"Low to high crossover", targets:["3 × 15","3 × 15","3 × 15","4 × 15"], icon:"🦋", color:"mint", video:"https://www.youtube.com/watch?v=GfXObZv7D5c" },
    { id:"lying-lateral-raise", name:"Lying lateral raise", targets:["3 × 10 L–R","3 × 15","4 × 10","4 × 12"], icon:"💫", color:"yellow", video:"https://www.youtube.com/watch?v=v7WRsQDjsEc" },
    { id:"tricep-overhead-extensions", name:"Overhead triceps", targets:["4 × 10","4 × 12","4 × 15","4 × 12"], icon:"🚀", color:"coral", video:"https://www.youtube.com/watch?v=ns-RGsbzqok" },
    { id:"rope-pushdown", name:"Rope pushdown", targets:["4 × 12","4 × 15","4 × 10","4 × 12"], icon:"🪢", color:"blue", video:"https://www.youtube.com/watch?v=-xa-6cQaZKY" },
  ]},
  { id:"pull", name:"Pull", subtitle:"Pull day", icon:"/icons/workout-pull.webp", color:"blue", exercises:[
    { id:"deadlift", name:"Deadlift", targets:["4 × 10","4 × 12","4 × 10","4 × 12"], icon:"🏋️", color:"coral", video:"https://www.youtube.com/watch?v=1ZXobu7JvvE" },
    { id:"t-bar-row", name:"T-bar row", targets:["3 × 10","3 × 12","4 × 10","4 × 12"], icon:"🚣", color:"blue", video:"https://www.youtube.com/watch?v=yPis7nlbqdY" },
    { id:"close-grip-pulldown", name:"Close grip pulldown", targets:["4 × 10","4 × 12","4 × 10","4 × 12"], icon:"🪂", color:"mint", video:"https://www.youtube.com/watch?v=gbPURTSxQLY" },
    { id:"y-raise", name:"Y raise", targets:["3 × 10","3 × 10","3 × 12","3 × 10"], icon:"🙌", color:"yellow", video:"https://www.youtube.com/watch?v=VHeZJHEj6ic" },
    { id:"hammer-curls", name:"Hammer curl", targets:["3 × 10","3 × 15","4 × 10","4 × 10"], icon:"🔨", color:"coral", video:"https://www.youtube.com/watch?v=P5sXHLmXmBM" },
    { id:"reverse-curl", name:"Reverse curl", targets:["3 × 10","3 × 15","4 × 10","4 × 12"], icon:"💪", color:"blue", video:"https://www.youtube.com/watch?v=EoYWMB856cA" },
  ]},
  { id:"legs", name:"Legs", subtitle:"Leg day", icon:"/icons/workout-lower.webp", color:"yellow", exercises:[
    { id:"hack-squat", name:"Hack squat", targets:["4 × 12","4 × 15","4 × 10","4 × 12"], icon:"🦵", color:"coral", video:"https://www.youtube.com/watch?v=rYgNArpwE7E" },
    { id:"romanian-deadlift", name:"Romanian deadlift", targets:["4 × 10","4 × 12","3 × 10","3 × 12"], icon:"🏋️", color:"blue", video:"https://www.youtube.com/watch?v=_oyxCn2iSjU" },
    { id:"walking-lunge", name:"Walking lunge", targets:["3 × 10 L–R","4 × 10","4 × 8","4 × 10"], icon:"🚶", color:"mint", video:"https://www.youtube.com/watch?v=z8HkbeeyqZU" },
    { id:"leg-extension", name:"Leg extension", targets:["10 reps","4 × 10","4 × 12","4 × 10"], icon:"🦿", color:"yellow", video:"https://www.youtube.com/watch?v=m0FOpMEgero" },
    { id:"glute-kickback", name:"Glute kickback", targets:["3 × 10 L–R","3 × 15","4 × 10","4 × 12"], icon:"🍑", color:"coral", video:"https://www.youtube.com/watch?v=NLDBFtSNhqg" },
    { id:"standing-calf-raise", name:"Standing calves", targets:["3 × 10","3 × 15","4 × 10","4 × 12"], icon:"🦶", color:"blue", video:"https://www.youtube.com/watch?v=g_E7_q1z2bo" },
  ]},
];

// Phase 2 starts on this Monday. Earlier dates keep the Phase 1 plan.
const PHASE_START: Record<Phase, string> = { 1: "2026-08-01", 2: "2026-12-28" };
const PHASE_TWO_WEEK: Array<string | null> = [null, "upper", "lower", "core", "push", "pull", "legs"]; // Sunday first

export function phaseFor(date: string): Phase { return date >= PHASE_START[2] ? 2 : 1; }
export function plansFor(phase: Phase) { return phase === 2 ? phaseTwoPlans : phaseOnePlans; }

/** The session planned for a date. null is a rest day; Phase 1 has no fixed weekdays, so it has no plan either. */
export function scheduledSession(date: string): string | null {
  return phaseFor(date) === 2 ? PHASE_TWO_WEEK[fromISO(date).getDay()] : null;
}

/** 0 to 3. After week 4 the last week's targets stay. */
export function trainingWeek(date: string, phase: Phase) {
  const elapsed = Math.floor((fromISO(date).getTime() - fromISO(PHASE_START[phase]).getTime()) / 604800000);
  return Math.min(3, Math.max(0, elapsed));
}

export type Target = { sets: number; reps: number | null; minutes: number | null; perSide: boolean };
export function parseTarget(text: string): Target {
  const minutes = text.match(/^(\d+) min/);
  if (minutes) return { sets: 1, reps: null, minutes: Number(minutes[1]), perSide: false };
  const sets = text.match(/^(\d+) × (\d+)/);
  return { sets: sets ? Number(sets[1]) : 1, reps: sets ? Number(sets[2]) : parseInt(text, 10) || null, minutes: null, perSide: text.includes("L–R") };
}
export function setCount(session: Session, week: number) {
  return session.exercises.reduce((sum, exercise) => sum + parseTarget(exercise.targets[week]).sets, 0);
}

export const allExercises = Array.from(new Map(
  [...phaseOnePlans, ...phaseTwoPlans].flatMap((plan) => plan.exercises.map((exercise) => [exercise.id, { ...exercise, session: plan.name }] as const)),
).values());

export function localISO(date = new Date()) { const d = new Date(date); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
export function fromISO(value: string) { return new Date(`${value}T12:00:00`); }
export function shiftDate(value: string, amount: number) { const date = fromISO(value); date.setDate(date.getDate() + amount); return localISO(date); }
export function mondayOf(value: string) { return shiftDate(value, -((fromISO(value).getDay() + 6) % 7)); }

export const MUSCLES = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core"] as const;
export type Muscle = (typeof MUSCLES)[number];
const MUSCLE_IDS: Record<Muscle, string> = {
  Chest: "machine-chest-press db-incline-press bench-press pec-deck-fly high-to-low-cable-fly incline-bench-press weighted-dips low-to-high-crossover",
  Back: "chest-supported-row wide-grip-lat-pulldown seated-cable-row machine-row barbell-shrugs reverse-grip-pulldown deadlift t-bar-row close-grip-pulldown",
  Shoulders: "overhead-shoulder-press lateral-raises rear-delt-fly lying-lateral-raise y-raise",
  Arms: "tricep-pushdown alternating-bicep-curls tricep-overhead-extensions rope-pushdown tricep-kickbacks bicep-curls hammer-curls preacher-curl reverse-curl",
  Legs: "barbell-squats single-leg-deadlift leg-extension step-ups standing-calf-raise pulse-squat leg-press bulgarian-split-squat hip-thrust hamstring-curl seated-calf-raise hack-squat romanian-deadlift walking-lunge glute-kickback",
  Core: "lying-leg-raises cable-crunches leg-raise-thrust jackknife butterfly-sit-up flutter-kicks clapping-crunch alt-toe-touch",
};
/** The main muscle group of each exercise. Cardio has none. */
export const muscleOf = new Map(MUSCLES.flatMap((muscle) => MUSCLE_IDS[muscle].split(" ").map((id) => [id, muscle] as const)));
