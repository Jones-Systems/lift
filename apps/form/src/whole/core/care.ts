// What to leave alone for this person: what is hard for them, and where they said it is sore. Every suggestion, swap, goal and
// short session asks here first. General exercise knowledge in plain words, not checked by a trainer or a clinician.
import type { Gear, MovementItem, Muscle } from '../../movements/contract';
import { movementById, movements } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { daysBetween, TODAY } from './dates';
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

export type LimitId = 'floor' | 'kneeling' | 'lying' | 'bending' | 'overhead' | 'gripping' | 'balance';
const LYING = ['floor-press', 'glute-bridge', 'single-leg-bridge', 'bridge-march', 'toe-taps', 'dead-bug', 'back-lift', 'long-arm-back-lift'], KNEELING = ['knee-push-up', 'bird-dog', 'knee-plank'];
/** Every limit the app understands: how it is asked, why a movement is left out, and which ones are. */
export const limits: Record<LimitId, { name: string; why: string; out: (m: MovementItem) => boolean }> = {
  floor: { name: 'Getting down to the floor and back up', why: 'Starts on the floor', out: (m) => [...LYING, ...KNEELING, 'push-up', 'one-arm-push-up', 'forearm-plank', 'plank-leg-lift'].includes(m.id) },
  kneeling: { name: 'Kneeling', why: 'Done on your knees', out: (m) => KNEELING.includes(m.id) },
  lying: { name: 'Lying down', why: 'Done lying down', out: (m) => LYING.includes(m.id) },
  bending: { name: 'Bending forward', why: 'Bends you forward', out: (m) => [...BENT_OVER, 'hip-hinge', 'reverse-fly', 'triceps-kickback'].includes(m.id) && !LYING.includes(m.id) },
  overhead: { name: 'Reaching overhead', why: 'Reaches overhead', out: (m) => ['overhead-press', 'overhead-triceps', 'long-arm-back-lift'].includes(m.id) },
  gripping: { name: 'Holding weights', why: 'Needs a firm grip', out: (m) => m.gear.includes('dumbbells') },
  balance: { name: 'Standing on one leg', why: 'Balances on one leg', out: (m) => [...ONE_LEG, 'single-leg-calf-raise', 'side-leg-lift'].includes(m.id) },
};
export const limitIds = Object.keys(limits) as LimitId[];

/* ---------------- sore spots ---------------- */

export type Spot = {
  id: string; place: Place; side?: Side;
  /** Ordinary soreness, hurts when used, or a warning sign that waits until someone has looked at it. */ feel: 'sore' | 'hurts' | 'wait';
  since: string; /** The day Form asks again. */ ask: string; /** How today's movements change around it. */ how: 'swap' | 'out' | 'light' | 'keep';
  /** Coming back: 0 nothing yet, 1 what asks a little of it, 2 everything, both lighter. */ stage: 0 | 1 | 2;
  signs?: string[]; log: { date: string; word: string }[];
};
/** Ordinary soreness drops off by itself after this many days. Nothing else does. */
export const FADES = 3;
export const soreSpots = (f: Pick<Facts, 'areas'>): Spot[] => ((f.areas.body?.sore as Spot[] | undefined) ?? []).filter((x) => x.feel !== 'sore' || daysBetween(x.since, TODAY) < FADES);
/** Left out because of this spot, for now. */
export function leftOutBy(spot: Spot, id: string): boolean {
  const much = leans(id, spot.place); if (!much || spot.stage === 2) return false;
  return much === 2 || (spot.feel !== 'sore' && spot.stage === 0);
}
/** Why a movement is left out for this person, in a few words. Null when it is fine. */
export function whyNot(f: Pick<Facts, 'areas' | 'profile'>, id: string): string | null {
  const m = movementById[id]; if (!m) return 'Not in the library';
  const hard = limitIds.find((x) => f.profile.limits.includes(x) && limits[x].out(m)); if (hard) return limits[hard].why;
  const spot = soreSpots(f).find((x) => leftOutBy(x, id)); return spot ? `Leans on ${yourPlace(spot)}` : null;
}
export const fits = (f: Pick<Facts, 'areas' | 'profile'>, id: string): boolean => !f.profile.onHold && whyNot(f, id) === null;
/** Movements that are fine to suggest. */
export const suitable = (f: Pick<Facts, 'areas' | 'profile'>): MovementItem[] => movements.filter((m) => fits(f, m.id));

/** What to do instead: as close as possible in what it works, no harder, with things this person already uses. Null when nothing is close. */
export function insteadOf(f: Pick<Facts, 'areas' | 'profile' | 'workouts'>, id: string, taken: readonly string[] = []): string | null {
  const from = movementById[id]; if (!from) return null;
  const have = new Set<Gear>(['chair', 'wall', ...from.gear, ...f.workouts.flatMap((w) => w.moves.flatMap((m) => movementById[m.id]?.gear ?? []))]), lower = (m: MovementItem) => m.family === 'legs' || m.family === 'hips';
  const score = (m: MovementItem) => 3 * m.main.filter((x) => from.main.includes(x)).length + (m.family === from.family ? 2 : lower(m) && lower(from) ? 1 : 0) + m.also.filter((x) => from.main.includes(x) || from.also.includes(x)).length - Math.abs(from.level - m.level) / 2;
  const spots = soreSpots(f);
  const list = movements.filter((m) => m.id !== id && !taken.includes(m.id) && m.level <= from.level && m.gear.every((g) => have.has(g)) && whyNot(f, m.id) === null && !spots.some((x) => leans(m.id, x.place) === 2)).map((m) => ({ id: m.id, n: score(m) })).filter((x) => x.n > 0.5).sort((a, b) => b.n - a.n);
  return list[0]?.id ?? null;
}
