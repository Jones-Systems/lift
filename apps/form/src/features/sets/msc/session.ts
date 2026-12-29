// One workout with its cues, shared by every version: the state, the voice, and what happens between them.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { clean, moveOf, paceOf, readable, reduce, rounds, spoken, START, type Action, type Item, type MoveId, type Pace, type Sound, type State } from './model';
import { useReader, type Reader } from './reader';

export type Session = Readonly<{
  s: State; act: (a: Action) => void; r: Reader; id: MoveId; pace: Pace;
  /** The cue on the screen: the one being read, or the one read last. */ line: Item | null; /** This set's cues are being read, or have been. */ begun: boolean; /** Starting the next set also starts the voice. The button that does it says so. */ speaks: boolean;
  turn: (on: boolean) => void; begin: () => void; log: () => void; read: (at?: number) => void; choose: (sound: Sound) => void;
  /** Lets someone hear a way of reading now, from the first few cues of an exercise. */ hear: (pace: Pace, many?: number, move?: MoveId) => void;
}>;
type Options = { /** What a set reads. Left out, the cues that are on, round after round. Null reads nothing by itself. */ items?: ((s: State) => readonly Item[]) | null; /** False leaves the sample's headphones in. */ unplug?: boolean };

/** A sample moment. One that opens on a rest has a set behind it, and that set can be taken back like any other. */
export const from = (patch: Partial<State>): State => {
  const s = { ...START, ...patch }, last = s.log.at(-1);
  return s.stage === 'rest' && last ? { ...s, logged: { ...s, ...last, log: s.log.slice(0, -1), stage: 'going' } } : s;
};

export function useSession(initial: State, { items, unplug = true }: Options = {}): Session {
  const [s, act] = useReducer(reduce, initial), r = useReader(spoken(s)), latest = useRef(s), make = useRef(items), last = useRef<Item | null>(null), [begun, setBegun] = useState(false);
  latest.current = s; make.current = items;
  const id = moveOf(s).id, pace = paceOf(s, id), key = `${pace.speed}:${pace.wait}:${pace.times}`, was = useRef(key), whose = useRef(id);
  const source = useCallback(() => { const x = latest.current, m = moveOf(x).id; return make.current ? make.current(x) : rounds(readable(x, m), paceOf(x, m)); }, []);
  const read = useCallback((at = 0) => { if (make.current !== null) { setBegun(true); r.start(source, { at }); } }, [r, source]);
  // A change while a set is being read is heard straight away: the sentence starts over in the new way.
  useEffect(() => { if (was.current !== key && whose.current === id && r.running) r.again(); was.current = key; whose.current = id; }, [key, id, r]);
  // The sample's headphones come out once, during the second set, so that moment can be seen by doing the workout.
  const dropped = useRef(false), phase = r.now?.phase, preview = r.now?.preview;
  useEffect(() => {
    if (!unplug || dropped.current || s.sound !== 'headphones' || s.stage !== 'going' || s.set !== 2 || phase !== 'wait' || preview) return;
    dropped.current = true; r.stop(); act({ type: 'sound', sound: 'out' });
  }, [phase, preview, r, s.set, s.sound, s.stage, unplug]);
  const now = r.now && !r.now.preview && r.now.item.text ? r.now.item : null; if (now) last.current = now;
  const first = readable(s, id)[0], kept = last.current && s.cues[id].some((c) => c.id === last.current?.id && c.on) ? last.current : null;
  const line = now ?? kept ?? (first ? { key: first.id, id: first.id, text: first.text, speed: pace.speed, wait: pace.wait * 1000 } : null);
  return {
    s, act, r, id, pace, line, read, begun, speaks: items !== null && s.on && spoken(s) && s.stage !== 'over',
    turn: (on) => { act({ type: 'on', on }); if (on && s.stage === 'going' && s.sound !== 'out') read(); else if (!on) r.stop(); },
    begin: () => { last.current = null; setBegun(false); act({ type: 'go' }); if (s.on && s.stage !== 'over' && s.sound !== 'out') read(); else r.stop(); },
    log: () => { r.stop(); setBegun(false); act({ type: 'log' }); },
    choose: (sound) => { act({ type: 'sound', sound }); r.hearable(sound === 'headphones' || sound === 'phone'); if (s.on && s.stage === 'going') read(); },
    hear: (p, many = 2, move = id) => r.sample(rounds(readable(s, move), { ...clean(p), times: 2 }).slice(0, many)),
  };
}
