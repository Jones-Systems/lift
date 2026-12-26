import { useCallback, useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { useCuePlayer } from '../../journeys/shared/speech';
import { useNav } from '../nav';

/** Reads a list of passages aloud, one after another, and says which one it is on. Nothing plays until asked. */
export function useReadAloud(passages: string[]) {
  const { say } = useNav();
  const [at, setAt] = useState<number | null>(null);
  const was = useRef(false);
  const quiet = useCallback(() => { setAt(null); say('The voice stopped working just now. The words are all still here.'); }, [say]);
  const { play, stop, speaking } = useCuePlayer(0.92, quiet);
  useEffect(() => {
    if (at === null) return;
    // Sentence by sentence: some voices cut off long passages.
    play((passages[at].match(/[^.?!]+[.?!]*/g) ?? [passages[at]]).map(s => s.trim()), 260);
  }, [at]);
  useEffect(() => {
    if (was.current && !speaking) setAt(now => now !== null && now + 1 < passages.length ? now + 1 : null);
    was.current = speaking;
  }, [speaking, passages.length]);
  const start = useCallback(async (from: number) => {
    const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
    if (!voices.length) { say('This device has no reading voice turned on, so there’s nothing to play yet.'); return; }
    setAt(from);
  }, [say]);
  const end = useCallback(() => { was.current = false; setAt(null); stop(); }, [stop]);
  return { at, start, stop: end };
}
