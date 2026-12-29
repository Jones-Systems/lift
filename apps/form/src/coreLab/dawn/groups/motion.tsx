// How the group screens move: the light in the room shifts, and what is new settles into its place. Words are readable
// and buttons work from the first frame. Reduce Motion shows the settled picture at once.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { look } from './look.tokens';

/** One spring for all of it: unhurried, and it never bounces. */
export const settle = { stiffness: 170, damping: 26, mass: 1 } as const;
const glide = { duration: 280, easing: Easing.out(Easing.cubic) };

/** True once the view has been scrolled into sight. Native lists are short, so there it is true at once. */
export function useSeen(play = true) {
  const ref = useRef<View>(null);
  const [seen, setSeen] = useState(!play);
  useEffect(() => {
    if (seen) return;
    const node: unknown = ref.current;
    if (Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined' || !(node instanceof Element)) { setSeen(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setSeen(true); observer.disconnect(); }
    }, { threshold: 0.05 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);
  return { ref, seen };
}

/** Settles into place as it scrolls into sight, fully opaque the whole way. `side` lets a person's own words come from their side. */
export function Settle({ children, index = 0, from = 16, side = 0, play = true, style, testID }: {
  children?: ReactNode; index?: number; from?: number; side?: number; play?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const reduced = useReduceMotion();
  const move = play && !reduced;
  const { ref, seen } = useSeen(move);
  const at = useSharedValue(move ? 0 : 1);
  useEffect(() => {
    if (!move) at.value = 1;
    else if (seen) at.value = withDelay(Math.min(index, 6) * 45, withSpring(1, settle));
    return () => cancelAnimation(at);
  }, [move, seen, index, at]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * from }, { translateX: (1 - at.value) * side }] }));
  // The children sit in the moving layer, so the space between them has to reach it.
  const { gap, rowGap } = StyleSheet.flatten(style) ?? {};
  return <View ref={ref} collapsable={false} style={style} testID={testID}><Animated.View style={[{ gap, rowGap }, moving]}>{children}</Animated.View></View>;
}

const unfold = { duration: 240, easing: Easing.out(Easing.cubic) };
/** Makes room for what was asked for, so everything below moves aside instead of jumping, and closes the same way. */
export function Unfold({ open, children, after, style, instant = false }: {
  open: boolean; /** Opens without the movement, when what matters is the new thing inside. */ instant?: boolean; children?: ReactNode; /** Runs once it has opened, with the view itself. */ after?(view: View): void; style?: StyleProp<ViewStyle>;
}) {
  const still = useReduceMotion();
  const reduced = still || instant;
  const ref = useRef<View>(null);
  const [here, keep] = useState(open);
  const [resting, rest] = useState(true);
  const was = useRef(open);
  const at = useSharedValue(open ? 1 : 0);
  const tall = useSharedValue(0);
  const done = useRef(after);
  useEffect(() => { done.current = after; });
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    const end = () => { rest(true); keep(open); if (open && ref.current) done.current?.(ref.current); };
    if (reduced) { at.value = open ? 1 : 0; end(); return; }
    at.value = withTiming(open ? 1 : 0, unfold);
    const timer = setTimeout(end, unfold.duration + 20);
    return () => clearTimeout(timer);
    // A later change of `instant` alone must not cut the movement short.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, at]);
  // The first frame of a change already has the moving height, so nothing flashes at full size.
  const [last, note] = useState(open);
  if (last !== open) { note(open); if (open) keep(true); if (!reduced) rest(false); }
  const height = useAnimatedStyle(() => ({ height: tall.value * at.value }));
  if (!here && !open) return null;
  return (
    <Animated.View ref={ref} style={resting ? undefined : [styles.fold, height]}>
      <View style={style} onLayout={event => { tall.value = event.nativeEvent.layout.height; }}>{children}</View>
    </Animated.View>
  );
}

/** A color that opens out from the left edge, behind the words, when something becomes the reader's own. */
export function Spread({ color, radius }: { color: string; radius: number }) {
  const reduced = useReduceMotion();
  const wide = useSharedValue(reduced ? 1 : 0.4);
  useEffect(() => { wide.value = withSpring(1, settle); return () => cancelAnimation(wide); }, [wide]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: wide.value }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, styles.still, styles.left, { backgroundColor: color, borderRadius: radius }, style]} />;
}

/** Grows a mark up from its own foot, once, when it comes into sight. `value` changes play again from where it stands. */
export function Grow({ share, height, color, index = 0, width, radius = look.r.column, children, delay = 60 }: {
  share: number; height: number; color: string; index?: number; width: number; radius?: number; children?: ReactNode; delay?: number;
}) {
  const reduced = useReduceMotion();
  const { ref, seen } = useSeen(!reduced);
  const at = useSharedValue(reduced ? share : 0);
  useEffect(() => {
    if (reduced) at.value = share;
    else if (seen) at.value = withDelay(index * delay, withSpring(share, { ...settle, stiffness: 120 }));
    return () => cancelAnimation(at);
  }, [reduced, seen, share, index, delay, at]);
  const bar = useAnimatedStyle(() => ({ height: Math.max(6, at.value * height) }));
  return (
    <View ref={ref} collapsable={false} style={[styles.column, { minHeight: height + (children ? look.size.reps : 0) }]}>
      {children}
      <Animated.View style={[{ width, borderRadius: radius, backgroundColor: color }, bar]} />
    </View>
  );
}

/** A pale light on something that has just changed. It cools and never covers the words. */
export function Warmth({ active, color, radius = look.r.bubble }: { active: boolean; color: string; radius?: number }) {
  const reduced = useReduceMotion();
  const heat = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    if (!active) { heat.value = 0; return; }
    heat.value = 1;
    heat.value = withDelay(reduced ? 1400 : 900, withTiming(0, { duration: reduced ? 1 : 1400, easing: Easing.out(Easing.quad) }));
    return () => cancelAnimation(heat);
  }, [active, reduced, heat]);
  const style = useAnimatedStyle(() => ({ opacity: heat.value }));
  if (!active) return null;
  return <Animated.View style={[StyleSheet.absoluteFill, styles.still, { backgroundColor: color, borderRadius: radius }, style]} />;
}

/** Presses in and lets go when `beat` changes: the answer to a tap. The first beat never plays. */
export function Beat({ beat, children }: { beat: unknown; children: ReactNode }) {
  const reduced = useReduceMotion();
  const size = useSharedValue(1);
  const last = useRef(beat);
  useEffect(() => {
    if (last.current === beat) return;
    last.current = beat;
    if (reduced) return;
    size.value = 0.72;
    size.value = withSpring(1, { stiffness: 320, damping: 15, mass: 0.8 });
    return () => cancelAnimation(size);
  }, [beat, reduced, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A number that glides to its next value, so a mark or a panel follows a choice instead of jumping. */
export function useGlide(value: number) {
  const reduced = useReduceMotion();
  const at = useSharedValue(value);
  useEffect(() => {
    at.value = reduced ? value : withTiming(value, glide);
    return () => cancelAnimation(at);
  }, [value, reduced, at]);
  return at;
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', justifyContent: 'flex-end' },
  still: { pointerEvents: 'none' },
  fold: { overflow: 'hidden' },
  left: { transformOrigin: 'left' },
});
