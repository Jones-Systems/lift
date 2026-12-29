// The number on the rule, kept outside React state so that sliding it redraws the number, the comparison and the Save
// label, and nothing else (not the body, not the page). `value` is where the rule stands. It is only the person's own
// number, and can only be saved, once they have moved it, typed it or said that it is right: `ready`.
import { useSyncExternalStore } from 'react';

export type Dial = Readonly<{
  value: () => number;
  ready: () => boolean;
  /** The person set this number. */
  set: (value: number) => void;
  /** The rule goes to another number by itself: another part, another unit, or the last one saved. */
  put: (value: number, ready: boolean) => void;
  subscribe: (listener: () => void) => () => void;
}>;

export function createDial(initial: number, own: boolean): Dial {
  let value = initial, ready = own;
  const listeners = new Set<() => void>();
  const put = (next: number, mine: boolean) => { if (next === value && mine === ready) return; value = next; ready = mine; for (const listener of listeners) listener(); };
  return {
    value: () => value, ready: () => ready, set: (next) => put(next, true), put,
    subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

export const useDialValue = (dial: Dial) => useSyncExternalStore(dial.subscribe, dial.value, dial.value);
export const useDialReady = (dial: Dial) => useSyncExternalStore(dial.subscribe, dial.ready, dial.ready);
