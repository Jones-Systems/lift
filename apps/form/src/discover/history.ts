import type { Place } from './address';

/** A phone has its own back button, handled in the root. */
/** What a refresh left behind. Only a browser has one. */
export const savedPlace = (): Place | null => null;
export function useHistory(_place: Place, _restore: (place: Place) => void) { return { replace() { /* nothing to do */ } }; }
