// The checks as the start of a workout: where someone is in it, what each answer does to today's sets, and the rest of the workout after them.
import { leans, yourPlace, type Place } from '../../whole/core/care';
import { daysBetween, TODAY } from '../../whole/core/dates';
import { beginWorkout, carryLoad, finishWorkout, moveWorkout, sayMove } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Live, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { checkById, figureOf, standing, type Check, type CheckId, type Side } from '../checks';
import { changesFor, resultOf, type Change, type Effort, type Said } from '../results';
import { applied, keptOf, putBack, useCheck, type Kept } from '../useCheck';

export const STEPS = ['show', 'count', 'answer', 'feel', 'where', 'easier', 'unseen', 'changed'] as const;
export type Step = (typeof STEPS)[number];
/** The exact place in the checks. Kept with the facts, so coming back another day opens the same one. */
export type At = { id: CheckId; side: Side; step: Step; /** Only correcting an answer. */ edit?: boolean; /** Opened from the finish, so it goes back there. Or added on a later day, so it ends by asking about the plan. */ from?: 'finish' | 'later' };
type More = {
  at: At | null; /** Answers of a check that is still going. */ draft: Partial<Record<CheckId, Partial<Said>>>; /** Seconds spent so far. */ spent: number;
  /** Lines someone put back, by the movement they were. */ back: string[]; /** One more check at the start of each of the next workouts. */ spread: boolean;
  /** The rest of this workout is under way or just done. */ running: boolean; /** Done without the camera after all. */ blind: CheckId[];
  /** How many more they could have done after the first real set, and the sets as they were. */ first: { key: string; effort: Effort; was: SetGoal[] } | null; /** That question is over. */ asked: boolean;
};
const MORE: More = { at: null, draft: {}, spent: 0, back: [], spread: false, running: false, blind: [], first: null, asked: false };
export const moreOf = (k: Kept): More => ({ ...MORE, ...(k.more as Partial<More>) });
const withMore = (f: Facts, more: Partial<More>): Facts => ({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: { ...keptOf(f).more, ...more } } } });

/* ---------------- today's sets ---------------- */

export type Line = {
  /** The movement it was, by id. */ key: string; was: PlannedMove; now: PlannedMove; why: string; check: CheckId | null;
  /** `waiting` for its check, changed, the same as planned, put back by hand, or left out today. */ state: 'waiting' | 'changed' | 'same' | 'back' | 'out';
  /** Sets the check already counts for. */ did: number; /** Its check is one of those asked about. */ asked: boolean; change: Change;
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
    if (hurt) return { key: was.id, was, now, why: `It works ${yourPlace({ place: hurt })}, so it’s out for today.`, check, state: 'out', did: 0, asked: false, change };
    const moved = now.id !== was.id || sayMove({ ...now, find: undefined }) !== sayMove({ ...was, find: undefined });
    return { key: was.id, was, now, why, check, state: undone ? 'back' : waiting ? 'waiting' : moved ? 'changed' : 'same', did, asked: !!check && (!k.only || k.only.includes(check)), change };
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

/* ---------------- the first real set ---------------- */

/** The movement of the first real set, once it is logged and while there is more to do. Sets that were checks don't count. */
export function firstSet(f: Facts): PlannedMove | null {
  const { live } = f, more = moreOf(keptOf(f)); if (!live || live.snack || !more.running || more.asked || live.at >= live.moves.length) return null;
  return live.moves.find((m) => !m.key.startsWith('check-') && live.done[m.key]?.length) ?? null;
}
const step = (x: SetGoal, by: number): SetGoal => (x.secs ? { ...x, secs: Math.max(5, x.secs + by * 5) } : x.reps ? { ...x, reps: Math.max(3, Math.min(12, x.reps + by * 2)) } : x);
/** The sets left of that movement follow how many more someone could have done: two fewer, the same, or two more. Ours, and only for today. */
export function fitRest(f: Facts, effort: Effort | null): Facts {
  const more = moreOf(keptOf(f)), m = firstSet(f), { live } = f; if (!m || !live) return f;
  const was = more.first?.was ?? m.sets, did = live.done[m.key].length, by = effort === 'hard' ? -1 : effort === 'easy' ? 1 : 0, sets = was.map((x, i) => (i < did ? x : step(x, by))), here = live.moves[live.at].key === m.key;
  return withMore({ ...f, live: { ...live, moves: live.moves.map((x) => (x.key === m.key ? { ...x, sets } : x)), draft: here ? { ...sets[live.set], load: live.draft.load } : live.draft } }, { first: effort ? { key: m.key, effort, was } : null });
}

/* ---------------- where someone is ---------------- */

/** The two asked about on day one. They set the most sets, and both are done as sets anyway. */
export const SHORT: CheckId[] = ['chair', 'pushup'];
/** The others, in the order they are offered. */
const OTHERS: CheckId[] = ['shoulders', 'balance', 'hips', 'side', 'ankles'];
/** Only a check that can change something by itself is offered: the knee up works with standing on one leg, and the knee to the wall with an easy chair. */
const useful = (id: CheckId, said: Partial<Record<CheckId, Said>>) => (id === 'hips' ? said.balance?.state === 'done' : id === 'ankles' ? said.chair?.effort === 'easy' && !said.chair.hands : true);

export function useFlow() {
  const form = useForm(), check = useCheck(), { s, set, go } = form, more = moreOf(check);
  const { out, said } = check, only = check.only ?? SHORT, mine = only.map((id) => checkById[id]).filter((c) => !out[c.id] || said[c.id]), left = mine.filter((c) => !said[c.id]), keep = (m: Partial<More>) => set((f) => withMore(f, m));
  /** Any other check, any day. */ const others = OTHERS.filter((id) => !only.includes(id) && !out[id] && useful(id, said)).map((id) => checkById[id]);
  /** Starts, or goes on where it was. */
  const resume = () => {
    if (!check.ready) { go('check-before'); return; } if (!left.length) { go('check-carry'); return; }
    const was = more.at, same = was && !was.edit && left.some((c) => c.id === was.id);
    keep({ at: same ? { ...was, step: was.step === 'count' ? 'show' : was.step } : { id: left[0].id, side: 'left', step: 'show' } }); go('check-do');
  };
  return {
    ...check, more, mine, left, others, /** One more is fine on day one, and it is never needed. */ canAdd: !check.finished && !left.length && only.length <= SHORT.length && others.length > 0, next: left[0] ?? null, doneCount: mine.length - left.length, begun: check.ready || Object.keys(check.said).length > 0, keep, resume,
    /** Adds one of the others and opens it. */ add: (id: CheckId, from?: At['from']) => { check.patch({ only: [...only, id] }); keep({ at: { id, side: 'left', step: 'show', from } }); go('check-do'); },
    /** Opens one check, in the workout. */ open: (at: At) => { keep({ at }); go('check-do'); },
    /** Puts a line back to what was planned, or takes the new one again. */ put: (key: string, back: boolean) => keep({ back: back ? [...more.back.filter((x) => x !== key), key] : more.back.filter((x) => x !== key) }),
    /** Said on the page itself, which also has the Undo. */ takeUp: () => set(takeUp), giveBack: () => set(putBack),
    figure: (id: CheckId, side: Side = 'left') => figureOf(s, id, side), known: (id: CheckId) => resultOf(id, check.said[id]).state === 'known',
  };
}
export type Flow = ReturnType<typeof useFlow>;
