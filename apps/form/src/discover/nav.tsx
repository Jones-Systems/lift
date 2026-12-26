import { createContext, useContext, useRef } from 'react';
import type { Host, Nav, Route } from './contract';

type Shared = { host: Host; nav: Nav };
const Context = createContext<Shared | null>(null);
export const DiscoverProvider = Context.Provider;
function useShared() {
  const value = useContext(Context);
  if (!value) throw new Error('Discover screens need a DiscoverProvider');
  return value;
}
/** The app around this design: its workouts, favourites, reading and settings. */
export const useHost = () => useShared().host;
/** Moving between screens and opening the things that sit over them. */
export const useNav = () => useShared().nav;

export const sameRoute = (a: Route, b: Route) => a.screen === b.screen && a.id === b.id;
/** The latest value without re-running effects. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
