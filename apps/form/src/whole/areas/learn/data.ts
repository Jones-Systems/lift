// What this area knows: everyday goals, how things felt, checks of how a movement lines up, and body weight.
// Everything starts empty. The sample person's own entries are in sample.ts.
import { movementById } from '../../../movements/data/movements';
import type { Family } from '../../../movements/contract';
import { fits } from '../../core/care';
import { addDays, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';

/* ---------------- everyday things ---------------- */

export type Place = 'not' | 'effort' | 'easy';
export const places: readonly { id: Place; label: string }[] = [{ id: 'not', label: 'Not now' }, { id: 'effort', label: 'With effort' }, { id: 'easy', label: 'Easy' }];
export const placeName = (id: Place) => places.find((x) => x.id === id)!.label;
export type Thing = {
  id: string; name: string; /** The gentle movement that shows it and that someone tries. */ move: string; /** Movements that build it. */ helps: string[];
  /** What to do before saying how it feels. Always something small, or just remembering. */ ask: string; /** Starts or ends on the floor. */ floor?: boolean; own?: boolean;
};
export const things: readonly Thing[] = [
  { id: 'chair', name: 'Get up from a low chair', move: 'sit-to-stand', helps: ['goblet-squat', 'split-squat'], ask: 'Try a few from a steady chair.' },
  { id: 'box', name: 'Pick up a heavy box', move: 'hip-hinge', helps: ['dumbbell-hinge', 'bent-over-row'], ask: 'Try a few with empty hands.' },
  { id: 'stairs', name: 'Carry groceries upstairs', move: 'step-up', helps: ['step-up', 'split-squat'], ask: 'Try a few on a low step, near a wall.' },
  { id: 'shelf', name: 'Put a pan on a high shelf', move: 'overhead-press', helps: ['overhead-press', 'calf-raise'], ask: 'Reach up a few times with empty hands.' },
  { id: 'socks', name: 'Put on socks standing up', move: 'standing-march', helps: ['split-squat', 'calf-raise'], ask: 'Stand near a wall and lift one foot, then the other.' },
  { id: 'bag', name: 'Carry a heavy bag in one hand', move: 'suitcase-carry', helps: ['supported-row', 'dead-bug'], ask: 'Carry a light bag across the room.' },
  { id: 'door', name: 'Push open a heavy door', move: 'wall-push-up', helps: ['incline-push-up', 'floor-press'], ask: 'Try a few against a wall.' },
  { id: 'bin', name: 'Pull a full bin to the curb', move: 'supported-row', helps: ['supported-row', 'bent-over-row'], ask: 'Think of the last time you did it.' },
  { id: 'floor', name: 'Get up off the floor', move: 'split-squat', helps: ['split-squat', 'glute-bridge'], ask: 'Think of the last time. Only try it with something solid beside you.', floor: true },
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
/** Fine to try today: nothing sore, nothing this person said they can't do. */
export const canTry = (f: Person, t: Thing) => fits(f, t.move) && !(t.floor && f.profile.limits.includes('floor'));
/** Fine to suggest at all. Something sore today is still worth wanting. */
export const canWant = (f: Person, t: Thing) => !(t.floor && f.profile.limits.includes('floor'));
export const feltOf = (k: Kept, of: string) => k.felt.filter((x) => x.of === of).sort((a, b) => b.date.localeCompare(a.date));
export const nextCheck = (k: Kept, id: string): string | null => {
  if (!k.every) return null;
  const last = feltOf(k, id)[0]?.date ?? k.began[id]?.date ?? TODAY, due = addDays(last, k.every);
  return k.notBefore && k.notBefore > due ? k.notBefore : due;
};
export const nextCheckIn = (k: Kept): string | null => k.goals.map((id) => nextCheck(k, id)).filter((x): x is string => !!x).sort()[0] ?? null;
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
