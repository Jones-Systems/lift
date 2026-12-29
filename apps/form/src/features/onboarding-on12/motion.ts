// How this onboarding moves. Everything on the path is one list of numbers that eases to its next values, week by week from
// left to right, so an answer visibly travels through the twelve weeks. Nothing waits for it: taps count at once.
import { useEffect, useRef, useState } from 'react';

const ease = (k: number) => 1 - (1 - k) ** 4;

export function useTween(target: readonly number[], options: { ms: number; delay?: (i: number) => number; still: boolean; from?: readonly number[] }): readonly number[] {
  const [value, setValue] = useState<readonly number[]>(options.still ? target : options.from ?? target), now = useRef(value), latest = useRef(options);
  latest.current = options;
  const key = target.map((x) => x.toFixed(3)).join();
  useEffect(() => {
    const { ms, delay = () => 0, still } = latest.current, from = now.current;
    const put = (next: readonly number[]) => { now.current = next; setValue(next); };
    if (still || from.length !== target.length) { put(target); return undefined; }
    if (from.every((x, i) => Math.abs(x - target[i]) < 0.0005)) return undefined;
    let frame = 0, start = 0; const last = Math.max(...target.map((_, i) => delay(i))) + ms;
    const tick = (time: number) => {
      start ||= time; const t = time - start;
      if (t >= last) { put(target); return; }
      put(target.map((x, i) => from[i] + (x - from[i]) * ease(Math.min(1, Math.max(0, (t - delay(i)) / ms)))));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The key holds every target value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, options.still]);
  return value;
}

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
export const blend = (a: string, b: string, k: number): string => (k <= 0 ? a : k >= 1 ? b
  : `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * k).toString(16).padStart(2, '0')).join('')}`);
