// Fictional demo content shared by the Clear Access (T9) and Luminous Pulse (T10) theme apps. Words, workouts and
// history only: nothing here decides how either theme looks. No account, network or real person is involved.
import { compileClip, type CompiledClip } from '../../features/shared/figure/clip';
import { exerciseClips } from '../../features/shared/figure/exercises';
import squatFile from '../../features/shared/figure/exercises/squat.json';

export type Area = 'Legs' | 'Push' | 'Pull' | 'Core';
export const AREAS: readonly Area[] = ['Legs', 'Push', 'Pull', 'Core'];

export type Exercise = Readonly<{
  id: string;
  name: string;
  /** Fits a tight spot such as a rail or a chart label. */
  short: string;
  area: Area;
  clip: CompiledClip;
  /** The one thing to think about, always visible while logging. */
  cue: string;
  /** Three plain steps. */
  steps: readonly [string, string, string];
  /** Where it should be felt. */
  feel: string;
  /** `each`: the weight is per hand. `none`: always bodyweight. */
  load: 'one' | 'each' | 'none';
  /** Held for time: the `reps` number is seconds. */
  timed?: boolean;
  /** Good stand-ins, best first. */
  swaps: readonly string[];
}>;

/** The authored squat with the hands held at the chest, so a goblet squat never shows empty reaching arms. */
const gobletClip = compileClip({
  ...squatFile,
  id: 'goblet-squat',
  label: 'Goblet squat',
  lag: { neck: 0.08 },
  keys: squatFile.keys.map((key) => ({
    ...key,
    angles: { ...key.angles, shoulderNear: key.id === 'bottom' ? 58 : 34, elbowNear: key.id === 'bottom' ? 118 : 128,
      shoulderFar: key.id === 'bottom' ? 54 : 30, elbowFar: key.id === 'bottom' ? 120 : 130 },
  })),
});

const list: readonly Exercise[] = [
  { id: 'goblet-squat', name: 'Goblet squat', short: 'Squat', area: 'Legs', clip: gobletClip, load: 'one',
    cue: 'Sit down between your feet.', feel: 'Thighs and seat',
    steps: ['Hold one dumbbell close to your chest.', 'Sit down slowly, chest tall.', 'Press the floor away to stand.'],
    swaps: ['squat', 'split-squat', 'glute-bridge'] },
  { id: 'floor-press', name: 'Dumbbell floor press', short: 'Press', area: 'Push', clip: exerciseClips['floor-press'], load: 'each',
    cue: 'Lower until your elbows touch the floor.', feel: 'Chest and arms',
    steps: ['Lie back, knees bent, weights over your chest.', 'Lower with control.', 'Press up and breathe out.'],
    swaps: ['push-up', 'wall-push-up', 'overhead-press'] },
  { id: 'supported-row', name: 'One-arm dumbbell row', short: 'Row', area: 'Pull', clip: exerciseClips['supported-row'], load: 'one',
    cue: 'Pull your elbow toward your hip.', feel: 'Upper back',
    steps: ['Rest one hand on your front knee.', 'Pull your elbow back toward your hip.', 'Lower all the way, slowly.'],
    swaps: ['bicep-curl', 'dead-bug'] },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', short: 'Hinge', area: 'Legs', clip: exerciseClips['romanian-deadlift'], load: 'each',
    cue: 'Send your hips back, long spine.', feel: 'Back of your legs',
    steps: ['Stand tall, weights by your thighs.', 'Push your hips back, soft knees.', 'Squeeze your seat to stand.'],
    swaps: ['glute-bridge', 'split-squat'] },
  { id: 'calf-raise', name: 'Standing calf raise', short: 'Calves', area: 'Legs', clip: exerciseClips['calf-raise'], load: 'none',
    cue: 'Rise, pause, then lower slowly.', feel: 'Calves',
    steps: ['Stand tall near a wall.', 'Rise onto your toes and pause.', 'Lower your heels slowly.'],
    swaps: ['squat', 'glute-bridge'] },
  { id: 'overhead-press', name: 'Overhead press', short: 'Overhead', area: 'Push', clip: exerciseClips['overhead-press'], load: 'each',
    cue: 'Ribs down, press straight up.', feel: 'Shoulders',
    steps: ['Hold the weights at your shoulders.', 'Press up until your arms are long.', 'Lower to your shoulders.'],
    swaps: ['wall-push-up', 'floor-press'] },
  { id: 'push-up', name: 'Push-up', short: 'Push-up', area: 'Push', clip: exerciseClips['push-up'], load: 'none',
    cue: 'Move as one long line.', feel: 'Chest and arms',
    steps: ['Hands under your shoulders.', 'Lower your chest toward the floor.', 'Push the floor away.'],
    swaps: ['wall-push-up', 'floor-press'] },
  { id: 'wall-push-up', name: 'Wall push-up', short: 'Wall push', area: 'Push', clip: exerciseClips['wall-push-up'], load: 'none',
    cue: 'Lean in, then push away.', feel: 'Chest and arms',
    steps: ['Stand an arm’s length from a wall.', 'Bend your elbows and lean in.', 'Push back to standing.'],
    swaps: ['push-up', 'floor-press'] },
  { id: 'squat', name: 'Bodyweight squat', short: 'Squat', area: 'Legs', clip: exerciseClips.squat, load: 'none',
    cue: 'Reach forward as you sit back.', feel: 'Thighs and seat',
    steps: ['Stand with feet hip-width apart.', 'Reach forward and sit back.', 'Stand up tall.'],
    swaps: ['goblet-squat', 'split-squat'] },
  { id: 'split-squat', name: 'Split squat', short: 'Split', area: 'Legs', clip: exerciseClips['split-squat'], load: 'none',
    cue: 'Drop straight down.', feel: 'Thighs and seat',
    steps: ['Take one long step forward.', 'Lower your back knee.', 'Press through your front foot.'],
    swaps: ['squat', 'goblet-squat'] },
  { id: 'glute-bridge', name: 'Glute bridge', short: 'Bridge', area: 'Legs', clip: exerciseClips['glute-bridge'], load: 'none',
    cue: 'Lift your hips and squeeze.', feel: 'Seat and back of legs',
    steps: ['Lie back, feet flat.', 'Lift your hips to a straight line.', 'Lower slowly.'],
    swaps: ['romanian-deadlift', 'squat'] },
  { id: 'dead-bug', name: 'Dead bug', short: 'Dead bug', area: 'Core', clip: exerciseClips['dead-bug'], load: 'none',
    cue: 'Keep your back heavy on the floor.', feel: 'Deep core muscles',
    steps: ['Lie back, arms up, knees bent.', 'Reach one arm and the opposite leg away.', 'Return and switch sides.'],
    swaps: ['forearm-plank', 'glute-bridge'] },
  { id: 'forearm-plank', name: 'Forearm plank', short: 'Plank', area: 'Core', clip: exerciseClips['forearm-plank'], load: 'none', timed: true,
    cue: 'Long line, easy breath.', feel: 'Core and shoulders',
    steps: ['Rest on your forearms and toes.', 'Make one long line.', 'Keep breathing.'],
    swaps: ['dead-bug', 'wall-push-up'] },
  { id: 'bicep-curl', name: 'Biceps curl', short: 'Curl', area: 'Pull', clip: exerciseClips['bicep-curl'], load: 'each',
    cue: 'Elbows stay by your sides.', feel: 'Front of your arms',
    steps: ['Stand tall, palms forward.', 'Curl the weights up.', 'Lower slowly.'],
    swaps: ['supported-row', 'dead-bug'] },
];
export const EXERCISES: Readonly<Record<string, Exercise>> = Object.fromEntries(list.map((exercise) => [exercise.id, exercise]));
export const EXERCISE_LIST = list;

export type SetPlan = { reps: number; kg: number };
export type PlanItem = { key: string; exerciseId: string; sets: SetPlan[] };
export type Workout = { id: string; name: string; note: string; dayId: string; minutes: number; snack?: boolean; items: PlanItem[] };

const item = (key: string, exerciseId: string, ...sets: [reps: number, kg: number][]): PlanItem =>
  ({ key, exerciseId, sets: sets.map(([reps, kg]) => ({ reps, kg })) });

/** Today is Wednesday, October 7. */
export const TODAY_ID = '2026-10-07';
export type DayKind = 'done' | 'today' | 'planned' | 'rest';
export type Day = Readonly<{ id: string; letter: string; label: string; date: number; long: string; kind: DayKind; workoutId?: string; recordId?: string }>;
export const WEEK: readonly Day[] = [
  { id: '2026-10-05', letter: 'M', label: 'Mon', date: 5, long: 'Monday, October 5', kind: 'done', recordId: 'h-2026-10-05' },
  { id: '2026-10-06', letter: 'T', label: 'Tue', date: 6, long: 'Tuesday, October 6', kind: 'done', recordId: 'h-2026-10-06' },
  { id: TODAY_ID, letter: 'W', label: 'Wed', date: 7, long: 'Wednesday, October 7', kind: 'today', workoutId: 'full' },
  { id: '2026-10-08', letter: 'T', label: 'Thu', date: 8, long: 'Thursday, October 8', kind: 'rest' },
  { id: '2026-10-09', letter: 'F', label: 'Fri', date: 9, long: 'Friday, October 9', kind: 'planned', workoutId: 'pushpull' },
  { id: '2026-10-10', letter: 'S', label: 'Sat', date: 10, long: 'Saturday, October 10', kind: 'rest' },
  { id: '2026-10-11', letter: 'S', label: 'Sun', date: 11, long: 'Sunday, October 11', kind: 'planned', workoutId: 'legs' },
];

export const WORKOUTS: readonly Workout[] = [
  { id: 'full', name: 'Full-body strength', note: 'A bit of everything, at your pace.', dayId: TODAY_ID, minutes: 35, items: [
    item('a', 'goblet-squat', [10, 10], [10, 12], [8, 14]),
    item('b', 'floor-press', [10, 8], [10, 8], [8, 9]),
    item('c', 'supported-row', [12, 10], [12, 10], [10, 12]),
    item('d', 'romanian-deadlift', [10, 12], [10, 14]),
    item('e', 'calf-raise', [12, 0], [15, 0]),
  ] },
  { id: 'pushpull', name: 'Push and pull', note: 'Arms, chest and upper back.', dayId: '2026-10-09', minutes: 30, items: [
    item('a', 'overhead-press', [10, 6], [10, 6], [8, 7]),
    item('b', 'supported-row', [12, 10], [10, 12], [10, 12]),
    item('c', 'push-up', [8, 0], [8, 0]),
    item('d', 'bicep-curl', [12, 6], [10, 7]),
  ] },
  { id: 'legs', name: 'Legs and balance', note: 'Steady legs, strong middle.', dayId: '2026-10-11', minutes: 28, items: [
    item('a', 'split-squat', [8, 0], [8, 0], [8, 0]),
    item('b', 'romanian-deadlift', [10, 12], [10, 14]),
    item('c', 'glute-bridge', [12, 0], [12, 0]),
    item('d', 'forearm-plank', [20, 0], [30, 0]),
  ] },
  { id: 'full2', name: 'Full-body strength', note: 'Mostly the same moves, a touch more weight.', dayId: '2026-10-14', minutes: 35, items: [
    item('a', 'goblet-squat', [10, 12], [10, 14], [8, 14]),
    item('b', 'floor-press', [10, 8], [10, 9], [8, 9]),
    item('c', 'supported-row', [12, 10], [12, 12], [10, 12]),
    item('d', 'dead-bug', [10, 0], [10, 0]),
  ] },
  { id: 'snack-legs', name: 'Two-minute legs', note: 'Quick, and no kit needed.', dayId: TODAY_ID, minutes: 2, snack: true, items: [
    item('a', 'squat', [10, 0]), item('b', 'calf-raise', [15, 0]),
  ] },
  { id: 'snack-wall', name: 'Three-minute wall workout', note: 'Arms, shoulders and an easy squat.', dayId: TODAY_ID, minutes: 3, snack: true, items: [
    item('a', 'wall-push-up', [10, 0], [10, 0]), item('b', 'squat', [8, 0]),
  ] },
];
/** Next workouts after today, soonest first. */
export const UPCOMING: readonly { workoutId: string; when: string; day: string; date: number }[] = [
  { workoutId: 'pushpull', when: 'Friday', day: 'Fri', date: 9 },
  { workoutId: 'legs', when: 'Sunday', day: 'Sun', date: 11 },
  { workoutId: 'full2', when: 'Next Wednesday', day: 'Wed', date: 14 },
];

/** Nicknames only; nobody real. `done` counts this week's workouts, `goal` what each person set for themselves. */
export const GROUP = {
  name: 'Morning group',
  goal: 15,
  people: [
    { id: 'you', name: 'You', done: 1, goal: 4, note: '' },
    { id: 'maple', name: 'Maple', done: 3, goal: 3, note: 'Finished the week' },
    { id: 'robin', name: 'Robin', done: 1, goal: 2, note: 'Walked and lifted today' },
    { id: 'juniper', name: 'Juniper', done: 2, goal: 3, note: 'First push-up yesterday' },
    { id: 'sunny', name: 'Sunny', done: 1, goal: 3, note: 'Back after a rest' },
  ],
} as const;

/* ---------------- history ---------------- */

export type LoggedSet = { reps: number; kg: number };
export type RecordItem = { exerciseId: string; sets: LoggedSet[] };
export type HistoryRecord = { id: string; date: string; title: string; minutes: number; snack: boolean; items: RecordItem[] };

export const setKg = (exerciseId: string, set: LoggedSet): number =>
  EXERCISES[exerciseId].timed ? 0 : set.reps * set.kg * (EXERCISES[exerciseId].load === 'each' ? 2 : 1);
export const recordKg = (record: Pick<HistoryRecord, 'items'>, area?: Area | null): number =>
  record.items.reduce((sum, entry) => (area && EXERCISES[entry.exerciseId].area !== area ? sum
    : sum + entry.sets.reduce((total, set) => total + setKg(entry.exerciseId, set), 0)), 0);
export const recordSets = (record: Pick<HistoryRecord, 'items'>): number => record.items.reduce((sum, entry) => sum + entry.sets.length, 0);

const DAY_MS = 86_400_000;
export const isoDate = (time: number): string => new Date(time).toISOString().slice(0, 10);
export const parseDate = (iso: string): Date => new Date(`${iso}T12:00:00Z`);

/** Steady, believable progress since late April: three workouts most weeks, lighter early on, with a few snacks between. */
function buildHistory(): HistoryRecord[] {
  const records: HistoryRecord[] = [];
  const start = parseDate('2026-04-20').getTime();
  const end = parseDate('2026-10-06').getTime();
  let index = 0;
  for (let time = start; time <= end; time += DAY_MS) {
    const weekday = new Date(time).getUTCDay();
    const week = Math.floor((time - start) / (7 * DAY_MS));
    const id = isoDate(time);
    const lift = Math.min(1, 0.45 + week * 0.024);
    const light = (kg: number) => (kg === 0 ? 0 : Math.max(2, Math.round(kg * lift)));
    const away = week === 9 || week === 16;
    const isWorkout = (weekday === 1 || weekday === 5 || (weekday === 3 && week % 3 !== 1)) && !(away && weekday !== 1);
    if (isWorkout) {
      const plan = WORKOUTS[index % 3];
      records.push({ id: `h-${id}`, date: id, title: plan.name, minutes: plan.minutes - 4 + ((index * 5) % 8), snack: false,
        items: plan.items.map((entry) => ({ exerciseId: entry.exerciseId, sets: entry.sets.map((set) => ({ reps: set.reps, kg: light(set.kg) })) })) });
      index += 1;
    } else if ((weekday === 2 && week % 2 === 0) || (weekday === 6 && week % 3 === 0) || (weekday === 4 && week > 14)) {
      const plan = WORKOUTS[weekday === 6 ? 5 : 4];
      records.push({ id: `h-${id}`, date: id, title: plan.name, minutes: plan.minutes + (week % 3), snack: true,
        items: plan.items.map((entry) => ({ exerciseId: entry.exerciseId, sets: entry.sets.map((set) => ({ ...set })) })) });
    }
  }
  return records.reverse();
}
export const HISTORY: readonly HistoryRecord[] = buildHistory();

/* ---------------- coach ---------------- */

export type Opener = { id: string; label: string; reply: string; offer?: 'short' | 'swap' | 'gentle' | 'snack' };
export const OPENERS: readonly Opener[] = [
  { id: 'short', label: 'I only have 20 minutes', offer: 'short',
    reply: '20 minutes is plenty. Let’s keep the three big moves and save the rest for another day.' },
  { id: 'sore', label: 'My knees are a bit sore', offer: 'gentle',
    reply: 'Thanks for telling me. Try a glute bridge instead of the squat today. It’s kind to knees. If pain is sharp or new, please stop and check with a professional.' },
  { id: 'why', label: 'Why these moves?',
    reply: 'A squat, a press and a row cover your whole body. The last two give your legs a little extra. Simple, and it adds up.' },
  { id: 'tired', label: 'I’m low on energy', offer: 'snack',
    reply: 'That happens to all of us. How about two minutes for your legs? You can always stop there and feel good about it.' },
];
export const PAUSE_OPENERS: readonly Opener[] = [
  { id: 'unwell', label: 'I’m not feeling well',
    reply: 'Let’s stop there and look after you. Sit down, sip some water and breathe slowly. If you have chest pain, feel faint or short of breath, call for medical help now.' },
  { id: 'notworking', label: 'This isn’t working for me', offer: 'swap',
    reply: 'No problem at all. We can swap this move for one that suits you better, or make it lighter. Which sounds better?' },
];
export const COACH_SORE: Pick<Opener, 'reply' | 'offer'> = { offer: 'swap',
  reply: 'Thanks for telling me. Leave out anything that hurts today and keep the rest light. You can swap any move in your plan. If the pain is sharp, new or getting worse, please stop and check with a professional.' };
export const COACH_NEXT: Pick<Opener, 'reply' | 'offer'> = { offer: 'swap',
  reply: 'Friday is Push and pull, about 30 minutes. Sunday is Legs and balance, about 28. You can look through both in your plan.' };
type Reply = Pick<Opener, 'reply' | 'offer'>;
export const COACH_URGENT: Reply = {
  reply: 'Please stop and sit down now. Trouble breathing, chest pain, sudden numbness or a racing heart that won’t settle need medical help right away. Call for help now, and stay near someone if you can.' };
export const COACH_FELL: Reply = {
  reply: 'I’m sorry, that’s a shock. Please rest today. If you hit your head, feel dizzy or can’t put weight on something, get medical help now. Otherwise, check with a professional before we train again.' };
export const COACH_HARDER: Reply = { offer: 'swap',
  reply: 'Good to hear you’re ready for more. Try one or two extra reps first, then a little more weight. You can change both in your plan.' };
export const COACH_TINY: Reply = { offer: 'snack',
  reply: 'That still counts. A short exercise snack fits nicely, and it goes in your history like any workout. Two minutes for your legs?' };
export const COACH_ROOM: Reply = { offer: 'swap',
  reply: 'Then there’s time for all of today’s workout. Take as long as you like between sets.' };
export const COACH_FITS = 'Today’s workout already fits in that, so there’s nothing to cut. Take it gently.';
export const COACH_SAFE = ' Your sets so far are safe.';
export const COACH_FALLBACK = 'I hear you. This preview keeps me to a few topics, but I can shorten today, swap a move or explain the plan. If you feel unwell, please stop and check with a professional.';
export const COACH_HELLO = 'Hello, I’m your Form coach. What would help today?';
