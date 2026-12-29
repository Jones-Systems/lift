// One person, one plan and one break, shared by all ten versions. Everything here is made up. Nothing is sent or kept.
// The words matter as much as the logic: Form never scolds, never asks for a reason it doesn't need, and calls every lighter
// weight a suggestion.
import type { FigureMove } from './figure/moves';

export type LiftId = 'squat' | 'row' | 'press' | 'hinge' | 'bench' | 'lunge' | 'deadlift' | 'pushup' | 'curl';
export type DayId = 'tue' | 'thu' | 'sat';
export type Lift = { id: LiftId; name: string; day: DayId; /** The weight in the plan when the break began. Null is body weight. */ kg: number | null; step: number; sets: number; reps: number; cue: string };

export const LIFTS: readonly Lift[] = [
  { id: 'squat', name: 'Goblet squat', day: 'tue', kg: 20, step: 2, sets: 3, reps: 8, cue: 'Sit down between your feet, then stand tall.' },
  { id: 'row', name: 'Dumbbell row', day: 'tue', kg: 16, step: 2, sets: 3, reps: 10, cue: 'Pull your elbow toward your back pocket.' },
  { id: 'press', name: 'Shoulder press', day: 'tue', kg: 10, step: 1, sets: 3, reps: 8, cue: 'Ribs down, then press straight up.' },
  { id: 'hinge', name: 'Romanian deadlift', day: 'thu', kg: 40, step: 2.5, sets: 3, reps: 8, cue: 'Send your hips back and keep the bar close.' },
  { id: 'bench', name: 'Bench press', day: 'thu', kg: 30, step: 2.5, sets: 3, reps: 8, cue: 'Lower slowly, press evenly.' },
  { id: 'lunge', name: 'Reverse lunge', day: 'thu', kg: 8, step: 1, sets: 2, reps: 8, cue: 'Step back softly and drop straight down.' },
  { id: 'deadlift', name: 'Deadlift', day: 'sat', kg: 50, step: 2.5, sets: 3, reps: 5, cue: 'Push the floor away.' },
  { id: 'pushup', name: 'Push-up', day: 'sat', kg: null, step: 0, sets: 3, reps: 8, cue: 'Keep one long line from head to heels.' },
  { id: 'curl', name: 'Biceps curl', day: 'sat', kg: 8, step: 1, sets: 2, reps: 10, cue: 'Lower slower than you lift.' },
];
export const lift = (id: LiftId): Lift => LIFTS.find((l) => l.id === id)!;

export type Day = { id: DayId; day: string; short: string; name: string; date: string };
export const DAYS: readonly Day[] = [
  { id: 'tue', day: 'Tuesday', short: 'Tue', name: 'Legs and pull', date: '12 January' },
  { id: 'thu', day: 'Thursday', short: 'Thu', name: 'Hips and push', date: '14 January' },
  { id: 'sat', day: 'Saturday', short: 'Sat', name: 'Whole body', date: '16 January' },
];
export const liftsOn = (day: DayId): Lift[] => LIFTS.filter((l) => l.day === day);

/* ---------------- the break ---------------- */

export type Gap = 'ten-days' | 'five-weeks' | 'four-months';
export type GapInfo = { words: string; since: string; month: string; /** What Form suggests, as a share of the last weights. */ share: number; sets: number; /** Whole calendar weeks with nothing in them. */ weeks: number };
/** Shares are Form's own cautious starting suggestions. They say nothing about how strong anyone is. */
export const GAPS: Record<Gap, GapInfo> = {
  'ten-days': { words: 'ten days', since: 'Saturday 2 January', month: '2 January', share: 0.9, sets: 3, weeks: 1 },
  'five-weeks': { words: 'five weeks', since: 'Tuesday 8 December', month: '8 December', share: 0.7, sets: 2, weeks: 5 },
  'four-months': { words: 'four months', since: 'Thursday 10 September', month: '10 September', share: 0.5, sets: 2, weeks: 17 },
};
export const isGap = (x: string | undefined): x is Gap => !!x && x in GAPS;

/** Weeks are counted, never days in a row. A week with any workout in it counts, and a break only waits. */
export const WEEKS_DONE = 14;
export const thisWeek = (doneSince = 0): number => WEEKS_DONE + 1 + doneSince;

/* ---------------- weights ---------------- */

/** A share of a weight, rounded down to one that exists on the rack, and never below one step. */
export function lighter(l: Lift, share: number): number | null {
  if (l.kg === null) return null;
  if (share >= 1) return l.kg;
  return Math.max(l.step, Math.floor((l.kg * share) / l.step + 1e-9) * l.step);
}
export const kilos = (kg: number | null): string => (kg === null ? 'body weight' : `${Number.isInteger(kg) ? kg : kg.toFixed(1)} kg`);
const SHORT: Record<LiftId, string> = { squat: 'Squat', row: 'Row', press: 'Press', hinge: 'Deadlift', bench: 'Bench', lunge: 'Lunge', deadlift: 'Deadlift', pushup: 'Push-up', curl: 'Curl' };
export const shortName = (id: LiftId): string => SHORT[id];
/** A lift and its weight in a sentence. One without a weight is only its name. */
export const named = (m: { name: string; kg: number | null }): string => (m.kg === null ? m.name : `${m.name} ${kilos(m.kg)}`);
/** A few minutes to warm up, then lifting and rest, to the nearest five. */
export const minutes = (sets: number): number => Math.max(5, Math.round((6 + sets * 3.2) / 5) * 5);

export type Move = { id: LiftId; name: string; kg: number | null; step: number; sets: number; reps: number; cue: string; /** What the body shows, where it isn't the lift's own movement. Null shows nothing. */ shows?: FigureMove | null };
export const moveOf = (l: Lift, share = 1, sets = l.sets): Move => ({ id: l.id, name: l.name, kg: lighter(l, share), step: l.step || 1, sets: Math.min(sets, l.sets), reps: l.reps, cue: l.cue });
export const movesOn = (day: DayId, share = 1, sets = 9): Move[] => liftsOn(day).map((l) => moveOf(l, share, sets));
export const setsIn = (moves: readonly Move[]): number => moves.reduce((n, m) => n + m.sets, 0);

export type Logged = { id: LiftId; kg: number | null; reps: number; set: number };
/** Did the logged sets reach the plan? A lighter choice made on the spot still counts as done; fewer reps or sets do not. */
export const reached = (moves: readonly Move[], log: readonly Logged[]): boolean => moves.every((m) => {
  const own = log.filter((x) => x.id === m.id);
  return own.length >= m.sets && own.every((x) => x.reps >= m.reps);
});

/* ---------------- version 2: the first set decides ---------------- */

export type Feel = 'easy' | 'right' | 'heavy';
export type Search = { /** Heaviest weight that felt easy. */ low: number; /** Lightest that felt heavy, or null. */ high: number | null; kg: number; found: number | null; tries: { kg: number; feel: Feel }[] };
export const startSearch = (l: Lift): Search => ({ low: 0, high: null, kg: Math.max(l.step, Math.round((l.kg! * 0.4) / l.step) * l.step), found: null, tries: [] });
/** One answer moves the weight. `right` settles it, and so does a gap too small to split. The old weight is the ceiling today. */
export function answer(l: Lift, s: Search, feel: Feel): Search {
  const tries = [...s.tries, { kg: s.kg, feel }], cap = l.kg!;
  if (feel === 'right') return { ...s, tries, found: s.kg };
  const low = feel === 'easy' ? s.kg : s.low, high = feel === 'heavy' ? s.kg : s.high, top = high ?? cap + l.step;
  const next = Math.round((feel === 'heavy' ? (low + s.kg) / 2 : (s.kg + Math.min(top, high === null ? cap : top)) / 2) / l.step) * l.step;
  if (feel === 'easy' && s.kg >= cap) return { ...s, low, high, tries, found: cap };
  if (next <= low || (high !== null && next >= high) || next < l.step) return { low, high, kg: Math.max(low, l.step), tries, found: Math.max(low, l.step) };
  return { low, high, kg: next, tries, found: null };
}

/* ---------------- version 8: weeks as levels ---------------- */

export const suggestShape = (gap: Gap): number[] => ({ 'ten-days': [90, 100, 100, 100, 100, 100], 'five-weeks': [70, 80, 90, 100, 100, 100], 'four-months': [50, 60, 70, 80, 90, 100] })[gap];
/** A week at zero is time away: it gets no number, and the weeks after it carry on counting. */
export function weekNames(levels: readonly number[], first = thisWeek()): (number | null)[] { let n = first; return levels.map((l) => (l === 0 ? null : n++)); }
export const pushBack = (levels: readonly number[], at: number): number[] => [...levels.slice(0, at), 0, ...levels.slice(at)].slice(0, levels.length);
/** The first rise of more than 30 points from one trained week to the next, or after time away from what came before it. */
export function bigStep(levels: readonly number[]): number { let last = levels[0] || 50; for (let i = 1; i < levels.length; i += 1) { if (levels[i] === 0) { last = Math.min(last, 60); continue; } if (levels[i] - last > 30) return i; last = levels[i]; } return -1; }

/* ---------------- version 9: the year ---------------- */

/** Weeks of the last year, oldest first: how many workouts each held. The blanks are part of the year, like any other week. */
export function yearOf(gap: Gap): { done: number; week: number | null }[] {
  const away = GAPS[gap].weeks, pattern = [2, 3, 3, 2, 3, 3, 3, 0, 2, 3, 3, 2, 3, 3, 3], list = [...pattern, ...Array.from({ length: away }, () => 0)];
  let n = 0; return list.map((done) => ({ done, week: done ? ++n : null }));
}
/** What the log says for one of the first fourteen weeks. Weights rose by a step every other week. */
export const weightIn = (l: Lift, week: number): number | null => (l.kg === null ? null : Math.max(l.step, l.kg - Math.floor((WEEKS_DONE - week) / 2) * l.step));

/* ---------------- version 10: resume ---------------- */

export const STEPS = [50, 60, 70, 80, 90, 100] as const;

/* ---------------- words people type ---------------- */

const CARE = /\b(chest|dizz|faint|breath|surger|operat|hospital|stroke|heart|ill\b|illness|sick|unwell|virus|covid|flu\b|fever|infect|pain(?!t)|hurt|sore|injur|sprain|swell|swollen|numb(?!er)|fractur|broke my|broken|pregnan|birth\b|medic|doctor|physio|therap)|(head|back|tooth|stomach|belly|ear|\b)aches?\b|\bach(ing|ed|y)\b/i;
/** Anything about illness, pain or treatment goes to "see someone first". Form doesn't try to work out what it is. */
export const needsCare = (text: string): boolean => CARE.test(text);

export type Place = 'gym' | 'home' | 'none';
/** The same three patterns with what is there: a rack, a pair of dumbbells, or the floor. */
export const placeMoves: Record<Place, { words: string; moves: string }> = {
  gym: { words: 'at the gym', moves: 'goblet squats, rows and a shoulder press' },
  home: { words: 'at home with dumbbells', moves: 'goblet squats, rows and floor presses' },
  none: { words: 'wherever I am, with no equipment', moves: 'squats to a chair, push-ups at a counter and calf raises' },
};
