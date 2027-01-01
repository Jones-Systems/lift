// What the chat hands to the app, and how the app keeps it: the plan, what to leave alone, and everything the coach knows,
// in the person's own words. Telling the coach something later goes through the same understanding.
import { answerFor, limitIds, limitWord, soreSpots, spotAt, type LimitId, type LimitWord, type Place as Part, type Spot } from '../../core/care';
import { fromFirst } from '../../core/facts';
import type { Facts, FirstResult } from '../../core/types';
import { answer, askFor, begin, type Session } from './coach';
import { NOTHING, avoids, supported, waiting, type CareArea, type Known, type Limit, type Sore, type Units } from './model';
import { leaveAlone, makePlan, type Because, type PlanMove } from './plan';

/** Kept in `areas.about`. `planned` is set when the plan in the app was made from this. */
export type Kept = { known: Known; units: Units; planned: boolean };
const spoken = (b: Because) => (b.said ? `You said “${b.said}”. ${b.line}` : b.line);
const moved = (moves: readonly PlanMove[]): FirstResult['moves'] => moves.map((m) => ({ id: m.id, sets: m.sets, amount: m.count, unit: m.unit, why: spoken(m.why), instead: m.instead ?? undefined }));

/** What they said about each kind of movement, in the three words the whole app uses. */
const wordOf = (id: LimitId, l: Limit | undefined): LimitWord | undefined => (supported(id, l) ? 'help' : !avoids(id, l) ? undefined : l!.can === 'rather' ? 'rather' : 'cant');
const PART: Readonly<Partial<Record<CareArea, Part>>> = { knees: 'knee', back: 'lower-back', shoulders: 'shoulders', hips: 'hip', wrists: 'wrist', neck: 'neck', ankles: 'ankle' };
const spotOf = (x: Sore): Spot | null => { const part = PART[x.area]; return part ? spotAt(part, x.worse === 'no' ? 'careful' : 'wait', x.side === 'left' || x.side === 'right' ? x.side : undefined) : null; };
const spotsOf = (known: Known): Spot[] => known.sore.flatMap((x) => spotOf(x) ?? []);

export function resultOf(known: Known, units: Units): FirstResult {
  const plan = makePlan(known), about: Kept = { known, units, planned: true };
  const said = (word: LimitWord) => limitIds.filter((id) => wordOf(id, known.limits[id]) === word), care = { limits: said('cant'), helped: said('help'), rather: said('rather') }, spots = spotsOf(known);
  const who = { profile: { name: known.name, units, onHold: false, ...care }, areas: { body: { sore: spots } } };
  return {
    name: known.name, planName: plan.second ? 'Legs and balance' : 'Full body', minutes: plan.minutes, days: [...plan.days], units, rest: plan.rest,
    moves: moved(plan.moves), turns: plan.second ? [{ planName: 'Legs and balance', minutes: plan.minutes, moves: moved(plan.moves) }, { planName: 'Upper body', minutes: plan.minutes, moves: moved(plan.second) }] : undefined,
    onHold: plan.hold === 'clear', ...care, spots, sore: known.sore.some((x) => x.area === 'other') ? ['other'] : [], check: waiting(known).length > 0, avoid: known.avoid.join('. '), about,
    // The app works out the rest from the words above. These are left out for a reason only the conversation knows.
    leaveOut: leaveAlone(known).filter((id) => ['yes', 'help'].includes(answerFor(who, id).is)),
  };
}

/** What is kept, with anything changed elsewhere in the app since: a limit in Body and health, or a spot that has healed. */
export function keptOf(f: Facts): Kept {
  const kept = (f.areas.about as Kept | undefined) ?? { known: { ...NOTHING, name: f.profile.name, nameSure: true }, units: f.profile.units, planned: false }, { known } = kept, limits = { ...known.limits };
  for (const id of limitIds) { const now = limitWord(f, id); if (now !== wordOf(id, known.limits[id])) limits[id] = { can: now ?? 'fine', said: null }; }
  const spots = soreSpots(f), sore = known.sore.filter((x) => { const was = spotOf(x); return !was || spots.some((y) => y.id === was.id); }), has = new Set(sore.map((x) => spotOf(x)?.id));
  const more = spots.filter((y) => !has.has(y.id)).flatMap((y): Sore[] => { const area = (Object.keys(PART) as CareArea[]).find((x) => PART[x] === y.place); return area ? [{ area, side: y.side ?? null, kind: 'sore', said: null, worse: y.feel === 'wait' ? 'yes' : 'no' }] : []; });
  return { ...kept, known: { ...known, limits, sore: [...sore, ...more] } };
}
/** The conversation, carried on from what is kept. */
export const carryOn = ({ known, units }: Kept): Session => ({ ...begin(known.name, known.nameFrom, units), known, units, done: true, ask: askFor('more', known, units) });

/** A spot already kept stays as it is, with its history. Only what this changed is added or taken away. */
function spotsFor(f: Facts, was: Known, known: Known): Spot[] {
  const before = spotsOf(was), after = spotsOf(known), now = soreSpots(f), same = (x: Spot) => before.some((y) => y.id === x.id && y.feel === x.feel);
  return [...now.filter((x) => !before.some((y) => y.id === x.id) || after.some((y) => y.id === x.id && same(y))), ...after.filter((x) => !same(x) || !now.some((y) => y.id === x.id))];
}
/** Keeps something new. Workouts still to come are made again when the plan it leads to is different; done ones stay. */
export function keep(f: Facts, known: Known): Facts {
  const was = keptOf(f), result = resultOf(known, was.units), about: Kept = { ...was, known }, next: Facts = {
    ...f, profile: { ...f.profile, name: known.name || f.profile.name, limits: result.limits ?? [], helped: result.helped, rather: result.rather, leaveOut: was.planned ? result.leaveOut : f.profile.leaveOut, onHold: was.planned ? result.onHold : f.profile.onHold || result.onHold },
    areas: { ...f.areas, about, body: { ...f.areas.body, sore: spotsFor(f, was.known, known), avoid: result.avoid || f.areas.body?.avoid } },
  };
  const plan = (r: FirstResult) => JSON.stringify([r.moves, r.turns, r.days, r.minutes]);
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
