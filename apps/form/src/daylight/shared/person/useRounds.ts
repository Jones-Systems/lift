// The person goes through today's movements alone: a few full repetitions of one, then the next, and round again.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

export type Rounds = { /** Which one is showing. */ at: number; /** Shows one now. It goes on from there. */ pick: (i: number) => void; /** Give this to the large person, so each movement ends where it began. */ beat: Animated.Value };
/** `on` is false while someone has paused, looks elsewhere or asked for less motion; then nothing changes by itself. */
export function useRounds(count: number, on: boolean, { reps = 2, most = 14_000 }: { reps?: number; /** Moves on after this long if the person never reported a repetition. */ most?: number } = {}): Rounds {
  const [turn, setTurn] = useState({ at: 0, key: 0 }), [beat] = useState(() => new Animated.Value(0)), done = useRef({ up: false, n: 0 });
  const pick = useCallback((i: number) => setTurn((was) => ({ at: i, key: was.key + 1 })), []), at = count ? turn.at % count : 0;
  useEffect(() => {
    if (!on || count < 2) return undefined;
    done.current = { up: false, n: 0 };
    const next = () => setTurn((was) => ({ at: (was.at + 1) % count, key: was.key + 1 })), timer = setTimeout(next, most);
    const ear = beat.addListener(({ value }) => { const d = done.current; if (value > 0.7) d.up = true; else if (d.up && value < 0.06) { d.up = false; d.n += 1; if (d.n >= reps) { d.n = -99; next(); } } });
    return () => { clearTimeout(timer); beat.removeListener(ear); };
  }, [beat, count, most, on, reps, turn.key]);
  return { at, pick, beat };
}
