// A workout as it happens: what is done, what comes next and what an answer changes. Pure and local.
import { loadOf, nextSet, setsFor, variant, type Feel, type PlanItem, type PlanSet, type StartId, type VariantId } from './model';
import { unitOf } from './plan-logic';

export type WorkSet = PlanSet & Readonly<{ /** What the plan had for this set, before any answer. */ plan: PlanSet; done: boolean; feel: Feel | null }>;
export type WorkItem = Omit<PlanItem, 'sets'> & Readonly<{ sets: readonly WorkSet[] }>;
export type Spot = Readonly<{ i: number; s: number }>;

export const begin = (items: readonly PlanItem[]): WorkItem[] => items.map((x) => ({ ...x, sets: x.sets.map((y) => ({ ...y, plan: y, done: false, feel: null })) }));
export const setAt = (work: readonly WorkItem[], at: Spot, patch: Partial<WorkSet>): WorkItem[] => work.map((x, i) => (i === at.i ? { ...x, sets: x.sets.map((y, s) => (s === at.s ? { ...y, ...patch } : y)) } : x));
export const flat = (work: readonly WorkItem[]): Spot[] => work.flatMap((x, i) => x.sets.map((_, s) => ({ i, s })));
const same = (a: Spot, b: Spot) => a.i === b.i && a.s === b.s;
export function beside(work: readonly WorkItem[], at: Spot, by: 1 | -1): Spot | null { const all = flat(work); return all[all.findIndex((x) => same(x, at)) + by] ?? null; }
/** The next set that is not done: onward first, then back to anything that was skipped. */
export function nextOpen(work: readonly WorkItem[], at: Spot): Spot | null {
  const all = flat(work), k = all.findIndex((x) => same(x, at));
  return [...all.slice(k + 1), ...all.slice(0, k + 1)].find((x) => !work[x.i].sets[x.s].done) ?? null;
}
export const openIn = (item: WorkItem): number => { const s = item.sets.findIndex((x) => !x.done); return s < 0 ? item.sets.length - 1 : s; };
export const doneSets = (work: readonly WorkItem[]): number => work.reduce((n, x) => n + x.sets.filter((y) => y.done).length, 0);

/** "10 reps at 15 lb", "10 reps, bodyweight", "20 seconds, bodyweight". */
export function setWords(id: VariantId, x: PlanSet): string {
  const unit = unitOf(id), n = `${x.reps} ${x.reps === 1 ? unit.slice(0, -1) : unit}`;
  return x.load ? `${n} at ${loadOf(x)}` : `${n}, ${loadOf(x)}`;
}
export const loadWords = (id: VariantId, load: number | null): string => (load === null ? 'band' : load === 0 ? 'bodyweight' : variant(id).tool === 'two dumbbells' ? `${load} lb each hand` : `${load} lb`);

export type Change = Readonly<{ /** The set that changed, or null when it is for next time. */ at: Spot | null; before: PlanSet | null; say: string }>;
/** What an answer changes in the next set of the same exercise. The person can always undo it. */
export function answerSet(work: readonly WorkItem[], at: Spot, feel: Feel): { work: WorkItem[]; change: Change } {
  const item = work[at.i], set = item.sets[at.s], told = setAt(work, at, { feel }), next = item.sets[at.s + 1], step = unitOf(item.variant) === 'seconds' ? 5 : 2;
  const loaded = !!set.load, idea = nextSet(set.load ?? 0, feel);
  if (!next || next.done) {
    const say = feel === 'right' ? 'Good. Next time starts from here.' : feel === 'easy' ? (loaded ? `Noted. Next time starts at ${idea.load} lb, if you agree.` : `Noted. Next time starts at ${set.reps + step} ${unitOf(item.variant)}, if you agree.`) : loaded ? 'Noted. Next time starts lighter.' : 'Noted. Next time starts with fewer.';
    return { work: told, change: { at: null, before: null, say } };
  }
  // "About right" keeps to the plan: a second set that was meant to be heavier still is. A set the person corrected counts from what they did.
  const base = set.reps === set.plan.reps ? next.reps : set.reps, climb = Math.max(0, (next.load ?? 0) - (set.plan.load ?? 0));
  const load = !loaded ? next.load : feel === 'hard' ? idea.load : feel === 'easy' ? (set.load ?? 0) + Math.max(5, climb) : (set.load ?? 0) + climb;
  const reps = loaded ? (feel === 'hard' ? Math.min(set.reps, idea.reps) : base) : Math.max(step, base + (feel === 'easy' ? step : feel === 'hard' ? -step : 0));
  const level = reps === set.reps && load === set.load, kept = reps === next.reps && load === next.load;
  const say = feel === 'right' ? (level ? 'The same again. That suits you today.' : 'Good. The next one follows the plan.') : feel === 'easy' ? (kept ? 'A step up, as planned.' : loaded ? 'A step up, if you agree.' : 'A little more, if you agree.') : loaded ? idea.say : 'Fewer this time. Nothing to make up.';
  if (kept) return { work: told, change: { at: null, before: null, say } };
  const to = { i: at.i, s: at.s + 1 };
  return { work: setAt(told, to, { reps, load }), change: { at: to, before: { reps: next.reps, load: next.load }, say } };
}
/** Another version of the exercise for the sets that are left. What is done stays as it was. */
export function swapFrom(work: readonly WorkItem[], i: number, id: VariantId, start: StartId | null): WorkItem[] {
  return work.map((x, n) => (n === i ? { ...x, variant: id, sets: x.sets.map((y, s) => { const set = setsFor(id, x.sets.length, start)[s]; return y.done ? y : { ...set, plan: set, done: false, feel: null }; }) } : x));
}
export function lighter(work: readonly WorkItem[], at: Spot): WorkItem[] {
  return work.map((x, i) => (i === at.i ? { ...x, sets: x.sets.map((y) => (y.done ? y : y.load ? { ...y, load: Math.max(5, y.load - 5) } : { ...y, reps: Math.max(3, y.reps - 3) })) } : x));
}

/* ---------------- what was done ---------------- */

export type DoneSet = Readonly<{ reps: number; load: number | null; feel: Feel | null }>;
export type DoneItem = Readonly<{ pattern: PlanItem['pattern']; variant: VariantId; sets: readonly DoneSet[] }>;
export type WorkoutSummary = Readonly<{ name: string; date: Date; seconds: number; items: readonly DoneItem[]; /** Reps times weight, counting both hands. */ pounds: number; reps: number; sets: number; planned: number }>;
export function summarize(name: string, work: readonly WorkItem[], seconds: number): WorkoutSummary {
  const items = work.map((x): DoneItem => ({ pattern: x.pattern, variant: x.variant, sets: x.sets.filter((y) => y.done).map(({ reps, load, feel }) => ({ reps, load, feel })) })).filter((x) => x.sets.length);
  const hands = (id: VariantId) => (variant(id).tool === 'two dumbbells' ? 2 : 1), all = items.flatMap((x) => x.sets.map((y) => ({ ...y, k: hands(x.variant), timed: unitOf(x.variant) === 'seconds' })));
  return { name, date: new Date(), seconds, items, pounds: all.reduce((n, y) => n + y.reps * (y.load ?? 0) * y.k, 0), reps: all.reduce((n, y) => n + (y.timed ? 0 : y.reps), 0), sets: all.length, planned: flat(work).length };
}
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const minutesText = (seconds: number): string => { const m = Math.max(1, Math.round(seconds / 60)); return `${m} ${m === 1 ? 'minute' : 'minutes'}`; };

/** Where a reviewer lands when a later moment is opened directly. */
export function sampleWork(items: readonly PlanItem[], moment: 'rest' | 'all'): { work: WorkItem[]; change: Change | null; seconds: number } {
  const fresh = begin(items);
  if (moment === 'rest') { const one = answerSet(setAt(fresh, { i: 0, s: 0 }, { done: true }), { i: 0, s: 0 }, 'easy'); return { ...one, seconds: 97 }; }
  return { work: fresh.map((x, i) => ({ ...x, sets: x.sets.map((y, s) => ({ ...y, done: true, feel: i === 2 && s === 0 ? 'easy' as const : 'right' as const })) })), change: null, seconds: items.reduce((n, x) => n + x.minutes, 0) * 60 - 84 };
}
