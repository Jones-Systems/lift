// How this design moves: words and values change in place. The new one is there at once and settles upward into its
// line, so nothing is ever blank and no two words are ever printed over each other. A button's label rolls instead: the
// old words leave through the top while the new ones come in under them. Reduce Motion only brightens them. New content
// is mounted, readable and tappable from the first frame.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { voice } from './tokens';

const m = voice.motion;

/** A change in milliseconds and points. `line` is taller than a button's words, so the two never touch as they roll. */
const turn = { ms: 170, from: 0.45, rise: 6, line: 31, spare: 160 } as const;

/**
 * Changes its content in place whenever `face` changes. `children` must be drawn from the same data as `face`.
 * `roll` is for the label of a button, which has the height for two lines to pass: it says which edge the old words
 * keep, the start when something stands before them.
 */
export function Turn({ face, children, delay = 0, roll, style }: { face: string | number; children: ReactNode; delay?: number; roll?: 'start' | 'center'; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const rolls = !!roll && !reduce;
  const last = useRef({ face, children });
  const [old, setOld] = useState<ReactNode>(null);
  const come = useSharedValue(1);
  const changed = last.current.face !== face;
  const previous = last.current.children;
  useEffect(() => { last.current = { face, children }; });
  useLayoutEffect(() => {
    if (!changed) return undefined;
    come.value = 0;
    come.value = withDelay(delay, withTiming(1, timingConfig(turn.ms, false, motionEasing.out)));
    if (!rolls) return undefined;
    setOld(previous);
    const id = setTimeout(() => setOld(null), delay + turn.ms);
    return () => { clearTimeout(id); setOld(null); };
    // Runs only when the face itself changes; the old children are captured at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face]);
  const incoming = useAnimatedStyle(() => (rolls
    ? { opacity: Math.min(1, come.value * 2), transform: [{ translateY: (1 - come.value) * turn.line }] }
    : { opacity: turn.from + (1 - turn.from) * come.value, transform: [{ translateY: reduce ? 0 : (1 - come.value) * turn.rise }] }));
  const outgoing = useAnimatedStyle(() => ({ opacity: Math.min(1, (1 - come.value) * 2), transform: [{ translateY: -come.value * turn.line }] }));
  return (
    <View style={style}>
      <Animated.View style={incoming}>{children}</Animated.View>
      {old ? (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
          style={[s.old, roll === 'center' ? s.oldCenter : s.oldStart, outgoing]}>{old}</Animated.View>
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
  /** Wider than the new words, so the old ones keep their own width and are never cut. */
  old: { position: 'absolute', top: 0 },
  oldStart: { left: 0, right: -turn.spare, alignItems: 'flex-start' },
  oldCenter: { left: -turn.spare, right: -turn.spare, alignItems: 'center' },
});
