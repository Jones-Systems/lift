// Read aloud: says the cues one after another with the voice the device already has. Without a voice it still moves
// through the lines at reading pace. It starts only when asked and stops by itself.
import { useCallback, useEffect, useRef, useState } from 'react';

const LINE_MS = 3400, RATE = 0.92;
const voice = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

export function useAloud(lines: readonly string[]) {
  const [line, setLine] = useState(-1), timer = useRef<ReturnType<typeof setTimeout> | null>(null), key = lines.join('|');
  const stop = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; voice()?.cancel(); setLine(-1); }, []);
  const say = useCallback((n: number) => {
    if (n >= lines.length) { stop(); return; }
    setLine(n); const v = voice(); if (v) { const u = new SpeechSynthesisUtterance(lines[n]); u.lang = 'en'; u.rate = RATE; v.speak(u); }
    timer.current = setTimeout(() => say(n + 1), LINE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, stop]);
  useEffect(() => stop, [key, stop]);
  return { line, reading: line >= 0, toggle: () => (line >= 0 ? stop() : say(0)) };
}
