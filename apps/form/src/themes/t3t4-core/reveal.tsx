// When something first comes into view while scrolling. Mechanics only: each theme decides how it moves. Content is never
// hidden while it waits, so a missed event can only cost an animation.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Platform, type View } from 'react-native';

type Hub = { subscribe: (listener: () => void) => () => void; notify: () => void };
const RevealContext = createContext<Hub | null>(null);

export function useRevealHub(): Hub {
  const listeners = useRef(new Set<() => void>());
  return useMemo(() => ({
    subscribe: (listener) => { listeners.current.add(listener); return () => { listeners.current.delete(listener); }; },
    notify: () => { for (const listener of [...listeners.current]) listener(); },
  }), []);
}
/** Wrap a scroll area: `const hub = useRevealHub()`, then `<RevealArea hub={hub}><ScrollView onScroll={hub.notify} …/>`. */
export function RevealArea({ hub, children }: { hub: Hub; children: ReactNode }) {
  return <RevealContext.Provider value={hub}>{children}</RevealContext.Provider>;
}

/** Attach `ref` to a View; `seen` turns true once, the first time a good part of it is on screen. */
export function useSeen(share = 0.2): { ref: (node: View | null) => void; seen: boolean } {
  const hub = useContext(RevealContext);
  const [seen, setSeen] = useState(false);
  const node = useRef<View | null>(null);
  const observer = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((next: View | null) => {
    node.current = next;
    if (Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined') return;
    observer.current?.disconnect();
    if (!next) return;
    observer.current = new IntersectionObserver((rows) => {
      if (rows.some((row) => row.isIntersecting)) { setSeen(true); observer.current?.disconnect(); }
    }, { threshold: share });
    observer.current.observe(next as unknown as Element);
  }, [share]);
  useEffect(() => {
    if (seen || (Platform.OS === 'web' && typeof IntersectionObserver !== 'undefined')) return undefined;
    const check = () => node.current?.measureInWindow((_x, y, _w, h) => { if (y + h * share < Dimensions.get('window').height && y + h > 0) setSeen(true); });
    const frame = requestAnimationFrame(check);
    const stop = hub?.subscribe(check);
    return () => { cancelAnimationFrame(frame); stop?.(); };
  }, [seen, hub, share]);
  return { ref, seen };
}
