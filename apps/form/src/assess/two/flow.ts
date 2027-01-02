// The checks as the start of a workout: where someone is in it, what each answer does to today's sets, and the rest of the workout after them.
import { leans, yourPlace, type Place } from '../../whole/core/care';
import { daysBetween, TODAY } from '../../whole/core/dates';
import { beginWorkout, carryLoad, finishWorkout, moveWorkout, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Live, PlannedMove, Workout } from '../../whole/core/types';
import { checks, figureOf, standing, type Check, type CheckId, type Side } from '../checks';
import { changesFor, resultOf, type Change, type Said } from '../results';
import { applied, keptOf, putBack, useCheck, type Kept } from '../useCheck';

export const STEPS = ['show', 'count', 'answer', 'feel', 'where', 'easier', 'changed'] as const;
export type Step = (typeof STEPS)[number];
/** The exact place in the checks. Kept with the facts, so coming back another day opens the same one. */
export type At = { id: CheckId; side: Side; step: Step; /** Only correcting an answer. */ edit?: boolean; /** Opened from the finish, so it goes back there. */ from?: 'finish' };
type More = {
  at: At | null; /** Answers of a check that is still going. */ draft: Partial<Record<CheckId, Partial<Said>>>; /** Seconds spent so far. */ spent: number;
  /** They don't feel steady today. */ unsteady: boolean; /** Lines someone put back, by the movement they were. */ back: string[]; /** One check at the start of each of the next workouts. */ spread: boolean;
  /** The rest of this workout is under way or just done. */ running: boolean; /** The easier way was shown. */ eased: CheckId[]; /** Done without the camera after all. */ blind: CheckId[];
};
const MORE: More = { at: null, draft: {}, spent: 0, unsteady: false, back: [], spread: false, running: false, eased: [], blind: [] };
export const moreOf = (k: Kept): More => ({ ...MORE, ...(k.more as Partial<More>) });
const withMore = (f: Facts, more: Partial<More>): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: { ...keptOf(f).more, ...more } } } });

/* ---------------- today's sets ---------------- */

export type Line = {
  /** The movement it was, by id. */ key: string; was: PlannedMove; now: PlannedMove; why: string; check: CheckId | null;
  /** `waiting` for its check, changed, the same as planned, put back by hand, or left out today. */ state: 'waiting' | 'changed' | 'same' | 'back' | 'out';
  /** Sets the check already counts for. */ did: number; change: Change;
};
/** A check that changes nothing by itself works together with this one. */
const WITH: Partial<Record<CheckId, CheckId>> = { ankles: 'chair', hips: 'balance' };
export const goesWith = (id: CheckId): CheckId => WITH[id] ?? id;
const SETS: Partial<Record<CheckId, true>> = { chair: true, pushup: true, side: true };
/** The workout the checks belong to: the first one still to do. */
export const firstWorkout = (f: Pick<Facts, 'workouts'>): Workout | undefined => f.workouts.find((w) => !w.done);
/** Today's sets as they stand. A line stays as planned until its own check is answered, or until the checks are over (`all`). */
export function linesFor(f: Facts, all = false): Line[] {
  const k = keptOf(f), { back } = moreOf(k), base: Facts = k.before ? { ...f, workouts: k.before } : f;
  return changesFor(base, k.said).map((change): Line => {
    const { from: was, to, check, why } = change, answered = !!check && !!k.said[check], waiting = !!check && !answered && !all, undone = back.includes(was.id), now = waiting || undone ? was : to;
    const hurt = k.hurts.find((x: Place) => leans(now.id, x) === 2), did = check && SETS[check] && k.said[check]?.state === 'done' && typeof (k.said[check]!.count ?? k.said[check]!.left) === 'number' ? 1 : 0;
    if (hurt) return { key: was.id, was, now, why: `It works ${yourPlace({ place: hurt })}, so it’s out for today.`, check, state: 'out', did: 0, change };
    const moved = now.id !== was.id || sayMove({ ...now, find: undefined }) !== sayMove({ ...was, find: undefined });
    return { key: was.id, was, now, why, check, state: undone ? 'back' : waiting ? 'waiting' : moved ? 'changed' : 'same', did, change };
  });
}
/** Sets left of a line once the check has counted for its first. */
export const setsLeft = (x: Line) => (x.state === 'out' ? 0 : Math.max(1, x.now.sets.length - x.did));
/** About how long some sets take, with their rests. An estimate. */
export const minutesFor = (sets: number) => Math.max(1, Math.round(sets * 1.6));

/* ---------------- the rest of the workout ---------------- */

/** The strength checks as the sets they were, ready for the log. */
function checkSets(f: Facts): PlannedMove[] {
  const { said } = keptOf(f), out: PlannedMove[] = [], n = (x: unknown) => (typeof x === 'number' && x > 0 ? x : null);
  const chair = n(said.chair?.state === 'done' && said.chair.count), push = n(said.pushup?.state === 'done' && said.pushup.count), left = n(said.side?.state === 'done' && said.side.left), right = n(said.side?.state === 'done' && said.side.right);
  if (chair) out.push({ key: 'check-chair', id: 'sit-to-stand', sets: [{ reps: chair, load: null }] });
  if (push) out.push({ key: 'check-pushup', id: 'check-pushup', sets: [{ reps: push, load: null }] });
  if (left && right) out.push({ key: 'check-side', id: standing(f) ? 'check-lean-left' : 'check-side-left', sets: [{ secs: Math.min(left, right), load: null }] });
  return out;
}
/** Opens the app's own workout on the sets that are left. What the checks already did is logged in it. */
export function carry(was: Facts, now: number): Facts {
  const planned = firstWorkout(was); if (!planned || was.profile.onHold) return was;
  const f: Facts = { ...moveWorkout(was, planned.id, TODAY), live: null }, w = f.workouts.find((x) => x.id === planned.id)!, did = checkSets(f);
  const rest = linesFor(f, true).filter((x) => x.state !== 'out').map((x) => ({ ...x.now, key: x.was.key, sets: x.now.sets.slice(0, setsLeft(x)) })), { spent } = moreOf(keptOf(f));
  const open = beginWorkout(f, { id: w.id, name: w.name, moves: [...did, ...rest] }, now - spent * 1000); if (!open.live) return was;
  const live: Live = { ...open.live, at: did.length, done: Object.fromEntries(did.map((m) => [m.key, m.sets])), draft: { ...(rest[0]?.sets[0] ?? { reps: 8, load: null }) }, seen: ['warm-up', ...did.map((m) => m.key)] };
  return withMore({ ...open, live }, { running: true });
}
/** The plain workout, opened from Today after some checks: the same sets, already fitted. */
export const fitted = (f: Facts): Facts => (f.live ? { ...carry(f, Date.now()), sessions: f.sessions } : f);
/** Ends after the checks. The sets they were are saved. */
export const enough = (f: Facts, now: number): Facts => finishWorkout(carry(f, now), now);
/** Every later workout follows the lines someone kept. A weight found today goes along. */
export function takeUp(f: Facts): Facts {
  const k = keptOf(f), { back } = moreOf(k), base = k.before ?? f.workouts, x = applied(f);
  return { ...x, workouts: x.workouts.map((w) => (w.done ? w : { ...w, moves: w.moves.map((m) => { const old = base.find((b) => b.id === w.id)?.moves.find((o) => o.key === m.key), next = old && back.includes(old.id) ? old : m, found = next.find ? carryLoad(x, next) : next; return found.sets.some((s) => s.load) ? found : next; }) })) };
}
/** The next workouts, each with the check it starts with. */
export const spreadOver = (f: Facts, left: readonly Check[]) => f.workouts.filter((w) => !w.done && daysBetween(TODAY, w.date) > 0).slice(0, left.length).map((w, i) => ({ w, check: left[i] }));

/* ---------------- where someone is ---------------- */

export function useFlow() {
  const form = useForm(), check = useCheck(), { s, set, go } = form, more = moreOf(check);
  const out: Record<CheckId, string | null> = { ...check.out, balance: check.out.balance ?? (more.unsteady ? 'You don’t feel steady today' : null) };
  const mine = checks.filter((c) => !out[c.id] || check.said[c.id]), left = mine.filter((c) => !check.said[c.id]), keep = (m: Partial<More>) => set((f) => withMore(f, m));
  /** Starts, or goes on where it was. */
  const resume = () => {
    if (!check.ready) { go('check-before'); return; } if (!left.length) { go('check-carry'); return; }
    const was = more.at, same = was && !was.edit && left.some((c) => c.id === was.id);
    keep({ at: same ? { ...was, step: was.step === 'count' ? 'show' : was.step } : { id: left[0].id, side: 'left', step: 'show' } }); go('check-do');
  };
  return {
    ...check, more, out, mine, left, next: left[0] ?? null, doneCount: mine.length - left.length, begun: check.ready || Object.keys(check.said).length > 0, keep, resume,
    /** Opens one check, in the workout. */ open: (at: At) => { keep({ at }); go('check-do'); },
    /** Puts a line back to what was planned, or takes the new one again. */ put: (key: string, back: boolean) => keep({ back: back ? [...more.back.filter((x) => x !== key), key] : more.back.filter((x) => x !== key) }),
    /** Said on the page itself, which also has the Undo. */ takeUp: () => set(takeUp), giveBack: () => set(putBack),
    figure: (id: CheckId, side: Side = 'left') => figureOf(s, id, side), known: (id: CheckId) => resultOf(id, check.said[id]).state === 'known',
  };
}
export type Flow = ReturnType<typeof useFlow>;
