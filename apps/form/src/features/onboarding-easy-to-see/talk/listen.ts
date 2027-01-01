// Listening. On a secure web page with a microphone it uses the browser's own speech recognition and the real loudness
// of the voice. Anywhere else, such as a review page, a labelled sample voice stands in: words arrive one by one and
// the wave follows them. It makes no sound, and nothing listens until someone taps the microphone.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { wave } from '../tokens';

export type ListenState = 'starting' | 'listening' | 'hearing' | 'quiet' | 'paused' | 'done' | 'blocked';
type Recognition = { continuous: boolean; interimResults: boolean; lang: string; start: () => void; abort: () => void; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null };
const FLAT: readonly number[] = Array.from({ length: wave.bars }, () => 0);
const TICK_MS = 90, WORD_TICKS = 4, QUIET_MS = 3500, LOUD = 0.06, AFTER_MS = 900;

function recognition(): (new () => Recognition) | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.isSecureContext) return null;
  const host = window as unknown as Record<string, unknown>;
  return (host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null) as (new () => Recognition) | null;
}
/** True when a sample voice stands in for the microphone. `&voice=sample` asks for it. */
export function usesSampleVoice(): boolean {
  if (!recognition()) return true;
  return new URLSearchParams(window.location.search).get('voice') === 'sample' || !navigator.mediaDevices;
}

export function useListening({ sample, silent }: { sample: string; /** Shows what happens when nothing is heard. */ silent: boolean }) {
  const [isSample] = useState(usesSampleVoice);
  const [state, setState] = useState<ListenState>('starting');
  const [levels, setLevels] = useState<readonly number[]>(FLAT);
  const [words, setWords] = useState('');
  const [round, setRound] = useState(0);
  const stop = useRef<() => void>(() => undefined);
  const before = useRef('');

  useEffect(() => {
    let live = true;
    const push = (level: number) => setLevels((was) => [...was.slice(1), level]);
    const halt = (next: ListenState) => { setLevels(FLAT); setState(next); };
    if (isSample) {
      const said = sample.split(' ');
      let tick = 0, count = before.current ? said.length : 0;
      const timer = setInterval(() => {
        tick += 1;
        if (silent) { push(0); setState(tick * TICK_MS > QUIET_MS / 2 ? 'quiet' : 'listening'); return; }
        if (tick < WORD_TICKS * 2) { push(0.03); setState('listening'); return; }
        if (count < said.length) {
          setState('hearing');
          const beat = tick % WORD_TICKS;
          push(0.25 + 0.6 * Math.abs(Math.sin(tick * 1.7)) * (beat === 0 ? 0.5 : 1));
          if (beat === WORD_TICKS - 1) { count += 1; setWords(said.slice(0, count).join(' ')); }
          return;
        }
        clearInterval(timer); halt('done');
      }, TICK_MS);
      stop.current = () => clearInterval(timer);
      return () => clearInterval(timer);
    }
    const Recognizer = recognition();
    let heard: Recognition | null = null, stream: MediaStream | null = null, audio: AudioContext | null = null, timer: ReturnType<typeof setInterval> | undefined;
    const end = () => { live = false; clearInterval(timer); if (heard) { heard.onend = null; heard.abort(); } stream?.getTracks().forEach((track) => track.stop()); void audio?.close(); };
    stop.current = end;
    void (async () => {
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!live) { got.getTracks().forEach((track) => track.stop()); return; }
        stream = got; audio = new AudioContext();
        // Measured only, never played: the analyser is not connected to any output.
        const meter = audio.createAnalyser(); meter.fftSize = 512; audio.createMediaStreamSource(got).connect(meter);
        const data = new Uint8Array(meter.fftSize); let last = Date.now();
        setState('listening');
        timer = setInterval(() => {
          meter.getByteTimeDomainData(data);
          const level = Math.min(1, Math.sqrt(data.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / data.length) * 5);
          push(level);
          if (level > LOUD) { last = Date.now(); setState('hearing'); } else if (Date.now() - last > QUIET_MS) setState('quiet'); else if (Date.now() - last > AFTER_MS) setState('listening');
        }, TICK_MS);
        if (Recognizer) {
          const start = before.current;
          heard = new Recognizer(); heard.continuous = true; heard.interimResults = true; heard.lang = 'en-US';
          heard.onresult = (event) => { const spoken = Array.from(event.results, (result) => result[0].transcript.trim()).join(' '); setWords([start, spoken].filter(Boolean).join(' ')); };
          heard.onerror = (event) => { if (event.error === 'not-allowed' || event.error === 'service-not-allowed') { end(); halt('blocked'); } };
          heard.onend = () => { if (live) heard?.start(); };
          heard.start();
        }
      } catch { if (live) { end(); halt('blocked'); } }
    })();
    return end;
  }, [isSample, round, sample, silent]);

  /** Listening stops while someone edits the words by hand. */
  const pause = useCallback(() => { stop.current(); setLevels(FLAT); setState((was) => (was === 'blocked' || was === 'done' ? was : 'paused')); }, []);
  const resume = useCallback(() => { before.current = words; setState('starting'); setRound((n) => n + 1); }, [words]);
  const again = useCallback(() => { before.current = ''; setWords(''); setState('starting'); setRound((n) => n + 1); }, []);
  return { state, levels, words, setWords, pause, resume, again, isSample };
}
