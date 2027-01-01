// What to leave alone for this person: what is hard for them, and where they said it is sore. Every suggestion, swap, goal and
// short session asks here first. General exercise knowledge in plain words, not checked by a trainer or a clinician.
//   `fits`      fine to offer by itself
//   `answerFor` the whole answer: fine, fine with help, not by itself (they would rather not, or an old spot), or never
//   `helpFor`   what to say beside a movement that is fine with help
//   `suitable`  everything fine to offer, with what needs help last
//   `insteadOf` the closest thing that suits this person
import type { InjuryArea } from '../../features/onboarding/model';
import type { Gear, MovementItem, Muscle } from '../../movements/contract';
import { movementById, movements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { addDays, daysBetween, TODAY } from './dates';
import type { Facts } from './types';

/* ---------------- parts of the body ---------------- */

/** The library's muscles, and the joints between them. */
export type Place = Muscle | 'head' | 'neck' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'shin' | 'ankle';
export type Side = 'left' | 'right';
/** The name in a list, and the same inside a sentence, where `@` is the side. */
const named: Record<Place, readonly [list: string, one: string]> = {
  head: ['Head', 'head'], neck: ['Neck', 'neck'], shoulders: ['Shoulder', '@shoulder'], chest: [muscles.chest.name, 'chest'], 'upper-back': [muscles['upper-back'].name, 'upper back'], 'lower-back': [muscles['lower-back'].name, 'lower back'], middle: [muscles.middle.name, 'core'],
  'front-arms': [muscles['front-arms'].name, 'front of your @arm'], 'back-arms': [muscles['back-arms'].name, 'back of your @arm'], elbow: ['Elbow', '@elbow'], forearms: ['Forearm', '@forearm'], wrist: ['Wrist or hand', '@wrist or hand'],
  hip: ['Hip', '@hip'], glutes: [muscles.glutes.name, 'glutes'], 'front-thighs': [muscles['front-thighs'].name, 'front of your @thigh'], 'back-thighs': [muscles['back-thighs'].name, 'back of your @thigh'],
  knee: ['Knee', '@knee'], shin: ['Shin', '@shin'], calves: [muscles.calves.name, '@calf'], ankle: ['Ankle or foot', '@ankle or foot'],
};
export const places = Object.keys(named) as Place[];
export const placeName = (place: Place) => named[place][0];
/** Has a left and a right that can be told apart. */
export const sided = (place: Place) => named[place][1].includes('@');
/** "left knee", or "front of your left thigh". */
export const sayPlace = ({ place, side }: { place: Place; side?: Side }) => named[place][1].replace('@', side ? `${side} ` : '');
/** "your left knee", or "the front of your left thigh". */
export const yourPlace = (x: { place: Place; side?: Side }) => { const said = sayPlace(x); return said.includes('your') ? `the ${said}` : `your ${said}`; };
/** For titles and lists: "Left knee". */
export const titlePlace = (x: { place: Place; side?: Side }) => { const said = sayPlace(x).replace('your ', x.side ? '' : 'the '); return said[0].toUpperCase() + said.slice(1); };

/* ---------------- which movements lean on a part ---------------- */

type Leans = { /** Does much of the work there. */ hard: readonly string[]; /** Asks a little of it. */ some: readonly string[] };
const SQUATS = ['bodyweight-squat', 'goblet-squat', 'step-up', 'split-squat', 'reverse-lunge', 'single-leg-sit', 'single-leg-squat'], ONE_LEG = ['step-up', 'split-squat', 'reverse-lunge', 'single-leg-sit', 'single-leg-squat', 'single-leg-deadlift'];
const BENT_OVER = ['dumbbell-hinge', 'single-leg-deadlift', 'bent-over-row', 'back-lift', 'long-arm-back-lift'], ON_HANDS = ['incline-push-up', 'knee-push-up', 'push-up', 'one-arm-push-up', 'bird-dog'];
/** Joints, and the lower back, which also works in movements the muscle list only calls steady. */
const joints: Partial<Record<Place, Leans>> = {
  knee: { hard: [...SQUATS, 'sit-to-stand', 'wall-sit', 'knee-push-up', 'bird-dog', 'knee-plank'], some: ['standing-march', 'single-leg-bridge', 'single-leg-deadlift', 'single-leg-calf-raise'] },
  hip: { hard: [...SQUATS, 'dumbbell-hinge', 'single-leg-deadlift', 'side-leg-lift', 'single-leg-bridge'], some: ['sit-to-stand', 'wall-sit', 'hip-hinge', 'glute-bridge', 'bridge-march', 'standing-march', 'bird-dog', 'toe-taps', 'dead-bug', 'suitcase-carry'] },
  ankle: { hard: [...ONE_LEG, 'calf-raise', 'single-leg-calf-raise'], some: ['bodyweight-squat', 'goblet-squat', 'sit-to-stand', 'wall-sit', 'standing-march', 'side-leg-lift', 'suitcase-carry'] },
  shin: { hard: ['calf-raise', 'single-leg-calf-raise', 'step-up', 'reverse-lunge'], some: ONE_LEG },
  'lower-back': { hard: BENT_OVER, some: ['hip-hinge', 'goblet-squat', 'bodyweight-squat', 'single-leg-squat', 'reverse-fly', 'triceps-kickback', 'suitcase-carry', 'bird-dog', 'plank-leg-lift', 'overhead-press', 'toe-taps', 'dead-bug'] },
  neck: { hard: ['overhead-press', 'back-lift', 'long-arm-back-lift'], some: ['overhead-triceps', 'side-raise', 'bird-dog', 'push-up', 'one-arm-push-up', 'bent-over-row', 'reverse-fly', 'suitcase-carry', 'dead-bug', 'toe-taps', 'forearm-plank', 'plank-leg-lift'] },
  elbow: { hard: ['knee-push-up', 'push-up', 'one-arm-push-up', 'floor-press', 'overhead-press', 'overhead-triceps', 'triceps-kickback', 'bicep-curl', 'hammer-curl'], some: ['wall-push-up', 'incline-push-up', 'supported-row', 'bent-over-row', 'forearm-plank', 'knee-plank', 'plank-leg-lift', 'suitcase-carry'] },
  wrist: { hard: ON_HANDS, some: ['wall-push-up'] },
  head: { hard: [], some: [] },
};
/** How much a movement asks of a part: 2 much, 1 a little, 0 nothing to speak of. */
export function leans(id: string, place: Place): 0 | 1 | 2 {
  const m = movementById[id], list = joints[place]; if (!m) return 0;
  if (list?.hard.includes(id)) return 2;
  if (list?.some.includes(id) || (place === 'wrist' && m.gear.includes('dumbbells'))) return 1;
  return m.main.includes(place as Muscle) ? 2 : m.also.includes(place as Muscle) ? 1 : 0;
}

/* ---------------- what is hard for someone ---------------- */

/** The eight things set-up asks about. Someone answers each with one of three words. */
export type LimitId = 'floor' | 'kneel' | 'lie' | 'overhead' | 'bend' | 'grip' | 'stand' | 'balance';
/** `cant`: never offered, never in a plan. `rather`: never offered, but theirs to choose. `help`: offered, with the help said beside it. */
export type LimitWord = 'cant' | 'help' | 'rather';
const LYING = ['floor-press', 'glute-bridge', 'single-leg-bridge', 'bridge-march', 'toe-taps', 'dead-bug', 'back-lift', 'long-arm-back-lift'], KNEELING = ['knee-push-up', 'bird-dog', 'knee-plank'], /** Not on the knees, but one comes close to the floor. */ NEAR_KNEELING = ['split-squat', 'reverse-lunge'];
/** Every limit: how it is asked, how it is said in a sentence, why a movement is left out, what helps, and which movements ask for it. */
export const limits: Record<LimitId, { name: string; said: string; why: string; help: string; out: (m: MovementItem) => boolean }> = {
  floor: { name: 'Getting down to the floor and up again', said: 'getting down to the floor', why: 'Starts on the floor', help: 'a chair beside you to get down and up', out: (m) => [...LYING, ...KNEELING, 'push-up', 'one-arm-push-up', 'forearm-plank', 'plank-leg-lift'].includes(m.id) },
  kneel: { name: 'Kneeling', said: 'kneeling', why: 'On your knees, or nearly', help: 'a folded towel where your knee comes down', out: (m) => [...KNEELING, ...NEAR_KNEELING].includes(m.id) },
  lie: { name: 'Lying down', said: 'lying down', why: 'Done lying down', help: 'a pillow, and time to sit up between sets', out: (m) => LYING.includes(m.id) },
  overhead: { name: 'Reaching overhead', said: 'reaching overhead', why: 'Reaches overhead', help: 'one arm at a time, only as high as feels easy', out: (m) => ['overhead-press', 'overhead-triceps', 'long-arm-back-lift'].includes(m.id) },
  bend: { name: 'Bending forward', said: 'bending forward', why: 'Bends you forward', help: 'a smaller bend, with no weight at first', out: (m) => [...BENT_OVER, 'hip-hinge', 'reverse-fly', 'triceps-kickback'].includes(m.id) && !LYING.includes(m.id) },
  grip: { name: 'Gripping or holding weights', said: 'holding weights', why: 'Needs a firm grip', help: 'light weights with thicker handles', out: (m) => m.gear.includes('dumbbells') },
  stand: { name: 'Standing for long', said: 'standing for long', why: 'Keeps you on your feet', help: 'a chair behind you and a longer rest', out: (m) => ['bodyweight-squat', 'goblet-squat', 'standing-march', 'suitcase-carry'].includes(m.id) },
  balance: { name: 'Balancing on one foot', said: 'balancing on one foot', why: 'Balances on one foot', help: 'a counter to hold the whole time', out: (m) => [...ONE_LEG, 'single-leg-calf-raise', 'side-leg-lift'].includes(m.id) },
};
export const limitIds = Object.keys(limits) as LimitId[];
type Who = Pick<Facts, 'areas' | 'profile'>;
/** What someone said about one of them. Undefined when it is easy for them. */
export const limitWord = (f: Pick<Facts, 'profile'>, id: LimitId): LimitWord | undefined => (f.profile.limits.includes(id) ? 'cant' : f.profile.rather?.includes(id) ? 'rather' : f.profile.helped?.includes(id) ? 'help' : undefined);
/** Nothing that asks for this is offered by itself. */
export const avoids = (f: Pick<Facts, 'profile'>, id: LimitId) => { const word = limitWord(f, id); return word === 'cant' || word === 'rather'; };
/** Changes one answer and leaves the rest. */
export function sayLimit<P extends Facts['profile']>(profile: P, id: LimitId, word: LimitWord | null): P {
  const list = (now: readonly string[] | undefined, on: boolean) => [...(now ?? []).filter((x) => x !== id), ...(on ? [id] : [])];
  return { ...profile, limits: list(profile.limits, word === 'cant'), helped: list(profile.helped, word === 'help'), rather: list(profile.rather, word === 'rather') };
}

/* ---------------- sore spots ---------------- */

export type Spot = {
  id: string; place: Place; side?: Side;
  /** Ordinary soreness, hurts when used, a warning sign that waits until someone has looked at it, or an old spot to be careful with, as set-up asks. */ feel: 'sore' | 'hurts' | 'wait' | 'careful';
  since: string; /** The day Form asks again. */ ask: string; /** How today's movements change around it. */ how: 'swap' | 'out' | 'light' | 'keep';
  /** Coming back: 0 nothing yet, 1 what asks a little of it, 2 everything, both lighter. */ stage: 0 | 1 | 2;
  signs?: string[]; log: { date: string; word: string }[];
};
/** Ordinary soreness drops off by itself after this many days. Nothing else does. */
export const FADES = 3;
const old: Record<string, Place> = { shoulder: 'shoulders', 'lower back': 'lower-back', 'upper back': 'upper-back' };
/** A spot with the usual answers filled in. */
export const spotAt = (place: Place, feel: Spot['feel'] = 'hurts', side?: Side): Spot => ({ id: side ? `${side}-${place}` : place, place, ...(side ? { side } : null), feel, since: TODAY, ask: addDays(TODAY, feel === 'sore' ? 2 : feel === 'careful' ? 14 : 3), how: 'swap', stage: 0, log: [] });
/** Every spot to mind now. A plain name such as 'knee' counts as one that hurts. */
export const soreSpots = (f: Pick<Facts, 'areas'>): Spot[] => ((f.areas.body?.sore as (Spot | string)[] | undefined) ?? []).map((x) => (typeof x === 'string' ? spotAt(old[x] ?? (x as Place)) : x)).filter((x) => named[x.place] && (x.feel !== 'sore' || daysBetween(x.since, TODAY) < FADES));
/** The same in words, for a sentence: "left knee", "lower back". */
export const soreNames = (f: Pick<Facts, 'areas'>): string[] => soreSpots(f).map(sayPlace);
/** Hard work for these is left out even when it is gentle. */
const TENDER: readonly Place[] = ['lower-back', 'neck'];
/** Left out because of this spot, for now. Around an old spot, only the gentlest movements stay. */
export function leftOutBy(spot: Spot, id: string): boolean {
  const much = leans(id, spot.place); if (!much || spot.stage === 2) return false;
  if (spot.feel === 'careful') return much === 2 && (TENDER.includes(spot.place) || movementById[id].level > 1);
  return much === 2 || (spot.feel !== 'sore' && spot.stage === 0);
}

const asked: Record<InjuryArea, readonly Place[]> = { neck: ['neck'], shoulder: ['shoulders'], 'upper-back': ['upper-back'], 'lower-back': ['lower-back'], 'elbow-wrist': ['elbow', 'wrist'], hip: ['hip'], knee: ['knee'], 'ankle-foot': ['ankle'], other: [] };
/** The spots named in set-up. `check` when one is getting worse or has not been looked at yet. */
export const spotsFrom = (areas: readonly InjuryArea[], check: boolean): Spot[] => areas.flatMap((a) => asked[a]).map((place) => spotAt(place, check ? 'wait' : 'careful'));

/* ---------------- what a doctor or therapist said ---------------- */

/** What they were told to avoid, in their own words. */
export const toldToAvoid = (f: Pick<Facts, 'areas'>): string => String(f.areas.body?.avoid ?? '').trim();
/** Movements they took out because of it. */
export const takenOut = (f: Pick<Facts, 'areas'>): string[] => (toldToAvoid(f) ? ((f.areas.body?.leave as string[] | undefined) ?? []) : []);
/** Coach goes through those words before the very first workout, as set-up promises. New words are gone through again. */
export const toGoThrough = (f: Pick<Facts, 'areas' | 'profile' | 'sessions' | 'live'>): boolean => !!toldToAvoid(f) && f.areas.body?.through !== toldToAvoid(f) && !f.live && !f.profile.onHold && !f.sessions.some((x) => !x.snack);

/* ---------------- the answer ---------------- */

export type Answer = { is: 'yes' | 'help' | 'rather' | 'never'; /** Why it is left out, in a few words. */ why?: string; /** "With a folded towel under your knees." */ help?: string };
export function answerFor(f: Who, id: string): Answer {
  const m = movementById[id]; if (!m) return { is: 'never', why: 'Not in the library' };
  const asks = limitIds.filter((x) => limits[x].out(m)), cant = asks.find((x) => limitWord(f, x) === 'cant'); if (cant) return { is: 'never', why: limits[cant].why };
  const spots = soreSpots(f).filter((x) => leftOutBy(x, id)), hurts = spots.find((x) => x.feel !== 'careful'); if (hurts) return { is: 'never', why: `Leans on ${yourPlace(hurts)}` };
  if (f.profile.leaveOut?.includes(id)) return { is: 'never', why: 'Doesn’t fit what you told Coach' };
  if (takenOut(f).includes(id)) return { is: 'rather', why: 'You took it out because of what you were told to avoid' };
  const rather = asks.find((x) => limitWord(f, x) === 'rather'); if (rather) return { is: 'rather', why: `You’d rather skip ${limits[rather].said}` };
  if (spots[0]) return { is: 'rather', why: `Asks a lot of ${yourPlace(spots[0])}` };
  const help = asks.filter((x) => limitWord(f, x) === 'help').map((x) => limits[x].help); return help.length ? { is: 'help', help: `With ${help.join(', and ')}.` } : { is: 'yes' };
}
/** Why a movement is not offered to this person, in a few words. Null when it is fine. */
export const whyNot = (f: Who, id: string): string | null => answerFor(f, id).why ?? null;
/** What to say beside a movement that is fine with help. */
export const helpFor = (f: Who, id: string): string | null => answerFor(f, id).help ?? null;
/** Fine to offer. */
export const fits = (f: Who, id: string): boolean => !f.profile.onHold && whyNot(f, id) === null;
/** Theirs to choose, even when it is not offered. */
export const mayChoose = (f: Who, id: string): boolean => !f.profile.onHold && answerFor(f, id).is !== 'never';
/** Movements that are fine to offer. What needs help comes last. */
export const suitable = (f: Who): MovementItem[] => { const list = movements.filter((m) => fits(f, m.id)); return [...list.filter((m) => !helpFor(f, m.id)), ...list.filter((m) => helpFor(f, m.id))]; };

/** What to do instead: as close as possible in what it works, no harder, with things this person already uses. Null when nothing is close. */
export function insteadOf(f: Pick<Facts, 'areas' | 'profile' | 'workouts'>, id: string, taken: readonly string[] = []): string | null {
  const from = movementById[id]; if (!from) return null;
  const have = new Set<Gear>(['chair', 'wall', ...from.gear, ...f.workouts.flatMap((w) => w.moves.flatMap((m) => movementById[m.id]?.gear ?? []))]), lower = (m: MovementItem) => m.family === 'legs' || m.family === 'hips';
  const score = (m: MovementItem) => 3 * m.main.filter((x) => from.main.includes(x)).length + (m.family === from.family ? 2 : lower(m) && lower(from) ? 1 : 0) + m.also.filter((x) => from.main.includes(x) || from.also.includes(x)).length - Math.abs(from.level - m.level) / 2 - (helpFor(f, m.id) ? 1 : 0);
  const spots = soreSpots(f);
  const list = movements.filter((m) => m.id !== id && !taken.includes(m.id) && m.level <= from.level && m.gear.every((g) => have.has(g)) && whyNot(f, m.id) === null && !spots.some((x) => leans(m.id, x.place) === 2)).map((m) => ({ id: m.id, n: score(m) })).filter((x) => x.n > 0.5).sort((a, b) => b.n - a.n);
  return list[0]?.id ?? null;
}
