// The one place Body reaches motion, haptics and animated pieces from. The integration harness that executes BodyFlow
// for real maps this module to an explicit no-op object, so nothing here ever needs Reanimated, haptics or native
// modules there: keep BodyFlow's and BodyParts' imports from motion limited to this file.
// Everything is presentation. No value is stored or logged here; the ratio value only decides what a number shows.
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { AnimatedNumber } from '../features/shared/motionPrimitives';
import { springConfig, staggerDelay } from '../features/shared/motion';
import { useReduceMotion } from '../features/shared/motionProvider';
import { useScreenReaderEnabled } from '../features/shared/useScreenReader';
import { t } from '../features/shared/tokens';

export { FlowStep, StepTitle, focusTitle, useFocusTitleOnChange } from '../features/shared/flowStep';
export { Highlight } from '../features/shared/motionFeedback';
export { haptic } from '../features/shared/motion';

/**
 * The fill of one ratio bar. With `animate` it grows from nothing to `fraction` on a gentle spring, each bar a little
 * after the one before it (`index`: the page numbers bars across cards, so the cards fill in reading order and the
 * stagger is capped). Without it, or under Reduce Motion, it is at its full width from the first frame.
 * `animate` is read when the bar mounts: a bar already on its way keeps going if the page marks it seen meanwhile.
 * Reduce Motion switched on mid-grow cancels the spring (and any delay still pending) and lands on the final width at
 * once; a changed `fraction` retargets from wherever the bar is.
 */
export function RatioFill({ fraction, color, animate, index }: { fraction: number; color: string; animate: boolean; index: number }) {
  const reduce = useReduceMotion();
  const grows = animate && !reduce;
  const grown = useSharedValue(grows ? 0 : fraction);
  useEffect(() => {
    if (!grows) {
      cancelAnimation(grown);
      grown.value = fraction;
      return;
    }
    grown.value = withDelay(staggerDelay(index, false), withSpring(fraction, springConfig('gentle', false)));
  }, [grows, fraction, index, grown]);
  const style = useAnimatedStyle(() => ({ width: `${Math.min(1, Math.max(0, grown.value)) * 100}%` }));
  return <Reanimated.View style={[s.fill, { backgroundColor: color }, style]} />;
}

/**
 * A ratio's value. With `animate` it rolls up from zero, unless Reduce Motion is on or a screen reader is running, which
 * both get the final number at once. Its accessibility label is always the final text, never an intermediate number.
 */
export function RatioValue({ value, text, animate, format }: { value: number; text: string; animate: boolean; format: (n: number) => string }) {
  const reduce = useReduceMotion();
  const reader = useScreenReaderEnabled();
  const rolls = animate && !reduce && !reader;
  return <AnimatedNumber role="value" value={value} from={rolls ? 0 : value} format={format} accessibilityLabel={text} />;
}

const s = StyleSheet.create({
  fill: { height: t.space.s8, borderRadius: t.radius.capsule },
});
