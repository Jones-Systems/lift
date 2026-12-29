// Sample data for the ten Today layouts. Everything here is invented: one person, one week, one plan.
import type { MoveId } from '../../../variants/d/moves';

export type { MoveId };
export type Group = 'Chest' | 'Back' | 'Shoulders' | 'Quads' | 'Glutes' | 'Hamstrings' | 'Calves';
export const GROUPS: readonly Group[] = ['Chest', 'Back', 'Shoulders', 'Quads', 'Glutes', 'Hamstrings', 'Calves'];

export type Lift = {
  id: MoveId; name: string; /** Kilograms on the bar or in the hands. 0 is bodyweight. */ kg: number; reps: number; /** Weight moves in steps of this. */ step: number;
  bar: boolean; /** What the last session recorded, set by set. */ last: readonly number[]; lastKg: number;
  groups: readonly Group[]; cues: readonly [string, string, string]; /** Another movement for the same muscles. */ swap: MoveId;
};
const lift = (id: MoveId, name: string, kg: number, reps: number, step: number, bar: boolean, last: number[], lastKg: number, groups: Group[], cues: [string, string, string], swap: MoveId): Lift =>
  ({ id, name, kg, reps, step, bar, last, lastKg, groups, cues, swap });

export const LIFTS: Record<string, Lift> = Object.fromEntries([
  lift('back-squat', 'Back squat', 40, 10, 2.5, true, [10, 10, 9], 40, ['Quads', 'Glutes'], ['Sit between your feet', 'Knees follow your toes', 'Whole foot on the floor'], 'reverse-lunge'),
  lift('bench-press', 'Bench press', 30, 10, 2.5, true, [10, 9, 9], 30, ['Chest'], ['Shoulder blades down', 'Lower with control', 'Wrists over elbows'], 'push-up'),
  lift('bent-over-row', 'Bent-over row', 25, 10, 2.5, true, [10, 10, 10], 25, ['Back'], ['Pull toward your belly', 'Long, still back', 'Pause at the top'], 'pull-up'),
  lift('romanian-deadlift', 'Romanian deadlift', 35, 10, 2.5, true, [10, 10], 35, ['Hamstrings', 'Glutes'], ['Send your hips back', 'Bar close to your legs', 'Stop when your back would round'], 'deadlift'),
  lift('calf-raise', 'Calf raise', 10, 15, 1, false, [15], 10, ['Calves'], ['Rise, pause, lower', 'Weight over the big toe', 'Lower for two counts'], 'reverse-lunge'),
  lift('overhead-press', 'Overhead press', 20, 8, 2.5, true, [8, 8], 20, ['Shoulders'], ['Ribs down, legs still', 'Bar close to your face', 'Finish over mid-foot'], 'lateral-raise'),
  lift('reverse-lunge', 'Reverse lunge', 0, 10, 1, false, [10, 10], 0, ['Quads', 'Glutes'], ['Drop straight down', 'Front heel stays down', 'Push back to standing'], 'back-squat'),
  lift('push-up', 'Push-up', 0, 10, 1, false, [10, 8], 0, ['Chest'], ['Keep one long line', 'Elbows a little in', 'Push the floor away'], 'bench-press'),
  lift('pull-up', 'Pull-up', 0, 5, 1, false, [5, 4], 0, ['Back'], ['Drive your elbows down', 'Start from a full hang', 'Lower slowly'], 'bent-over-row'),
  lift('deadlift', 'Deadlift', 45, 8, 2.5, true, [8, 8], 45, ['Glutes', 'Hamstrings'], ['Push the floor away', 'Arms long', 'Stand tall, then stop'], 'romanian-deadlift'),
  lift('lateral-raise', 'Lateral raise', 4, 12, 1, false, [12, 12], 4, ['Shoulders'], ['Stop at shoulder height', 'Lead with the elbows', 'Lower slowly'], 'overhead-press'),
].map((x) => [x.id, x]));
export const liftOf = (id: MoveId): Lift => LIFTS[id];

/** The order in which sets are added as the time grows. The first ones matter most, so a short day keeps them. */
const ORDER: readonly MoveId[] = ['back-squat', 'bench-press', 'bent-over-row', 'back-squat', 'bench-press', 'bent-over-row', 'romanian-deadlift', 'back-squat', 'bench-press', 'bent-over-row', 'romanian-deadlift', 'calf-raise',
  'calf-raise', 'romanian-deadlift', 'overhead-press', 'overhead-press', 'overhead-press'];
const SET_MIN = 2.5, MOVE_MIN = 1;
export type Entry = { id: MoveId; sets: number };
export const minutesOf = (plan: readonly Entry[]): number => Math.round(plan.reduce((n, e) => n + e.sets * SET_MIN + MOVE_MIN, 0));
export const setsIn = (plan: readonly Entry[]): number => plan.reduce((n, e) => n + e.sets, 0);
/** The workout that fits in this many minutes. */
export function planFor(minutes: number): Entry[] {
  const plan: Entry[] = [];
  for (const id of ORDER) {
    const next = plan.some((e) => e.id === id) ? plan.map((e) => (e.id === id ? { ...e, sets: e.sets + 1 } : e)) : [...plan, { id, sets: 1 }];
    if (minutesOf(next) > minutes) break;
    plan.splice(0, plan.length, ...next);
  }
  return plan;
}

/** What goes on each side of a 20 kg bar, heaviest first. */
export function platesFor(kg: number): number[] {
  let side = Math.max(0, (kg - 20) / 2); const out: number[] = [];
  for (const p of [20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return out;
}
/** Lighter sets before the first working set. */
export const warmUpFor = (l: Lift): { kg: number; reps: number }[] => (l.bar && l.kg > 25 ? [{ kg: 20, reps: 8 }, { kg: Math.round((20 + (l.kg - 20) * 0.6) / 2.5) * 2.5, reps: 5 }] : l.kg > 0 ? [{ kg: Math.max(1, Math.round(l.kg / 2)), reps: 10 }] : [{ kg: 0, reps: 5 }]);

export type DayKind = 'done' | 'planned' | 'rest' | 'missed' | 'open';
export const TODAY = 7;
/** October, from Thursday the 1st. */
export const MONTH = { name: 'October', days: 31, /** Empty cells before the 1st, in a week from Monday. */ lead: 3 } as const;
export const WEEKDAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const LONGDAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const weekdayOf = (date: number): number => (date - 1 + MONTH.lead) % 7;
export const dayName = (date: number): string => `${WEEKDAY[weekdayOf(date)]} ${date}`;
export const longDay = (date: number): string => (date === TODAY ? 'Today' : date === TODAY + 1 ? 'Tomorrow' : LONGDAY[weekdayOf(date)]);
export const WEEK: readonly number[] = [5, 6, 7, 8, 9, 10, 11];

/** Three short things to do between other things. All bodyweight. */
export type Snack = { id: string; move: MoveId; name: string; seconds: number; why: string };
export const SNACKS: readonly Snack[] = [
  { id: 'push', move: 'push-up', name: 'Push-ups', seconds: 120, why: 'Chest' },
  { id: 'lunge', move: 'reverse-lunge', name: 'Reverse lunges', seconds: 180, why: 'Legs' },
  { id: 'calf', move: 'calf-raise', name: 'Calf raises', seconds: 120, why: 'Calves' },
];
/** What the rest of today holds, in minutes from midnight. */
export const EVENTS: readonly { from: number; to: number; name: string }[] = [
  { from: 11 * 60 + 15, to: 12 * 60, name: 'Team call' }, { from: 12 * 60 + 30, to: 13 * 60 + 15, name: 'Lunch' }, { from: 15 * 60, to: 16 * 60 + 30, name: 'Dentist' },
];
export const NOW = 9 * 60 + 41;
export const clockOf = (min: number): string => { const m = Math.round(min), h = Math.floor(m / 60) % 24; return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
export const RECORDS: readonly { date: number; sets: number; minutes: number; kg: number }[] = [
  { date: 5, sets: 12, minutes: 36, kg: 3600 }, { date: 2, sets: 12, minutes: 38, kg: 3520 },
];
