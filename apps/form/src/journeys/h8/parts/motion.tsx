import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useApp, useTheme } from '../app';

/**
 * Becomes true when the element first scrolls into view (or at once where that cannot be
 * known). Content is always visible and usable: only its marks wait to grow.
 */
export function useSeen(): [React.RefObject<View | null>, boolean] {
  const ref = useRef<View>(null);
  const [seen, see] = useState(false);
  useEffect(() => {
    const node = ref.current as unknown as Element | null;
    if (typeof IntersectionObserver === 'undefined' || !node || !('nodeType' in (node as object))) { see(true); return undefined; }
    const watch = new IntersectionObserver(list => { if (list.some(e => e.isIntersecting)) { see(true); watch.disconnect(); } }, { threshold: 0.2 });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  return [ref, seen];
}
/** 0 to 1 once `on`. In calm motion it is simply 1. Composed inks in slowly; Friendly springs. */
export function useGrow(on = true, delay = 0) {
  const { calm } = useApp();
  const { motion, composed } = useTheme();
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!on) return undefined;
    if (calm) { v.value = 1; return undefined; }
    v.value = withDelay(delay, composed ? withTiming(1, { duration: motion.ink, easing: Easing.bezier(0.25, 0.7, 0.2, 1), reduceMotion: ReduceMotion.Never })
      : withSpring(1, { stiffness: 130, damping: 15, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(v);
  }, [on, calm, composed, delay, motion.ink, v]);
  return v;
}
/** Settles into place from slightly below. For a few important things, never a whole page. */
export function Settle({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useGrow(true, delay);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: 16 * (1 - v.value) }] }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}
/** Counts up to a number once it is seen; the true value is always what a screen reader hears. */
export function useCount(to: number, on = true, ms = 900) {
  const { calm } = useApp();
  const [n, set] = useState(calm ? to : 0);
  const from = useRef(0);
  useEffect(() => {
    if (!on) return undefined;
    if (calm) { set(to); return undefined; }
    const a = from.current, start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const u = Math.min(1, (now - start) / ms), e = 1 - (1 - u) ** 3;
      from.current = a + (to - a) * e; set(from.current);
      if (u < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to, on, calm, ms]);
  return n;
}
