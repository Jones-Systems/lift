// What a page tells the bar at the bottom: which way it is being read, and the one button to keep at hand once it has scrolled away.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useShowing } from '../../whole/place';
import { k } from './tokens';

export type Hand = { label: string; say?: string; onPress: () => void };
type Bar = { small: boolean; hand: Hand | null; /** How tall a pinned foot is, so words about a change stand clear of it. */ foot: number; moved: (y: number, by: number, left: number) => void; grow: () => void; hold: (hand: Hand | null) => void; /** A section in view has its own main button. */ busy: (on: boolean) => void; pin: (h: number) => void };
const BarContext = createContext<Bar>({ small: false, hand: null, foot: 0, moved: () => undefined, grow: () => undefined, hold: () => undefined, busy: () => undefined, pin: () => undefined });
export const useBar = () => useContext(BarContext);

export function BarProvider({ children }: { children: ReactNode }) {
  const [small, setSmall] = useState(false), [hand, hold] = useState<Hand | null>(null), [foot, pin] = useState(0), [taken, busy] = useState(false), down = useRef(0);
  const fixed = useMemo(() => ({
    hold, pin, busy, grow: () => { down.current = 0; setSmall(false); },
    moved: (y: number, by: number, left: number) => {
      // Reading down makes room. Turning back, or reaching either end, brings every place back.
      down.current = by > 0 ? Math.max(0, down.current) + by : Math.min(0, down.current) + by;
      if (y < k.away || left < k.away) setSmall(false); else if (down.current > k.away) setSmall(true); else if (down.current < -k.away) setSmall(false);
    },
  }), []);
  const bar = useMemo(() => ({ small, hand: taken ? null : hand, foot, ...fixed }), [small, hand, taken, foot, fixed]);
  return <BarContext.Provider value={bar}>{children}</BarContext.Provider>;
}
/** Keeps a page's main button in the small bar while that page is in view. */
export function useHand(label: string | null, onPress: () => void, say?: string) {
  const { hold } = useBar(), showing = useShowing(), press = useRef(onPress); press.current = onPress;
  useEffect(() => { if (!showing || !label) return undefined; hold({ label, say, onPress: () => press.current() }); return () => hold(null); }, [hold, label, say, showing]);
}
/** Says how tall the foot of a page is while that page is in view. */
export function useFoot() {
  const { pin } = useBar(), showing = useShowing(), [h, setH] = useState(0);
  useEffect(() => { if (!showing) return undefined; pin(h); return () => pin(0); }, [h, pin, showing]);
  return setH;
}
