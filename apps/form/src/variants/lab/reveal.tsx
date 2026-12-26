// "Items arrive as you scroll to them": the shared plumbing only. It answers "has this been scrolled to yet?" once, and
// each design decides what arriving looks like. Everything counts as shown under Reduce Motion, so nothing can be hidden.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollViewProps } from 'react-native';

type Check = () => void;
type Watch = { add: (check: Check) => () => void; still: boolean };
const RevealContext = createContext<Watch>({ add: () => () => undefined, still: true });

export type RevealScrollProps = ScrollViewProps & { reduceMotion: boolean; children: ReactNode; scrollRef?: { current: ScrollView | null } };

/** A ScrollView whose descendants can call `useReveal`. */
export function RevealScroll({ reduceMotion, onScroll, children, scrollRef, ...rest }: RevealScrollProps) {
  const checks = useRef(new Set<Check>());
  const watch = useMemo<Watch>(() => ({
    still: reduceMotion,
    add: (check) => { checks.current.add(check); return () => { checks.current.delete(check); }; },
  }), [reduceMotion]);
  const run = useCallback(() => { checks.current.forEach((check) => check()); }, []);
  return (
    <RevealContext.Provider value={watch}>
      <ScrollView ref={(node) => { if (scrollRef) scrollRef.current = node; }} showsVerticalScrollIndicator={false} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" {...rest}
        onContentSizeChange={run} onScroll={(event) => { run(); onScroll?.(event); }}>
        {children}
      </ScrollView>
    </RevealContext.Provider>
  );
}

/**
 * `ref` goes on the View to watch; `shown` turns true once, the first time its top edge is on screen, and stays true.
 * Outside a RevealScroll, and under Reduce Motion, it is true from the first render.
 */
export function useReveal(): { ref: { current: View | null }; shown: boolean } {
  const { add, still } = useContext(RevealContext);
  const { height } = useWindowDimensions();
  const ref = useRef<View | null>(null);
  const [seen, setSeen] = useState(false);
  const shown = still || seen;
  useEffect(() => {
    if (shown) return undefined;
    let live = true;
    const check = () => ref.current?.measureInWindow((_x, y, _w, h) => { if (live && h > 0 && y < height * 0.97) setSeen(true); });
    const remove = add(check);
    const frame = requestAnimationFrame(check);
    return () => { live = false; remove(); cancelAnimationFrame(frame); };
  }, [add, shown, height]);
  return { ref, shown };
}
