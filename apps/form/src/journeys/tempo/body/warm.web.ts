import type { Movement } from '../../athlete/contract';
import { personEngine } from './engine';
import { FIGURE, off } from './source.web';

/** Prepares the live person for these movements while nothing else is going on. */
export function warmPerson(ids: Movement[]): void {
  if (!off()) personEngine(FIGURE).then(person => person.warm(ids)).catch(() => undefined);
}
