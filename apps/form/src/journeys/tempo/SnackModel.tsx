import type { Schedule } from '../../api/domain';
import type { Movement } from '../athlete/contract';
import { guides } from '../catalog';
import { weekday } from '../dates';
import type { Draft, Entry, Gear, Move, Routine } from '../port';
import type { Snack, SnackSet } from './store';

/** What one movement is called inside a snack, and the numbers it starts from. Everything else comes from the catalog. */
type Part = { name?: string; cue: string; reps: number; steps?: string[] };
const parts = {
  'bodyweight-squat': { name: 'Chair stands', cue: 'Sit back until you touch the chair, then stand tall.', reps: 10, steps: [
    'Use a sturdy chair that won’t slide. Stand in front of it with your feet comfortably apart.',
    'Reach your arms forward, bend your knees and sit back until you touch the seat.',
    'Press through your whole foot and stand tall. Use your hands on the chair if that helps.'] },
  'wall-push-up': { name: 'Desk push-ups', cue: 'Hands on a sturdy desk, counter or wall. Move as one piece.', reps: 10, steps: [
    'Put your hands on a sturdy desk, counter or wall, a little wider than your shoulders. Walk your feet back.',
    'Bend your elbows and bring your chest toward your hands, in one line from head to heels.',
    'Press away until your arms are straight. A higher surface makes it easier.'] },
  'calf-raise': { name: 'Calf raises', cue: 'Rise straight up. Rest a hand on something steady.', reps: 12 },
  'split-squat': { name: 'Step-back lunges', cue: 'Step one foot back and sink straight down.', reps: 6, steps: [
    'Stand tall beside something steady you can hold.',
    'Step one foot back, lift that heel, and bend both knees to lower straight down.',
    'Press through your front foot and step back in. Do the same number on each side.'] },
  'push-up': { name: 'Push-ups', cue: 'Move as one piece. Knees on the floor is fine.', reps: 8 },
  'goblet-squat': { name: 'Goblet squats', cue: 'Hold the weight near your chest and sit back.', reps: 10 },
  'bicep-curl': { name: 'Biceps curls', cue: 'Keep your elbows by your sides.', reps: 10 },
  'overhead-press': { name: 'Overhead press', cue: 'Reach straight up, ribs over your hips.', reps: 8 },
  'supported-row': { name: 'One-arm rows', cue: 'Draw your elbow toward your hip.', reps: 8 },
  'dumbbell-hinge': { name: 'Dumbbell deadlifts', cue: 'Reach your hips back and keep the weights close.', reps: 10 },
} satisfies Partial<Record<Movement, Part>>;
const loaded = new Set<Movement>(['goblet-squat', 'bicep-curl', 'overhead-press', 'supported-row', 'dumbbell-hinge']);
const partOf = (id: Movement): Part | undefined => (parts as Partial<Record<Movement, Part>>)[id];
/** The snack's own name for a movement, or the catalog's. */
export const moveName = (id: Movement) => partOf(id)?.name ?? guides[id].name;
export const needsWeight = (id: Movement) => loaded.has(id);
export const eachSide = (id: Movement) => /per side/i.test(guides[id].loadLabel);

/** A whole snack: every movement comes round again until about five minutes have gone. */
export type SnackPlan = { id: string; name: string; movement: Movement; minutes: number; line: string; moves: Movement[]; rounds: number };
/** Forty seconds of moving and twelve to change over: six turns and five changes are five minutes. */
export const pace = { work: 40, change: 12, turns: 6, enough: 10, worth: 30, brief: 45, idle: 120, away: 4, /** How long a note with its Undo stays. */ note: 6 } as const;

/** Keeps a word like "push-ups" on one line: nothing may break beside its hyphen. */
export const whole = (text: string) => text.replace(/(\w)-(?=\w)/g, '$1\u2060-\u2060');
const list = (names: string[]) => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
/** "Chair stands, desk push-ups and calf raises". */
export function sentence(moves: Movement[]) {
  const text = list(moves.map(id => moveName(id).toLowerCase()));
  return text[0].toUpperCase() + text.slice(1);
}
const plan = (id: string, name: string, moves: Movement[]): SnackPlan =>
  ({ id, name, moves, movement: moves[0], minutes: 5, rounds: pace.turns / moves.length, line: sentence(moves) });
export const snackMenu: SnackPlan[] = [
  plan('desk', 'Desk break', ['bodyweight-squat', 'wall-push-up', 'calf-raise']),
  plan('stand', 'Stand and press', ['bodyweight-squat', 'overhead-press']),
  plan('legs', 'Legs and calves', ['split-squat', 'calf-raise']),
  plan('arms', 'Arms and shoulders', ['bicep-curl', 'overhead-press', 'supported-row']),
  plan('back', 'Hips and back', ['dumbbell-hinge', 'supported-row']),
  plan('squat', 'Squat and push-up', ['goblet-squat', 'push-up']),
];
export const snackPlan = (id: string | undefined) => snackMenu.find(item => item.id === id);
export const isBare = (item: SnackPlan) => !item.moves.some(needsWeight);
export const gearOf = (item: SnackPlan) => isBare(item) ? 'No equipment' : item.id === 'squat' ? 'One dumbbell' : 'Dumbbells';

/** The one done longest ago, so there is always something a little different. */
export function suggestSnack(snacks: Snack[], bare: boolean): SnackPlan {
  const last = (item: SnackPlan) => snacks.reduce((at, row, i) => row.name === item.name ? i : at, -1);
  return snackMenu.filter(item => !bare || isBare(item)).reduce((best, item) => last(item) < last(best) ? item : best);
}

/** A snack movement in the shape the set fields and guides read. */
export function snackMove(id: Movement, sets: number, kg: number | null): Move {
  const guide = guides[id], own = partOf(id);
  return { ...guide, name: moveName(id), steps: own?.steps ?? guide.steps, cues: own ? [own.cue, ...guide.cues.filter(cue => cue !== own.cue)] : guide.cues,
    key: 'snack-' + id, sets, reps: own?.reps ?? 8, kg: needsWeight(id) ? kg ?? 0 : null, restSeconds: 0, kind: needsWeight(id) ? 'weighted' : 'unloaded' };
}

/** Movements close enough to stand in for each other in a workout. */
const families: Partial<Record<Movement, string>> = {
  'goblet-squat': 'squat', 'bodyweight-squat': 'squat', 'split-squat': 'squat',
  'push-up': 'push', 'wall-push-up': 'push', 'floor-press': 'push', 'overhead-press': 'push',
  'supported-row': 'pull', 'dumbbell-hinge': 'hinge', 'glute-bridge': 'hinge', 'calf-raise': 'calves', 'bicep-curl': 'arms',
};
/** One planned set that a snack has already covered. */
export type Cover = { snack: string; from: Movement; key: string; name: string; of: number; number: number; reps: number; kg: number | null };
/** Reps are what was written down, or the snack's own number when the person followed the time. */
export const repsOf = (set: Pick<SnackSet, 'movement' | 'reps'>) => set.reps ?? partOf(set.movement)?.reps ?? 8;

/** Each snack set covers one free set of the same exercise, or of a similar one. Nothing is covered twice. */
export function coverOf(routine: Routine, snacks: Snack[], taken: Pick<Entry, 'key' | 'number'>[] = []): Cover[] {
  const used = new Set(taken.map(set => set.key + '/' + set.number));
  const free = (move: Move) => Array.from({ length: move.sets }, (_, i) => i + 1).find(number => !used.has(move.key + '/' + number));
  const rows: Cover[] = [];
  for (const snack of snacks) for (const set of snack.sets ?? []) {
    const open = routine.moves.filter(move => (move.kind === 'weighted' || move.kind === 'unloaded') && free(move) !== undefined);
    const move = open.find(item => item.id === set.movement)
      ?? open.find(item => !!families[set.movement] && families[item.id as Movement] === families[set.movement]);
    const number = move && free(move);
    if (!move || !number) continue;
    used.add(move.key + '/' + number);
    rows.push({ snack: snack.id, from: set.movement, key: move.key, name: move.name, of: move.sets, number,
      reps: repsOf(set), kg: move.kind === 'weighted' ? set.kg ?? 0 : null });
  }
  return rows;
}
export const draftOf = ({ key, number, reps, kg }: Cover): Draft => ({ key, number, reps, kg });

/** "Chair stands will count as 1 of 2 sets of Goblet squat", one line for each pair of exercises. */
export function coverLines(rows: Cover[]) {
  const pairs = new Map<string, { from: Movement; name: string; of: number; sets: number }>();
  for (const row of rows) {
    const id = row.from + '/' + row.key, seen = pairs.get(id);
    pairs.set(id, seen ? { ...seen, sets: seen.sets + 1 } : { from: row.from, name: row.name, of: row.of, sets: 1 });
  }
  return [...pairs.values()].map(({ from, name, of, sets }) => ({ id: from + name,
    from: moveName(from), to: guides[from].name === name ? '' : ` of ${name}`, part: sets === of ? (of === 1 ? 'the only set' : of === 2 ? 'both sets' : `all ${of} sets`) : `${sets} of ${of} sets` }));
}

/** The workout a credit given today would go to: today's, or the next one on the calendar. */
export function workoutDay(schedule: Schedule | null | undefined, today: string, open: boolean, from = today): string | null {
  if (open || !schedule) return from >= today ? today : null;
  return schedule.days.filter(day => day.status === 'planned' && day.date >= from && day.date >= today).map(day => day.date).sort()[0] ?? null;
}
export const usesNoGear = (gear: Gear | undefined) => gear === 'bodyweight';

/** When and how someone wants to be asked. Nothing is on until they turn it on. */
export type Reminders = {
  state: 'unset' | 'on' | 'off' | 'declined'; perDay: 1 | 2 | 3;
  /** ISO weekdays, Monday = 1. */ days: number[];
  /** Minutes after midnight. */ from: number; to: number;
  skipWorkouts: boolean; bare: boolean;
  /** A civil day without reminders. */ paused?: string;
  /** "In 30 minutes" was chosen. */ later?: { day: string; at: number };
};
export const calmReminders: Reminders = { state: 'unset', perDay: 1, days: [1, 2, 3, 4, 5], from: 10 * 60, to: 16 * 60, skipWorkouts: true, bare: true };
const quarter = 15;
/** Spread evenly through the chosen hours, on the quarter hour. */
export const reminderTimes = ({ perDay, from, to }: Reminders) =>
  Array.from({ length: perDay }, (_, i) => Math.round((from + (to - from) * (i + 0.5) / perDay) / quarter) * quarter);
export function nextReminder(rules: Reminders, today: string, now: number, planned: (day: string) => boolean, shift: (day: string, n: number) => string) {
  if (rules.later && (rules.later.day > today || rules.later.day === today && rules.later.at > now)) return rules.later;
  for (let n = 0; n < 15; n++) {
    const day = shift(today, n);
    if (!rules.days.includes(weekday(day)) || day === rules.paused || rules.skipWorkouts && planned(day)) continue;
    const at = reminderTimes(rules).find(time => n > 0 || time > now);
    if (at !== undefined) return { day, at };
  }
  return null;
}
