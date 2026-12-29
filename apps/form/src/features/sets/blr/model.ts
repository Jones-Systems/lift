// "Left and right, over time": the invented training log and self-tests all ten versions share, and the rules for reading
// them. Every difference comes from sets someone logged or a test they did. There is no score, and no rule here calls a
// difference good, bad or risky: it says which side did more, by how much, and whether that is moving.

export type Side = 'left' | 'right';
export const SIDES: readonly Side[] = ['left', 'right'];
export const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');
const LEFT = 'Left', RIGHT = 'Right';
export const Name: Record<Side, string> = { left: LEFT, right: RIGHT };

/** One number for each side. Null means that side was not done or not logged. */
export type Pair = Readonly<{ left: number | null; right: number | null }>;
/** Two values, left then right. */
export const lr = <L, R>(left: L, right: R) => ({ left, right });
export type Day = Pair & Readonly<{ id: string; date: string; month: Month }>;
export const months = ['Sep', 'Oct', 'Nov', 'Dec'] as const;
export type Month = (typeof months)[number];
export const monthName: Record<Month, string> = { Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };
export const TODAY = 'Tuesday, December 29';

const day = (month: Month, date: number, left: number | null, right: number | null): Day => ({ id: `${month}${date}`, date: `${month} ${date}`, month, left, right });
/** Best set of reverse lunges on each leg, 15 lb in each hand. November 24 was logged the wrong way round. */
export const lunges: readonly Day[] = [
  day('Sep', 8, 6, 11), day('Sep', 22, 6, 10), day('Oct', 6, 6, 11), day('Oct', 20, 7, 11), day('Nov', 3, 8, 11),
  day('Nov', 10, 8, 12), day('Nov', 24, 11, 8), day('Dec', 1, 9, 12), day('Dec', 15, 9, 11), day('Dec', 22, 10, 12),
];
/** One-arm rows, 30 lb. The two sides trade a rep now and then, which is nothing to mention. */
export const rows: readonly Day[] = [
  day('Sep', 10, 9, 10), day('Oct', 8, 10, 10), day('Oct', 22, 10, 9), day('Nov', 5, 10, 11), day('Nov', 19, 11, 11), day('Dec', 3, 11, 10), day('Dec', 17, 11, 12),
];

export type TestId = 'stand' | 'carry' | 'sit';
export type Test = Readonly<{ id: TestId; name: string; unit: string; how: string; safe: string; /** Differences below this come and go from day to day, so they go unsaid. */ least: number; stop: number; done: readonly Day[] }>;
/** Three small self-tests. Nobody did any in November. */
export const tests: Record<TestId, Test> = {
  stand: { id: 'stand', name: 'Stand on one leg', unit: 'seconds', how: 'Lift one foot just off the floor. Stop when it touches down or your hand touches the counter.', safe: 'Stand beside a counter or a wall, close enough to catch it.', least: 5, stop: 45, done: [day('Oct', 4, 14, 31), day('Dec', 6, 22, 33)] },
  carry: { id: 'carry', name: 'One-hand carry', unit: 'seconds', how: 'Hold one 25 lb weight by your side and walk slowly. Stop when you start to lean or your grip goes.', safe: 'Clear the floor, and keep a wall within reach.', least: 5, stop: 60, done: [day('Oct', 4, 28, 44), day('Dec', 6, 36, 45)] },
  sit: { id: 'sit', name: 'One-leg sit to stand', unit: 'times', how: 'From a firm chair, stand up mostly on one leg. The other foot rests lightly on the floor.', safe: 'Put the chair against a wall, with a counter within reach.', least: 2, stop: 10, done: [day('Oct', 4, 3, 6), day('Dec', 6, 5, 6)] },
};
export const testIds: readonly TestId[] = ['stand', 'carry', 'sit'];

/** What the person told the app about themselves. It explains a difference; it never sets a target. */
export const about: readonly string[] = ['Right-handed', 'Left ankle sprain, 2019'];

/** How far right is ahead of left. Negative when left is ahead, null when a side is missing. */
export const gap = (pair: Pair): number | null => (pair.left === null || pair.right === null ? null : pair.right - pair.left);
export const leader = (pair: Pair): Side | null => { const g = gap(pair); return !g ? null : g > 0 ? 'right' : 'left'; };
export const swap = <P extends Pair>(pair: P): P => ({ ...pair, left: pair.right, right: pair.left });
export const swapDay = (days: readonly Day[], id: string): Day[] => days.map((d) => (d.id === id ? swap(d) : d));

export const LEAST_REPS = 2, IN_A_ROW = 3;
/**
 * The side to mention, or null when there is nothing worth saying: the same side has to be behind by at least `least` on
 * each of the last `run` days that have both sides.
 */
export function behind(days: readonly Pair[], least = LEAST_REPS, run = IN_A_ROW): { side: Side; by: number } | null {
  const recent = days.filter((d) => gap(d) !== null).slice(-run);
  if (recent.length < run) return null;
  const lead = leader(recent[recent.length - 1]);
  if (!lead || !recent.every((d) => leader(d) === lead && Math.abs(gap(d) as number) >= least)) return null;
  return { side: other(lead), by: Math.abs(gap(recent[recent.length - 1]) as number) };
}
export type Change = 'closer' | 'same' | 'wider' | 'unknown';
/** Whether the two sides are nearer each other than they were, once the change is big enough to mean something. */
export function change(then: Pair, now: Pair, least = LEAST_REPS): Change {
  const a = gap(then), b = gap(now);
  if (a === null || b === null) return 'unknown';
  const moved = Math.abs(a) - Math.abs(b);
  return moved >= least ? 'closer' : moved <= -least ? 'wider' : 'same';
}
/** A day whose sides look mixed up: the days before and after it all lean clearly the other way. */
export function looksSwapped(days: readonly Day[], id: string): boolean {
  const i = days.findIndex((d) => d.id === id), lead = i < 0 ? null : leader(days[i]);
  if (!lead || Math.abs(gap(days[i]) as number) < LEAST_REPS) return false;
  const near = [...days.slice(Math.max(0, i - 2), i), ...days.slice(i + 1, i + 2)];
  return near.length >= 2 && near.every((d) => leader(d) === other(lead) && Math.abs(gap(d) as number) >= LEAST_REPS);
}
export const lastIn = (days: readonly Day[], month: Month): Day | null => days.filter((d) => d.month === month).slice(-1)[0] ?? null;
export const last = <X,>(list: readonly X[]): X => list[list.length - 1];

/** What someone typed for a set. "10" is both sides; "10/8" is left then right; "r8 l10" says which is which. */
export function readSides(text: string): Pair | null {
  const words = text.toLowerCase().trim();
  if (!words) return null;
  // "left 10 right 8" puts the number after the side; "10 left 8 right" puts it before.
  const said = (side: string) => { const m = (/^\d/.test(words) ? new RegExp(`(\\d{1,2})\\s*${side}\\b`) : new RegExp(`\\b${side}\\s*:?\\s*(\\d{1,2})\\b`)).exec(words); return m ? Number(m[1]) : null; };
  const left = said('l(?:eft)?'), right = said('r(?:ight)?');
  if (left !== null || right !== null) return { left, right };
  const two = /^(\d{1,2})\s*[/,\s]\s*(\d{1,2})$/.exec(words);
  if (two) return { left: Number(two[1]), right: Number(two[2]) };
  const one = /^(\d{1,2})\s*\/?$/.exec(words);
  return one ? { left: Number(one[1]), right: words.endsWith('/') ? null : Number(one[1]) } : null;
}

/** Someone's own usual range on one side: the middle of their last tries, leaving out the best and the worst. */
export function usual(tries: readonly number[]): { from: number; to: number } | null {
  if (tries.length < 4) return null;
  const sorted = [...tries].sort((a, b) => a - b).slice(1, -1);
  return { from: sorted[0], to: last(sorted) };
}
export const warmups: Record<Side, readonly number[]> = { left: [15, 17, 19, 18, 22, 24, 21], right: [28, 33, 31, 36, 30, 34, 32] };

export const plural = (n: number, word: string): string => `${n} ${n === 1 ? word.replace(/s$/, '') : word}`;
/** "2 more on the right", or "the same on both". */
export function sayGap(pair: Pair): string {
  const g = gap(pair);
  if (g === null) return pair.left === null ? 'right only' : 'left only';
  return g === 0 ? 'the same on both' : `${Math.abs(g)} more on the ${g > 0 ? 'right' : 'left'}`;
}

/** Words that mean stop and get emergency help, typed anywhere in the app. */
export function sudden(text: string): boolean {
  const t = text.toLowerCase().replace(/[’]/g, "'");
  if (/\b(face|mouth).{0,20}(droop|numb)|slurr|can't (speak|lift|move|feel)/.test(t)) return true;
  return /sudden|just now|all at once|out of nowhere|woke up/.test(t) && /(weak|numb|dead|heavy|balance|dizz|tingl)/.test(t);
}
