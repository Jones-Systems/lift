import { useEffect, useRef } from 'react';
import { addressOf, samePlace, type Place } from './address';
import { useLatest } from './nav';

type Saved = { formDiscover?: Place } | null;
/** After a refresh, the pages that were underneath. A fresh link has none. */
export function savedPlace(): Place | null {
  const place = (window.history.state as Saved)?.formDiscover;
  // The address wins if someone typed a different one.
  return place && addressOf(place, window.location.search) === window.location.search ? place : null;
}
/**
 * Gives every page its own address, so Back, Forward, a refresh and a shared link all work.
 * Call `replace` before a move that goes back or closes something, so it does not add another step.
 */
export function useHistory(place: Place, restore: (place: Place) => void) {
  const now = useLatest(place);
  const put = useLatest(restore);
  const mode = useRef<'push' | 'replace' | 'none'>('replace');
  useEffect(() => {
    const how = mode.current;
    mode.current = 'push';
    if (how === 'none') return;
    const state = { formDiscover: place };
    const address = addressOf(place, window.location.search);
    try { if (how === 'push') window.history.pushState(state, '', address); else window.history.replaceState(state, '', address); } catch { /* A locked-down frame may refuse. The app still works. */ }
  }, [place]);
  useEffect(() => {
    const moved = (event: PopStateEvent) => {
      const saved = (event.state as Saved)?.formDiscover;
      if (!saved) return;
      // Closing something inside the app leaves the same place twice in a row. Step over it.
      if (samePlace(saved, now.current)) { window.history.back(); return; }
      mode.current = 'none';
      put.current(saved);
    };
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, [now, put]);
  return { replace() { mode.current = 'replace'; } };
}
