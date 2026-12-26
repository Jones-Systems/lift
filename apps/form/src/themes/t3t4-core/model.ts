// Demo app behind the T3 and T4 theme previews: plan, workout session, history, group and coach. Fictional, local and
// pure: no account, network, storage or React. The two themes share this logic and nothing visual.
import type { FigureMovement } from '../../features/shared/figure/clip';

export type Area = 'legs' | 'push' | 'pull' | 'core';
export const AREAS: readonly Area[] = ['legs', 'push', 'pull', 'core'];
export const AREA_LABEL: Record<Area, string> = { legs: 'Legs', push: 'Push', pull: 'Pull', core: 'Core' };

export type Exercise = {
  id: string; name: string; short: string; movement: FigureMovement; area: Area;
  /** Default load. `kg: 0` is bodyweight; `each` means a weight in each hand; `timed` counts seconds instead of reps. */
  kg: number; each?: boolean; timed?: boolean; reps: number;
  /** One short line shown while logging, then the numbered how-to. */
  cue: string; steps: readonly [string, string, string]; swaps: readonly string[];
};

export const EXERCISES: readonly Exercise[] = [
  { id: 'goblet-squat', name: 'Goblet squat', short: 'Squat', movement: 'squat', area: 'legs', kg: 12, reps: 10, cue: 'Sit down between your feet, then stand tall.',
    steps: ['Hold one weight close to your chest.', 'Sit down between your feet, chest up.', 'Press the floor away and stand tall.'], swaps: ['chair-squat', 'split-squat', 'glute-bridge'] },
  { id: 'floor-press', name: 'Dumbbell floor press', short: 'Press', movement: 'press', area: 'push', kg: 8, each: true, reps: 10, cue: 'Lower slowly until your elbows touch the floor.',
    steps: ['Lie back with your knees bent.', 'Lower slowly until your elbows touch the floor.', 'Press up until your arms are straight.'], swaps: ['wall-push-up', 'push-up', 'overhead-press'] },
  { id: 'one-arm-row', name: 'One-arm row', short: 'Row', movement: 'row', area: 'pull', kg: 10, reps: 12, cue: 'Pull your elbow back toward your hip.',
    steps: ['Lean forward, one hand on your front knee.', 'Pull your elbow back toward your hip.', 'Lower the weight slowly.'], swaps: ['bicep-curl', 'romanian-deadlift', 'dead-bug'] },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', short: 'Hinge', movement: 'hinge', area: 'legs', kg: 14, each: true, reps: 10, cue: 'Send your hips back and keep your back long.',
    steps: ['Stand tall with a weight in each hand.', 'Send your hips back, back long and flat.', 'Squeeze your seat to come back up.'], swaps: ['glute-bridge', 'goblet-squat', 'one-arm-row'] },
  { id: 'calf-raise', name: 'Standing calf raise', short: 'Calves', movement: 'calf', area: 'legs', kg: 0, reps: 12, cue: 'Rise up, pause, and lower gently.',
    steps: ['Stand tall, near a wall if you like.', 'Rise onto your toes and pause.', 'Lower your heels gently.'], swaps: ['chair-squat', 'glute-bridge', 'split-squat'] },
  { id: 'chair-squat', name: 'Chair squat', short: 'Chair squat', movement: 'squat', area: 'legs', kg: 0, reps: 10, cue: 'Touch the chair lightly, then stand up.',
    steps: ['Stand in front of a sturdy chair.', 'Sit back until you touch it lightly.', 'Stand up without rocking.'], swaps: ['goblet-squat', 'split-squat', 'glute-bridge'] },
  { id: 'split-squat', name: 'Split squat', short: 'Split squat', movement: 'split', area: 'legs', kg: 6, each: true, reps: 8, cue: 'Drop straight down and keep your front heel heavy.',
    steps: ['Take a long step and stay there.', 'Drop your back knee toward the floor.', 'Push through your front heel to rise.'], swaps: ['chair-squat', 'goblet-squat', 'glute-bridge'] },
  { id: 'glute-bridge', name: 'Glute bridge', short: 'Bridge', movement: 'bridge', area: 'legs', kg: 0, reps: 12, cue: 'Lift your hips until your body makes a line.',
    steps: ['Lie back, feet flat, knees bent.', 'Lift your hips until your body makes a line.', 'Lower one inch at a time.'], swaps: ['romanian-deadlift', 'chair-squat', 'dead-bug'] },
  { id: 'push-up', name: 'Push-up', short: 'Push-up', movement: 'push', area: 'push', kg: 0, reps: 8, cue: 'Keep one long line from head to heels.',
    steps: ['Hands under your shoulders.', 'Lower as one long line.', 'Push the floor away.'], swaps: ['wall-push-up', 'floor-press', 'overhead-press'] },
  { id: 'wall-push-up', name: 'Wall push-up', short: 'Wall push', movement: 'wallpush', area: 'push', kg: 0, reps: 12, cue: 'Lean in slowly and push the wall away.',
    steps: ['Stand an arm’s length from the wall.', 'Bend your elbows and lean in slowly.', 'Push the wall away.'], swaps: ['push-up', 'floor-press', 'overhead-press'] },
  { id: 'overhead-press', name: 'Overhead press', short: 'Overhead', movement: 'overhead', area: 'push', kg: 6, each: true, reps: 8, cue: 'Reach for the ceiling, ribs down.',
    steps: ['Weights at your shoulders.', 'Press up beside your ears.', 'Lower slowly to your shoulders.'], swaps: ['floor-press', 'wall-push-up', 'push-up'] },
  { id: 'bicep-curl', name: 'Biceps curl', short: 'Curl', movement: 'curl', area: 'pull', kg: 6, each: true, reps: 10, cue: 'Keep your elbows by your sides.',
    steps: ['Stand tall, palms forward.', 'Curl up with elbows by your sides.', 'Lower all the way down.'], swaps: ['one-arm-row', 'romanian-deadlift', 'dead-bug'] },
  { id: 'dead-bug', name: 'Dead bug', short: 'Dead bug', movement: 'deadbug', area: 'core', kg: 0, reps: 8, cue: 'Keep your lower back resting on the floor.',
    steps: ['Lie back, arms and knees up.', 'Reach one arm and the other leg away.', 'Come back and switch sides.'], swaps: ['plank', 'glute-bridge', 'wall-push-up'] },
  { id: 'plank', name: 'Forearm plank', short: 'Plank', movement: 'plank', area: 'core', kg: 0, timed: true, reps: 30, cue: 'Breathe, and hold one long line.',
    steps: ['Rest on your forearms and toes.', 'Hold one long line and breathe.', 'Rest a knee down whenever you need.'], swaps: ['dead-bug', 'glute-bridge', 'wall-push-up'] },
];
const BY_ID = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));
export function exerciseOf(id: string): Exercise {
  return BY_ID.get(id) ?? EXERCISES[0];
}

export type SetPlan = { reps: number; kg: number };
export type PlanItem = { uid: string; exerciseId: string; sets: SetPlan[] };
export type Workout = { id: string; dayId: string; title: string; note: string; minutes: number; items: PlanItem[] };

const item = (uid: string, exerciseId: string, sets: [number, number][]): PlanItem => ({ uid, exerciseId, sets: sets.map(([reps, kg]) => ({ reps, kg })) });

/* ---------------- days ---------------- */

const DAY_MS = 86_400_000;
/** The demo's today: Wednesday, October 7, 2026 (the shared fixture week). */
export const TODAY = Date.UTC(2026, 9, 7);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const weekdayOf = (ms: number): string => WEEKDAYS[new Date(ms).getUTCDay()];
export const monthOf = (ms: number): string => MONTHS[new Date(ms).getUTCMonth()];
export const dateOf = (ms: number): number => new Date(ms).getUTCDate();
export const shortDate = (ms: number): string => `${weekdayOf(ms).slice(0, 3)}, ${monthOf(ms).slice(0, 3)} ${dateOf(ms)}`;

export type Day = { id: string; ms: number; weekday: string; letter: string; date: number; kind: 'done' | 'today' | 'planned' | 'rest'; past: boolean };
const dayId = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const TODAY_ID = dayId(TODAY);
const MONDAY = TODAY - 2 * DAY_MS;
const PLANNED = [0, 2, 4, 7, 9, 11];
/** Two weeks from this week's Monday. */
export const DAYS: readonly Day[] = Array.from({ length: 14 }, (_, i) => {
  const ms = MONDAY + i * DAY_MS;
  const planned = PLANNED.includes(i);
  return { id: dayId(ms), ms, weekday: weekdayOf(ms), letter: weekdayOf(ms).slice(0, 1), date: dateOf(ms), past: i < 2,
    kind: i === 2 ? 'today' : i === 0 ? 'done' : planned ? 'planned' : 'rest' };
});

export const WORKOUTS: readonly Workout[] = [
  { id: 'w-mon', dayId: DAYS[0].id, title: 'Full-body strength', note: 'Legs, push and pull', minutes: 31,
    items: [item('m1', 'goblet-squat', [[10, 10], [10, 12], [8, 12]]), item('m2', 'floor-press', [[10, 8], [10, 8], [8, 8]]), item('m3', 'one-arm-row', [[12, 10], [12, 10], [10, 10]]), item('m4', 'plank', [[30, 0], [30, 0]])] },
  { id: 'w-today', dayId: TODAY_ID, title: 'Full-body strength', note: 'Legs, push and pull', minutes: 35,
    items: [item('t1', 'goblet-squat', [[10, 10], [10, 12], [8, 14]]), item('t2', 'floor-press', [[10, 8], [10, 8], [8, 9]]), item('t3', 'one-arm-row', [[12, 10], [12, 10], [10, 12]]),
      item('t4', 'romanian-deadlift', [[10, 12], [10, 14]]), item('t5', 'calf-raise', [[12, 0], [12, 0]])] },
  { id: 'w-fri', dayId: DAYS[4].id, title: 'Push and steady legs', note: 'Press, balance and core', minutes: 28,
    items: [item('f1', 'split-squat', [[8, 6], [8, 6], [8, 6]]), item('f2', 'overhead-press', [[8, 6], [8, 6], [6, 7]]), item('f3', 'wall-push-up', [[12, 0], [12, 0]]), item('f4', 'dead-bug', [[8, 0], [8, 0]])] },
  { id: 'w-mon2', dayId: DAYS[7].id, title: 'Pull and hips', note: 'Rows, hinges and curls', minutes: 32,
    items: [item('n1', 'romanian-deadlift', [[10, 12], [10, 14], [8, 16]]), item('n2', 'one-arm-row', [[12, 10], [12, 12], [10, 12]]), item('n3', 'bicep-curl', [[10, 6], [10, 6]]), item('n4', 'glute-bridge', [[12, 0], [12, 0]])] },
  { id: 'w-wed2', dayId: DAYS[9].id, title: 'Full-body strength', note: 'Legs, push and pull', minutes: 35,
    items: [item('o1', 'goblet-squat', [[10, 12], [10, 12], [8, 14]]), item('o2', 'floor-press', [[10, 8], [10, 9], [8, 9]]), item('o3', 'one-arm-row', [[12, 10], [12, 12], [10, 12]]), item('o4', 'calf-raise', [[12, 0], [12, 0]])] },
  { id: 'w-fri2', dayId: DAYS[11].id, title: 'Gentle and long', note: 'Easy bodyweight day', minutes: 22,
    items: [item('p1', 'chair-squat', [[10, 0], [10, 0]]), item('p2', 'wall-push-up', [[12, 0], [12, 0]]), item('p3', 'glute-bridge', [[12, 0], [12, 0]]), item('p4', 'plank', [[30, 0], [30, 0]])] },
];

/* ---------------- numbers in words ---------------- */

export const grouped = (value: number): string => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
/** m:ss from whole seconds. */
export const clock = (seconds: number): string => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, Math.floor(seconds)) % 60).padStart(2, '0')}`;
/** "12 kg", "8 kg each", or "Bodyweight" when there is no weight. */
export function loadText(exercise: Exercise, kg: number): string {
  return kg <= 0 ? 'Bodyweight' : `${kg} kg${exercise.each ? ' each' : ''}`;
}
export const repsText = (exercise: Exercise, reps: number): string => (exercise.timed ? `${reps} seconds` : plural(reps, 'rep'));
/** "3 sets, 8 to 10 reps" and "10 to 14 kg" for a row's one-line summary. */
export function itemSummary(planItem: PlanItem): { sets: string; reps: string; load: string } {
  const exercise = exerciseOf(planItem.exerciseId);
  const range = (values: number[]) => { const low = Math.min(...values); const high = Math.max(...values); return low === high ? `${low}` : `${low}–${high}`; };
  const heaviest = Math.max(0, ...planItem.sets.map((set) => set.kg));
  return {
    sets: plural(planItem.sets.length, 'set'),
    reps: planItem.sets.length ? `${range(planItem.sets.map((set) => set.reps))} ${exercise.timed ? 'seconds' : 'reps'}` : '',
    load: heaviest <= 0 ? 'Bodyweight' : `${range(planItem.sets.map((set) => set.kg))} kg${exercise.each ? ' each' : ''}`,
  };
}
export const setKg = (exercise: Exercise, set: SetPlan): number => (exercise.timed ? 0 : set.reps * set.kg * (exercise.each ? 2 : 1));
export const totalSets = (workout: Workout): number => workout.items.reduce((sum, row) => sum + row.sets.length, 0);
export const totalKg = (workout: Workout): number => workout.items.reduce((sum, row) => sum + row.sets.reduce((n, set) => n + setKg(exerciseOf(row.exerciseId), set), 0), 0);

/* ---------------- history ---------------- */

export type Entry = { id: string; ms: number; kind: 'workout' | 'snack'; title: string; minutes: number; sets: number; kg: number; byArea: Record<Area, number>; exerciseIds: string[];
  /** Exactly what was done, set by set (workouts only), and the plan it came from when that is still on the calendar. */
  did?: { exerciseId: string; sets: SetPlan[] }[]; workoutId?: string };

function seeded(seed: number) {
  let value = seed;
  return () => { value = (value * 1_103_515_245 + 12_345) % 2_147_483_648; return value / 2_147_483_648; };
}
const SNACKS: readonly [string, number, string[]][] = [
  ['Counter push-ups', 5, ['wall-push-up']], ['Stair calf raises', 4, ['calf-raise']], ['Chair squats before lunch', 6, ['chair-squat']],
  ['Plank and bridge', 7, ['plank', 'glute-bridge']], ['Curls between calls', 6, ['bicep-curl']],
];
/** Fifteen months, newest first: two or three workouts most weeks, exercise snacks in between, quietly getting stronger. */
export const PAST: readonly Entry[] = (() => {
  const random = seeded(47);
  const out: Entry[] = [];
  for (let week = 0; week < 60; week += 1) {
    const monday = MONDAY - week * 7 * DAY_MS;
    const strength = 1 - week * 0.0085;
    const quiet = week > 0 && week % 9 === 7;
    const offsets = week === 0 ? [0] : quiet ? [2] : random() > 0.35 ? [4, 2, 0] : [4, 0];
    for (const offset of offsets) {
      const plan = WORKOUTS[(week * 3 + offset) % 4];
      const wobble = strength * (0.9 + random() * 0.1);
      // This Monday is exactly the plan on the calendar; older days used a little less weight.
      const did = plan.items.map((row) => ({ exerciseId: row.exerciseId, sets: row.sets.map((set) => ({ reps: set.reps, kg: week === 0 || !set.kg ? set.kg : Math.max(1, Math.round(set.kg * wobble)) })) }));
      const byArea = { legs: 0, push: 0, pull: 0, core: 0 };
      for (const row of did) { const exercise = exerciseOf(row.exerciseId); for (const set of row.sets) byArea[exercise.area] += setKg(exercise, set); }
      out.push({ id: `h${week}-${offset}`, ms: monday + offset * DAY_MS, kind: 'workout', title: plan.title, minutes: week === 0 ? plan.minutes : Math.round(plan.minutes * (0.9 + random() * 0.18)),
        sets: totalSets(plan), kg: byArea.legs + byArea.push + byArea.pull + byArea.core, byArea, exerciseIds: plan.items.map((row) => row.exerciseId), did, ...(week === 0 ? { workoutId: plan.id } : {}) });
    }
    const snackDays = week === 0 ? [1] : random() > 0.4 ? [5, 1] : [3];
    for (const offset of snackDays) {
      const [title, minutes, ids] = SNACKS[Math.floor(random() * SNACKS.length)];
      const kg = ids.includes('bicep-curl') ? 120 : 0;
      out.push({ id: `s${week}-${offset}`, ms: monday + offset * DAY_MS, kind: 'snack', title, minutes, sets: 2, kg, byArea: { legs: 0, push: 0, pull: kg, core: 0 }, exerciseIds: ids });
    }
  }
  return out.sort((a, b) => b.ms - a.ms || (a.id < b.id ? 1 : -1));
})();

/** Everything recorded on one day, workouts first: the only source for what a past day held. */
export const entriesOn = (history: readonly Entry[], ms: number): Entry[] => history.filter((entry) => entry.ms === ms).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'workout' ? -1 : 1));
/** The saved entry for a planned workout, even when it was done on another day. */
export const entryFor = (history: readonly Entry[], workoutId: string): Entry | undefined => history.find((entry) => entry.workoutId === workoutId);

/* ---------------- progress charts ---------------- */

export type Range = 'week' | 'month' | 'life';
export const RANGES: readonly { id: Range; label: string }[] = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'life', label: 'Lifetime' }];
export type Metric = 'kg' | 'minutes';
export type AreaFilter = 'all' | Area;
/** One mark on a chart. `kg` follows the area filter; `minutes` splits into planned workouts and exercise snacks. */
export type Point = { label: string; long: string; kg: number; minutes: number; workoutMinutes: number; snackMinutes: number; workouts: number; snacks: number; current: boolean; future: boolean };

export function pointsFor(entries: readonly Entry[], range: Range, area: AreaFilter = 'all'): Point[] {
  const bucket = (from: number, to: number, label: string, long: string): Point => {
    const inside = entries.filter((entry) => entry.ms >= from && entry.ms < to);
    const workouts = inside.filter((entry) => entry.kind === 'workout');
    const snacks = inside.filter((entry) => entry.kind === 'snack');
    const minutes = (list: Entry[]) => list.reduce((sum, entry) => sum + entry.minutes, 0);
    return { label, long, kg: inside.reduce((sum, entry) => sum + (area === 'all' ? entry.kg : entry.byArea[area]), 0), minutes: minutes(inside),
      workoutMinutes: minutes(workouts), snackMinutes: minutes(snacks), workouts: workouts.length, snacks: snacks.length, current: TODAY >= from && TODAY < to, future: from > TODAY };
  };
  if (range === 'week') return Array.from({ length: 7 }, (_, i) => { const ms = MONDAY + i * DAY_MS; return bucket(ms, ms + DAY_MS, weekdayOf(ms).slice(0, 3), `${weekdayOf(ms)}, ${monthOf(ms)} ${dateOf(ms)}`); });
  if (range === 'month') return Array.from({ length: 5 }, (_, i) => { const ms = MONDAY - (4 - i) * 7 * DAY_MS; return bucket(ms, ms + 7 * DAY_MS, `${monthOf(ms).slice(0, 3)} ${dateOf(ms)}`, `Week of ${monthOf(ms)} ${dateOf(ms)}`); });
  return Array.from({ length: 15 }, (_, i) => {
    const from = Date.UTC(2026, 9 - (14 - i), 1);
    return bucket(from, Date.UTC(2026, 10 - (14 - i), 1), monthOf(from).slice(0, 3), `${monthOf(from)} ${new Date(from).getUTCFullYear()}`);
  });
}
export type Totals = { kg: number; minutes: number; snackMinutes: number; workouts: number; snacks: number };
export function totalsOf(points: readonly Point[]): Totals {
  return points.reduce<Totals>((sum, p) => ({ kg: sum.kg + p.kg, minutes: sum.minutes + p.minutes, snackMinutes: sum.snackMinutes + p.snackMinutes, workouts: sum.workouts + p.workouts, snacks: sum.snacks + p.snacks }),
    { kg: 0, minutes: 0, snackMinutes: 0, workouts: 0, snacks: 0 });
}
/** History grouped for scanning: month headings, newest first. */
export function historyMonths(entries: readonly Entry[], kind: 'all' | 'workout' | 'snack' = 'all'): { key: string; title: string; kg: number; minutes: number; entries: Entry[] }[] {
  const groups = new Map<string, { key: string; title: string; kg: number; minutes: number; entries: Entry[] }>();
  for (const entry of entries) {
    if (kind !== 'all' && entry.kind !== kind) continue;
    const year = new Date(entry.ms).getUTCFullYear();
    const key = `${year}-${monthOf(entry.ms)}`;
    const group = groups.get(key) ?? { key, title: `${monthOf(entry.ms)}${year === 2026 ? '' : ` ${year}`}`, kg: 0, minutes: 0, entries: [] };
    group.entries.push(entry); group.kg += entry.kg; group.minutes += entry.minutes;
    groups.set(key, group);
  }
  return [...groups.values()];
}

/* ---------------- group ---------------- */

export type Friend = { id: string; name: string; done: number; goal: number; line: string; you?: boolean };
export const GROUP = { name: 'The Early Birds', goal: 12, friends: [
  { id: 'wren', name: 'Wren', done: 3, goal: 3, line: 'Finished the week' }, { id: 'juniper', name: 'Juniper', done: 2, goal: 3, line: 'Moved this morning' },
  { id: 'sol', name: 'Sol', done: 1, goal: 3, line: 'Resting today' },
] as readonly Friend[] };

/* ---------------- coach ---------------- */

export type ChatEntry = { id: number; who: 'coach' | 'you'; text: string };
export const COACH_OPENERS = ['I’m not feeling well', 'This isn’t working for me', 'I only have 20 minutes', 'How heavy should I go?'] as const;
export const COACH_HELLO = 'Hi! I’m here for anything: a sore knee, a short day, or just a question.';
/** `live`: a workout is running, so "stop here" makes sense; otherwise the words are about the day ahead. */
export function coachReply(text: string, live = false): string {
  const said = text.toLowerCase();
  const care = 'If you have chest pain, faintness or sharp pain, please call for medical help.';
  if (/not feeling|unwell|sick|\bill\b|dizz|pain|hurt|sore|faint/.test(said)) return live
    ? `Thank you for telling me. Let’s stop here. What you’ve done is saved. ${care} If you feel all right to go on, we can make the rest gentler.`
    : `Thank you for telling me. Rest today, or do something gentle if you feel up to it. ${care}`;
  if (/20 minutes|short|\btime\b|busy|quick/.test(said)) return 'Twenty minutes is plenty. I can trim it to the first three exercises, two sets each.';
  if (/\brest\b|day off|tired|exhausted|sleep/.test(said)) return live
    ? 'A rest is a good choice. Finish here and what you’ve done is saved. The plan will wait for you.'
    : 'A rest day is a good choice. Nothing is lost, and the plan will wait for you.';
  if (/isn.t working|not working|\bhard\b|difficult|swap|don.t like/.test(said)) return 'That’s useful to know. We can use a lighter weight, do fewer reps, or swap this one for something kinder. Which part feels off?';
  if (/heavy|heavier|lighter|weight|\bkg\b/.test(said)) return 'Pick a weight you could lift two or three more times when the set ends. If the last rep still looks smooth, go up a little next time.';
  return 'Good question. Tell me a bit more about how it feels, and we’ll find a version that suits you today.';
}

/* ---------------- state ---------------- */

export type Screen = 'today' | 'plan' | 'workout' | 'coach' | 'progress' | 'history';
export const SCREENS: readonly Screen[] = ['today', 'plan', 'workout', 'coach', 'progress', 'history'];
export type SessionPhase = 'lifting' | 'resting' | 'finished';
export type Session = {
  workoutId: string; phase: SessionPhase; item: number; set: number;
  /** Logged sets by `${uid}:${setIndex}`. */
  done: Record<string, SetPlan>;
  /** Logged sets of an exercise that was taken out, so putting it back brings them along. */
  parked?: Record<string, SetPlan>;
  startedAt: number; pausedAt: number | null; pausedMs: number;
  restEndsAt: number | null; restTotal: number; finishedAt: number | null;
  /** Changes on every logged set, so a screen can play its reaction once. */
  beat: number; lastLogged: string | null; savedId: string | null;
};
export type State = {
  screen: Screen; dayId: string; workouts: Workout[]; session: Session | null; history: Entry[]; chat: ChatEntry[]; coachFrom: Screen | null; waved: string[]; historyFocus: string | null;
  /** Plan was opened to edit (`go('plan', 'edit')`). */
  editing: boolean;
};

export const REST_SECONDS = 60;
export const setKey = (planItem: PlanItem, set: number): string => `${planItem.uid}:${set}`;
export const workoutOf = (state: State, id: string | null | undefined): Workout | undefined => state.workouts.find((workout) => workout.id === id);
export const workoutOn = (state: State, day: string): Workout | undefined => state.workouts.find((workout) => workout.dayId === day);
export const todayWorkout = (state: State): Workout => workoutOn(state, TODAY_ID) ?? state.workouts[0];
export const sessionWorkout = (state: State): Workout => workoutOf(state, state.session?.workoutId) ?? todayWorkout(state);
export const doneCount = (session: Session | null): number => (session ? Object.keys(session.done).length : 0);
export const doneSetsOf = (session: Session | null, planItem: PlanItem): boolean[] => planItem.sets.map((_, i) => !!session?.done[setKey(planItem, i)]);
export const elapsedSeconds = (session: Session, now: number): number => Math.max(0, Math.floor(((session.finishedAt ?? session.pausedAt ?? now) - session.startedAt - session.pausedMs) / 1000));
export const restLeft = (session: Session, now: number): number => (session.restEndsAt === null ? 0 : Math.max(0, Math.ceil((session.restEndsAt - (session.pausedAt ?? now)) / 1000)));
export const isSaved = (state: State): boolean => state.history.some((entry) => entry.ms === TODAY && entry.kind === 'workout');

/** The step after or before (item, set), crossing exercises; null at either end. */
export function stepFrom(workout: Workout, at: { item: number; set: number }, direction: 1 | -1): { item: number; set: number } | null {
  if (direction === 1) {
    if (at.set + 1 < workout.items[at.item].sets.length) return { item: at.item, set: at.set + 1 };
    return at.item + 1 < workout.items.length ? { item: at.item + 1, set: 0 } : null;
  }
  if (at.set > 0) return { item: at.item, set: at.set - 1 };
  return at.item > 0 ? { item: at.item - 1, set: workout.items[at.item - 1].sets.length - 1 } : null;
}
/** The next set still to do after `at`, wrapping to any skipped earlier; null when every set is logged. */
export function nextOpen(workout: Workout, done: Session['done'], at: { item: number; set: number }): { item: number; set: number } | null {
  const all = workout.items.flatMap((row, i) => row.sets.map((_, s) => ({ item: i, set: s })));
  const here = all.findIndex((step) => step.item === at.item && step.set === at.set);
  return [...all.slice(here + 1), ...all.slice(0, here + 1)].find((step) => !done[setKey(workout.items[step.item], step.set)]) ?? null;
}
/** What the session has added up to so far. */
export function sessionTotals(state: State): { sets: number; ofSets: number; kg: number; exercises: number } {
  const workout = sessionWorkout(state);
  const done = state.session?.done ?? {};
  let kg = 0; let sets = 0; let exercises = 0;
  for (const row of workout.items) {
    const logged = row.sets.map((_, i) => done[setKey(row, i)]).filter(Boolean);
    if (logged.length) exercises += 1;
    sets += logged.length;
    for (const set of logged) kg += setKg(exerciseOf(row.exerciseId), set);
  }
  return { sets, ofSets: totalSets(workout), kg, exercises };
}

/** The heaviest set the last time this exercise was done, before the workout now running. */
export function lastTimeOf(state: State, exerciseId: string): { reps: number; kg: number; ms: number } | null {
  for (const entry of state.history) {
    if (entry.id === state.session?.savedId) continue;
    const sets = entry.did?.find((row) => row.exerciseId === exerciseId)?.sets;
    if (sets?.length) { const top = sets.reduce((best, set) => (set.kg > best.kg || (set.kg === best.kg && set.reps > best.reps) ? set : best)); return { reps: top.reps, kg: top.kg, ms: entry.ms }; }
  }
  return null;
}

export type Action =
  | { type: 'open'; screen: Screen; focus?: string }
  | { type: 'day'; id: string }
  | { type: 'start'; workoutId: string; now: number }
  | { type: 'log'; now: number }
  | { type: 'unlog'; key: string }
  /** Looks at any set. A rest that is running keeps its clock (`restEndsAt`), so stepping back never costs it. */
  | { type: 'goto'; item: number; set: number }
  | { type: 'edit-set'; workoutId: string; uid: string; set: number; reps?: number; kg?: number }
  | { type: 'add-set'; workoutId: string; uid: string }
  | { type: 'remove-set'; workoutId: string; uid: string }
  | { type: 'swap'; workoutId: string; uid: string; to: string }
  | { type: 'move-item'; workoutId: string; uid: string; direction: 1 | -1 }
  | { type: 'remove-item'; workoutId: string; uid: string }
  /** Puts a removed exercise back where it was. */
  | { type: 'restore-item'; workoutId: string; item: PlanItem; index: number }
  | { type: 'add-item'; workoutId: string; exerciseId: string }
  /** A shorter day: the first three exercises, two sets each. Exercises already started keep everything. */
  | { type: 'shorten'; workoutId: string }
  | { type: 'rest-more'; seconds: number }
  | { type: 'rest-end' }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | { type: 'finish'; now: number }
  | { type: 'leave' }
  | { type: 'ask'; text: string; from?: Screen }
  | { type: 'wave'; id: string };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
let serial = 0;
/** About two and a half minutes for a set and its rest, so the time follows every edit. Rounded so that undoing an edit gives the same time back. */
const MINUTES_PER_SET = 2.5;
function editWorkout(state: State, id: string, change: (workout: Workout) => Workout): State {
  return { ...state, workouts: state.workouts.map((workout) => {
    if (workout.id !== id) return workout;
    const next = change(workout);
    const more = totalSets(next) - totalSets(workout);
    return more && next.minutes === workout.minutes ? { ...next, minutes: Math.max(3, (more > 0 ? Math.floor : Math.ceil)(workout.minutes + more * MINUTES_PER_SET)) } : next;
  }) };
}
const editItem = (state: State, id: string, uid: string, change: (row: PlanItem) => PlanItem): State => editWorkout(state, id, (workout) => ({ ...workout, items: workout.items.map((row) => (row.uid === uid ? change(row) : row)) }));

/** Keeps a live session pointing at a real set after its workout is edited, and forgets sets that no longer exist. */
function settle(state: State): State {
  const { session } = state;
  if (!session || session.phase === 'finished') return state;
  const workout = sessionWorkout(state);
  if (!workout.items.length) return { ...state, session: null };
  const keys = new Set(workout.items.flatMap((row) => row.sets.map((_, i) => setKey(row, i))));
  const at = clamp(session.item, 0, workout.items.length - 1);
  const lost = Object.entries(session.done).filter(([key]) => !keys.has(key));
  return { ...state, session: { ...session, item: at, set: clamp(session.set, 0, workout.items[at].sets.length - 1), done: Object.fromEntries(Object.entries(session.done).filter(([key]) => keys.has(key))), ...(lost.length ? { parked: { ...session.parked, ...Object.fromEntries(lost) } } : {}) } };
}

export function reducer(state: State, action: Action): State {
  const { session } = state;
  switch (action.type) {
    case 'open': return { ...state, screen: action.screen, historyFocus: action.screen === 'history' ? action.focus ?? null : null, editing: action.screen === 'plan' && action.focus === 'edit' };
    case 'day': return { ...state, dayId: action.id };
    case 'start': {
      if (session && session.phase !== 'finished') return { ...state, screen: 'workout' };
      return { ...state, screen: 'workout', session: { workoutId: action.workoutId, phase: 'lifting', item: 0, set: 0, done: {}, startedAt: action.now, pausedAt: null, pausedMs: 0, restEndsAt: null, restTotal: REST_SECONDS, finishedAt: null, beat: 0, lastLogged: null, savedId: null } };
    }
    case 'log': {
      if (!session || session.phase !== 'lifting' || session.pausedAt !== null) return state;
      const workout = sessionWorkout(state);
      const row = workout.items[session.item];
      const key = setKey(row, session.set);
      const done = { ...session.done, [key]: { ...row.sets[session.set] } };
      const next = nextOpen(workout, done, session);
      return { ...state, session: { ...session, done, beat: session.beat + 1, lastLogged: key, phase: next ? 'resting' : 'lifting', restEndsAt: next ? action.now + REST_SECONDS * 1000 : null, restTotal: REST_SECONDS, ...(next ?? {}) } };
    }
    case 'unlog': {
      if (!session || !session.done[action.key]) return state;
      const { [action.key]: _gone, ...done } = session.done;
      return { ...state, session: { ...session, done } };
    }
    case 'goto': return session && session.phase !== 'finished' ? settle({ ...state, session: { ...session, item: action.item, set: action.set, phase: 'lifting' } }) : state;
    case 'edit-set': return editItem(state, action.workoutId, action.uid, (row) => ({ ...row, sets: row.sets.map((set, i) => (i === action.set
      ? { reps: clamp(action.reps ?? set.reps, 1, exerciseOf(row.exerciseId).timed ? 600 : 99), kg: clamp(Math.round((action.kg ?? set.kg) * 2) / 2, 0, 200) } : set)) }));
    case 'add-set': return editItem(state, action.workoutId, action.uid, (row) => (row.sets.length >= 6 ? row : { ...row, sets: [...row.sets, { ...row.sets[row.sets.length - 1] }] }));
    case 'remove-set': return settle(editItem(state, action.workoutId, action.uid, (row) => (row.sets.length <= 1 ? row : { ...row, sets: row.sets.slice(0, -1) })));
    case 'swap': {
      const to = exerciseOf(action.to);
      const uid = `${action.uid}~${serial += 1}`;
      const fresh = (count: number): PlanItem => ({ uid, exerciseId: to.id, sets: Array.from({ length: count }, () => ({ reps: to.reps, kg: to.kg })) });
      const row = workoutOf(state, action.workoutId)?.items.find((candidate) => candidate.uid === action.uid);
      const live = session && session.phase !== 'finished' && session.workoutId === action.workoutId ? session : null;
      const logged = row && live ? row.sets.flatMap((_, i) => live.done[setKey(row, i)] ?? []) : [];
      if (!row || !live || !logged.length) return settle(editItem(state, action.workoutId, action.uid, (was) => fresh(was.sets.length)));
      // Sets already logged stay with the exercise they were done with; the new one takes the sets that are left.
      const kept: PlanItem = { ...row, sets: logged.map((set) => ({ ...set })) };
      const added = fresh(Math.max(1, row.sets.length - logged.length));
      const done = Object.fromEntries([...Object.entries(live.done).filter(([key]) => !row.sets.some((_, i) => setKey(row, i) === key)), ...logged.map((set, i) => [setKey(kept, i), set] as const)]);
      const swapped = editWorkout(state, action.workoutId, (workout) => ({ ...workout, items: workout.items.flatMap((item_) => (item_.uid === row.uid ? [kept, added] : [item_])) }));
      const at = swapped.workouts.find((workout) => workout.id === action.workoutId)!.items.findIndex((item_) => item_.uid === uid);
      return settle({ ...swapped, session: { ...live, done, ...(live.item === at - 1 ? { item: at, set: 0 } : live.item >= at ? { item: live.item + 1 } : {}) } });
    }
    case 'move-item': return editWorkout(state, action.workoutId, (workout) => {
      const from = workout.items.findIndex((row) => row.uid === action.uid);
      const to = from + action.direction;
      if (from < 0 || to < 0 || to >= workout.items.length) return workout;
      const items = [...workout.items];
      [items[from], items[to]] = [items[to], items[from]];
      return { ...workout, items };
    });
    case 'remove-item': return settle(editWorkout(state, action.workoutId, (workout) => (workout.items.length <= 1 ? workout : { ...workout, items: workout.items.filter((row) => row.uid !== action.uid) })));
    case 'restore-item': {
      const { item: row, index } = action;
      const put = editWorkout(state, action.workoutId, (workout) => (workout.items.some((one) => one.uid === row.uid) ? workout : { ...workout, items: [...workout.items.slice(0, index), row, ...workout.items.slice(index)] }));
      if (!session || session.phase === 'finished' || session.workoutId !== action.workoutId || put === state) return put;
      const back = Object.fromEntries(row.sets.flatMap((_, i) => { const key = setKey(row, i); const set = session.parked?.[key]; return set ? [[key, set] as const] : []; }));
      return { ...put, session: { ...session, done: { ...session.done, ...back }, item: session.item >= index ? session.item + 1 : session.item } };
    }
    case 'add-item': { const added = exerciseOf(action.exerciseId); return editWorkout(state, action.workoutId, (workout) => ({ ...workout, items: [...workout.items, { uid: `x${serial += 1}`, exerciseId: added.id, sets: [0, 1].map(() => ({ reps: added.reps, kg: added.kg })) }] })); }
    case 'shorten': {
      const live = session && session.phase !== 'finished' && session.workoutId === action.workoutId ? session : null;
      const begun = (row: PlanItem) => !!live && row.sets.some((_, i) => live.done[setKey(row, i)]);
      const short = editWorkout(state, action.workoutId, (workout) => {
        const items = workout.items.filter((row, i) => i < 3 || begun(row)).map((row) => (begun(row) ? row : { ...row, sets: row.sets.slice(0, 2) }));
        return { ...workout, items, minutes: Math.min(workout.minutes, 20) };
      });
      return settle(short);
    }
    case 'rest-more': return session?.restEndsAt ? { ...state, session: { ...session, restEndsAt: session.restEndsAt + action.seconds * 1000, restTotal: session.restTotal + action.seconds } } : state;
    case 'rest-end': return session?.phase === 'resting' ? { ...state, session: { ...session, phase: 'lifting', restEndsAt: null } } : state;
    case 'pause': return session && session.pausedAt === null && session.phase !== 'finished' ? { ...state, session: { ...session, pausedAt: action.now } } : state;
    case 'resume': {
      if (!session || session.pausedAt === null) return state;
      const gap = action.now - session.pausedAt;
      return { ...state, session: { ...session, pausedAt: null, pausedMs: session.pausedMs + gap, restEndsAt: session.restEndsAt === null ? null : session.restEndsAt + gap } };
    }
    case 'finish': {
      if (!session || session.phase === 'finished' || doneCount(session) === 0) return state;
      const workout = sessionWorkout(state);
      const byArea = { legs: 0, push: 0, pull: 0, core: 0 };
      const did: NonNullable<Entry['did']> = [];
      for (const row of workout.items) {
        const exercise = exerciseOf(row.exerciseId);
        const sets = row.sets.flatMap((_, i) => session.done[setKey(row, i)] ?? []);
        for (const set of sets) byArea[exercise.area] += setKg(exercise, set);
        if (sets.length) did.push({ exerciseId: exercise.id, sets });
      }
      const ended = { ...session, pausedAt: null, pausedMs: session.pausedMs + (session.pausedAt === null ? 0 : action.now - session.pausedAt), phase: 'finished' as const, finishedAt: action.now, restEndsAt: null };
      const id = `new-${state.history.length}`;
      const entry: Entry = { id, ms: TODAY, kind: 'workout', title: workout.title, minutes: Math.max(1, Math.round(elapsedSeconds(ended, action.now) / 60)), sets: doneCount(session), kg: byArea.legs + byArea.push + byArea.pull + byArea.core, byArea, exerciseIds: [...new Set(did.map((row) => row.exerciseId))], did, workoutId: workout.id };
      return { ...state, screen: 'workout', history: [entry, ...state.history], session: { ...ended, savedId: id } };
    }
    case 'leave': return { ...state, session: null };
    case 'ask': {
      const text = action.text.trim();
      if (!text) return state;
      return { ...state, coachFrom: action.from ?? state.coachFrom, chat: [...state.chat, { id: state.chat.length, who: 'you', text }, { id: state.chat.length + 1, who: 'coach', text: coachReply(text, !!session && session.phase !== 'finished') }] };
    }
    case 'wave': return state.waved.includes(action.id) ? state : { ...state, waved: [...state.waved, action.id] };
    default: return state;
  }
}

/**
 * Opening states a link can ask for with `&state=`. Workout: `ready` (default: nothing has started), `live` (first set),
 * `middle` (exercise 2), `rest`, `paused`, `finish`. Any other screen: `live` keeps a workout running behind it.
 * Progress: `history`.
 */
export function openingState(screen: Screen, wanted: string | undefined, now: number): State {
  let state: State = { screen: wanted === 'history' ? 'history' : screen, dayId: TODAY_ID, workouts: WORKOUTS.map((workout) => ({ ...workout, items: workout.items.map((row) => ({ ...row, sets: row.sets.map((set) => ({ ...set })) })) })),
    session: null, history: [...PAST], chat: [], coachFrom: null, waved: [], historyFocus: null, editing: false };
  if (!wanted || !['live', 'middle', 'rest', 'paused', 'finish'].includes(wanted)) return state;
  const logs = { live: screen === 'workout' ? 0 : 4, middle: 4, rest: 4, paused: 4, finish: 13 }[wanted as 'live'];
  const began = now - { live: screen === 'workout' ? 0 : 754_000, middle: 754_000, rest: 754_000, paused: 754_000, finish: 34 * 60_000 }[wanted as 'live'];
  state = reducer(state, { type: 'start', workoutId: 'w-today', now: began });
  for (let i = 0; i < logs; i += 1) {
    state = reducer(state, { type: 'log', now });
    if (i < logs - 1 || wanted !== 'rest') state = reducer(state, { type: 'rest-end' });
  }
  if (wanted === 'paused') state = reducer(state, { type: 'pause', now });
  if (wanted === 'finish') state = reducer(state, { type: 'finish', now });
  return { ...state, screen };
}
