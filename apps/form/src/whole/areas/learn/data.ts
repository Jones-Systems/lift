// What this area knows: everyday goals, how things felt, checks of how a movement lines up, and body weight.
// Everything starts empty. The sample person's own entries are in sample.ts.
import { movementById } from '../../../movements/data/movements';
import type { Family } from '../../../movements/contract';
import { answerFor, limitIds, limits, limitWord, soreNames, type Answer as Said, type LimitId } from '../../core/care';
import { addDays, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';

/* ---------------- everyday things ---------------- */

export type Place = 'not' | 'effort' | 'easy';
export const places: readonly { id: Place; label: string }[] = [{ id: 'not', label: 'Not now' }, { id: 'effort', label: 'With effort' }, { id: 'easy', label: 'Easy' }];
export const placeName = (id: Place) => places.find((x) => x.id === id)!.label;
export type Thing = {
  id: string; name: string; /** The gentle movement that shows it and that someone tries. */ move: string; /** Movements that build it. */ helps: string[];
  /** What to do before saying how it feels. Always something small, or just remembering. */ ask: string; /** What doing it asks for, besides what the movement does. */ asks?: readonly LimitId[]; /** Its own words for what helps. Empty when trying it does not need that. */ help?: Partial<Record<LimitId, string>>; own?: boolean;
};
export const things: readonly Thing[] = [
  { id: 'chair', name: 'Get up from a low chair', move: 'sit-to-stand', helps: ['goblet-squat', 'split-squat'], ask: 'Try a few from a steady chair.' },
  { id: 'box', name: 'Pick up a heavy box', move: 'hip-hinge', helps: ['dumbbell-hinge', 'bent-over-row'], ask: 'Try a few with empty hands.', asks: ['grip'], help: { grip: '' } },
  { id: 'stairs', name: 'Carry groceries upstairs', move: 'step-up', helps: ['step-up', 'split-squat'], ask: 'Try a few on a low step, near a wall.', asks: ['grip'], help: { grip: '', balance: 'a rail or counter to hold the whole time' } },
  { id: 'shelf', name: 'Put a pan on a high shelf', move: 'overhead-press', helps: ['overhead-press', 'calf-raise'], ask: 'Reach up a few times with empty hands.', help: { grip: '' } },
  { id: 'socks', name: 'Put on socks standing up', move: 'standing-march', helps: ['split-squat', 'calf-raise'], ask: 'Stand beside something solid and lift one foot, then the other.', asks: ['balance'] },
  { id: 'bag', name: 'Carry a heavy bag in one hand', move: 'suitcase-carry', helps: ['supported-row', 'dead-bug'], ask: 'Carry a light bag across the room.', help: { grip: 'a light bag and a wide handle' } },
  { id: 'door', name: 'Push open a heavy door', move: 'wall-push-up', helps: ['incline-push-up', 'floor-press'], ask: 'Try a few against a wall.' },
  { id: 'bin', name: 'Pull a full bin to the curb', move: 'supported-row', helps: ['supported-row', 'bent-over-row'], ask: 'Think of the last time you did it.', help: { grip: '' } },
  { id: 'floor', name: 'Get up off the floor', move: 'split-squat', helps: ['split-squat', 'glute-bridge'], ask: 'Think of the last time. Only try it with something solid beside you.', asks: ['floor'] },
];

/* ---------------- what is kept ---------------- */

export type Feel = 'easier' | 'same' | 'harder';
export const feels: readonly { id: Feel; label: string }[] = [{ id: 'easier', label: 'Easier' }, { id: 'same', label: 'About the same' }, { id: 'harder', label: 'Harder' }];
export const feelName = (id: Feel) => feels.find((x) => x.id === id)!.label;
/** How something felt one day: a goal, or a movement in a workout. */
export type Felt = { id: string; /** A goal's id or a movement's id. */ of: string; date: string; /** Missing the first time, when there is nothing to compare with. */ feel?: Feel; /** Where a goal was that day. */ place?: Place; words?: string; /** Seconds of video. It never leaves the phone. */ clip?: number };
/** One look at a movement with the camera: reps that lined up, out of ten, for each thing it watches. */
export type Check = { id: string; move: string; date: string; reps: number; good: number[] };
export type Kept = {
  /** Where each everyday thing is, by id. */ where: Record<string, Place>; own: Thing[];
  goals: string[]; /** When each goal was picked, and where it was then. */ began: Record<string, { date: string; place: Place }>; reached: { id: string; date: string }[];
  felt: Felt[]; /** Days between check-ins. 0 is off. */ every: number; /** Not before this day. */ notBefore?: string;
  checks: Check[]; weights: { date: string; lb: number }[]; hideWeight?: boolean; read: string[];
  /** The one movement the chart is about, and the one past workouts are about. */ only?: string; past?: string;
};
export const nothing: Kept = { where: {}, own: [], goals: [], began: {}, reached: [], felt: [], every: 14, checks: [], weights: [], read: [] };
export const keptOf = (f: Pick<Facts, 'areas'>): Kept => ({ ...nothing, ...(f.areas.learn as Partial<Kept> | undefined) });
export const useLearn = () => useForm().mine<Kept>('learn', nothing);

/* ---------------- goals ---------------- */

export const thingOf = (k: Kept, id: string): Thing | undefined => things.find((x) => x.id === id) ?? k.own.find((x) => x.id === id);
export const everything = (k: Kept): Thing[] => [...things, ...k.own];
type Person = Pick<Facts, 'areas' | 'profile'>;
/** The shared answer in core/care.ts, for an everyday thing: what its movement asks for, and what the thing itself does. */
export function answerOf(f: Person, t: Thing): Said {
  const m = answerFor(f, t.move), item = movementById[t.move], asks = limitIds.filter((x) => t.asks?.includes(x) || (item && limits[x].out(item))), first = (word: 'cant' | 'rather') => asks.find((x) => limitWord(f, x) === word);
  const cant = first('cant'), rather = first('rather'); if (cant) return { is: 'never', why: limits[cant].why }; if (m.is === 'never') return m;
  if (rather) return { is: 'rather', why: `You’d rather skip ${limits[rather].said}` }; if (m.is === 'rather') return m;
  const help = asks.filter((x) => limitWord(f, x) === 'help').map((x) => t.help?.[x] ?? limits[x].help).filter(Boolean); return help.length ? { is: 'help', help: `With ${help.join(', and ')}.` } : { is: 'yes' };
}
/** A goal someone picked can be checked today. It waits while it hurts, or when they can't. What they would rather skip is still theirs. */
export const canTry = (f: Person, t: Thing) => !f.profile.onHold && answerOf(f, t).is !== 'never';
/** Fine to suggest. */
export const canOffer = (f: Person, t: Thing) => ['yes', 'help'].includes(answerOf(f, t).is);
/** Not suggested, but theirs to choose. */
export const upToThem = (f: Person, t: Thing) => answerOf(f, t).is === 'rather';
/** "Left knee and lower back": where it is sore now. */
export const soreNow = (f: Person) => { const x = soreNames(f).join(' and '); return x && `${x[0].toUpperCase()}${x.slice(1)}`; };
export const feltOf = (k: Kept, of: string) => k.felt.filter((x) => x.of === of).sort((a, b) => b.date.localeCompare(a.date));
export const nextCheck = (k: Kept, id: string): string | null => {
  if (!k.every) return null;
  const last = feltOf(k, id)[0]?.date ?? k.began[id]?.date ?? TODAY, due = addDays(last, k.every);
  return k.notBefore && k.notBefore > due ? k.notBefore : due;
};
/** The next day a check-in comes round. Goals that wait are not counted, so nothing is ever missed. */
export const nextCheckIn = (f: Person, k: Kept = keptOf(f)): string | null => k.goals.filter((id) => { const t = thingOf(k, id); return t && canTry(f, t); }).map((id) => nextCheck(k, id)).filter((x): x is string => !!x).sort()[0] ?? null;
/** Goals whose check-in has come round and that are fine to try today. With `parts`, only those that use a part trained that day. */
export function dueGoals(f: Person, parts?: readonly Family[]): Thing[] {
  const k = keptOf(f); if (f.profile.onHold) return [];
  const can = k.goals.flatMap((id) => { const t = thingOf(k, id), due = nextCheck(k, id); return t && due && canTry(f, t) && (!parts || parts.includes(movementById[t.move].family)) ? [{ t, due }] : []; });
  // Goals that come round within the week join in, so there is one check-in and not several.
  return can.some((x) => x.due <= TODAY) ? can.filter((x) => x.due <= addDays(TODAY, 6)).map((x) => x.t) : [];
}
export const partsOf = (moves: readonly { id: string }[]): Family[] => [...new Set(moves.flatMap((m) => movementById[m.id]?.family ?? []))];
export const pickGoal = (k: Kept, id: string): Partial<Kept> => (k.goals.includes(id) ? {} : { goals: [...k.goals, id], reached: k.reached.filter((x) => x.id !== id), began: { ...k.began, [id]: { date: TODAY, place: k.where[id] ?? 'effort' } } });
export const dropGoal = (k: Kept, id: string): Partial<Kept> => ({ goals: k.goals.filter((x) => x !== id) });
/** Only the person moves something. A goal that is easy now is checked off. */
export function putAt(k: Kept, id: string, place: Place): Partial<Kept> {
  const won = place === 'easy' && k.goals.includes(id);
  return { where: { ...k.where, [id]: place }, ...(won ? { goals: k.goals.filter((x) => x !== id), reached: [{ id, date: TODAY }, ...k.reached.filter((x) => x.id !== id)] } : null), ...(place !== 'easy' ? { reached: k.reached.filter((x) => x.id !== id) } : null) };
}
export type Answer = { feel?: Feel; place?: Place; words: string; clip?: number };
let made = 0;
export const addFelt = (k: Kept, of: string, a: Answer): Partial<Kept> => ({ felt: [{ id: `f-new-${(made += 1)}`, of, date: TODAY, feel: a.feel, place: a.place, words: a.words.trim() || undefined, clip: a.clip }, ...k.felt] });
export function checkedIn(k: Kept, id: string, a: Answer): Kept { const next = { ...k, ...addFelt(k, id, a) }; return a.place ? { ...next, ...putAt(next, id, a.place) } : next; }
/** Words that belong with a doctor, not in a goal. */
export const worrying = (words: string) => /\b(pain|hurts?|numb|tingl\w*|dizzy|faint\w*|surgery|operation|fracture|suddenly|chest)\b/i.test(words);

/* ---------------- alignment ---------------- */

const watched: Record<Family, [string, string, string]> = {
  legs: ['Feet stay flat', 'Knees follow your toes', 'Back keeps its shape'], hips: ['Hips go back first', 'Back stays long', 'Weight stays close'], chest: ['Head to heels in one line', 'Elbows stay in', 'Shoulders stay low'],
  back: ['Back stays still', 'Elbow stays close', 'Shoulders stay level'], arms: ['Ribs stay down', 'Both arms move together', 'You stand tall'], middle: ['Back stays still', 'Hips stay level', 'Each rep is slow'],
};
export const watches = (id: string) => watched[movementById[id]?.family ?? 'legs'];
export const checksOf = (k: Kept, id: string) => k.checks.filter((x) => x.move === id).sort((a, b) => b.date.localeCompare(a.date));
