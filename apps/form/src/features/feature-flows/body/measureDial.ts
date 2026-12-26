// The number on the tape, kept outside React state so that sliding the tape redraws the number, the comparison and the
// Save label, and nothing else (not the figure, not the page). `value` is what Save would keep; `shown` is what the big
// number reads while the tape rolls over to another part.
import { useSyncExternalStore } from 'react';

export type Dial = Readonly<{
  value: () => number;
  shown: () => number;
  /** Both together: the tape is being held, stepped or is coming to rest. */
  set: (value: number) => void;
  /** The number to keep is known at once; the tape may still be rolling to it. */
  aim: (value: number) => void;
  show: (value: number) => void;
  subscribe: (listener: () => void) => () => void;
}>;

export function createDial(initial: number): Dial {
  let value = initial;
  let shown = initial;
  const listeners = new Set<() => void>();
  const tell = () => { for (const listener of listeners) listener(); };
  return {
    value: () => value,
    shown: () => shown,
    set: (next) => { if (next === value && next === shown) return; value = next; shown = next; tell(); },
    aim: (next) => { if (next === value) return; value = next; tell(); },
    show: (next) => { if (next === shown) return; shown = next; tell(); },
    subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}

export const useDialValue = (dial: Dial) => useSyncExternalStore(dial.subscribe, dial.value, dial.value);
export const useDialShown = (dial: Dial) => useSyncExternalStore(dial.subscribe, dial.shown, dial.shown);
