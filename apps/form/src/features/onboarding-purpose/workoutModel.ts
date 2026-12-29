// The first workout as plain data: which movement is open, what was logged in every set, and what comes next. No drawing
// and no clock in here. What was logged is kept while the app is open, so leaving and coming back loses nothing.
import type { Planned, WeightUnit } from './model';

/** `weight` is null while the person is working with a light weight they have not put a number on, and for bodyweight. */
export type SetLog = Readonly<{ reps: number; weight: number | null }>;
export type Progress = Readonly<{
  /** The open movement, as a place in the plan. */ at: number; /** The open set in it. */ sel: number;
  /** By place in the plan. A set that is not done yet is null. */ logs: readonly (readonly (SetLog | null)[])[];
  /** What the next set begins from, by place in the plan. */ drafts: readonly SetLog[]; skipped: readonly number[];
  /** The warm-up is behind them, done or passed over. */ warmed: boolean; /** Something hurt in this workout. It then ends without a test to try. */ hurt: boolean;
}>;

const first = (reps: string): number => { const n = parseInt(reps, 10); return Number.isFinite(n) ? n : 8; };
/** What is being counted, in the words of the plan: "6–10 each side", "30 steps", "5 slow holds". */
export function counted(reps: string): { unit: string; one: string; step: number } {
  if (/steps/.test(reps)) return { unit: 'steps', one: 'steps', step: 5 };
  if (/holds/.test(reps)) return { unit: 'slow holds', one: 'slow holds', step: 1 };
  if (/each side/.test(reps)) return { unit: 'reps each side', one: 'repetitions on each side', step: 1 };
  return { unit: 'reps', one: 'repetitions', step: 1 };
}
export const begin = (plan: readonly Planned[]): Progress => ({
  at: 0, sel: 0, logs: plan.map((x) => Array.from({ length: x.sets }, () => null)), drafts: plan.map((x) => ({ reps: first(x.version.reps), weight: null })), skipped: [], warmed: false, hurt: false,
});

const swapIn = <T>(items: readonly T[], i: number, item: T): T[] => items.map((x, j) => (j === i ? item : x));
export const doneIn = (p: Progress, i: number): number => (p.logs[i] ?? []).filter(Boolean).length;
export const complete = (p: Progress, i: number): boolean => (p.logs[i] ?? []).every(Boolean);
export const setsDone = (p: Progress): number => p.logs.reduce((n, _, i) => n + doneIn(p, i), 0);
export const movesDone = (p: Progress): number => p.logs.filter((_, i) => doneIn(p, i) > 0).length;
const openSet = (p: Progress, i: number): number => { const at = p.logs[i].findIndex((x) => !x); return at < 0 ? p.logs[i].length - 1 : at; };

/** The next set that is still open: in this movement first, then in the movements after it, then in any left behind. */
export function nextOpen(p: Progress, from = p.at): { at: number; sel: number } | null {
  const order = p.logs.map((_, i) => (from + i) % p.logs.length);
  const at = order.find((i) => !complete(p, i) && !p.skipped.includes(i));
  return at === undefined ? null : { at, sel: openSet(p, at) };
}
export const open = (p: Progress, at: number, sel?: number): Progress => ({ ...p, at, sel: sel ?? openSet(p, at) });
export const setDraft = (p: Progress, draft: SetLog): Progress => ({ ...p, drafts: swapIn(p.drafts, p.at, draft) });
export const record = (p: Progress, at: number, sel: number, log: SetLog | null): Progress => ({ ...p, logs: swapIn(p.logs, at, swapIn(p.logs[at], sel, log)) });
export const skip = (p: Progress, at: number): Progress => ({ ...p, skipped: [...p.skipped.filter((x) => x !== at), at], hurt: true });
export const putBack = (p: Progress, at: number): Progress => ({ ...p, skipped: p.skipped.filter((x) => x !== at) });

/* ---------------- numbers ---------------- */

/** Dumbbells as they are usually sold: close together where they are light, further apart where they are heavy. */
const LADDER: Readonly<Record<WeightUnit, readonly number[]>> = {
  lb: [2, 3, 5, 8, 10, 12, 15, 17.5, 20, 22.5, 25, 27.5, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100],
  kg: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 45],
};
/** From "light" the first step up lands on a common light pair, not on the smallest one made. */
const START: Readonly<Record<WeightUnit, number>> = { lb: 5, kg: 2 };
export function heavier(w: number | null, unit: WeightUnit, by: 1 | -1): number | null {
  const all = LADDER[unit];
  if (w === null) return by > 0 ? START[unit] : null;
  if (by > 0) return all.find((x) => x > w) ?? w;
  return [...all].reverse().find((x) => x < w) ?? null;
}
export const moreReps = (reps: number, step: number, by: 1 | -1): number => Math.max(step, Math.min(200, reps + step * by));

/** Rest between sets, in seconds: shorter in a ten-minute workout, longer after a weight. */
export const restFor = (x: Planned, minutes: number): number => (minutes === 10 ? 45 : x.version.needs === 'none' ? 60 : 90);
export const clock = (seconds: number): string => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, '0')}`;
export const minutesOf = (ms: number): number => Math.max(1, Math.round(ms / 60000));
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** Dumbbells and machines have a number to note; anything else is said in words. */
export const usesWeight = (x: Planned): boolean => x.version.needs === 'dumbbells' || x.version.needs === 'gym';
/** "12 lb each" for a pair of dumbbells, "40 lb" for a machine. */
export const weightUnit = (x: Planned, unit: WeightUnit): string => (x.version.needs === 'dumbbells' ? `${unit} each` : unit);
const howMany = (reps: number, x: Planned): string => { const c = counted(x.version.reps); return `${reps} ${c.unit === 'reps each side' ? 'each side' : c.unit}`; };
/** A set in the row of sets: what was counted, and what with. */
export function setLines(log: SetLog, x: Planned, unit: WeightUnit): readonly [string, string | null] {
  return [howMany(log.reps, x), usesWeight(x) ? (log.weight === null ? 'light' : `${log.weight} ${unit}`) : null];
}
/** One set in the smallest clear words. */
export function setWords(log: SetLog, x: Planned, unit: WeightUnit): string {
  if (!usesWeight(x) || log.weight === null) return `${howMany(log.reps, x)}${usesWeight(x) ? ', light' : ''}`;
  return counted(x.version.reps).unit === 'reps' ? `${log.reps} × ${log.weight} ${unit}` : `${howMany(log.reps, x)}, ${log.weight} ${unit}`;
}
/** The same set for a screen reader. */
export function setSpoken(log: SetLog, x: Planned, unit: WeightUnit): string {
  return `${log.reps} ${counted(x.version.reps).one}, ${usesWeight(x) ? (log.weight === null ? 'a light weight' : `${log.weight} ${unit === 'lb' ? 'pounds' : 'kilograms'}${x.version.needs === 'dumbbells' ? ' each' : ''}`) : x.version.load}`;
}
/** "8–12 reps" while a set is still open. */
export const planWords = (x: Planned): string => (counted(x.version.reps).unit === 'reps' ? `${x.version.reps} reps` : x.version.reps);

/* ---------------- kept while the app is open ---------------- */

export type Kept = Readonly<{ key: string; progress: Progress; /** Time spent so far, in milliseconds. */ spent: number }>;
export const keyOf = (name: string, plan: readonly Planned[]): string => [name, ...plan.map((x) => `${x.version.id}${x.sets}`)].join('|');
let kept: Kept | null = null;
/** A workout is worth keeping once there is something in it. */
export const keep = (next: Kept | null): void => { kept = next && (next.progress.warmed || setsDone(next.progress) > 0) ? next : null; };
export const keptFor = (key: string): Kept | null => (kept?.key === key ? kept : null);
