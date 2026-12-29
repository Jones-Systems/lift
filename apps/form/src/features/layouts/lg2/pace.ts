import { useEffect, useRef, useState } from 'react';

export const DOWN = 2200, UP = 2000;
/** Counts one lowering and one rising at a time, both legs before the count goes on. Runs only after someone asks for it. */
export function usePace(reps: number, legs: number, on: boolean, done: () => void) {
  const [beat, setBeat] = useState(0), all = reps * legs * 2, end = useRef(done); end.current = done;
  useEffect(() => { if (!on) setBeat(0); }, [on]);
  useEffect(() => {
    if (!on) return undefined;
    if (beat >= all) { end.current(); return undefined; }
    const id = setTimeout(() => setBeat(beat + 1), beat % 2 ? UP : DOWN); return () => clearTimeout(id);
  }, [on, beat, all]);
  const rep = Math.floor(beat / 2);
  return { low: on && beat % 2 === 0, count: Math.min(reps, Math.floor(rep / legs) + 1), left: legs === 2 && rep % 2 === 1 };
}
