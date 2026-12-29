// What every version shares while it runs: the session, one clock, the chosen light, text size and motion, and the name it
// passes to a page that frames it.
import { createContext, useContext, useEffect, useMemo, useReducer, useState, type Dispatch } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { opening, reducer, type Action, type State } from './model';
import { palettes, type Light, type Palette, type StateKey, type Tone } from './palette';

export type Room = { w: number; h: number };
export type Ctx = {
  s: State; go: Dispatch<Action>; key: StateKey; tone: Tone; palette: Palette; light: Light; setLight: (l: Light) => void;
  calm: boolean; scale: number; w: number; h: number; /** A small phone, or words so large that a big one feels small. */ tight: boolean;
};
export const asked = (name: string): string | null => {
  if (Platform.OS !== 'web') return null;
  try { return new URLSearchParams(window.location.search).get(name)?.trim().toLowerCase() ?? null; } catch { return null; }
};
const SCALES: Record<string, number> = { ax2: 1.94, large: 2.35 };

export function useSession(room: Room, title: string): Ctx {
  const [s, go] = useReducer(reducer, null, () => opening(asked('state')));
  const [light, setLight] = useState<Light>(() => (asked('light') === 'day' ? 'day' : 'full'));
  const [calm, setCalm] = useState(() => asked('motion') === 'reduced');
  useEffect(() => {
    if (asked('motion')) return undefined;
    let gone = false; AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (!gone) setCalm(on); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm);
    return () => { gone = true; sub.remove(); };
  }, []);
  const running = s.phase === 'rest' && !s.held;
  useEffect(() => { if (!running) return undefined; const id = setInterval(() => go({ type: 'tick' }), 1000); return () => clearInterval(id); }, [running]);
  // The gallery around this page says its own name when it opens, so ours follows a moment later.
  useEffect(() => { const id = setTimeout(() => announce(title), 0); return () => clearTimeout(id); }, [title, s.phase, s.at, s.held]);
  const scale = SCALES[asked('text') ?? ''] ?? 1, palette = palettes[light], key: StateKey = s.held ? 'held' : s.phase;
  return useMemo(() => ({ s, go, key, tone: palette[key], palette, light, setLight, calm, scale, w: room.w, h: room.h, tight: room.h < 740 || scale > 1 }), [s, key, palette, light, calm, scale, room.w, room.h]);
}
function announce(screen: string): void {
  if (Platform.OS === 'web' && window.parent && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export const Session = createContext<Ctx | null>(null);
export function useX(): Ctx { const x = useContext(Session); if (!x) throw new Error('This belongs inside a session'); return x; }
