// The app underneath Bold Block and Precision Grid: exercises, workouts and a fictional record of past sessions.
// Everything here is made up for the demo and lives on the device. No visual values belong in this folder.
import { compileClip, type CompiledClip } from '../../features/shared/figure/clip';
import { exerciseClips } from '../../features/shared/figure/exercises';

export type Area = 'legs' | 'push' | 'pull' | 'core';
export type SetTarget = { reps: number; kg: number };
/** What the figure holds: one dumbbell in both hands, one in the working hand, one in each hand, or nothing. */
export type Held = 'goblet' | 'one' | 'pair' | 'none';

export type Exercise = {
  id: string;
  name: string;
  /** A name short enough for a mark or a tight row. */
  short: string;
  area: Area;
  clip: string;
  held: Held;
  /** Weight is per hand, so it counts twice in the total. */
  each: boolean;
  /** The one thing to remember, kept in view while logging. */
  cue: string;
  steps: readonly string[];
  /** Same job, different feel. First is the gentlest. */
  swaps: readonly string[];
  start: SetTarget;
};

const list: readonly Exercise[] = [
  { id: 'goblet-squat', name: 'Goblet squat', short: 'Squat', area: 'legs', clip: 'goblet-squat', held: 'goblet', each: false,
    cue: 'Sit down between your feet.', steps: ['Hold one dumbbell close to your chest.', 'Sit down between your feet, chest tall.', 'Press the floor away to stand.'],
    swaps: ['bodyweight-squat', 'split-squat', 'glute-bridge'], start: { reps: 10, kg: 12 } },
  { id: 'floor-press', name: 'Dumbbell floor press', short: 'Press', area: 'push', clip: 'floor-press', held: 'pair', each: true,
    cue: 'Lower slowly until your elbows touch.', steps: ['Lie down with knees bent and feet flat.', 'Lower until your elbows gently touch the floor.', 'Press up until your arms are long.'],
    swaps: ['wall-push-up', 'push-up', 'overhead-press'], start: { reps: 10, kg: 8 } },
  { id: 'one-arm-row', name: 'One-arm dumbbell row', short: 'Row', area: 'pull', clip: 'supported-row', held: 'one', each: false,
    cue: 'Pull your elbow toward your hip.', steps: ['Lean forward, one hand on your front knee.', 'Pull your elbow back toward your hip.', 'Lower until your arm is long again.'],
    swaps: ['bicep-curl', 'romanian-deadlift'], start: { reps: 12, kg: 10 } },
  { id: 'romanian-deadlift', name: 'Dumbbell Romanian deadlift', short: 'Hinge', area: 'legs', clip: 'romanian-deadlift', held: 'pair', each: true,
    cue: 'Send your hips back, long spine.', steps: ['Stand tall, dumbbells at your thighs.', 'Send your hips back with soft knees.', 'Stand up by squeezing your hips forward.'],
    swaps: ['glute-bridge', 'split-squat'], start: { reps: 10, kg: 14 } },
  { id: 'calf-raise', name: 'Standing calf raise', short: 'Calves', area: 'legs', clip: 'calf-raise', held: 'none', each: false,
    cue: 'Rise, pause, then lower slowly.', steps: ['Stand tall, a wall nearby if you like.', 'Rise onto your toes and pause.', 'Lower your heels slowly.'],
    swaps: ['glute-bridge', 'bodyweight-squat'], start: { reps: 12, kg: 0 } },
  { id: 'bodyweight-squat', name: 'Bodyweight squat', short: 'Squat', area: 'legs', clip: 'squat', held: 'none', each: false,
    cue: 'Reach forward as you sit back.', steps: ['Stand with feet hip-width apart.', 'Reach forward and sit back.', 'Stand up tall and breathe out.'],
    swaps: ['glute-bridge', 'goblet-squat'], start: { reps: 10, kg: 0 } },
  { id: 'split-squat', name: 'Split squat', short: 'Split', area: 'legs', clip: 'split-squat', held: 'none', each: false,
    cue: 'Drop straight down, front heel heavy.', steps: ['Take a long step and stay there.', 'Drop your back knee straight down.', 'Push through your front heel to rise.'],
    swaps: ['bodyweight-squat', 'goblet-squat'], start: { reps: 8, kg: 0 } },
  { id: 'glute-bridge', name: 'Glute bridge', short: 'Bridge', area: 'legs', clip: 'glute-bridge', held: 'none', each: false,
    cue: 'Lift your hips and hold for a breath.', steps: ['Lie down with your feet flat.', 'Lift your hips until your body is one long line.', 'Hold for a breath, then lower.'],
    swaps: ['bodyweight-squat', 'romanian-deadlift'], start: { reps: 12, kg: 0 } },
  { id: 'wall-push-up', name: 'Wall push-up', short: 'Wall push', area: 'push', clip: 'wall-push-up', held: 'none', each: false,
    cue: 'Bring your chest to the wall.', steps: ['Put both hands on the wall at chest height.', 'Bend your elbows and lean in.', 'Push the wall away.'],
    swaps: ['push-up', 'floor-press'], start: { reps: 10, kg: 0 } },
  { id: 'push-up', name: 'Push-up', short: 'Push-up', area: 'push', clip: 'push-up', held: 'none', each: false,
    cue: 'Keep one long line from head to heels.', steps: ['Hands under your shoulders.', 'Lower as one long line.', 'Push the floor away.'],
    swaps: ['wall-push-up', 'floor-press'], start: { reps: 8, kg: 0 } },
  { id: 'overhead-press', name: 'Overhead press', short: 'Overhead', area: 'push', clip: 'overhead-press', held: 'pair', each: true,
    cue: 'Ribs down, press to the ceiling.', steps: ['Hold the dumbbells at your shoulders.', 'Press up until your arms are long.', 'Lower with control.'],
    swaps: ['wall-push-up', 'floor-press'], start: { reps: 8, kg: 6 } },
  { id: 'bicep-curl', name: 'Biceps curl', short: 'Curl', area: 'pull', clip: 'bicep-curl', held: 'pair', each: true,
    cue: 'Keep your elbows by your sides.', steps: ['Stand tall, palms forward.', 'Curl up without swinging.', 'Lower slowly.'],
    swaps: ['one-arm-row'], start: { reps: 10, kg: 6 } },
  { id: 'dead-bug', name: 'Dead bug', short: 'Dead bug', area: 'core', clip: 'dead-bug', held: 'none', each: false,
    cue: 'Keep your lower back on the floor.', steps: ['Lie down, arms and knees up.', 'Reach one arm and the other leg away.', 'Come back and change sides.'],
    swaps: ['forearm-plank', 'glute-bridge'], start: { reps: 8, kg: 0 } },
  { id: 'forearm-plank', name: 'Forearm plank', short: 'Plank', area: 'core', clip: 'forearm-plank', held: 'none', each: false,
    cue: 'Long line, easy breathing.', steps: ['Set your elbows under your shoulders.', 'Lift into one long line.', 'Lower your knees whenever you need to.'],
    swaps: ['dead-bug'], start: { reps: 4, kg: 0 } },
];

export const EXERCISES: Readonly<Record<string, Exercise>> = Object.fromEntries(list.map((item) => [item.id, item]));
export const EXERCISE_LIST = list;
export const exercise = (id: string): Exercise => EXERCISES[id] ?? list[0];

/* ---------------- figure clips ---------------- */

const LEGS_STAND = { pelvis: 0, hipNear: 0, kneeNear: 0, ankleNear: 0, hipFar: 0, kneeFar: 0, ankleFar: 0 };
const LEGS_DOWN = { pelvis: 18, hipNear: 60, kneeNear: 62, ankleNear: 20, hipFar: 60, kneeFar: 62, ankleFar: 20 };
const LEGS_BOTTOM = { pelvis: 40, hipNear: 115, kneeNear: 110, ankleNear: 35, hipFar: 115, kneeFar: 110, ankleFar: 35 };
const HOLD = { shoulderNear: 34, elbowNear: 122, wristNear: 0, shoulderFar: 30, elbowFar: 126, wristFar: 0 };

/** The shared squat clip reaches forward; a goblet squat holds the weight at the chest, so it has its own arms. */
const gobletSquat = compileClip({
  id: 'goblet-squat', version: 1, movement: 'squat', label: 'Goblet squat',
  source: 'Hand-authored by Form: the shared squat legs with both hands holding one dumbbell at the chest.',
  anchor: { contact: 'nearAnkle', at: [104, 220] }, planted: ['nearToe', 'nearHeel', 'farToe', 'farHeel'],
  stillKey: 'stand', keyPoseKey: 'bottom',
  keys: [
    { id: 'stand', holdMs: 450, toNextMs: 650, ease: 'in', angles: { ...LEGS_STAND, ...HOLD, spine: 0, neck: 0 } },
    { id: 'descent', holdMs: 0, toNextMs: 650, ease: 'out', angles: { ...LEGS_DOWN, ...HOLD, spine: 0, neck: -8 } },
    { id: 'bottom', holdMs: 350, toNextMs: 1100, ease: 'inOut', angles: { ...LEGS_BOTTOM, ...HOLD, spine: -4, neck: -22 } },
  ],
});

export function clipFor(exerciseId: string): CompiledClip {
  const id = exercise(exerciseId).clip;
  return id === 'goblet-squat' ? gobletSquat : exerciseClips[id];
}

/* ---------------- workouts ---------------- */

export type PlannedMove = { exercise: string; sets: SetTarget[] };
export type Workout = { id: string; title: string; minutes: number; why: string; moves: PlannedMove[] };

const s = (reps: number, kg = 0): SetTarget => ({ reps, kg });

export const TODAY_WORKOUT: Workout = {
  id: 'full-body', title: 'Full-body strength', minutes: 35, why: 'A bit of everything, legs first.',
  moves: [
    { exercise: 'goblet-squat', sets: [s(10, 10), s(10, 12), s(8, 14)] },
    { exercise: 'floor-press', sets: [s(10, 8), s(10, 8), s(8, 9)] },
    { exercise: 'one-arm-row', sets: [s(12, 10), s(12, 10), s(10, 12)] },
    { exercise: 'romanian-deadlift', sets: [s(10, 14)] },
    { exercise: 'calf-raise', sets: [s(12)] },
  ],
};
const LEGS_AND_BALANCE: Workout = {
  id: 'legs-balance', title: 'Legs and balance', minutes: 28, why: 'Steady legs for stairs and long walks.',
  moves: [
    { exercise: 'split-squat', sets: [s(8), s(8), s(6)] },
    { exercise: 'glute-bridge', sets: [s(12), s(12)] },
    { exercise: 'calf-raise', sets: [s(12), s(15)] },
    { exercise: 'dead-bug', sets: [s(8), s(8)] },
  ],
};
const PUSH_AND_PULL: Workout = {
  id: 'push-pull', title: 'Push and pull', minutes: 32, why: 'Upper body, easy on the knees.',
  moves: [
    { exercise: 'overhead-press', sets: [s(8, 6), s(8, 6), s(6, 7)] },
    { exercise: 'one-arm-row', sets: [s(12, 10), s(10, 12)] },
    { exercise: 'push-up', sets: [s(8), s(6)] },
    { exercise: 'bicep-curl', sets: [s(10, 6), s(10, 6)] },
  ],
};

export type DayKind = 'done' | 'snack' | 'today' | 'rest' | 'planned';
export type Day = { id: string; label: string; letter: string; date: number; long: string; kind: DayKind; note: string; workout: Workout | null };
/** This week, Monday first. Today is Wednesday. */
export const WEEK: readonly Day[] = [
  { id: 'mon', label: 'Mon', letter: 'M', date: 5, long: 'Monday, Oct 5', kind: 'done', note: 'Push and pull, 31 minutes.', workout: PUSH_AND_PULL },
  { id: 'tue', label: 'Tue', letter: 'T', date: 6, long: 'Tuesday, Oct 6', kind: 'snack', note: 'A 6-minute exercise snack.', workout: null },
  { id: 'wed', label: 'Wed', letter: 'W', date: 7, long: 'Wednesday, Oct 7', kind: 'today', note: 'Full-body strength today.', workout: TODAY_WORKOUT },
  { id: 'thu', label: 'Thu', letter: 'T', date: 8, long: 'Thursday, Oct 8', kind: 'rest', note: 'Rest day. A walk would be lovely.', workout: null },
  { id: 'fri', label: 'Fri', letter: 'F', date: 9, long: 'Friday, Oct 9', kind: 'planned', note: 'Legs and balance, 28 minutes.', workout: LEGS_AND_BALANCE },
  { id: 'sat', label: 'Sat', letter: 'S', date: 10, long: 'Saturday, Oct 10', kind: 'rest', note: 'Free day. Try a snack if you feel like it.', workout: null },
  { id: 'sun', label: 'Sun', letter: 'S', date: 11, long: 'Sunday, Oct 11', kind: 'rest', note: 'Rest day. See you Monday.', workout: null },
];
export const TODAY_ID = 'wed';
export const UPCOMING: readonly { when: string; day: string; workout: Workout }[] = [
  { when: 'Friday', day: 'Oct 9', workout: LEGS_AND_BALANCE },
  { when: 'Monday', day: 'Oct 12', workout: PUSH_AND_PULL },
  { when: 'Wednesday', day: 'Oct 14', workout: TODAY_WORKOUT },
];

/** A group is shown by its totals only; nobody's name or numbers are shown. */
export const GROUP = { name: 'Morning Movers', people: 8, movedToday: 5, done: 14, goal: 20, line: 'workouts together this week' } as const;

/* ---------------- history ---------------- */

export type MoveRecord = { exercise: string; sets: SetTarget[] };
export type Entry = {
  id: string; kind: 'workout' | 'snack'; title: string; date: string; day: string; month: string; minutes: number; moves: MoveRecord[]; partial?: boolean;
};

export const setWeight = (exerciseId: string, set: SetTarget) => set.reps * set.kg * (exercise(exerciseId).each ? 2 : 1);
export const movesWeight = (moves: readonly MoveRecord[], area: Area | 'all' = 'all') => moves
  .filter((move) => area === 'all' || exercise(move.exercise).area === area)
  .reduce((sum, move) => sum + move.sets.reduce((inner, set) => inner + setWeight(move.exercise, set), 0), 0);
export const countSets = (moves: readonly { sets: readonly unknown[] }[]) => moves.reduce((sum, move) => sum + move.sets.length, 0);

const DAY_MS = 86_400_000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const TODAY_DATE = '2026-10-07';
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY_MS);
export const addDays = (iso: string, days: number) => new Date(utc(iso) + days * DAY_MS).toISOString().slice(0, 10);
export const monthName = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
export const shortDate = (iso: string) => `${monthName(iso).slice(0, 3)} ${Number(iso.slice(8, 10))}`;
export const dayLabel = (iso: string) => `${DAYS[new Date(utc(iso)).getUTCDay()]}, ${shortDate(iso)}`;

const SNACKS: readonly [string, number, string][] = [
  ['Kitchen squats', 6, 'bodyweight-squat'], ['Wall push-ups', 5, 'wall-push-up'], ['Stretch and bridge', 8, 'glute-bridge'], ['Calf raises', 4, 'calf-raise'],
];
const ROTATION = [TODAY_WORKOUT, LEGS_AND_BALANCE, PUSH_AND_PULL];
/** The first workout of this fictional record. */
const FIRST_DAY = '2026-03-02';

/** Mon, Wed and Fri workouts since March with some weeks missed, snacks in between, and weights that slowly climb. */
function buildHistory(): Entry[] {
  const entries: Entry[] = [];
  const total = daysBetween(FIRST_DAY, TODAY_DATE);
  let turn = 1;
  for (let day = 0; day < total; day += 1) {
    const date = addDays(FIRST_DAY, day);
    const weekday = new Date(utc(date)).getUTCDay();
    const week = Math.floor(day / 7);
    const wobble = (day * 7 + week * 5) % 11;
    const base = { date, day: dayLabel(date), month: `${monthName(date)} ${date.slice(0, 4)}` };
    if ((weekday === 1 || weekday === 3 || weekday === 5) && (wobble !== 4 && !(week % 9 === 5 && weekday !== 1))) {
      // The last workout is Monday's "Push and pull", as the week strip says.
      const workout = total - day < 7 ? PUSH_AND_PULL : ROTATION[turn % ROTATION.length];
      turn += 1;
      const growth = 0.55 + 0.45 * (day / total);
      const moves = workout.moves.map((move) => ({
        exercise: move.exercise,
        sets: move.sets.map((set) => ({ reps: set.reps, kg: set.kg ? Math.max(2, Math.round(set.kg * growth * 2) / 2) : 0 })),
      }));
      entries.push({ id: `w-${date}`, kind: 'workout', title: workout.title, minutes: total - day < 7 ? 31 : workout.minutes - 3 + (wobble % 6), moves, ...base });
    } else if ((weekday === 2 && wobble % 2 === 0) || (weekday === 6 && wobble % 3 === 0) || date === addDays(TODAY_DATE, -1)) {
      const [title, minutes, id] = SNACKS[date === addDays(TODAY_DATE, -1) ? 0 : (day + week) % SNACKS.length];
      entries.push({ id: `s-${date}`, kind: 'snack', title, minutes, moves: [{ exercise: id, sets: [{ reps: exercise(id).start.reps, kg: 0 }, { reps: exercise(id).start.reps, kg: 0 }] }], ...base });
    }
  }
  return entries.reverse();
}
/** Newest first. */
export const PAST: readonly Entry[] = buildHistory();

/* ---------------- words ---------------- */

/** 1436 becomes "1,436", without asking the device for a locale. */
export const grouped = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const kgText = (kg: number, each = false) => (kg === 0 ? 'bodyweight' : `${kg} kg${each ? ' each' : ''}`);
export const setText = (exerciseId: string, set: SetTarget) => `${set.reps} reps, ${kgText(set.kg, exercise(exerciseId).each)}`;
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
/** "3 sets of 8 to 10", or "1 set of 12". */
export function setsText(sets: readonly SetTarget[]): string {
  const reps = sets.map((set) => set.reps);
  const low = Math.min(...reps);
  const high = Math.max(...reps);
  return sets.length ? `${plural(sets.length, 'set')} of ${low === high ? low : `${low} to ${high}`}` : 'No sets';
}
export function weightText(move: PlannedMove): string {
  const kg = move.sets.map((set) => set.kg);
  const low = Math.min(...kg);
  const high = Math.max(...kg);
  if (!high) return 'bodyweight';
  return `${low === high ? low : `${low} to ${high}`} kg${exercise(move.exercise).each ? ' each' : ''}`;
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
