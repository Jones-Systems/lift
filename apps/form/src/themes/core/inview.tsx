// "Has this come into view yet?" for entrances that belong to a place on the page. A scroll view reports movement; each
// waiting item measures itself in the window and says so once. Content is always there and readable; this only times motion.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View, type ScrollViewProps } from 'react-native';

type Check = () => void;
const Watch = createContext<{ add: (check: Check) => () => void } | null>(null);
/** An item counts as seen once this share of the window height is above its top edge plus a little of itself. */
const LINE = 0.9;
/** What sits below the line but on the screen gets its turn after this, since a page that fits may never scroll. */
const PATIENCE_MS = 900;

export function InViewScroll({ children, onScroll, onContentSizeChange, innerRef, ...rest }: ScrollViewProps & { children: ReactNode; innerRef?: React.Ref<ScrollView> }) {
  const checks = useRef(new Set<Check>());
  const watch = useMemo(() => ({ add: (check: Check) => { checks.current.add(check); return () => { checks.current.delete(check); }; } }), []);
  return (
    <Watch.Provider value={watch}>
      <ScrollView ref={innerRef} scrollEventThrottle={32} showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" {...rest}
        onContentSizeChange={(w, h) => { checks.current.forEach((check) => check()); onContentSizeChange?.(w, h); }}
        onScroll={(event) => { checks.current.forEach((check) => check()); onScroll?.(event); }}>
        {children}
      </ScrollView>
    </Watch.Provider>
  );
}

/** Attach `ref` and `onLayout` to a View; `seen` turns true once, when it first comes into view (at once outside an InViewScroll). */
export function useInView(): { ref: React.RefObject<View | null>; onLayout: () => void; seen: boolean } {
  const watch = useContext(Watch);
  const { height } = useWindowDimensions();
  const ref = useRef<View | null>(null);
  const [seen, setSeen] = useState(watch === null);
  const look = useCallback((line: number) => {
    ref.current?.measureInWindow((_x, y, _w, h) => { if (Number.isFinite(y) && y + Math.min(h, 60) * 0.5 < height * line) setSeen(true); });
  }, [height]);
  const check = useCallback(() => look(LINE), [look]);
  useEffect(() => {
    if (seen || !watch) return undefined;
    const remove = watch.add(check);
    const frame = requestAnimationFrame(check);
    const late = setTimeout(() => look(1), PATIENCE_MS);
    return () => { remove(); cancelAnimationFrame(frame); clearTimeout(late); };
  }, [seen, watch, check, look]);
  return { ref, onLayout: check, seen };
}
