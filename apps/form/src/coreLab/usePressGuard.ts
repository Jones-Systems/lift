import { useRef } from 'react';

/** Keep a burst of taps on one action, even when another replaces it under the finger. */
export function usePressGuard() {
  const last = useRef(-Infinity);
  return {
    take() {
      const now = performance.now();
      const elapsed = now - last.current;
      last.current = now;
      return elapsed >= 450;
    },
    reset() { last.current = -Infinity; },
  };
}
