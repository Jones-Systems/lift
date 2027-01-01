// What to leave alone for this person: limits from set-up and anything they said is sore. Every suggestion asks here first.
import { movementById, movements } from '../../movements/data/movements';
import type { Family, MovementItem } from '../../movements/contract';
import type { Facts } from './types';

const spots: Record<string, Family[]> = { knee: ['legs'], hip: ['legs', 'hips'], 'lower back': ['hips', 'back'], shoulder: ['chest', 'arms', 'back'], wrist: ['chest'], neck: ['arms'], 'upper back': ['back', 'arms'], ankle: ['legs'] };
const lying = ['glute-bridge', 'single-leg-bridge', 'bridge-march', 'floor-press', 'toe-taps', 'dead-bug', 'back-lift', 'long-arm-back-lift'], kneeling = ['knee-push-up', 'bird-dog', 'knee-plank'];
/** What each limit from set-up rules out. Side leg lift is done standing, so it is not on the floor. */
const asks: Record<string, readonly string[]> = {
  floor: [...lying, ...kneeling, 'push-up', 'one-arm-push-up', 'forearm-plank', 'plank-leg-lift'], lying, kneeling: [...kneeling, 'supported-row'], overhead: ['overhead-press', 'overhead-triceps'],
  bend: ['hip-hinge', 'dumbbell-hinge', 'single-leg-deadlift', 'supported-row', 'bent-over-row', 'reverse-fly', 'incline-push-up', 'triceps-kickback'], grip: movements.filter((m) => m.gear.includes('dumbbells')).map((m) => m.id),
  balance: ['step-up', 'split-squat', 'reverse-lunge', 'single-leg-calf-raise', 'single-leg-sit', 'single-leg-squat', 'single-leg-deadlift', 'side-leg-lift', 'standing-march'],
};
/** The first limit from set-up that rules this movement out. */
export const limitFor = (f: Pick<Facts, 'profile'>, id: string) => f.profile.limits.find((limit) => asks[limit]?.includes(id));
export const limitWords: Readonly<Record<string, string>> = { floor: 'getting down to the floor', lying: 'lying down', kneeling: 'kneeling', overhead: 'reaching overhead', bend: 'bending forward', grip: 'gripping a weight', balance: 'balancing on one leg', standing: 'standing for long' };
export const soreSpots = (f: Pick<Facts, 'areas'>) => (f.areas.body?.sore as string[] | undefined) ?? [];
export function fits(f: Pick<Facts, 'areas' | 'profile'>, id: string): boolean {
  const m = movementById[id]; if (!m || f.profile.onHold) return false;
  return !limitFor(f, id) && !soreSpots(f).some((spot) => spots[spot]?.includes(m.family));
}
/** Movements that are fine to suggest. */
export const suitable = (f: Pick<Facts, 'areas' | 'profile'>): MovementItem[] => movements.filter((m) => fits(f, m.id));
