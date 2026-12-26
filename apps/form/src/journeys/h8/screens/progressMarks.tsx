import type { Entry } from '../data/sample';
import type { Ornamental } from '../data/state';

/** The ornament of what was really done that day, even if the plan has changed since. */
export function entryOrnament(e: Entry & { ornament?: Ornamental }): Ornamental {
  if (e.ornament) return e.ornament;
  const done = Object.values(e.sets ?? {}).map(list => list?.length ?? 0);
  return done.length ? { plan: done, done } : { plan: [3], done: [3] };
}
