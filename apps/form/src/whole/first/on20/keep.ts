// What the chat hands to the app, and how the app keeps it: the plan, what to leave alone, and everything the coach knows,
// in the person's own words. Telling the coach something later goes through the same understanding.
import { fromFirst } from '../../core/facts';
import type { Facts, FirstResult } from '../../core/types';
import { answer, askFor, begin, type Session } from './coach';
import { MOVES, NOTHING, avoids, type Known, type Units } from './model';
import { leaveAlone, makePlan, type Because, type PlanMove } from './plan';

/** Kept in `areas.about`. `planned` is set when the plan in the app was made from this. */
export type Kept = { known: Known; units: Units; planned: boolean };
const spoken = (b: Because) => (b.said ? `You said “${b.said}”. ${b.line}` : b.line);
const moved = (moves: readonly PlanMove[]): FirstResult['moves'] => moves.map((m) => ({ id: m.id, sets: m.sets, amount: m.count, unit: m.unit, why: spoken(m.why), instead: m.instead ?? undefined }));

export function resultOf(known: Known, units: Units): FirstResult {
  const plan = makePlan(known), about: Kept = { known, units, planned: true };
  return {
    name: known.name, planName: plan.second ? 'Legs and balance' : 'Full body', minutes: plan.minutes, days: [...plan.days], units, rest: plan.rest,
    moves: moved(plan.moves), second: plan.second ? { name: 'Upper body', moves: moved(plan.second) } : undefined,
    onHold: plan.hold === 'clear', limits: MOVES.filter((m) => avoids(m, known.limits[m])), avoid: leaveAlone(known), about,
  };
}

export const keptOf = (f: Facts): Kept => (f.areas.about as Kept | undefined) ?? { known: { ...NOTHING, name: f.profile.name, nameSure: true }, units: f.profile.units, planned: false };
/** The conversation, carried on from what is kept. */
export const carryOn = ({ known, units }: Kept): Session => ({ ...begin(known.name, known.nameFrom, units), known, units, done: true, ask: askFor('more', known, units) });

/** Keeps something new. Workouts still to come are made again when the plan it leads to is different; done ones stay. */
export function keep(f: Facts, known: Known): Facts {
  const was = keptOf(f), result = resultOf(known, was.units), about: Kept = { ...was, known }, next: Facts = {
    ...f, profile: { ...f.profile, name: known.name || f.profile.name, limits: result.limits ?? [], avoid: result.avoid, onHold: was.planned ? result.onHold : f.profile.onHold || result.onHold }, areas: { ...f.areas, about },
  };
  const plan = (r: FirstResult) => JSON.stringify([r.moves, r.second, r.days, r.minutes]);
  if (!was.planned || plan(resultOf(was.known, was.units)) === plan(result)) return next;
  const done = f.workouts.filter((w) => w.done || w.id === f.live?.workoutId), taken = new Set(done.map((w) => w.date)), stamp = f.workouts.length;
  return { ...next, workouts: [...done, ...fromFirst(f, result).workouts.filter((w) => !taken.has(w.date)).map((w) => ({ ...w, id: `${w.id}-${stamp}${done.length}` }))] };
}

export type Told = { reply: string; /** Null when nothing was understood. */ known: Known | null; urgent: boolean };
/** Something said to the coach outside the first conversation. */
export function tell(f: Facts, words: string): Told {
  const before = carryOn(keptOf(f)), after = answer(before, words, 'typed'), turn = after.turns[after.turns.length - 1];
  return { reply: turn.notes.length ? `Noted. ${turn.notes.slice(0, 2).map((n) => `${n.label}: ${n.value}`).join('. ')}.` : turn.reply, known: turn.notes.length || after.known.unclear.length > before.known.unclear.length ? after.known : null, urgent: after.interruption === 'urgent' };
}
