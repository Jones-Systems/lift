// A pretend microphone for the preview. It records nothing and plays nothing: it only acts out what the real one would
// report, so every state of talking can be seen. Nothing listens until someone has tapped the microphone and allowed it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { pace, size } from './tokens';

export type Mic = 'ask' | 'refused' | 'listening' | 'muted' | 'editing' | 'stopped' | 'offline';
/** How long it stays quiet before we say so: sooner when nothing has been heard yet. */
export const QUIET_FIRST = 5000, QUIET_LATER = 10000;
const FIRST_WORDS = 1400, WORD_TICKS = 4;
const still = (): number[] => Array.from({ length: size.bars }, () => 0);

export type Voice = Readonly<{ mic: Mic; /** The newest loudness is last; 0 to 1. */ levels: readonly number[]; hearing: boolean; quiet: boolean; heard: boolean; text: string; /** What was picked up, or what it was changed to. */ write: (text: string) => void; say: (line: string) => void; hush: () => void; turn: (to: Mic) => void }>;

export function useVoice({ start, sample, hold, onText }: { start: Mic; /** The first thing the pretend voice says by itself. */ sample: string; /** Wait instead: the preview opened a quiet state. */ hold?: 'quiet' | 'wait'; onText: (text: string) => void }): Voice {
  const [mic, setMic] = useState<Mic>(start), [levels, setLevels] = useState<number[]>(still), [hearing, setHearing] = useState(false), [quiet, setQuiet] = useState(hold === 'quiet'), [text, setText] = useState(''), [heard, setHeard] = useState(false);
  const line = useRef<string[]>([]), tick = useRef(0), silent = useRef(hold === 'quiet' ? QUIET_FIRST : 0), spoken = useRef(''), tell = useRef(onText), began = useRef(!!hold); tell.current = onText;
  const write = useCallback((next: string) => { spoken.current = next; setText(next); tell.current(next); }, []);
  const say = useCallback((words: string) => { began.current = true; silent.current = 0; setQuiet(false); line.current = words.split(' '); tick.current = 0; spoken.current = ''; setText(''); tell.current(''); setMic('listening'); }, []);
  const hush = useCallback(() => { began.current = true; line.current = []; silent.current = spoken.current ? QUIET_LATER - 1500 : QUIET_FIRST - 1500; setHearing(false); }, []);
  const turn = useCallback((to: Mic) => { line.current = to === 'listening' ? line.current : []; silent.current = 0; setQuiet(false); setHearing(false); if (to !== 'listening') setLevels(still()); setMic(to); }, []);
  useEffect(() => {
    if (mic !== 'listening') return undefined;
    const id = setInterval(() => {
      const talking = line.current.length > 0; tick.current += 1;
      // A voice rises and falls with its syllables; a quiet room only flickers.
      const loud = talking ? 0.35 + 0.45 * Math.abs(Math.sin(tick.current * 0.9)) + 0.2 * Math.random() : 0.02 + 0.03 * Math.random();
      setLevels((was) => [...was.slice(1), loud]);
      if (talking) {
        setHearing(true); setHeard(true); setQuiet(false); silent.current = 0;
        if (tick.current % WORD_TICKS === 0) { const word = line.current.shift()!; write(spoken.current ? `${spoken.current} ${word}` : word); }
        return;
      }
      setHearing(false); silent.current += pace.tick;
      if (!began.current && silent.current >= FIRST_WORDS) { say(sample); return; }
      if (silent.current >= (spoken.current ? QUIET_LATER : QUIET_FIRST)) setQuiet(true);
    }, pace.tick);
    return () => clearInterval(id);
  }, [mic, sample, say, write]);
  return { mic, levels, hearing, quiet, heard, text, write, say, hush, turn };
}
