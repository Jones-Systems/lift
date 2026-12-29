// Starting weights and the strength check: the one set of facts and rules all ten versions share. Pure, no React.
// Every weight here is a starting guess. A guess always carries the sentence that explains it, and coming down is as
// ordinary as going up.

export type MoveId = 'squat' | 'hinge' | 'row' | 'press' | 'overhead' | 'raise';
export type Move = Readonly<{
  id: MoveId; name: string; how: string; cue: string; hold: string; small?: boolean; /** Each side carries its own weight, so one can feel different from the other. */ sided?: boolean;
  /** Movements close enough that one weight says something about the other. */ kin: readonly MoveId[];
  /** A light first dumbbell, in pounds. */ light: number; loads: readonly Place[];
}>;
export type Place = 'Shoulder' | 'Back' | 'Hip' | 'Knee' | 'Somewhere else';
export const PLACES: readonly Place[] = ['Shoulder', 'Back', 'Hip', 'Knee', 'Somewhere else'];

export const MOVES: readonly Move[] = [
  { id: 'squat', name: 'Squat', hold: 'One weight, held at your chest', how: 'Sit back toward a chair, then stand.', cue: 'Whole foot on the floor.', kin: ['hinge'], light: 10, loads: ['Knee', 'Hip', 'Back'] },
  { id: 'row', name: 'Row', hold: 'One in each hand', how: 'Lean forward from your hips, then pull both elbows back.', cue: 'Let the elbow lead.', kin: [], sided: true, light: 8, loads: ['Shoulder', 'Back'] },
  { id: 'press', name: 'Chest press', hold: 'One in each hand, lying down', how: 'Press up, lower slowly.', cue: 'Shoulders stay down.', kin: ['overhead'], light: 8, loads: ['Shoulder'] },
  { id: 'hinge', name: 'Hip hinge', hold: 'One in each hand', how: 'Send your hips back, then stand tall.', cue: 'Weights close to your legs.', kin: ['squat'], light: 10, loads: ['Back', 'Hip'] },
  { id: 'overhead', name: 'Overhead press', hold: 'One in each hand', how: 'Press up, a little in front of your face.', cue: 'Ribs down, legs still.', kin: ['press'], light: 5, loads: ['Shoulder'] },
  { id: 'raise', name: 'Side raise', hold: 'One in each hand', how: 'Lift to shoulder height, lower slowly.', cue: 'Soft elbows.', kin: [], small: true, light: 3, loads: ['Shoulder'] },
];
export const move = (id: MoveId): Move => MOVES.find((m) => m.id === id)!;
export const ids: readonly MoveId[] = MOVES.map((m) => m.id);

/** Dumbbells most racks hold, in pounds. */
export const RACK = [2, 3, 5, 8, 10, 12, 15, 18, 20, 25, 30, 35, 40, 45, 50] as const;
export const rackAt = (lb: number): number => RACK.reduce((best, w, i) => (Math.abs(w - lb) < Math.abs(RACK[best] - lb) ? i : best), 0);
export const step = (lb: number, by: number): number => RACK[Math.min(RACK.length - 1, Math.max(0, rackAt(lb) + by))];
/** The heaviest dumbbell that is not above `lb`. */
export const under = (lb: number): number => [...RACK].reverse().find((w) => w <= lb) ?? RACK[0];

export type Known = 'open' | 'guess' | 'tried';
export const rowReview = (pair: { lo: number; hi: number }, choice: 'lo' | 'hi' | null) => choice
  ? `In December you’d rather row ${pair[choice]} than ${pair[choice === 'lo' ? 'hi' : 'lo']}. Six weeks on, two short sets tell you if that has changed.`
  : 'No earlier comparison for the row. Try two short sets to find a starting weight.';

export type Weight = Readonly<{ lb: number; known: Known; why: string }>;
export type Weights = Readonly<Record<MoveId, Weight>>;
export type Change = Readonly<{ id: MoveId; from: number; to: number; why: string }>;
export type Feel = 'light' | 'right' | 'heavy';

export const LIGHTEST = 'The lightest we’d suggest, because nothing is known yet.';
export const startLight = (): Weights => Object.fromEntries(MOVES.map((m) => [m.id, { lb: m.light, known: 'open', why: LIGHTEST }])) as Record<MoveId, Weight>;

/**
 * One honest answer about one weight. The weight itself moves one dumbbell; a related movement that nobody has tried moves
 * with it. Small muscles never follow a bigger movement up. A tried weight is never changed by another movement.
 */
export function answer(all: Weights, id: MoveId, feel: Feel, reason?: string): { next: Weights; changes: Change[] } {
  const m = move(id), now = all[id], by = feel === 'light' ? 1 : feel === 'heavy' ? -1 : 0, to = step(now.lb, by);
  const why = reason ?? (feel === 'light' ? 'The last ones felt like the first.' : feel === 'heavy' ? 'You had to push for the last ones, and a first weight shouldn’t ask for that.' : 'You tried it and it felt right.');
  const next: Record<MoveId, Weight> = { ...all, [id]: { lb: to, known: 'tried', why } }, changes: Change[] = [];
  if (to !== now.lb) changes.push({ id, from: now.lb, to, why });
  if (by) for (const k of m.kin) {
    const other = all[k]; if (other.known === 'tried') continue;
    const lb = step(other.lb, by); if (lb === other.lb) continue;
    const because = `${by > 0 ? 'Up' : 'Down'} one with your ${m.name.toLowerCase()}. Still a guess.`;
    next[k] = { lb, known: 'guess', why: because }; changes.push({ id: k, from: other.lb, to: lb, why: because });
  }
  return { next, changes };
}
export const setTo = (all: Weights, id: MoveId, lb: number, why = 'You chose this.', known: Known = 'guess'): Weights => ({ ...all, [id]: { lb, known, why } });
/** Pain in a place: whatever loads it is set aside, with no cause named. */
export const loadedBy = (place: Place): MoveId[] => (place === 'Somewhere else' ? [] : MOVES.filter((m) => m.loads.includes(place)).map((m) => m.id));

/* ---------------- the check ---------------- */

export type CheckId = 'chair' | 'push' | 'left' | 'right';
/** `null` is "not known yet": skipped, interrupted, or stopped by how someone felt. */
export type Page = Readonly<{ date: string; chair: number | null; stopped?: boolean; hands: boolean; /** Arm curls sitting down instead of chair stands. */ seated?: boolean; push: number | null; height: Height; left: number | null; right: number | null; side: SideWay }>;
export type Height = 'wall' | 'counter' | 'floor';
export type SideWay = 'wall' | 'knees' | 'feet';
export const chairInterval = (stopped?: boolean) => stopped ? 'before stopping early' : 'in half a minute';
export const compareChair = (first: Page, next: Page): Verdict => first.stopped || next.stopped || first.hands !== next.hands || !!first.seated !== !!next.seated
  ? 'unknown' : compare('count', first.chair, next.chair);
export const CHAIR_SECONDS = 30, PUSH_CAP = 10, SIDE_CAP = 20;
export const DECEMBER: Page = { date: '29 December', chair: 9, hands: true, push: 6, height: 'wall', left: 12, right: 16, side: 'knees' };
export const FEBRUARY: Page = { date: '9 February', chair: 15, hands: false, push: 8, height: 'wall', left: 20, right: 20, side: 'knees' };

/** Fewer than this many more, counted at home, may only be chance. */
export const COUNT_NOISE = 5;
export type Verdict = 'more' | 'same' | 'less' | 'unknown';
export function compare(kind: 'count' | 'hold', then: number | null, now: number | null, cap?: number): Verdict {
  if (then === null || now === null) return 'unknown';
  if (cap !== undefined && then >= cap && now >= cap) return 'same';
  const noise = kind === 'count' ? COUNT_NOISE : 8, d = now - then;
  return d >= noise ? 'more' : d <= -noise ? 'less' : 'same';
}
export const VERDICT: Record<Verdict, string> = {
  more: 'More than last time.', same: 'About the same as last time.',
  less: 'Fewer than last time. One day can differ, so nothing changes on its own.', unknown: 'Not known yet.',
};
export const held = (s: number | null, cap = SIDE_CAP): string => (s === null ? 'not known yet' : s >= cap ? `at least ${cap} seconds` : s === 1 ? 'one second' : `${s} seconds`);
/** Both sides always get the same work: half the shorter hold. */
export const sideDose = (left: number | null, right: number | null): number | null => (left === null || right === null ? null : Math.max(5, Math.round(Math.min(left, right) / 2)));

/* ---------------- stopping ---------------- */

export type Trouble = 'chest' | 'dizzy' | 'pain' | 'pause';
export const TROUBLE: Record<Trouble, { ask: string; title: string; lines: readonly string[] }> = {
  chest: { ask: 'Chest pain or pressure, or I can’t catch my breath', title: 'Stop now and sit down', lines: ['Call your local emergency number. Don’t wait to see if it passes, and don’t drive yourself.', 'Nothing here needs finishing.'] },
  dizzy: { ask: 'Dizzy, faint or unsteady', title: 'Stop and sit or lie down', lines: ['If it doesn’t pass within a few minutes, or you faint, get medical help now.', 'See someone about it before you train again.'] },
  pain: { ask: 'A sharp or new pain', title: 'Stop this movement', lines: ['See someone about it before you load that place again. Go today if it is severe, swollen or getting worse.'] },
  pause: { ask: 'Just tired, or interrupted', title: 'Stop here if you like', lines: ['What you did is saved. The rest stays “not known yet”, which is fine.'] },
};
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
