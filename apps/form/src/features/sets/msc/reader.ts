// Reads cues one after another with the browser's own voice, and tells the screen what is being said. Nothing is recorded or
// sent. Without a voice, or with the sound off, the words still take their turn on the screen in the same time.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { sayMs, type Item } from './model';

/** A browser driven by a script never speaks: checks and screenshots run on machines with people near them. */
const driven = (): boolean => typeof navigator !== 'undefined' && navigator.webdriver === true;
/** Nothing speaks before the person has tapped the page, whatever a version asks for. */
const touched = (): boolean => typeof navigator === 'undefined' || (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive !== false;
const voice = (): SpeechSynthesis | null => (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window && !driven() ? window.speechSynthesis : null);
const hasVoice = (): boolean => (voice()?.getVoices().length ?? 0) > 0;

export type Now = Readonly<{ /** Goes up with every sentence, also when one is said again. */ stamp: number; index: number; item: Item; phase: 'say' | 'wait'; /** How long this phase lasts. */ ms: number; preview: boolean }>;
/** Asked again before every sentence, so a change made while reading counts from the next one. */
type Source = () => readonly Item[];
export type Reader = Readonly<{
  now: Now | null; /** Reading a whole set, not one sentence as a sample. */ running: boolean;
  /** Whether the next sentence may be heard. Said before reading starts again, so the first one is not missed. */ hearable: (on: boolean) => void;
  start: (source: Source, options?: { at?: number; loop?: boolean; onEnd?: () => void }) => void; stop: () => void;
  /** Says the sentence it is on once more, with whatever has changed. */ again: () => void; skip: () => void; back: () => void;
  /** One or more sentences to hear a setting by. The set being read waits. */ sample: (items: readonly Item[], onEnd?: () => void) => void;
}>;

export function useReader(audible: boolean): Reader {
  const [now, setNow] = useState<Now | null>(null), [running, setRunning] = useState(false);
  const loud = useRef(audible), timer = useRef<ReturnType<typeof setTimeout> | null>(null), stamp = useRef(0), turn = useRef(0);
  const main = useRef<{ source: Source; index: number; loop: boolean; onEnd?: () => void } | null>(null);
  loud.current = audible;

  const api = useMemo(() => {
    const quiet = () => { turn.current += 1; if (timer.current) clearTimeout(timer.current); timer.current = null; voice()?.cancel(); };
    /** Says a sentence, waits its quiet, then goes on. Anything newer makes it give up. */
    const say = (item: Item, index: number, preview: boolean, next: () => void) => {
      quiet(); const mine = turn.current, long = sayMs(item.text, item.speed); stamp.current += 1; const id = stamp.current;
      setNow({ stamp: id, index, item, phase: 'say', ms: long, preview });
      let said = false;
      const pause = () => {
        if (said || mine !== turn.current) return; said = true; if (timer.current) clearTimeout(timer.current);
        setNow({ stamp: id, index, item, phase: 'wait', ms: item.wait, preview }); timer.current = setTimeout(() => { if (mine === turn.current) next(); }, item.wait);
      };
      if (loud.current && touched() && hasVoice()) {
        const u = new SpeechSynthesisUtterance(item.text); u.lang = 'en-US'; u.rate = item.speed; u.onend = pause; u.onerror = pause; voice()?.speak(u);
        // Some browsers never report the end.
        timer.current = setTimeout(pause, long * 2 + 600);
      } else timer.current = setTimeout(pause, long);
    };
    const go = (index: number) => {
      const m = main.current; if (!m) return; const items = m.source();
      if (!items.length) { stop(); return; }
      if (index >= items.length) { if (m.loop) go(0); else { const end = m.onEnd; stop(); end?.(); } return; }
      m.index = Math.max(0, index); say(items[m.index], m.index, false, () => go((main.current?.index ?? 0) + 1));
    };
    const stop = () => { quiet(); main.current = null; setRunning(false); setNow(null); };
    return {
      hearable: (on: boolean) => { loud.current = on; },
      start: (source: Source, o: { at?: number; loop?: boolean; onEnd?: () => void } = {}) => { main.current = { source, index: o.at ?? 0, loop: !!o.loop, onEnd: o.onEnd }; setRunning(true); go(o.at ?? 0); },
      stop, again: () => { if (main.current) go(main.current.index); }, skip: () => { if (main.current) go(main.current.index + 1); }, back: () => { if (main.current) go(main.current.index - 1); },
      sample: (items: readonly Item[], onEnd?: () => void) => {
        const waiting = main.current, step = (i: number) => { if (i < items.length) say(items[i], i, true, () => step(i + 1)); else if (waiting && main.current === waiting) go(waiting.index); else { quiet(); setNow(null); onEnd?.(); } };
        step(0);
      },
    };
  }, []);
  useEffect(() => { voice()?.getVoices(); return () => { api.stop(); }; }, [api]);
  // Sound going away stops the voice at once. The words carry on only when the person says so.
  useEffect(() => { if (!audible) voice()?.cancel(); }, [audible]);
  return useMemo(() => ({ now, running, ...api }), [now, running, api]);
}

/** How many words of a sentence have been said by now, for lighting them up one by one. */
export function useSaid(now: Now | null, text: string): number {
  const words = useMemo(() => text.split(' '), [text]), live = now && now.item.text === text ? now : null, [n, setN] = useState(words.length);
  const key = live ? `${live.stamp}:${live.phase}` : '';
  const begin = useCallback(() => {
    if (!live || live.phase === 'wait') { setN(words.length); return []; }
    let letters = 0; const all = text.length; setN(1);
    return words.slice(0, -1).map((w, i) => { letters += w.length + 1; return setTimeout(() => setN(i + 2), (live.ms - 200) * (letters / all)); });
    // The sentence and its turn say when to start over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, words, text]);
  useEffect(() => { const waits = begin(); return () => waits.forEach(clearTimeout); }, [begin]);
  return n;
}
