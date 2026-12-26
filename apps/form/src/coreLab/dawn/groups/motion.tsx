// How the group screens move: things come up over a horizon, light cools, rays open. Nothing simply fades in.
// Content is readable and pressable from its first frame. Reduce Motion shows the settled picture at once.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { crew } from './crew.tokens';

/** The one spring of these screens: a quick, confident rise that settles without a bounce. */
export const lift = { stiffness: 210, damping: 24, mass: 1 } as const;

/** True once the view has been scrolled into sight. Native lists are short, so there it is true on layout. */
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

/** Comes up from below its resting place as it scrolls into sight. It stays fully opaque the whole way. */
export function Rise({ children, index = 0, distance = 26, tilt = 0, play = true, style, testID }: {
  children?: ReactNode; index?: number; distance?: number; tilt?: number; play?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const reduced = useReduceMotion();
  const move = play && !reduced;
  const { ref, seen } = useSeen(move);
  const up = useSharedValue(move ? 0 : 1);
  useEffect(() => {
    if (!move) up.value = 1;
    else if (seen) up.value = withDelay(Math.min(index, 5) * 40, withSpring(1, lift));
    return () => cancelAnimation(up);
  }, [move, seen, index, up]);
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - up.value) * distance }, { rotate: `${(1 - up.value) * tilt}deg` }],
  }));
  return <View ref={ref} collapsable={false} style={style} testID={testID}><Animated.View style={moving}>{children}</Animated.View></View>;
}

/** Warm light behind something that just arrived. It cools to nothing and never covers the words. */
export function Glow({ active, radius = crew.radius.bubble }: { active: boolean; radius?: number }) {
  const reduced = useReduceMotion();
  const heat = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    if (!active) { heat.value = 0; return; }
    heat.value = 1;
    heat.value = withDelay(reduced ? 1200 : 500, withTiming(0, { duration: reduced ? 1 : 1500, easing: Easing.out(Easing.quad) }));
    return () => cancelAnimation(heat);
  }, [active, reduced, heat]);
  const style = useAnimatedStyle(() => ({ opacity: heat.value }));
  if (!active) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: crew.color.warm, borderRadius: radius }, style]} />;
}

function Spoke({ angle, burst, reach, color }: { angle: number; burst: SharedValue<number>; reach: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const p = burst.value;
    return {
      opacity: p <= 0 || p >= 1 ? 0 : 1 - p * p,
      transform: [{ rotate: `${angle}deg` }, { translateY: -reach * (0.45 + 0.55 * p) }, { scaleY: Math.max(0.01, Math.sin(Math.PI * Math.min(1, p * 1.05))) }],
    };
  });
  return <Animated.View style={[styles.spoke, { backgroundColor: color }, style]} />;
}

/** Little rays that open around whatever it sits behind each time `beat` changes. The first beat never plays. */
export function Burst({ beat, reach = 24, spokes = 9, color = crew.color.sunDeep }: { beat: number; reach?: number; spokes?: number; color?: string }) {
  const reduced = useReduceMotion();
  const burst = useSharedValue(0);
  const first = useRef(beat);
  useEffect(() => {
    if (first.current === beat || reduced) { first.current = beat; return; }
    first.current = beat;
    burst.value = 0;
    burst.value = withTiming(1, { duration: 560, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(burst);
  }, [beat, reduced, burst]);
  return (
    <View pointerEvents="none" style={styles.burst} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: spokes }, (_, i) => <Spoke key={i} angle={i * 360 / spokes} burst={burst} reach={reach} color={color} />)}
    </View>
  );
}

/** A number that comes up over its own baseline when it changes. Always speaks and shows the final value. */
export function RisingNumber({ value, style }: { value: number; style?: StyleProp<TextStyle> }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(1);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduced) return;
    up.value = 0;
    up.value = withSpring(1, lift);
    return () => cancelAnimation(up);
  }, [value, reduced, up]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 14 }] }));
  return <View style={styles.window}><Animated.Text style={[style, moving]}>{value}</Animated.Text></View>;
}

const styles = StyleSheet.create({
  burst: { ...StyleSheet.absoluteFill as object, alignItems: 'center', justifyContent: 'center' },
  spoke: { position: 'absolute', width: crew.ray.width, height: crew.ray.length, borderRadius: crew.ray.width },
  window: { overflow: 'hidden' },
});
