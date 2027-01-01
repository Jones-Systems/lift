// Reading cues aloud. Nothing is ever said until someone taps play. Where a phone build has no voice yet, `canSpeak` is false.
import { Platform } from 'react-native';
import type { spokenStart } from './tokens';

/** How fast, the quiet between cues in seconds, and whether it starts over. */
export type Spoken = typeof spokenStart;
const rate = { slow: 0.75, normal: 0.95, quick: 1.15 } as const, LONGEST = 9000;
const voice = () => (Platform.OS === 'web' && typeof window !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : undefined);
export const canSpeak = () => !!voice();

/** Says each line in turn and tells which one it is on, `null` at the end. Returns the way to stop. */
export function readAloud(lines: readonly string[], how: Spoken, onLine: (index: number | null) => void): () => void {
  const speaker = voice(); let timer: ReturnType<typeof setTimeout> | undefined, over = false;
  const stop = () => { if (over) return; over = true; clearTimeout(timer); speaker?.cancel(); onLine(null); };
  const say = (i: number) => {
    if (over) return; if (i >= lines.length) { if (how.again && lines.length) say(0); else stop(); return; }
    onLine(i); let passed = false;
    const next = () => { if (passed || over) return; passed = true; clearTimeout(timer); timer = setTimeout(() => say(i + 1), how.gap * 1000); };
    const words = new SpeechSynthesisUtterance(lines[i]); words.rate = rate[how.pace]; words.onend = next; words.onerror = next; speaker?.speak(words);
    // A voice that never reports its end must not leave the list stuck.
    timer = setTimeout(next, LONGEST);
  };
  if (!speaker) { onLine(null); return () => undefined; }
  speaker.cancel(); say(0); return stop;
}
