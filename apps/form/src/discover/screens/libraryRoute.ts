import { useRef } from 'react';
import type { Route } from '../contract';
import { useNav } from '../nav';

/** How a page was opened. Remembered while something else is laid on top, and renewed when someone is sent here again. */
export function useOwnRoute(mine: (route: Route) => boolean): Partial<Route> {
  const { route } = useNav();
  const own = useRef<Partial<Route>>({});
  if (mine(route)) own.current = route;
  return own.current;
}
