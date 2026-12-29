// How this design moves: words and values change in place. The old one rises and lets go, the new one comes up under
// it, like a line being read on. Reduce Motion swaps them with a short fade. New content is mounted, readable and
// tappable from the first frame.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { voice } from './tokens';

const m = voice.motion;

/** Changes its content in place whenever `face` changes. `children` must be drawn from the same data as `face`. */
export function Turn({ face, children, delay = 0, style }: { face: string | number; children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const last = useRef({ face, children });
  const [old, setOld] = useState<ReactNode>(null);
  const come = useSharedValue(1);
  const go = useSharedValue(1);
  const changed = last.current.face !== face;
  const previous = last.current.children;
  useEffect(() => { last.current = { face, children }; });
  useLayoutEffect(() => {
    if (!changed) return undefined;
    setOld(previous);
    come.value = 0;
    go.value = 0;
    if (reduce) come.value = withTiming(1, fadeTiming(true));
    else come.value = withDelay(delay + m.inAfter, withSpring(1, m.soft));
    go.value = withDelay(delay, withTiming(1, timingConfig(m.out, reduce, motionEasing.standard)));
    const id = setTimeout(() => setOld(null), delay + m.swap);
    return () => clearTimeout(id);
    // Runs only when the face itself changes; the old children are captured at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face]);
  const incoming = useAnimatedStyle(() => ({ opacity: Math.min(1, m.inFrom + come.value * (reduce ? 1 : 1.6)), transform: [{ translateY: reduce ? 0 : (1 - come.value) * m.travel }] }));
  const outgoing = useAnimatedStyle(() => ({ opacity: 1 - go.value, transform: [{ translateY: reduce ? 0 : -go.value * m.travel }] }));
  return (
    <View style={style}>
      <Animated.View style={incoming}>{children}</Animated.View>
      {old ? (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.old, outgoing]}>{old}</Animated.View>
      ) : null}
    </View>
  );
}

/** Glides something to its new place when its neighbours come, go or change size. */
export function useGlide(left: number) {
  const reduce = useReduceMotion();
  const was = useRef(left);
  const shift = useSharedValue(0);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = left;
    if (!reduce && before !== left) { shift.value = before - left; shift.value = withSpring(0, m.soft); }
  }, [left, reduce, shift]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));
}

/** Things arriving with their section: each comes up into its place a moment after the one before. Never hidden, only moving. */
export function Arrive({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    p.value = 0;
    p.value = withDelay(Math.min(index, m.staggerMost) * m.stagger, withSpring(1, m.soft));
    // Plays once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const arriving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * m.arrive }] }));
  return <Animated.View style={[style, arriving]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  /** Keeps its own height, so an old card leaves from where it was even when the new one is much taller. */
  old: { position: 'absolute', top: 0, left: 0, right: 0 },
});
