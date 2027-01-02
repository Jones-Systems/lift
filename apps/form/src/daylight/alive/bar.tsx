// How tall a pinned foot is on the page in view, so words about a change stand clear of it.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useShowing } from '../../whole/place';

const BarContext = createContext<{ foot: number; pin: (h: number) => void }>({ foot: 0, pin: () => undefined });
export const useBar = () => useContext(BarContext);
export function BarProvider({ children }: { children: ReactNode }) { const [foot, pin] = useState(0), bar = useMemo(() => ({ foot, pin }), [foot]); return <BarContext.Provider value={bar}>{children}</BarContext.Provider>; }
/** Says how tall the foot of a page is while that page is in view. */
export function useFoot() {
  const { pin } = useBar(), showing = useShowing(), [h, setH] = useState(0);
  useEffect(() => { if (!showing) return undefined; pin(h); return () => pin(0); }, [h, pin, showing]);
  return setH;
}
