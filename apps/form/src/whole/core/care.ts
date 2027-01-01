// What to leave alone for this person: limits from set-up and anything they said is sore. Every suggestion asks here first.
import { movementById, movements } from '../../movements/data/movements';
import type { Family, MovementItem } from '../../movements/contract';
import type { Facts } from './types';

const spots: Record<string, Family[]> = { knee: ['legs'], hip: ['legs', 'hips'], 'lower back': ['hips', 'back'], shoulder: ['chest', 'arms', 'back'], wrist: ['chest'], neck: ['arms'] };
const onFloor = new Set(['glute-bridge', 'single-leg-bridge', 'side-leg-lift', 'bridge-march', 'knee-push-up', 'push-up', 'floor-press', 'one-arm-push-up', 'toe-taps', 'dead-bug', 'bird-dog', 'knee-plank', 'forearm-plank', 'plank-leg-lift']);
export const soreSpots = (f: Pick<Facts, 'areas'>) => (f.areas.body?.sore as string[] | undefined) ?? [];
export function fits(f: Pick<Facts, 'areas' | 'profile'>, id: string): boolean {
  const m = movementById[id]; if (!m || f.profile.onHold) return false;
  return !f.profile.avoid?.includes(id) && !(f.profile.limits.includes('floor') && onFloor.has(id)) && !soreSpots(f).some((spot) => spots[spot]?.includes(m.family));
}
/** Movements that are fine to suggest. */
export const suitable = (f: Pick<Facts, 'areas' | 'profile'>): MovementItem[] => movements.filter((m) => fits(f, m.id));
