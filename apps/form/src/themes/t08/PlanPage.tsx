// The plan's scrolling page. Like the kit's Page, but it can bring an opened piece into view.
import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { InViewScroll, useInView } from '../core/inview';
import { size, sp, useMotion, useShell } from './kit';

/** Tells its child whether it has come into view yet. */
export function InViewSensor({ children, style }: { children: (seen: boolean) => ReactNode; style?: StyleProp<ViewStyle> }) {
  const { ref, onLayout, seen } = useInView();
  return <View ref={ref} onLayout={onLayout} pointerEvents="none" style={style}>{children(seen)}</View>;
}

/** `toTop`, and `show`, which scrolls just enough to see all of `frame`, or to its top when it is taller than the page. */
export function usePageView() {
  const { reduceMotion } = useMotion();
  const { top, bottom, places } = useShell();
  const { height } = useWindowDimensions();
  const scroll = useRef<ScrollView | null>(null);
  const content = useRef<View | null>(null);
  const toTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: !reduceMotion }), [reduceMotion]);
  const show = useCallback((frame: RefObject<View | null>) => {
    const inside = content.current;
    if (!inside) return;
    frame.current?.measureLayout(inside, (_x, y, _w, tall) => {
      const now = places.get('plan') ?? 0;
      const low = y + tall + sp[14] - (height - bottom);
      const high = y - top - sp[20];
      const to = Math.max(0, now > high ? high : Math.min(high, Math.max(now, low)));
      if (Math.abs(to - now) > 2) scroll.current?.scrollTo({ y: to, animated: !reduceMotion });
    }, () => undefined);
  }, [bottom, height, places, reduceMotion, top]);
  return { scroll, content, toTop, show };
}

export function PlanPage({ view, children }: { view: ReturnType<typeof usePageView>; children: ReactNode }) {
  const { top, bottom, places } = useShell();
  const place = useRef(places.get('plan') ?? 0);
  // The web scroll view ignores a starting offset, so put it back by hand.
  useEffect(() => { if (place.current && Platform.OS === 'web') view.scroll.current?.scrollTo({ y: place.current, animated: false }); }, [view.scroll]);
  return (
    <InViewScroll innerRef={view.scroll} style={styles.fill} contentOffset={{ x: 0, y: place.current }} onScroll={(event) => { places.set('plan', event.nativeEvent.contentOffset.y); }}>
      <View ref={view.content} collapsable={false} style={[styles.page, { paddingTop: top, paddingBottom: bottom + sp[64] }]}>{children}</View>
    </InViewScroll>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingHorizontal: size.page, gap: sp[10] },
});
