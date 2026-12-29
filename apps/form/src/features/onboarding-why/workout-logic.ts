// A workout as it happens: what is done, what comes next and what an answer changes. Pure and local.
import { loadOf, nextSet, setsFor, variant, type Feel, type PatternId, type PlanItem, type PlanSet, type StartId, type VariantId } from './model';
import { eachSide, unitOf } from './plan-logic';

export type WorkSet = PlanSet & Readonly<{ /** What the plan had for this set, before any answer. */ plan: PlanSet; /** The version this set is done with. A swap only changes the sets that are left. */ variant: VariantId; done: boolean; feel: Feel | null }>;
/** `variant` is the version for the sets that are left. `plans` keeps the full sets of every version used today, the plan's own one first. */
export type WorkItem = Omit<PlanItem, 'sets'> & Readonly<{ sets: readonly WorkSet[]; plans: readonly VersionPlan[] }>;
type VersionPlan = Readonly<{ variant: VariantId; sets: readonly PlanSet[] }>;
export type Spot = Readonly<{ i: number; s: number }>;

export const begin = (items: readonly PlanItem[]): WorkItem[] => items.map((x) => ({ ...x, plans: [{ variant: x.variant, sets: x.sets }], sets: x.sets.map((y) => ({ ...y, plan: y, variant: x.variant, done: false, feel: null })) }));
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
  const unit = unitOf(id), n = `${x.reps} ${x.reps === 1 ? unit.slice(0, -1) : unit}${eachSide(id)}`;
  return x.load ? `${n} at ${loadOf(x)}` : `${n}, ${loadOf(x)}`;
}
export const loadWords = (id: VariantId, load: number | null): string => (load === null ? 'band' : load === 0 ? 'bodyweight' : eachHand(id) ? `${load} lb each hand` : `${load} lb`);

export type Change = Readonly<{ /** The set that changed, or null when it is for next time. */ at: Spot | null; before: PlanSet | null; say: string; /** The exercise as it was before a swap, or before it was made lighter. */ item?: Readonly<{ i: number; was: WorkItem }>; /** What an answer had changed before the swap. It comes back with Undo. */ prior?: Change | null }>;
const stepOf = (id: VariantId): number => (unitOf(id) === 'seconds' ? 5 : 2);
/** What an answer changes in the next set of the same exercise. The person can always undo it. */
export function answerSet(work: readonly WorkItem[], at: Spot, feel: Feel): { work: WorkItem[]; change: Change } {
  const item = work[at.i], set = item.sets[at.s], told = setAt(work, at, { feel }), next = item.sets[at.s + 1], step = stepOf(set.variant);
  if (!next || next.done) return { work: told, change: { at: null, before: null, say: nextWords(told[at.i], feel) } };
  if (next.variant !== set.variant) return { work: told, change: { at: null, before: null, say: 'Noted. The next set is the other version.' } };
  const loaded = !!set.load, idea = nextSet(set.load ?? 0, feel);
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
export const leftIn = (item: WorkItem): number => item.sets.filter((x) => !x.done).length;
/** Another version of the exercise for the sets that are left. What is done stays as it was. */
export function swapFrom(work: readonly WorkItem[], i: number, id: VariantId, start: StartId | null): { work: WorkItem[]; change: Change } {
  const was = work[i], plan = was.plans.find((x) => x.variant === id) ?? { variant: id, sets: setsFor(id, was.sets.length, start) };
  const now: WorkItem = { ...was, variant: id, plans: was.plans.includes(plan) ? was.plans : [...was.plans, plan], sets: was.sets.map((y, s) => (y.done ? y : { ...plan.sets[s], plan: plan.sets[s], variant: id, done: false, feel: null })) };
  return { work: work.map((x, n) => (n === i ? now : x)), change: { at: null, before: null, say: `${variant(id).name.split(',')[0]} for the ${leftIn(was) === 1 ? 'set that is' : 'sets that are'} left.`, item: { i, was } } };
}
export function lighter(work: readonly WorkItem[], at: Spot): { work: WorkItem[]; change: Change } {
  const was = work[at.i], loaded = was.sets.some((y) => !y.done && y.load);
  const now = { ...was, sets: was.sets.map((y) => (y.done ? y : y.load ? { ...y, load: Math.max(5, y.load - 5) } : { ...y, reps: Math.max(3, y.reps - 3) })) };
  return { work: work.map((x, i) => (i === at.i ? now : x)), change: { at: null, before: null, say: `${loaded ? 'Lighter' : 'Shorter'} for the ${leftIn(was) === 1 ? 'set that is' : 'sets that are'} left.`, item: { i: at.i, was } } };
}
/** Takes a swap back. Sets done since then stay as they were done. */
export const restore = (work: readonly WorkItem[], { i, was }: NonNullable<Change['item']>): WorkItem[] => work.map((x, n) => (n === i ? { ...was, plans: x.plans, sets: was.sets.map((y, s) => (x.sets[s].done ? x.sets[s] : y)) } : x));

/* ---------------- next time ---------------- */

/** An exercise that will be different next time, with all its new sets, and what the plan had for it. */
export type NextTime = Readonly<{ pattern: PatternId; variant: VariantId; sets: readonly PlanSet[]; was: readonly PlanSet[] }>;
/** What today says about next time. The last answer decides, counted from what was really done. Null when the plan stays as it is. */
export function nextFor(item: WorkItem): NextTime | null {
  const last = [...item.sets].reverse().find((x) => x.done), own = item.plans[0];
  if (!last) return null;
  // Next time starts from the version that was done last. Going back to one that didn't work would ignore what was said.
  const id = last.variant, plan = (item.plans.find((x) => x.variant === id) ?? own).sets, s = item.sets.reduce((at, x, i) => (x.done && x.variant === id && x.feel !== null ? i : at), -1), told = s < 0 ? null : item.sets[s];
  let sets = plan;
  if (told) {
    const step = stepOf(id), loaded = !!told.load, down = told.feel === 'hard', up = told.feel === 'easy', floor = down && loaded && told.load! <= 5;
    const load = loaded ? (up ? told.load! + 5 : down ? Math.max(5, told.load! - 5) : told.load!) : 0, reps = up && !loaded ? told.reps + step : down && (!loaded || floor) ? told.reps - step : told.reps;
    const more = load - (plan[s].load ?? 0), longer = reps - plan[s].reps;
    sets = plan.map((x) => ({ reps: Math.max(step, x.reps + longer), load: x.load ? Math.max(5, x.load + more) : x.load }));
  }
  const level = id === own.variant && sets.every((x, i) => x.reps === own.sets[i].reps && x.load === own.sets[i].load);
  return level ? null : { pattern: item.pattern, variant: id, sets, was: own.sets };
}
/** Where an exercise starts next time: "15 lb", or "12 reps" when the weight stays or there is none. */
export function startWords(next: NextTime): string {
  const [first] = next.sets;
  return first.load && next.sets.some((x, i) => x.load !== next.was[i]?.load) ? `${first.load} lb` : `${first.reps} ${unitOf(next.variant)}`;
}
const total = (sets: readonly PlanSet[]): number => sets.reduce((n, x) => n + x.reps * (x.load || 1), 0);
export const goesUp = (next: NextTime): boolean => total(next.sets) > total(next.was);
function nextWords(item: WorkItem, feel: Feel): string {
  const next = nextFor(item);
  if (!next) return feel === 'right' ? 'Good. Next time stays as planned.' : 'Noted. Next time stays as planned.';
  return `${feel === 'right' ? 'Good' : 'Noted'}. Next time starts at ${startWords(next)}${feel === 'easy' ? ', if you agree' : ''}.`;
}

/* ---------------- what was done ---------------- */

export type DoneSet = Readonly<{ reps: number; load: number | null; feel: Feel | null }>;
/** Sets done one after the other with the same version. A swap in the middle of an exercise makes two of these. */
export type DoneItem = Readonly<{ pattern: PatternId; variant: VariantId; sets: readonly DoneSet[] }>;
export type WorkoutSummary = Readonly<{ name: string; date: Date; seconds: number; items: readonly DoneItem[]; /** Only what the answers really change next time. */ next: readonly NextTime[]; /** Reps times weight, counting both hands and both sides. */ pounds: number; reps: number; sets: number; planned: number; /** It ended because the person felt unwell. */ unwell: boolean }>;
export const eachHand = (id: VariantId): boolean => variant(id).tool === 'two dumbbells';
export function summarize(name: string, work: readonly WorkItem[], seconds: number, unwell = false): WorkoutSummary {
  const items = work.flatMap((x) => x.sets.filter((y) => y.done).reduce<DoneItem[]>((all, { reps, load, feel, variant: id }) => {
    const last = all[all.length - 1], set = { reps, load, feel };
    return last?.variant === id ? [...all.slice(0, -1), { ...last, sets: [...last.sets, set] }] : [...all, { pattern: x.pattern, variant: id, sets: [set] }];
  }, []));
  const all = items.flatMap((x) => x.sets.map((y) => ({ ...y, k: (eachHand(x.variant) ? 2 : 1) * (eachSide(x.variant) ? 2 : 1), sides: eachSide(x.variant) ? 2 : 1, timed: unitOf(x.variant) === 'seconds' })));
  // Nothing goes up after a day that ended because someone felt unwell.
  const next = work.map(nextFor).filter((x): x is NextTime => x !== null && !(unwell && goesUp(x)));
  return { name, date: new Date(), seconds, items, next, pounds: all.reduce((n, y) => n + y.reps * (y.load ?? 0) * y.k, 0), reps: all.reduce((n, y) => n + (y.timed ? 0 : y.reps * y.sides), 0), sets: all.length, planned: flat(work).length, unwell };
}
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const minutesText = (seconds: number): string => { const m = Math.max(1, Math.round(seconds / 60)); return `${m} ${m === 1 ? 'minute' : 'minutes'}`; };

/** Where a reviewer lands when a later moment is opened directly. */
export function sampleWork(items: readonly PlanItem[], moment: 'rest' | 'all'): { work: WorkItem[]; change: Change | null; seconds: number } {
  const fresh = begin(items);
  if (moment === 'rest') { const one = answerSet(setAt(fresh, { i: 0, s: 0 }, { done: true }), { i: 0, s: 0 }, 'easy'); return { ...one, seconds: 97 }; }
  // Everything about right, and the first weighted exercise a little easy at the end, so a change for next time shows.
  const easy = fresh.findIndex((x) => x.sets.some((y) => y.load));
  return { work: fresh.map((x, i) => ({ ...x, sets: x.sets.map((y, s) => ({ ...y, done: true, feel: i === easy && s === x.sets.length - 1 ? 'easy' as const : 'right' as const })) })), change: null, seconds: items.reduce((n, x) => n + x.minutes, 0) * 60 - 84 };
}
