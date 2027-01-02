// A few minutes for the part of the body someone picks, with what they have around them. About a set a minute.
import type { Muscle } from '../../../movements/contract';
import { movementById } from '../../../movements/data/movements';
import { NUMBER, places, shortFor, wheres } from '../../../whole/areas/snacks/sessions';
import type { Keep, Minutes, Where } from '../../../whole/areas/snacks/keep';
import { gentle } from '../../../whole/areas/snacks/week';
import { avoids } from '../../../whole/core/care';
import { carryLoad, plannedFrom } from '../../../whole/core/facts';
import type { Facts, PlannedMove } from '../../../whole/core/types';

export type Around = Where | 'weights';
export type BodyPart = 'all' | 'legs' | 'glutes' | 'chest' | 'back' | 'arms' | 'middle';
export const bodyParts: readonly { id: BodyPart; label: string; muscles: readonly Muscle[] }[] = [
  { id: 'all', label: 'All over', muscles: [] }, { id: 'legs', label: 'Legs', muscles: ['front-thighs', 'back-thighs', 'calves'] }, { id: 'glutes', label: 'Glutes', muscles: ['glutes'] }, { id: 'arms', label: 'Arms', muscles: ['shoulders', 'front-arms', 'back-arms'] },
  { id: 'back', label: 'Back', muscles: ['upper-back', 'lower-back'] }, { id: 'chest', label: 'Chest', muscles: ['chest'] }, { id: 'middle', label: 'Middle', muscles: ['middle'] },
];
export const around: Record<Around, { label: string; at: string; list: readonly string[] }> = {
  standing: { ...places.standing, list: [...places.standing.list, 'reverse-lunge', 'single-leg-calf-raise', 'single-leg-deadlift'] }, wall: places.wall, chair: { ...places.chair, list: [...places.chair.list, 'single-leg-sit'] },
  floor: { ...places.floor, list: [...places.floor.list, 'long-arm-back-lift', 'push-up', 'single-leg-bridge', 'forearm-plank', 'plank-leg-lift'] },
  weights: { label: 'Weights', at: 'with weights', list: ['goblet-squat', 'dumbbell-hinge', 'bent-over-row', 'overhead-press', 'bicep-curl', 'floor-press', 'triceps-kickback', 'hammer-curl', 'side-raise', 'reverse-fly', 'overhead-triceps', 'suitcase-carry'] },
};
export type Few = { id: null; name: string; minutes: Minutes; moves: PlannedMove[]; snack: true };
export type Pick = { around: Around; part: BodyPart; minutes: Minutes; turn: number };
/** Movements that work this part here and suit this person today. Those that are mostly for it come first. */
function fine(f: Facts, where: Around, part: BodyPart): string[] {
  const list = around[where].list.filter((id) => gentle(f, id) && (!f.profile.limits.length || movementById[id].level < 3)), want = bodyParts.find((x) => x.id === part)!.muscles; if (!want.length) return list;
  const main = list.filter((id) => movementById[id].main.some((m) => want.includes(m))), also = list.filter((id) => !main.includes(id) && movementById[id].also.some((m) => want.includes(m)));
  return main.length > 1 ? main : main.length || where === 'wall' ? [...main, ...also] : main;
}
/** What someone could use for this part, among what suits them. */
export const aroundFor = (f: Facts, part: BodyPart): Around[] => (['standing', 'wall', 'chair', 'floor', 'weights'] as const).filter((x) => (x === 'weights' ? !avoids(f, 'grip') : wheres(f).includes(x)) && fine(f, x, part).length > 0);
export const choices = (f: Facts, p: Pick) => fine(f, p.around, p.part).length;
export function few(f: Facts, p: Pick): Few | null {
  if (p.part === 'all' && p.around !== 'weights') return shortFor(f, { where: p.around, minutes: p.minutes, turn: p.turn } satisfies Partial<Keep>);
  const list = fine(f, p.around, p.part); if (!list.length) return null;
  const many = Math.min(3, p.minutes, list.length), from = (p.turn * many) % list.length, ids = [...list.slice(from), ...list.slice(0, from)].slice(0, many);
  const moves = ids.map((id, i) => { const m = carryLoad(f, plannedFrom(id)), sets = Math.floor(p.minutes / many) + (i < p.minutes % many ? 1 : 0); return { ...m, key: `short-${id}`, sets: Array.from({ length: sets }, () => ({ ...m.sets[0] })) }; });
  return { id: null, name: p.part === 'all' ? `${NUMBER[p.minutes]} minutes ${around[p.around].at}` : `${NUMBER[p.minutes]} minutes for your ${bodyParts.find((x) => x.id === p.part)!.label.toLowerCase()}`, minutes: p.minutes, moves, snack: true };
}
