import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Platform, View, type ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, Extrapolation, useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { s } from '../../groups/ui';

const Reach = createContext<(target: View) => void>(() => {});

/** Ties part of the header to how far the page has scrolled: at each distance in `at`, `value` stands at `to`. */
export type Follow = { value: SharedValue<number>; at: readonly number[]; to: readonly number[] };

/** A page under the horizon. It takes the header with it as it scrolls, and can bring something it just opened into sight. */
export function HorizonScroll({ children, style, testID, scroll, follow, behind = 0 }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; testID: string; scroll: RefObject<ScrollView | null>; follow?: Follow;
  /** How much of the page's top the header lies over. Keyboard focus never lands under it. */
  behind?: number;
}) {
  const reduced = useReduceMotion();
  const content = useRef<View>(null);
  const height = useRef(0);
  const past = useSharedValue(0);
  const moved = useAnimatedScrollHandler(event => {
    const { y } = event.contentOffset;
    past.value = y;
    if (!follow) return;
    const { value, at, to } = follow;
    if (!reduced) { value.value = interpolate(y, at, to, Extrapolation.CLAMP); return; }
    // Reduce Motion goes from one resting place to the next instead of following the finger.
    let next = to[0];
    for (let i = 1; i < at.length; i += 1) if (y >= (at[i - 1] + at[i]) / 2) next = to[i];
    value.value = next;
  }, [follow, reduced]);
  const reach = useCallback((target: View) => {
    if (Platform.OS === 'web') {
      if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    if (!content.current) return;
    target.measureLayout(content.current, (_x, y, _w, tall) => {
      const at = past.value;
      const low = y + tall + 12 - height.current;
      if (low > at) scroll.current?.scrollTo({ y: Math.max(0, Math.min(y - behind, low)), animated: !reduced });
      else if (y - behind < at) scroll.current?.scrollTo({ y: Math.max(0, y - behind), animated: !reduced });
    });
  }, [reduced, scroll, behind, past]);
  const web: object = Platform.OS === 'web' ? { scrollPaddingTop: behind, scrollPaddingBottom: 12 } : {};
  return (
    <Animated.ScrollView ref={scroll as RefObject<Animated.ScrollView | null>} style={[s.fill, web]} testID={testID} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      scrollEventThrottle={16} onScroll={moved} onLayout={event => { height.current = event.nativeEvent.layout.height; }}>
      <View ref={content} collapsable={false} style={style}><Reach.Provider value={reach}>{children}</Reach.Provider></View>
    </Animated.ScrollView>
  );
}

/** Scrolls itself into sight once, when it opens. Given `when`, also each time that changes, and never while it is null. */
export function Opened({ children, style, when }: { children: ReactNode; style?: StyleProp<ViewStyle>; when?: string | null }) {
  const reach = useContext(Reach);
  const ref = useRef<View>(null);
  useEffect(() => {
    if (when === null) return;
    const show = () => { if (ref.current) reach(ref.current); };
    const frame = requestAnimationFrame(show);
    // A keyboard takes a moment to settle, and the page is only then as tall as it will be.
    const later = when === undefined ? undefined : setTimeout(show, 320);
    return () => { cancelAnimationFrame(frame); clearTimeout(later); };
  }, [reach, when]);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}
