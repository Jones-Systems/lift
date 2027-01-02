// What the chat hands to the app, and how the app keeps it. Everything has one place: limits in the profile, sore spots and a
// doctor's words in Body and health, and the rest as sentences in `areas.coach.notes`, which Coach shows and anyone can change.
// Telling Coach something later goes through the same understanding, and the workouts still to come follow.
import { answerFor, limitIds, limitWord, sayLimit, soreSpots, spotAt, toldToAvoid, type LimitId, type LimitWord, type Spot } from '../../core/care';
import { dayIds, TODAY, weekday } from '../../core/dates';
import { fromFirst } from '../../core/facts';
import type { Facts, FirstResult } from '../../core/types';
import type { About } from '../../areas/people/about';
import { swapOut } from '../../areas/people/told';
import { putAway, settle } from '../../areas/body/plan';
import { answer, askFor, begin, type Session } from './coach';
import type { AskId } from './listen';
import { NOTHING, avoids, list, onHold, soreName, supported, type Known, type Limit, type Sore, type Units } from './model';
import { PART, add, meaning, sayAll, type Entry } from './notes';
import { leaveAlone, makePlan, type Because, type PlanMove } from './plan';

const spoken = (b: Because) => (b.said ? `You said “${b.said}”. ${b.line}` : b.line);
const moved = (moves: readonly PlanMove[]): FirstResult['moves'] => moves.map((m) => ({ id: m.id, sets: m.sets, amount: m.count, unit: m.unit, why: spoken(m.why), instead: m.instead ?? undefined }));

/** What they said about each kind of movement, in the three words the whole app uses. */
const wordOf = (id: LimitId, l: Limit | undefined): LimitWord | undefined => (supported(id, l) ? 'help' : !avoids(id, l) ? undefined : l!.can === 'rather' ? 'rather' : 'cant');
/** Until they say whether it is getting worse, it counts as something that hurts, and Form asks again in a few days. */
const spotOf = (x: Sore): Spot | null => { const part = PART[x.area]; return part ? spotAt(part, x.worse === 'no' ? 'careful' : x.worse === null ? 'hurts' : 'wait', x.side === 'left' || x.side === 'right' ? x.side : undefined) : null; };
const spotsOf = (known: Known): Spot[] => known.sore.flatMap((x) => spotOf(x) ?? []);

/* ---------------- what each thing means ---------------- */

/** How Coach reads a sentence, or an answer kept elsewhere: by the sentence, by `floor:cant`, or by the spot. Nothing here counts unless that sentence or answer is still there. */
type Meant = Record<string, Partial<Known>>;
const coachOf = (f: Pick<Facts, 'areas'>) => (f.areas.coach ?? {}) as Partial<About>, meantOf = (f: Pick<Facts, 'areas'>): Meant => (coachOf(f).meant ?? {}) as Meant;
const limitKey = (id: LimitId, word: LimitWord | undefined) => `${id}:${word ?? 'fine'}`, spotKey = (x: Pick<Spot, 'place' | 'side' | 'feel'>) => `${x.side ?? ''} ${x.place}:${x.feel}`;
const meansElsewhere = (k: Known): Meant => Object.fromEntries([...limitIds.filter((id) => k.limits[id]).map((id) => [limitKey(id, wordOf(id, k.limits[id])), { limits: { [id]: k.limits[id] } }]), ...(k.limits.stairs?.can === 'fine' ? [['stairs:fine', { limits: { stairs: k.limits.stairs } }]] : []), ...k.sore.flatMap((x) => { const spot = spotOf(x); return spot ? [[spotKey(spot), { sore: [x] }]] : []; })]);
const entriesOf = (f: Pick<Facts, 'areas'>): Entry[] => (coachOf(f).notes ?? []).map((words) => ({ words, means: meantOf(f)[words] ?? {} }));
/** The person's own words for a limit or a sore spot, while they still fit it. */
export const saidOf = (f: Facts, x: LimitId | Spot): string | null => { const means = meantOf(f)[typeof x === 'string' ? limitKey(x, limitWord(f, x)) : spotKey(x)]; return (typeof x === 'string' ? means?.limits?.[x]?.said : means?.sore?.[0]?.said) ?? null; };

/** Everything Coach knows, read from the places the app keeps it. */
export function knownOf(f: Facts): Known {
  const meant = meantOf(f), asked = (id: LimitId) => Object.keys(meant).some((key) => key.startsWith(`${id}:`)); let known: Known = { ...NOTHING, name: f.profile.name, nameSure: true };
  for (const e of entriesOf(f)) known = add(known, e.means);
  for (const id of limitIds) { const word = limitWord(f, id); known = add(known, meant[limitKey(id, word)] ?? (word || asked(id) ? { limits: { [id]: { can: word ?? 'fine', said: null } } } : {})); }
  if (!known.limits.stairs) known = add(known, meant['stairs:fine'] ?? {});
  for (const spot of soreSpots(f)) { const area = (Object.keys(PART) as Sore['area'][]).find((x) => PART[x] === spot.place); known = add(known, meant[spotKey(spot)] ?? (area ? { sore: [{ area, side: spot.side ?? null, kind: 'sore', said: null, worse: spot.feel === 'wait' ? 'yes' : spot.feel === 'careful' ? 'no' : null }] } : {})); }
  const avoid = toldToAvoid(f); return { ...known, avoid: avoid ? [avoid] : [], cleared: known.conditions.length || avoid ? !f.profile.onHold : null };
}

/* ---------------- first launch ---------------- */

export function resultOf(known: Known, units: Units): FirstResult {
  const plan = makePlan(known), entries = sayAll(known, units), spots = spotsOf(known);
  const said = (word: LimitWord) => limitIds.filter((id) => wordOf(id, known.limits[id]) === word), care = { limits: said('cant'), helped: said('help'), rather: said('rather') };
  const coach: About = { notes: entries.map((e) => e.words), notice: true, chat: true, meant: { ...meansElsewhere(known), ...Object.fromEntries(entries.map((e) => [e.words, e.means])) } };
  return {
    name: known.name, planName: plan.second ? 'Legs and balance' : 'Full body', minutes: plan.minutes, days: [...plan.days], units, rest: plan.rest,
    moves: moved(plan.moves), turns: plan.second ? [{ planName: 'Legs and balance', minutes: plan.minutes, moves: moved(plan.moves) }, { planName: 'Upper body', minutes: plan.minutes, moves: moved(plan.second) }] : undefined,
    onHold: onHold(known), ...care, avoid: known.avoid.join('. '), leaveOut: extra(known, { profile: { name: known.name, units, onHold: false, ...care }, areas: { body: { sore: spots } } }),
    areas: { coach, body: { sore: spots, other: known.sore.some((x) => x.area === 'other') } },
  };
}
/** The app works out most of what to leave out from the limits and the sore spots. These are for a reason only the sentences give. */
const extra = (known: Known, who: Pick<Facts, 'profile' | 'areas'>): string[] => { const open = { ...who, profile: { ...who.profile, leaveOut: undefined } }; return leaveAlone(known).filter((id) => ['yes', 'help'].includes(answerFor(open, id).is)); };

/* ---------------- later ---------------- */

/** Keeps what is now known, each thing in its own place. Sentences stay as they were written, as long as they still hold. */
function write(f: Facts, was: Known, known: Known, entries: readonly Entry[]): Facts {
  const now = sayAll(known, f.profile.units, entries), before = spotsOf(was), after = spotsOf(known), spots = soreSpots(f), same = (x: Spot, all: readonly Spot[]) => all.some((y) => y.id === x.id && y.feel === x.feel);
  // A spot keeps its history, and one that waits to be looked at keeps waiting, whatever is said later.
  const fresh = after.filter((x) => !same(x, before)), sore = [...spots.filter((x) => x.feel === 'wait' || !fresh.some((y) => y.place === x.place && (!y.side || !x.side || y.side === x.side))), ...fresh.filter((x) => !spots.some((y) => y.feel === 'wait' && y.place === x.place))];
  const profile = limitIds.reduce((p, id) => (wordOf(id, known.limits[id]) === wordOf(id, was.limits[id]) ? p : sayLimit(p, id, wordOf(id, known.limits[id]) ?? null)), { ...f.profile, name: known.name || f.profile.name }), told = known.avoid.filter((x) => !was.avoid.includes(x));
  return { ...f, profile, areas: { ...f.areas, coach: { notice: true, ...f.areas.coach, notes: now.map((e) => e.words), meant: { ...meantOf(f), ...meansElsewhere(known), ...Object.fromEntries(now.map((e) => [e.words, e.means])) } }, body: { ...f.areas.body, sore, ...(told.length ? { avoid: [toldToAvoid(f), ...told].filter(Boolean).join('. ') } : null) } } };
}
const week = ({ name, wants, experience, places, gear, gymGear, days, minutes, age, weight, height }: Known) => JSON.stringify([name, wants, experience, places, gear, gymGear, days, minutes, age, weight, height]);
const planOf = (k: Known, units: Units) => { const r = resultOf(k, units); return JSON.stringify([r.moves, r.turns, r.days, r.minutes]); };
const coming = (f: Facts) => f.workouts.filter((w) => !w.done && w.id !== f.live?.workoutId && w.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date));
/** With no sentence about the days or the time, the plan keeps the ones it has. */
function readWeek(f: Facts, plan: Facts): Known { const k = knownOf(f), ahead = coming(plan); return { ...k, days: k.days.length ? k.days : dayIds.filter((d) => ahead.some((w) => dayIds[weekday(w.date)] === d)), minutes: k.minutes ?? ahead[0]?.minutes ?? null }; }
/** The plan follows what changed. What they can't do is swapped and the rest stays. A new wish, day, place or length makes the workouts still to come again. Done ones always stay. */
function follow(f: Facts, next: Facts, now: number): Facts {
  const was = readWeek(f, f), known = readWeek(next, f), { units } = f.profile, before = extra(was, f), after = extra(known, next);
  // What they allowed again stays allowed, and nothing is left out for a reason that is gone.
  const leaveOut = [...(f.profile.leaveOut ?? []).filter((id) => after.includes(id)), ...after.filter((id) => !before.includes(id) && !f.profile.leaveOut?.includes(id))]; let out: Facts = { ...next, profile: { ...next.profile, leaveOut } };
  if (coachOf(f).chat && week(was) !== week(known) && planOf(was, units) !== planOf(known, units)) {
    // Each workout still to come keeps its name inside the app, so what changed can be shown.
    const old = coming(f), stay = f.workouts.filter((w) => !old.includes(w)), taken = new Set(stay.filter((w) => w.date >= TODAY).map((w) => w.date)), fresh = (i: number): string => (f.workouts.some((w) => w.id === `next-${i}`) ? fresh(i + 1) : `next-${i}`);
    const made = fromFirst(out, resultOf(known, units)).workouts.filter((w) => !taken.has(w.date)).map((w, i) => ({ ...w, id: old[i]?.id ?? fresh(i) }));
    out = { ...out, workouts: [...stay, ...made], areas: { ...out.areas, body: { ...out.areas.body, changes: [] } } };
  }
  const fine = (x: Facts, id: string) => ['yes', 'help'].includes(answerFor(x, id).is), care = (x: Facts) => JSON.stringify([x.profile.limits, x.profile.helped, x.profile.rather, x.profile.leaveOut, x.areas.body?.sore]);
  if (care(f) !== care(out)) out = swapOut(settle(out, limitIds.filter((id) => limitWord(out, id) === 'rather' && limitWord(f, id) !== 'rather')), (id) => fine(f, id) && !fine(out, id));
  out = { ...out, workouts: out.workouts.map((w) => { const old = f.workouts.find((x) => x.id === w.id); return old && JSON.stringify(old) === JSON.stringify(w) ? old : w; }) };
  const more = known.conditions.length + known.avoid.length > was.conditions.length + was.avoid.length, worse = known.sore.filter((x) => !was.sore.some((y) => y.area === x.area && y.worse === x.worse));
  return !f.profile.onHold && onHold({ ...known, cleared: more ? null : true, sore: worse }) ? putAway(out, { from: 'answers', items: [] }, now) : out;
}
/** The same for a change made by tapping, when the plan came from the conversation. */
export const followed = (f: Facts, next: Facts): Facts => (coachOf(f).chat ? follow(f, next, Date.now()) : next);

export type Told = { reply: string; /** Null when nothing was understood. */ next: ((f: Facts) => Facts) | null; urgent: boolean; /** It is among the sentences now, and not only in a place of its own. */ noted: boolean };
const SPOT = 'If it’s new, severe or getting worse, have it checked first.', HOLD = ' Your workouts wait until a doctor or nurse has agreed.';
const RENAMES = /\b(call me|name is|name’s|name's|known as|go by|called)\b/i;
/** Something said to Coach outside the first conversation, or a sentence changed at `at`. Whatever it says takes the place of what it contradicts. */
export function tell(f: Facts, words: string, at?: number, when = Date.now()): Told {
  const said = words.trim(), all = entriesOf(f), old = at === undefined ? null : all[at], rest = all.filter((_, i) => i !== at), base = old ? forget(f, at!) : f, was = knownOf(base);
  const start: Session = { ...begin(was.name, was.nameFrom, f.profile.units), known: was, ask: askFor(old ? askOf(old.means) : 'more', was, f.profile.units), done: true }, heard = answer(start, said, 'typed'), last = heard.turns[heard.turns.length - 1];
  // Someone who has a name only gets another one by saying so. "This is too light" is not an introduction.
  const misheard = !!was.name && heard.known.name !== was.name && !RENAMES.test(said), after = misheard ? { ...heard, known: { ...heard.known, name: was.name, nameFrom: was.nameFrom, nameSure: was.nameSure } } : heard, turn = misheard ? { ...last, notes: last.notes.filter((n) => n.value !== heard.known.name) } : last, means = meaning(was, after.known), noted = Object.keys(means).length > 0, urgent = after.interruption === 'urgent', got = JSON.stringify(after.known) !== JSON.stringify(was);
  if (!got && !old) return { reply: turn.reply, next: null, urgent, noted: false };
  const entry: Entry = { words: said.charAt(0).toUpperCase() + said.slice(1), means }, entries = noted || !got ? [...rest.slice(0, at ?? rest.length), entry, ...rest.slice(at ?? rest.length)] : rest;
  const next = (x: Facts) => follow(x, write(base === f ? x : forget(x, at!), was, after.known, entries), when), held = !f.profile.onHold && next(f).profile.onHold;
  if (!got) return { reply: Object.keys(old!.means).length ? 'Kept, but Coach can’t tell what it changes. Your plan doesn’t go by it.' : 'Changed.', next, urgent, noted: true };
  const sore = after.known.sore.filter((x) => x.worse === null && !was.sore.some((y) => y.area === x.area));
  const reply = sore.length && turn.notes.length === sore.length ? `I’ll leave your ${list(sore.map(soreName))} alone for now. ${SPOT}` : turn.notes.length ? `Noted. ${turn.notes.slice(0, 2).map((n) => `${n.label}: ${n.value}`).join('. ')}.` : turn.reply;
  return { reply: `${reply}${held ? HOLD : ''}`, next, urgent, noted };
}
/** The question an old sentence answered, so a short new one is understood the same way. */
const askOf = (means: Partial<Known>): AskId => ('wants' in means ? 'wants' : 'limits' in means ? 'rest' : 'conditions' in means || 'sore' in means || 'unclear' in means || 'nothingElse' in means ? 'health' : 'experience' in means ? 'experience' : 'places' in means ? 'gear' : 'days' in means ? 'days' : 'minutes' in means ? 'minutes' : 'age' in means || 'weight' in means || 'height' in means ? 'numbers' : 'more');
/** Without one of the sentences. */
const forget = (f: Facts, at: number): Facts => ({ ...f, areas: { ...f.areas, coach: { ...f.areas.coach, notes: (coachOf(f).notes ?? []).filter((_, i) => i !== at) } } });
/** Deletes one, and the plan no longer goes by it. A hold stays: only having been seen lifts that. */
export const unsay = (f: Facts, at: number): Facts => follow(f, forget(f, at), Date.now());
/** Deletes them all. The workouts stay as they are, and no longer follow what is said. */
export const unsayAll = (f: Facts): Facts => ({ ...f, areas: { ...f.areas, coach: { ...f.areas.coach, notes: [], chat: false } } });
