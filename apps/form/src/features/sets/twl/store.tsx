// The one shared state behind a version: the workout on both devices, which surface is on screen, and the gestures a hand makes.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type MutableRefObject, type ReactNode } from 'react';
import { act, apart, openingState, REST, type Action, type Side, type State, type StateName, type Track } from './logic';
import type { Look } from './tokens';

export type Place = 'wrist' | 'lock' | 'home' | 'form';
/** One of the ten: its idea, its look and what it puts on each of Apple's surfaces. */
export type Take = Readonly<{
  n: number; title: string; look: Look; /** The surface that leads, and where each main state opens when that differs. */ lead: Place; /** The moment it opens with, when that is not the middle of a set. */ first?: StateName; opens?: Partial<Record<StateName, Place>>;
  /** What the wrist feels. */ feels: Readonly<{ over: string; log: string }>;
  /** The Wrist view also shows the lock screen's strip, live, under the watch or above it. */ pair?: 'under' | 'over'; /** No watch app: the strip's own small card on the watch. */ stack?: boolean;
  Wrist: ComponentType; /** Inside the strip on the lock screen. */ Strip: ComponentType; Lead: ComponentType; Trail: ComponentType; Island: ComponentType;
  Widget: ComponentType; widget: 'small' | 'medium' | 'both'; /** A small lock screen widget for other days. */ LockWidget?: ComponentType; /** The held island opens by itself where it leads. */ islandLeads?: boolean; Form: ComponentType;
}>;
/** What the hand on the crown, or two fingers tapped together, does on the watch screen shown now. */
export type Hands = { crown?: (by: number) => void; pinch?: () => void };

type Twl = {
  take: Take; s: State; act: (a: Action) => void; /** The watch's or the phone's own idea of the workout. */ of: (side: Side) => Track;
  place: Place; go: (p: Place) => void; /** Something opened in place on a surface, by name. */ open: string | null; setOpen: (x: string | null) => void;
  hands: MutableRefObject<Hands>; turn: (by: number) => void; pinch: () => void; pinching: boolean; lowered: boolean; lower: (on: boolean) => void; held: boolean; hold: (on: boolean) => void;
  /** Choices a version keeps while you move between surfaces. */ prefs: Readonly<Record<string, string>>; setPref: (key: string, to: string) => void;
  felt: { text: string; at: number } | null; feel: (text: string) => void; /** The time of day, some seconds from now. */ time: (ahead?: number) => string; opening: StateName | null;
};
const Context = createContext<Twl | null>(null);
export const useTwl = (): Twl => { const x = useContext(Context); if (!x) throw new Error('Only inside a version'); return x; };
/** The watch's hands for the screen shown now. Called while drawing, so the newest screen always wins. */
export function useHands(hands: Hands) { const { hands: ref } = useTwl(); ref.current = hands; }

const PLACE: Partial<Record<StateName, Place>> = { find: 'form', start: 'form', apart: 'wrist', again: 'wrist', day: 'home', missed: 'home', off: 'form' };
const BEGAN = 10 * 3600 + 8 * 60;

export function TwlRoot({ take, opening, children }: { take: Take; opening: StateName | null; children: ReactNode }) {
  const [s, run] = useReducer(act, null, () => openingState(opening ?? take.first ?? 'set'));
  const [place, setPlace] = useState<Place>(() => (opening ? take.opens?.[opening] ?? PLACE[opening] : undefined) ?? take.lead);
  const [open, setOpen] = useState<string | null>(opening === 'fix' ? 'fix' : null), [lowered, lower] = useState(false), [held, hold] = useState(!!take.islandLeads), [pinching, setPinching] = useState(false), [secs, setSecs] = useState(0);
  const [prefs, setPrefs] = useState<Record<string, string>>(opening === 'fix' ? { dial: 'last' } : {}), setPref = useCallback((key: string, to: string) => setPrefs((x) => ({ ...x, [key]: to })), []);
  const [felt, setFelt] = useState<Twl['felt']>(null), hands = useRef<Hands>({}), s1 = useRef(s); s1.current = s;
  useEffect(() => { const id = setInterval(() => { setSecs((x) => x + 1); run({ t: 'tick' }); }, 1000); return () => clearInterval(id); }, []);
  const feel = useCallback((text: string) => { if (s1.current.parts.watch || take.stack) setFelt({ text, at: Date.now() }); }, [take]);
  const { phase, at } = s.watch, before = useRef({ phase, at });
  useEffect(() => {
    const was = before.current; before.current = { phase, at }; if (was.phase === phase && was.at === at) return;
    if (phase === 'over') feel(take.feels.over); else if (phase === 'rest' && was.phase === 'set') feel(take.feels.log); else if (phase === 'set') setFelt(null);
  }, [phase, at, feel, take]);
  const go = useCallback((p: Place) => { setPlace(p); setOpen(null); hold(false); lower(false); }, []);
  const turn = useCallback((by: number) => { lower(false); hands.current.crown?.(by); }, []);
  const pinch = useCallback(() => { if (!hands.current.pinch) return; lower(false); setPinching(true); setTimeout(() => { setPinching(false); hands.current.pinch?.(); }, 240); }, []);
  const value = useMemo<Twl>(() => ({
    take, s, act: run, of: (side) => s[side], place, go, open, setOpen, hands, turn, pinch, pinching, lowered, lower, held, hold, felt, feel, opening, prefs, setPref,
    time: (ahead = 0) => { const x = BEGAN + secs + ahead; return `${Math.floor(x / 3600)}:${String(Math.floor(x / 60) % 60).padStart(2, '0')}`; },
  }), [take, s, place, go, open, turn, pinch, pinching, lowered, held, felt, feel, secs, opening, prefs, setPref]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Everything a surface needs about one side of the workout, worked out once. */
export function useSide(side: Side) {
  const { s, act: run } = useTwl(), t = s[side], row = t.rows[t.at], last = t.rows.filter((r, i) => r.did && (i < t.at || t.phase === 'done')).at(-1) ?? null;
  return {
    s, t, row, last, resting: t.phase === 'rest' || t.phase === 'over', away: apart(s), share: Math.min(1, t.left / REST), busy: t.phase === 'set' || t.phase === 'rest' || t.phase === 'over',
    log: (did?: { reps: number; load: number }) => run({ t: 'log', side, did }), nudge: (field: 'reps' | 'load', by: number) => run({ t: 'nudge', side, field, by }), begin: () => run({ t: 'go', side }), rest: (by: number) => run({ t: 'rest', side, by }),
    fix: (id: string, did: { reps: number; load: number }) => run({ t: 'fix', side, id, did }), mark: (id: string) => run({ t: 'mark', side, id }), end: () => run({ t: 'end', side }), undo: () => run({ t: 'undo' }),
  };
}

/** Changing one set that is already logged, a step at a time, before anything is saved. */
export function useFix(side: Side, id: string | undefined) {
  const { s, act: run } = useTwl(), row = s[side].rows.find((r) => r.id === id), [d, setD] = useState(row?.did ?? { reps: 0, load: 0 }), key = useRef(id);
  if (key.current !== id) { key.current = id; if (row?.did) setD(row.did); }
  return { row, d, set: setD, by: (field: 'reps' | 'load', n: number) => setD((x) => ({ ...x, [field]: Math.max(0, x[field] + n * (field === 'load' ? 5 : 1)) })), save: () => { if (id) run({ t: 'fix', side, id, did: d }); } };
}
