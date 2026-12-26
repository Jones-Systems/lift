import type { Overlay, Route } from './contract';

/** Where someone is: the pages laid on top of each other, and what is open over them. */
export type Place = { stack: Route[]; overlay: Overlay | null };
export const samePlace = (a: Place, b: Place) => JSON.stringify([a.stack, a.overlay]) === JSON.stringify([b.stack, b.overlay]);

/** The address of a place. Keeps the look and text settings that are already there. */
export function addressOf(place: Place, search: string) {
  const query = new URLSearchParams(search);
  for (const key of ['screen', 'id', 'family', 'note']) query.delete(key);
  const { overlay } = place;
  const route = place.stack[place.stack.length - 1];
  query.set('screen', overlay?.kind ?? route.screen);
  const id = overlay ? overlay.kind === 'add' ? overlay.id : overlay.kind === 'start' ? overlay.workoutId : undefined : route.id;
  if (id) query.set('id', id);
  if (!overlay && route.family) query.set('family', route.family);
  return '?' + query.toString();
}
