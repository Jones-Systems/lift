import type { PersonMove } from './contract';

/** Movements that are shown with dumbbells unless the page says otherwise. */
export const loaded = (id: PersonMove, load?: boolean): boolean => load ?? (id === 'row' || id === 'carry' || id === 'curl');
