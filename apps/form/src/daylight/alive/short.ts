// A few minutes, for the part of the body and the place someone picks. What they pick leads; what suits them now decides the rest.
import type { Family } from '../../movements/contract';
import { movementById } from '../../movements/data/movements';
import type { Keep, Where } from '../../whole/areas/snacks/keep';
import { NUMBER, places, shortFor, wheres } from '../../whole/areas/snacks/sessions';
import { gentle } from '../../whole/areas/snacks/week';
import { plannedFrom } from '../../whole/core/facts';
import type { Facts } from '../../whole/core/types';

export type Part = Family | 'any';
const PARTS: readonly { id: Family; label: string }[] = [{ id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'middle', label: 'Core' }];
const MOST = 3;
const here = (f: Facts, where: Where) => places[where].list.filter((id) => gentle(f, id) && (!f.profile.limits.length || movementById[id].level < 3));
/** The parts with something to offer now, whatever is at hand. */
export const partsNow = (f: Facts): { id: Part; label: string }[] => [{ id: 'any', label: 'Anything' }, ...PARTS.filter((p) => wheres(f).some((where) => has(f, where, p.id)))];
/** Where that part can be trained. */
export const placesFor = (f: Facts, part: Part): Where[] => wheres(f).filter((where) => has(f, where, part));
const has = (f: Facts, where: Where, part: Part) => { const list = here(f, where); return part === 'any' ? list.length > 0 : list.some((id) => movementById[id].family === part); };
/** The session itself, or null when nothing here suits them. */
export function shortOf(f: Facts, { where, minutes, turn, part }: Pick<Keep, 'where' | 'minutes' | 'turn'> & { part: Part }) {
  if (part === 'any') return shortFor(f, { where, minutes, turn });
  const list = here(f, where), own = list.filter((id) => movementById[id].family === part); if (!own.length) return shortFor(f, { where, minutes, turn });
  // Two movements for the part when there are two, and never more sets of one than three.
  const ids = [...own, ...list.filter((id) => !own.includes(id))].slice(0, Math.max(Math.min(own.length, MOST, minutes), Math.ceil(minutes / MOST)));
  const moves = ids.map((id, i) => { const m = plannedFrom(id), sets = Math.floor(minutes / ids.length) + (i < minutes % ids.length ? 1 : 0); return { ...m, key: `short-${id}`, sets: Array.from({ length: sets }, () => ({ ...m.sets[0] })) }; });
  return { id: null, name: `${NUMBER[minutes]} minutes ${places[where].at}`, minutes, moves, snack: true } as NonNullable<ReturnType<typeof shortFor>>;
}
