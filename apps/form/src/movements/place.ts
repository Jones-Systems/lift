// Where someone is in the library: what they asked for and how far down they were. Kept outside the screen, so coming back
// from a movement or another tab is coming back to the same place, and a sheet the app draws can change it too.
import { useSyncExternalStore } from 'react';
import type { Filters } from './contract';
import { noFilters } from './find';

type Place = { filters: Filters; /** Only favorites. */ favorites: boolean };
const start: Place = { filters: noFilters, favorites: false };
let place = start;
/** How far down the page, in points. Nothing redraws for it. */
export const depth = { y: 0 };
const readers = new Set<() => void>();
const read = () => place;
const listen = (reader: () => void) => { readers.add(reader); return () => { readers.delete(reader); }; };
const put = (next: Place) => { place = next; readers.forEach(reader => reader()); };

export const usePlace = () => useSyncExternalStore(listen, read, read);
export const change = (next: Partial<Filters>) => put({ ...place, filters: { ...place.filters, ...next } });
export const onlyFavorites = (favorites: boolean) => put({ ...place, favorites });
/** Everything back on show. */
export const clearPlace = () => put(start);
export const forgetPlace = () => { depth.y = 0; put(start); };
