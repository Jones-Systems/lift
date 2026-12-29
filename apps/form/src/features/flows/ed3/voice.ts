// Listening. Uses the browser's own speech recognition after the person allows the microphone. Where there is none, or it is
// refused, a sample sentence plays word by word instead and the screen says so.
import { Platform } from 'react-native';
import { time } from './tokens';

type Result = { transcript: string };
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean; start: () => void; abort: () => void;
  onstart: (() => void) | null; onerror: (() => void) | null; onend: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<Result>> }) => void) | null;
};
export type Listener = { stop: () => void };
type Options = { sample: string; /** Play the sample straight away. */ sampleOnly: boolean; onWords: (text: string, sample: boolean) => void; onEnd: () => void };

export function listen({ sample, sampleOnly, onWords, onEnd }: Options): Listener {
  let over = false, words = '', heardMicrophone = false, timer: ReturnType<typeof setTimeout> | undefined, recognition: Recognition | null = null;
  const later = (f: () => void, ms: number) => { clearTimeout(timer); timer = setTimeout(() => { if (!over) f(); }, ms); };
  const finish = () => { if (over) return; over = true; clearTimeout(timer); onEnd(); };
  const playSample = () => {
    const list = sample.split(' '); let i = 0;
    const next = () => { i += 1; onWords(list.slice(0, i).join(' '), true); if (i < list.length) later(next, time.word); else later(finish, time.afterWords); };
    if (recognition) { recognition.onend = recognition.onerror = recognition.onresult = null; try { recognition.abort(); } catch { /* It never started. */ } recognition = null; }
    later(next, time.word);
  };
  const browser = Platform.OS === 'web' && typeof window !== 'undefined' ? (window as unknown as Record<string, (new () => Recognition) | undefined>) : {};
  const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  if (sampleOnly || !Speech) playSample();
  else {
    try {
      const r = new Speech(); recognition = r; r.lang = 'en-US'; r.interimResults = true; r.continuous = false;
      r.onstart = () => { heardMicrophone = true; clearTimeout(timer); };
      r.onresult = (e) => { words = Array.from({ length: e.results.length }, (_, i) => e.results[i][0].transcript).join(' ').trim(); onWords(words, false); };
      r.onerror = () => { if (!over && !words) playSample(); };
      r.onend = () => { if (over) return; if (words) later(finish, time.think); else if (heardMicrophone) finish(); else playSample(); };
      r.start(); later(playSample, time.noMicrophone);
    } catch { playSample(); }
  }
  return { stop: () => { over = true; clearTimeout(timer); if (recognition) { try { recognition.abort(); } catch { /* It had already ended. */ } } } };
}
