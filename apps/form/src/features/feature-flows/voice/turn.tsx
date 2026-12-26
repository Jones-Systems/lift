// This design's own way of moving: paper that turns over. When `face` changes, the old card folds away on its
// top edge and the new one swings down into place with one soft overshoot, so a change reads as the same card
// with something new on it. Reduce Motion swaps the faces with a short fade. The new content is mounted (and
// readable, and tappable) from the first frame; only its angle is still settling.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { voice } from './tokens';

const DEG = voice.motion.turnDeg;
const DEPTH = voice.motion.perspective;

/** Turns its content over whenever `face` changes. `children` must be drawn from the same data as `face`. */
export function Turn({ face, children, delay = 0, style }: { face: string | number; children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const last = useRef({ face, children });
  const [old, setOld] = useState<ReactNode>(null);
  const angle = useSharedValue(0);
  const fold = useSharedValue(0);
  const fade = useSharedValue(1);
  const tall = useSharedValue(0);
  const changed = last.current.face !== face;
  const previous = last.current.children;
  useEffect(() => { last.current = { face, children }; });
  useLayoutEffect(() => {
    if (!changed) return undefined;
    if (reduce) {
      // The old face stays underneath until the new one has faded in, so nothing goes blank.
      setOld(previous);
      fade.value = 0;
      fade.value = withTiming(1, fadeTiming(true));
      const gone = setTimeout(() => setOld(null), voice.motion.swap);
      return () => clearTimeout(gone);
    }
    setOld(previous);
    fold.value = 0;
    fold.value = withDelay(delay, withTiming(1, timingConfig(voice.motion.turnOut, false, motionEasing.standard)));
    angle.value = -1;
    // The new face starts down before the old one has quite gone, so the paper is never missing.
    angle.value = withDelay(delay + voice.motion.turnIn, withSpring(0, voice.motion.turn));
    const id = setTimeout(() => setOld(null), delay + voice.motion.turnOut);
    return () => clearTimeout(id);
    // Runs only when the face itself changes; the old children are captured at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [face]);
  const incoming = useAnimatedStyle(() => {
    const past = angle.value > 0 && tall.value > voice.motion.turnReach ? angle.value * (voice.motion.turnReach / tall.value) : angle.value;
    return { opacity: angle.value <= -1 ? 0 : fade.value, transformOrigin: 'top', transform: [{ perspective: DEPTH }, { rotateX: `${past * DEG}deg` }] };
  });
  const outgoing = useAnimatedStyle(() => ({ opacity: reduce ? 1 - fade.value : 1, transformOrigin: 'bottom', transform: [{ perspective: DEPTH }, { rotateX: `${fold.value * DEG}deg` }] }));
  return (
    <View style={style}>
      <Animated.View onLayout={(event) => { tall.value = event.nativeEvent.layout.height; }} style={incoming}>{children}</Animated.View>
      {old ? (
        <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.old, outgoing]}>{old}</Animated.View>
      ) : null}
    </View>
  );
}

/** A group arriving when its section first comes on screen: each child is dealt like a card, one after another. */
export function Deal({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduce) return;
    p.value = 0;
    p.value = withDelay(Math.min(index, 6) * 55, withSpring(1, voice.motion.soft));
    // Plays once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dealt = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 26 }, { rotate: `${(1 - p.value) * (index % 2 ? 2.2 : -2.2)}deg` }] }));
  return <Animated.View style={[style, dealt]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  /** Keeps its own height, so an old card folds where it was even when the new one is much taller. */
  old: { position: 'absolute', top: 0, left: 0, right: 0 },
});
