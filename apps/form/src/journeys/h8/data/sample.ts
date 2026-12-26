/**
 * One made-up person, shown the same way in both versions. Nothing here belongs to
 * anyone. The day is fixed so a direct address always opens the same page.
 */
export const today = '2026-11-12';
export type MoveId = 'goblet-squat' | 'romanian-deadlift' | 'push-up' | 'bent-over-row' | 'overhead-press' | 'split-squat' | 'calf-raise' | 'sit-to-stand';
export type Move = {
  id: MoveId; name: string; focus: string; equipment: string; bodyweight?: boolean;
  /** How the load is said: "35 lb", "Two 30 lb", "Bodyweight". */
  pair?: boolean; cue: string; cues: string[]; steps: string[]; muscles: string[]; why: string; swaps: MoveId[];
};
export type PlannedSet = { reps: number; load: number };
export type PlannedMove = { move: MoveId; sets: PlannedSet[]; rest: number };
export type Workout = { id: string; name: string; note: string; minutes: number; moves: PlannedMove[] };
export type Entry = {
  id: string; date: string; kind: 'workout' | 'snack'; name: string; minutes: number;
  /** Total weight lifted, in pounds. Bodyweight work counts repetitions, not pounds. */
  weight: number; reps: number; workout?: string; sets?: Partial<Record<MoveId, PlannedSet[]>>; feeling?: string;
};

export const moves: Record<MoveId, Move> = {
  'goblet-squat': { id: 'goblet-squat', name: 'Goblet squat', focus: 'Legs and hips', equipment: 'One dumbbell',
    cue: 'Sit back as if you are finding a chair.', cues: ['Sit back as if you are finding a chair.', 'Keep your whole foot on the floor.', 'Hold the weight close to your chest.'],
    steps: ['Stand with your feet a little wider than your hips. Hold one dumbbell upright against your chest.', 'Bend your knees and hips together and lower as far as feels good.', 'Press the floor away and stand tall.'],
    muscles: ['Thighs', 'Glutes', 'Trunk'], why: 'It strengthens the same action as standing up from a low seat, with the weight in front to help you balance.', swaps: ['sit-to-stand', 'split-squat'] },
  'romanian-deadlift': { id: 'romanian-deadlift', name: 'Romanian deadlift', focus: 'Hips and hamstrings', equipment: 'Two dumbbells', pair: true,
    cue: 'Reach your hips back and keep the weights close.', cues: ['Reach your hips back and keep the weights close.', 'Keep a soft bend in your knees.', 'Stop when your hamstrings feel snug.'],
    steps: ['Stand tall with a dumbbell in each hand, close to your thighs.', 'Send your hips straight back. The weights slide down your legs.', 'When your hamstrings feel snug, bring your hips forward and stand.'],
    muscles: ['Hamstrings', 'Glutes', 'Back'], why: 'It trains the hinge you use to lift a heavy box from the floor without rounding your back.', swaps: ['split-squat', 'goblet-squat'] },
  'push-up': { id: 'push-up', name: 'Push-up', focus: 'Chest and arms', equipment: 'None', bodyweight: true,
    cue: 'Move as one long piece, from head to heels.', cues: ['Move as one long piece, from head to heels.', 'Press the floor away.', 'Let your elbows point back a little.'],
    steps: ['Place your hands just wider than your shoulders and step your feet back.', 'Bend your elbows and lower your chest toward the floor.', 'Press through both palms to return.'],
    muscles: ['Chest', 'Arms', 'Trunk'], why: 'One movement for the chest, arms and trunk, with nothing to set up.', swaps: ['overhead-press'] },
  'bent-over-row': { id: 'bent-over-row', name: 'Bent-over row', focus: 'Back and arms', equipment: 'Two dumbbells', pair: true,
    cue: 'Draw your elbows toward your back pockets.', cues: ['Draw your elbows toward your back pockets.', 'Hold your back long and still.', 'Lower the weights slowly.'],
    steps: ['Hinge forward with soft knees and let the weights hang under your shoulders.', 'Draw your elbows back until the weights reach your ribs.', 'Lower slowly, keeping your back still.'],
    muscles: ['Back', 'Arms'], why: 'It balances all the pressing, and helps you hold an easy upright posture.', swaps: ['romanian-deadlift'] },
  'overhead-press': { id: 'overhead-press', name: 'Overhead press', focus: 'Shoulders and arms', equipment: 'Two dumbbells', pair: true,
    cue: 'Press straight up, and finish with your arms by your ears.', cues: ['Press straight up, and finish with your arms by your ears.', 'Keep your ribs down.', 'Lower to your shoulders with care.'],
    steps: ['Stand tall with the weights at your shoulders.', 'Press them overhead until your arms are straight.', 'Lower them to your shoulders with care.'],
    muscles: ['Shoulders', 'Arms'], why: 'Reaching a high shelf with something heavy in your hands is this movement exactly.', swaps: ['push-up'] },
  'split-squat': { id: 'split-squat', name: 'Split squat', focus: 'Legs and balance', equipment: 'None', bodyweight: true,
    cue: 'Sink straight down between your feet.', cues: ['Sink straight down between your feet.', 'Keep your front heel down.', 'Hold a wall if you would like to.'],
    steps: ['Step one foot forward and lift your back heel.', 'Bend both knees and lower straight down.', 'Press through your front foot to rise. Change sides halfway.'],
    muscles: ['Thighs', 'Glutes'], why: 'It builds each leg on its own and gives your balance something to do.', swaps: ['goblet-squat', 'sit-to-stand'] },
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', focus: 'Lower legs', equipment: 'None', bodyweight: true,
    cue: 'Rise straight up, and pause at the top.', cues: ['Rise straight up, and pause at the top.', 'Lower slowly.', 'Rest a hand on the wall for balance.'],
    steps: ['Stand tall with your feet parallel.', 'Lift both heels as high as is comfortable.', 'Pause, then lower slowly.'],
    muscles: ['Calves'], why: 'Strong calves make hills and stairs easier.', swaps: ['split-squat'] },
  'sit-to-stand': { id: 'sit-to-stand', name: 'Sit to stand', focus: 'Legs and hips', equipment: 'A chair', bodyweight: true,
    cue: 'Lean forward, then stand in one smooth movement.', cues: ['Lean forward, then stand in one smooth movement.', 'Lower slowly to the seat.'],
    steps: ['Sit near the front of a sturdy chair with your feet under your knees.', 'Lean forward and stand up.', 'Sit down slowly, without dropping.'],
    muscles: ['Thighs', 'Glutes'], why: 'A strong pair of legs, anywhere there is a chair.', swaps: ['goblet-squat'] },
};
const sets = (...list: [number, number][]): PlannedSet[] => list.map(([reps, load]) => ({ reps, load }));
export const workouts: Record<string, Workout> = {
  full: { id: 'full', name: 'Full body', note: 'Five movements for the whole of you.', minutes: 35, moves: [
    { move: 'goblet-squat', rest: 75, sets: sets([10, 35], [10, 35], [8, 40]) },
    { move: 'romanian-deadlift', rest: 90, sets: sets([10, 60], [10, 60], [8, 70]) },
    { move: 'push-up', rest: 60, sets: sets([10, 0], [8, 0], [8, 0]) },
    { move: 'bent-over-row', rest: 75, sets: sets([10, 50], [10, 50], [10, 50]) },
    { move: 'overhead-press', rest: 75, sets: sets([8, 30], [8, 30]) },
  ] },
  legs: { id: 'legs', name: 'Legs and balance', note: 'Steady work from the ground up.', minutes: 30, moves: [
    { move: 'split-squat', rest: 75, sets: sets([8, 0], [8, 0], [8, 0]) },
    { move: 'goblet-squat', rest: 75, sets: sets([10, 35], [10, 35], [10, 35]) },
    { move: 'romanian-deadlift', rest: 90, sets: sets([10, 60], [10, 60]) },
    { move: 'calf-raise', rest: 45, sets: sets([15, 0], [15, 0]) },
  ] },
  upper: { id: 'upper', name: 'Upper body', note: 'Pressing and pulling, evenly shared.', minutes: 30, moves: [
    { move: 'push-up', rest: 60, sets: sets([10, 0], [10, 0], [8, 0]) },
    { move: 'bent-over-row', rest: 75, sets: sets([10, 50], [10, 50], [10, 50]) },
    { move: 'overhead-press', rest: 75, sets: sets([8, 30], [8, 30], [8, 30]) },
  ] },
};
export const upcoming: { date: string; workout: string }[] = [
  { date: '2026-11-12', workout: 'full' }, { date: '2026-11-14', workout: 'legs' }, { date: '2026-11-16', workout: 'upper' },
  { date: '2026-11-19', workout: 'full' }, { date: '2026-11-21', workout: 'legs' },
];
export const group = { name: 'The Thursday group', here: 4, size: 6, workouts: 9, goal: 12, note: 'Three more workouts and the group reaches its week.' };

const at = (iso: string) => new Date(iso + 'T12:00:00');
export const iso = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const addDays = (date: string, n: number) => { const d = at(date); d.setDate(d.getDate() + n); return iso(d); };
/** Monday of that week. */
export const weekStart = (date: string) => addDays(date, -((at(date).getDay() + 6) % 7));
const say = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', options).format(at(date));
export const weekday = (date: string) => say(date, { weekday: 'long' });
export const weekdayShort = (date: string) => say(date, { weekday: 'short' });
export const dayMonth = (date: string) => say(date, { month: 'long', day: 'numeric' });
export const monthName = (date: string) => say(date, { month: 'long' });
export const monthShort = (date: string) => say(date, { month: 'short' });
export const dayNumber = (date: string) => at(date).getDate();
export const number = (n: number) => Math.round(n).toLocaleString('en-US');
/** "35 lb", "Two 30 lb dumbbells" shortened to "2 × 30 lb", or "Bodyweight". */
export function loadText(move: MoveId, load: number) {
  const m = moves[move];
  return !load ? 'Bodyweight' : m.pair ? '2 × ' + load / 2 + ' lb' : load + ' lb';
}
export const weightOf = (list: readonly PlannedSet[]) => list.reduce((sum, s) => sum + s.reps * s.load, 0);
export const plannedWeight = (w: Workout) => w.moves.reduce((sum, m) => sum + weightOf(m.sets), 0);
export const setCount = (w: Workout) => w.moves.reduce((sum, m) => sum + m.sets.length, 0);

/** A year and a bit of entries: a slow, believable climb, a holiday gap, and short snacks between. */
function makeHistory(): Entry[] {
  const list: Entry[] = [];
  const names = ['full', 'legs', 'upper'];
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = '2025-09-01';
  for (let w = 0; w < 63; w += 1) {
    const monday = addDays(start, w * 7);
    if (w === 16 || w === 17 || w === 43) continue;
    const strength = 0.52 + 0.48 * Math.min(1, w / 62) + (rand() - 0.5) * 0.05;
    const count = w === 62 ? 1 : w % 5 === 3 ? 2 : 3;
    for (let k = 0; k < count; k += 1) {
      const date = addDays(monday, w === 62 ? 0 : [0, 3, 5][k]);
      const id = names[(w + k) % 3];
      const plan = workouts[w === 62 ? 'upper' : id];
      const scaled = Object.fromEntries(plan.moves.map(m => [m.move, m.sets.map(s => ({
        reps: Math.max(5, s.reps + Math.round((rand() - 0.62) * 4)), load: s.load ? Math.max(5, Math.round(s.load * strength / 5) * 5) : 0 }))]));
      const all = Object.values(scaled).flat();
      list.push({ id: 'w' + date, date, kind: 'workout', name: plan.name, workout: plan.id, minutes: plan.minutes - 3 + Math.round(rand() * 7),
        weight: weightOf(all), reps: all.reduce((n, s) => n + s.reps, 0), sets: scaled, feeling: ['Steady', 'Strong', 'Comfortable', 'Hard work'][Math.floor(rand() * 4)] });
    }
    if (w > 6) for (let k = 0; k < (w === 62 ? 2 : 1 + Math.floor(rand() * 3)); k += 1) {
      const date = addDays(monday, w === 62 ? k + 1 : [1, 2, 4, 6][Math.floor(rand() * 4)]);
      const name = ['Calf raises at the counter', 'Ten sit-to-stands', 'Wall push-ups', 'A brisk walk'][Math.floor(rand() * 4)];
      list.push({ id: 's' + date + k, date, kind: 'snack', name, minutes: 4 + Math.floor(rand() * 7), weight: 0, reps: 10 + Math.floor(rand() * 15) });
    }
  }
  return list.filter(e => e.date < today).sort((a, b) => a.date < b.date ? 1 : -1);
}
export const history: readonly Entry[] = makeHistory();

/** Totals for charts. Buckets run oldest to newest; the last one is the current, unfinished one. */
export type Span = 'week' | 'month' | 'lifetime';
export type Kind = 'all' | 'workout' | 'snack';
export type Bucket = { key: string; label: string; long: string; weight: number; workoutMinutes: number; snackMinutes: number; count: number; current: boolean };
export function buckets(entries: readonly Entry[], span: Span, workout?: string): Bucket[] {
  const make = (key: string, label: string, long: string, inside: (e: Entry) => boolean, current: boolean): Bucket => {
    const list = entries.filter(e => inside(e) && (!workout || e.workout === workout || (e.kind === 'snack' && !workout)));
    const sum = (f: (e: Entry) => number) => list.reduce((n, e) => n + f(e), 0);
    return { key, label, long, current, weight: sum(e => e.weight), count: list.length,
      workoutMinutes: sum(e => e.kind === 'workout' ? e.minutes : 0), snackMinutes: sum(e => e.kind === 'snack' ? e.minutes : 0) };
  };
  if (span === 'week') return Array.from({ length: 8 }, (_, i) => {
    const from = addDays(weekStart(today), (i - 7) * 7), to = addDays(from, 7);
    return make(from, monthShort(from) + ' ' + dayNumber(from), 'the week of ' + dayMonth(from), e => e.date >= from && e.date < to, i === 7);
  });
  const months = (count: number) => Array.from({ length: count }, (_, i) => {
    const d = at(today); d.setDate(1); d.setMonth(d.getMonth() - (count - 1 - i));
    const first = iso(d), key = first.slice(0, 7);
    return make(key, monthShort(first), monthName(first) + (count > 12 ? ' ' + first.slice(0, 4) : ''), e => e.date.startsWith(key), i === count - 1);
  });
  return months(span === 'month' ? 6 : 15);
}
