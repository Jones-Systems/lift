// Tells a section when it has scrolled into view, once, so it can come to life then. It decides nothing about how:
// each design supplies its own movement. A section is always readable before it is `seen`, and everything counts as
// seen shortly after it mounts if it cannot be measured, so nothing can stay hidden.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';

type Watcher = () => void;
type Scope = { watch: (check: Watcher) => () => void; bottom: () => number };
const ScopeContext = createContext<Scope | null>(null);
/** How far a section must have come up from the bottom edge before it counts as seen. */
const ENTER_BY = 48;
const FALLBACK_MS = 700;

export type RevealScrollProps = ScrollViewProps & { children: ReactNode; scrollRef?: { current: ScrollView | null } };
/** A scroll view that watches its sections. */
export function RevealScroll({ children, scrollRef, onScroll, onLayout, onContentSizeChange, ...props }: RevealScrollProps) {
  const frame = useRef<View | null>(null);
  const edge = useRef(Number.POSITIVE_INFINITY);
  const watchers = useRef(new Set<Watcher>());
  const check = useCallback(() => { for (const watcher of [...watchers.current]) watcher(); }, []);
  const measure = useCallback(() => {
    frame.current?.measureInWindow((_x, y, _w, height) => {
      if (height > 0) edge.current = y + height;
      check();
    });
  }, [check]);
  const scope = useMemo<Scope>(() => ({
    watch: (watcher) => { watchers.current.add(watcher); return () => { watchers.current.delete(watcher); }; },
    bottom: () => edge.current,
  }), []);
  return (
    <ScopeContext.Provider value={scope}>
      <View ref={frame} style={FILL} onLayout={measure}>
        <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} {...props}
          onScroll={(event) => { onScroll?.(event); check(); }}
          onLayout={(event) => { onLayout?.(event); measure(); }}
          onContentSizeChange={(width, height) => { onContentSizeChange?.(width, height); measure(); }}>
          {children}
        </ScrollView>
      </View>
    </ScopeContext.Provider>
  );
}
const FILL = { flex: 1 } as const;

/** `[ref, seen]`: attach `ref` to a View; `seen` turns true once it is in view, and stays true. */
export function useSeen(): [{ current: View | null }, boolean] {
  const ref = useRef<View | null>(null);
  const [seen, setSeen] = useState(false);
  const scope = useContext(ScopeContext);
  useEffect(() => {
    if (seen) return undefined;
    if (!scope) { setSeen(true); return undefined; }
    let measured = false;
    const check = () => ref.current?.measureInWindow((_x, y, _w, height) => {
      if (!Number.isFinite(scope.bottom()) || (height === 0 && y === 0)) return;
      measured = true;
      if (y + Math.min(ENTER_BY, height / 2) < scope.bottom()) setSeen(true);
    });
    const stop = scope.watch(check);
    const frame = requestAnimationFrame(check);
    const fallback = setTimeout(() => { if (!measured) setSeen(true); }, FALLBACK_MS);
    return () => { stop(); cancelAnimationFrame(frame); clearTimeout(fallback); };
  }, [scope, seen]);
  return [ref, seen];
}
