// How the plan changes around a sore spot, a limit, an unwell day or time off, as plain functions, and how it changes back.
import { addDays, daysBetween, TODAY } from '../../core/dates';
import { doneMoves, finishWorkout, lighterNow, moveWorkout, swapMove } from '../../core/facts';
import { insteadOf, leans, leftOutBy, limitIds, limits, limitWord, sayLimit, soreSpots, yourPlace, type LimitId, type Spot } from '../../core/care';
import { movementById } from '../../../movements/data/movements';
import type { Facts, PlannedMove, SetGoal, Workout } from '../../core/types';

/** What was planned, and what stands there now, so it can be given back. */
export type Change = { workout: string; key: string; at: number; was: PlannedMove; now: PlannedMove | null; /** They picked it themselves although they would rather not do such movements, so it may come back. */ chosen?: boolean };
export type Hold = { from: 'sign' | 'answers'; items: string[]; since: string; /** They asked, and it is still no. */ said?: 'not-yet' | 'unclear' };
export type Away = { since: string; ill: boolean; why: string };
export type Kept = {
  sore: Spot[]; changes: Change[]; hold: Hold | null; away: Away | null;
  /** Safety answers, and the day they were given. */ answers: string[] | null; answered: string | null;
  /** Body weight in pounds, newest first. Missing means the sample's own. */ weights?: { date: string; lb: number }[]; weightOff: boolean;
  /** What a doctor or therapist said to avoid, in their own words. */ avoid: string; /** Set-up heard of a sore spot it has no name for. */ other: boolean;
  /** The day they started again after time off. */ back?: string;
  /** What this person chose to let the phone read. */ reads: string[];
};
export const start: Kept = { sore: [], changes: [], hold: null, away: null, answers: null, answered: null, weightOff: false, reads: [], avoid: '', other: false };
export const keptOf = (f: Pick<Facts, 'areas'>): Kept => ({ ...start, ...(f.areas.body as Partial<Kept> | undefined), sore: soreSpots(f) });
export const keep = (f: Facts, patch: Partial<Kept>): Facts => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, ...patch } } });

/* ---------------- lighter ---------------- */

const round5 = (lb: number) => Math.max(5, Math.round(lb / 5) * 5);
/** A share of the weight in steps of 5 lb, always at least one step less, and no more than `most` sets. */
export function ease(sets: readonly SetGoal[], share = 0.8, most = 2): SetGoal[] {
  return sets.slice(0, Math.max(1, Math.min(most, sets.length))).map((s) => ({ ...s, load: s.load ? Math.min(round5(s.load * share), Math.max(5, s.load - 5)) : s.load }));
}
const same = (a: PlannedMove, b: PlannedMove) => a.id === b.id && JSON.stringify(a.sets) === JSON.stringify(b.sets);

/* ---------------- around what is sore or hard ---------------- */

/** One movement as it should stand for this person now: itself, lighter, another one, or nothing. `rather` also swaps what they would rather not do, which otherwise stays theirs to choose. */
function fitted(f: Facts, w: Workout, was: PlannedMove, taken: readonly string[], rather = false): PlannedMove | null {
  const m = movementById[was.id], asks = (word: 'cant' | 'rather') => (m ? limitIds.find((x) => limitWord(f, x) === word && limits[x].out(m)) : undefined), hard = asks('cant') ?? (rather ? asks('rather') : undefined);
  const spots = soreSpots(f).filter((x) => x.feel !== 'careful' && x.how !== 'keep' && leans(was.id, x.place) && (x.feel !== 'sore' || daysBetween(w.date, x.ask) >= 0)), out = spots.filter((x) => leftOutBy(x, was.id));
  if (!hard && !out.length) { const easy = spots.find((x) => x.stage > 0); return easy ? { ...was, sets: ease(was.sets), why: `Lighter while ${yourPlace(easy)} settles` } : was; }
  if (!hard && out.every((x) => x.feel === 'sore' && x.how === 'light')) return { ...was, sets: ease(was.sets), why: `Lighter while ${yourPlace(out[0])} is sore` };
  const id = out.some((x) => x.how === 'out') ? null : insteadOf(f, was.id, taken); if (!id) return null;
  const words = out.length ? `Leaves ${yourPlace(out[0])} alone` : limits[hard!].why, made = swapMove({ ...f, workouts: [{ ...w, moves: [was] }] }, w.id, was.key, id, words).workouts[0].moves[0];
  return { ...made, sets: made.sets.slice(0, Math.max(1, was.sets.length)) };
}
/** Nobody has touched this change since it was made. */
const stands = (w: Workout, c: Change) => { const m = w.moves.find((x) => x.key === c.key); return c.now ? !!m && same(m, c.now) : !m; };
/** Puts back what was planned, except where someone has changed it since. */
function original(w: Workout, changes: readonly Change[]): PlannedMove[] {
  const moves = [...w.moves];
  for (const c of [...changes].filter((x) => x.workout === w.id).sort((a, b) => a.at - b.at)) {
    const at = moves.findIndex((m) => m.key === c.key);
    if (c.now === null) { if (at < 0) moves.splice(Math.min(c.at, moves.length), 0, c.was); } else if (at >= 0 && same(moves[at], c.now)) moves[at] = c.was;
  }
  return moves;
}
/** Goes through every workout still to come and makes it fit what is sore and what is hard, starting from what was planned. */
export function settle(f: Facts, rather: readonly LimitId[] = []): Facts {
  const before = keptOf(f).changes, changes: Change[] = [];
  const workouts = f.workouts.map((w) => {
    if (w.done || w.date < TODAY || f.live?.workoutId === w.id) { changes.push(...before.filter((c) => c.workout === w.id)); return w; }
    const planned = original(w, before), taken = planned.map((m) => m.id), moves: PlannedMove[] = [];
    planned.forEach((was, at) => {
      // What they would rather not do is never put back, and one they chose themselves is never taken away.
      const m = movementById[was.id], old = before.find((c) => c.workout === w.id && c.key === was.key && stands(w, c)), fresh = !!m && rather.some((x) => limits[x].out(m)), swap = fresh || (!!old && !old.chosen), chosen = !swap && !!m && limitIds.some((x) => limitWord(f, x) === 'rather' && limits[x].out(m)), now = fitted(f, w, was, [...taken, ...moves.map((m) => m.id)], swap);
      if (now !== was) changes.push({ workout: w.id, key: was.key, at, was, now, ...(chosen && { chosen }) });
      if (now) moves.push(now);
    });
    // A workout never ends up empty. With nothing left, the plan keeps the day and says so.
    return { ...w, moves, minutes: Math.max(5, w.minutes + 3 * (countOf(moves) - countOf(w.moves))) };
  });
  return keep({ ...f, workouts }, { changes });
}
const countOf = (moves: readonly PlannedMove[]) => moves.reduce((n, m) => n + m.sets.length, 0);
/** The rest of a workout that is already under way. Sets that are done stay as they are. */
export function settleLive(f: Facts): Facts {
  const { live } = f; if (!live) return f;
  const w: Workout = { id: 'live', name: live.name, date: TODAY, minutes: 0, moves: live.moves }, taken = live.moves.map((m) => m.id), later: PlannedMove[] = [];
  live.moves.slice(live.at + 1).forEach((m) => { const now = fitted(f, w, m, [...taken, ...later.map((x) => x.id)]); if (now) later.push(now); });
  return { ...f, live: { ...live, moves: [...live.moves.slice(0, live.at + 1), ...later] } };
}

/* ---------------- a sore spot over time ---------------- */

export type Answer = 'gone' | 'better' | 'same' | 'worse' | 'again';
export const answerWord: Record<Answer, string> = { gone: 'Gone', better: 'Better', same: 'About the same', worse: 'Worse', again: 'It hurts again' };
let made = 0;
/** How long before Form asks again: the day after tomorrow's training for soreness, three days for something that hurts. */
export const ASK = { sore: 2, hurts: 3, wait: 7, careful: 14 } as const;
export const newSpot = (x: Pick<Spot, 'place' | 'side' | 'feel'> & Partial<Spot>): Spot => ({ id: `spot-${(made += 1)}`, since: TODAY, ask: addDays(TODAY, ASK[x.feel]), how: x.feel === 'sore' ? 'light' : 'swap', stage: 0, log: [{ date: TODAY, word: feelWord[x.feel] }], ...x });
export const feelWord: Record<Spot['feel'], string> = { sore: 'Sore or stiff', hurts: 'Hurts when used', wait: 'Waiting to be looked at', careful: 'An old spot' };
const isSame = (a: Spot, b: Spot) => a.place === b.place && a.side === b.side;
/** Adds a spot, or replaces what was said about the same place before. One that waits to be looked at keeps waiting, whatever is said later. */
export function addSpot(f: Facts, spot: Spot): Facts {
  const list = keptOf(f).sore, old = list.find((x) => isSame(x, spot));
  if (old?.feel === 'wait' && spot.feel !== 'wait') return changeSpot(f, old.id, { log: [...spot.log, ...old.log] });
  return settle(keep(f, { other: false, sore: [old ? { ...spot, signs: [...new Set([...(spot.signs ?? []), ...(old.signs ?? [])])], id: old.id, since: old.since, log: [...spot.log, ...old.log] } : spot, ...list.filter((x) => x !== old)] }));
}
export const dropSpot = (f: Facts, id: string): Facts => settle(keep(f, { sore: keptOf(f).sore.filter((x) => x.id !== id) }));
export const changeSpot = (f: Facts, id: string, patch: Partial<Spot>): Facts => settle(keep(f, { sore: keptOf(f).sore.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
/** What an answer does: gone and better give movements back one step at a time, the same waits, worse stops and points to someone. */
export function answerSpot(f: Facts, spot: Spot, said: Answer): Facts {
  const log = [{ date: TODAY, word: answerWord[said] }, ...spot.log];
  if (said === 'worse') return changeSpot(f, spot.id, { feel: 'wait', stage: 0, how: spot.how === 'out' ? 'out' : 'swap', signs: [...(spot.signs ?? []), 'worse'], ask: addDays(TODAY, ASK.wait), log });
  if (said === 'again') return changeSpot(f, spot.id, { feel: 'hurts', stage: 0, how: 'swap', since: TODAY, ask: addDays(TODAY, ASK.hurts), log });
  if (said === 'same') return changeSpot(f, spot.id, { ask: addDays(TODAY, spot.feel === 'careful' ? ASK.careful : ASK.hurts), log });
  if (spot.feel === 'sore' || spot.feel === 'careful' || (spot.stage === 2 && said === 'gone')) return dropSpot(f, spot.id);
  const stage = said === 'gone' ? 2 : (Math.min(2, spot.stage + 1) as 1 | 2);
  return changeSpot(f, spot.id, { stage, ask: addDays(TODAY, ASK.hurts + 1), log });
}
/** Two weeks without getting better is a reason to have it looked at. */
export const long = (spot: Spot) => spot.feel === 'hurts' && spot.stage === 0 && daysBetween(spot.since, TODAY) >= 14;
export const due = (spot: Spot) => spot.feel !== 'wait' && daysBetween(spot.ask, TODAY) >= 0;

/* ---------------- on hold, and after ---------------- */

/** Every workout waits. What was logged so far is saved first. There is no Undo: only having been seen opens it again. */
export function putAway(f: Facts, hold: Omit<Hold, 'since'>, now: number): Facts {
  const saved = f.live && doneMoves(f.live).length ? finishWorkout(f, now) : { ...f, live: null }, was = keptOf(f).hold;
  return keep({ ...saved, profile: { ...saved.profile, onHold: true } }, { hold: { ...hold, since: was?.since ?? TODAY, items: [...new Set([...(was?.items ?? []), ...hold.items])] } });
}
/** A spot someone was told is fine to train comes back lighter first. */
export const cleared = (x: Spot): Partial<Spot> => ({ feel: 'hurts', stage: 1, signs: [], ask: addDays(TODAY, 4), log: [{ date: TODAY, word: 'Seen. They said go ahead' }, ...x.log] });
export type Said = 'go' | 'limits' | 'not-yet' | 'unclear';
/** What someone was told to leave out counts as not possible for now. */
export const leaving = (profile: Facts['profile'], out: readonly string[]) => out.reduce((p, x) => sayLimit(p, x as LimitId, 'cant'), profile);
/** What they were told. Form repeats it and never says it itself. */
export function seen(f: Facts, said: Said, out: readonly string[] = []): Facts {
  const k = keptOf(f); if (said === 'not-yet' || said === 'unclear') return keep(f, { hold: { from: 'answers', items: [], since: TODAY, ...k.hold, said } });
  // The same yes covers the spot that started the hold.
  const sore = k.sore.map((x) => (x.feel === 'wait' && (k.hold ? x.signs?.some((id) => k.hold?.items.includes(id)) : !x.signs?.length) ? { ...x, ...cleared(x) } : x));
  const open: Facts = { ...keep(f, { sore }), profile: { ...leaving(f.profile, out), onHold: false } };
  return settle(k.hold?.from === 'sign' ? comeBack(keep(open, { hold: null }), TODAY, 'easy', 1) : keep(open, { hold: null }));
}

/* ---------------- unwell days and time off ---------------- */

const edit = (f: Facts, id: string, make: (w: Workout) => Workout): Facts => ({ ...f, workouts: f.workouts.map((w) => (w.id === id ? make(w) : w)) });
/** Two lighter sets of the first movements; the last one is left out. */
export const lighten = (f: Facts, id: string): Facts => edit(f, id, (w) => { const moves = w.moves.slice(0, Math.max(1, Math.min(4, w.moves.length - 1))).map((m) => ({ ...m, sets: ease(m.sets), why: 'Lighter today' })); return { ...w, moves, minutes: Math.max(10, Math.round((countOf(moves) * 3) / 5) * 5) }; });
/** What is left of an open workout: less weight and no more than two sets each. Sets that are done stay. */
export function easeLive(f: Facts): Facts {
  const g = lighterNow(f), { live } = g; if (!live) return f;
  return { ...g, live: { ...live, moves: live.moves.map((m, i) => (i > live.at ? { ...m, sets: ease(m.sets), why: 'Lighter today' } : m)) } };
}
/** Lets today's workout go. Nothing is added anywhere to make up for it. */
export const letGo = (f: Facts, id: string): Facts => ({ ...f, workouts: f.workouts.filter((w) => w.id !== id) });
export const tomorrow = (f: Facts, id: string): Facts => moveWorkout(f, id, addDays(TODAY, 1));
const ahead = (f: Facts) => f.workouts.filter((w) => !w.done && w.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date));
const shift = (f: Facts, days: number): Facts => ({ ...f, workouts: f.workouts.map((w) => (!w.done && w.date >= TODAY ? { ...w, date: addDays(w.date, days) } : w)) });
/** Everything waits. The plan moves a week on and can be picked up sooner or later. */
export const goAway = (f: Facts, why: string, ill: boolean): Facts => keep(shift(f, 7), { away: { since: TODAY, why, ill } });
/** Days since the last real workout. */
export const daysOff = (f: Pick<Facts, 'sessions'>) => { const last = f.sessions.find((s) => !s.snack); return last ? daysBetween(last.date, TODAY) : 0; };
/** A long quiet stretch nobody mentioned, until they start again. */
export const quietFor = (f: Facts) => { const days = daysOff(f), { back } = keptOf(f); return days >= 10 && !(back && daysBetween(back, TODAY) < days) ? days : 0; };
export type Pace = 'easy' | 'easier' | 'same';
/** How many workouts are lighter, and where the first one begins. Longer away means more steps. */
export function stepsBack(days: number, pace: Pace): number[] {
  if (pace === 'same') return []; const [n, from] = days <= 3 ? [1, 0.85] : days <= 9 ? [2, 0.7] : [3, 0.6], steps = pace === 'easier' ? n + 1 : n;
  return Array.from({ length: steps }, (_, i) => Math.round((from + ((1 - from) * i) / steps) * 100) / 100);
}
/** The plan starts again on `date`, with the same days between workouts. The first ones are lighter. */
export function comeBack(f: Facts, date: string, pace: Pace, days: number): Facts {
  const list = ahead(f); if (!list.length) return keep(f, { away: null, back: TODAY });
  const moved = shift(f, daysBetween(list[0].date, date)), steps = stepsBack(days, pace), ids = list.map((w) => w.id);
  return keep({ ...moved, workouts: moved.workouts.map((w) => { const share = steps[ids.indexOf(w.id)]; if (!share) return w; const moves = w.moves.map((m) => ({ ...m, sets: ease(m.sets, share), why: 'Lighter on the way back' })); return { ...w, moves, minutes: Math.max(10, Math.round((countOf(moves) * 3) / 5) * 5) }; }) }, { away: null, back: TODAY });
}
