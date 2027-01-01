// What to leave alone for this person: limits from set-up and anything they said is sore. Every suggestion asks here first.
import { movementById, movements } from '../../movements/data/movements';
import type { Family, MovementItem } from '../../movements/contract';
import type { Facts } from './types';

const spots: Record<string, Family[]> = { knee: ['legs'], hip: ['legs', 'hips'], 'lower back': ['hips', 'back'], shoulder: ['chest', 'arms', 'back'], wrist: ['chest'], neck: ['arms'], elbow: ['chest', 'back', 'arms'], ankle: ['legs'] };
const onFloor = new Set(['glute-bridge', 'single-leg-bridge', 'side-leg-lift', 'bridge-march', 'knee-push-up', 'push-up', 'floor-press', 'one-arm-push-up', 'toe-taps', 'dead-bug', 'bird-dog', 'knee-plank', 'forearm-plank', 'plank-leg-lift']);
/** What each limit from set-up rules out. Movements with something solid to hold stay in for balance. */
const limited: Record<string, (id: string) => boolean> = {
  floor: (id) => onFloor.has(id) || ['back-lift', 'long-arm-back-lift'].includes(id),
  kneel: (id) => ['knee-push-up', 'bird-dog', 'knee-plank'].includes(id),
  lie: (id) => ['glute-bridge', 'single-leg-bridge', 'bridge-march', 'floor-press', 'toe-taps', 'dead-bug', 'back-lift', 'long-arm-back-lift'].includes(id),
  overhead: (id) => ['overhead-press', 'overhead-triceps'].includes(id),
  bend: (id) => ['hip-hinge', 'dumbbell-hinge', 'single-leg-deadlift', 'bent-over-row', 'supported-row', 'reverse-fly', 'triceps-kickback'].includes(id),
  grip: (id) => !!movementById[id]?.gear.includes('dumbbells'),
  balance: (id) => ['step-up', 'split-squat', 'reverse-lunge', 'single-leg-calf-raise', 'single-leg-sit', 'single-leg-squat', 'single-leg-deadlift', 'goblet-squat'].includes(id),
};
export const soreSpots = (f: Pick<Facts, 'areas'>) => (f.areas.body?.sore as string[] | undefined) ?? [];
export function fits(f: Pick<Facts, 'areas' | 'profile'>, id: string): boolean {
  const m = movementById[id]; if (!m || f.profile.onHold) return false;
  return !f.profile.limits.some((x) => limited[x]?.(id)) && !soreSpots(f).some((spot) => spots[spot]?.includes(m.family));
}
/** Movements that are fine to suggest. */
export const suitable = (f: Pick<Facts, 'areas' | 'profile'>): MovementItem[] => movements.filter((m) => fits(f, m.id));
