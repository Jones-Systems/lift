// One step of a linear flow (Body steps, the Auth email mode and phone steps, in-sheet pages): the incoming content
// enters from the side with a quick fade. Incoming-only, like the other shared transitions: no snapshot of the
// outgoing step is ever rendered, so a step is mounted once and no entered value lingers in an exit layer.
// Motion never gates input: the new step is interactive from its first frame and a new step mid-flight retargets.
// D1's onboarding `StepTransition` has an outgoing layer and is a different thing; the two coexist.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Txt } from '../../variants/a/primitives';
import { focusElement } from '../../variants/a/capture';
import { fadeTiming, motionDistance, springConfig } from './motion';
import { useReduceMotion } from './motionProvider';
import { L } from './tokens';

export type FlowDirection = 'forward' | 'back' | 'none';

/** Travel of an incoming step: three entrance distances (24 pt). No new token. */
export const STEP_DISTANCE = motionDistance.entrance * 3;

/**
 * Container for one step of a linear flow. On a `stepKey` change the incoming content enters ±`STEP_DISTANCE` on
 * `smooth` with a quick fade (`none`: fade only). Incoming-only; children are not keyed or remounted. The first mount
 * does not animate. A `resetKey` change (a new session or lifecycle) shows the content at once with no animation.
 * Reduce Motion: no travel, a 120 ms opacity fade.
 */
export function FlowStep({ stepKey, direction, resetKey, children, style, testID }: {
  stepKey: string;
  direction: FlowDirection;
  resetKey?: string | number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const offset = useSharedValue(0);
  const opacity = useSharedValue(1);
  const lastKey = useRef(stepKey);
  const lastReset = useRef(resetKey);

  useLayoutEffect(() => {
    if (!Object.is(lastReset.current, resetKey)) {
      lastReset.current = resetKey;
      lastKey.current = stepKey;
      cancelAnimation(offset);
      cancelAnimation(opacity);
      offset.value = 0;
      opacity.value = 1;
      return;
    }
    if (lastKey.current === stepKey) return;
    lastKey.current = stepKey;
    if (reduce) {
      cancelAnimation(offset);
      offset.value = 0;
      opacity.value = 0;
      opacity.value = withTiming(1, fadeTiming(true));
      return;
    }
    // A step that arrives mid-flight continues from where the last one is instead of restarting.
    const inFlight = Math.abs(offset.value) > 0.5 || opacity.value < 0.99;
    if (!inFlight) {
      offset.value = direction === 'forward' ? STEP_DISTANCE : direction === 'back' ? -STEP_DISTANCE : 0;
      opacity.value = 0;
    }
    offset.value = withSpring(0, springConfig('smooth', reduce));
    opacity.value = withTiming(1, fadeTiming(reduce));
  }, [stepKey, resetKey]);

  // Reduce Motion switched on mid-step: in-flight travel and fades land on their final state at once.
  useLayoutEffect(() => {
    if (!reduce) return;
    cancelAnimation(offset);
    cancelAnimation(opacity);
    offset.value = 0;
    opacity.value = 1;
  }, [reduce]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: offset.value }] }));
  return <Reanimated.View testID={testID} style={[styles.fill, style, animated]}>{children}</Reanimated.View>;
}

/**
 * A page title that VoiceOver focus can be sent to. It renders exactly what `Title` renders (same role, header trait,
 * testID and margin) and registers itself under its testID. Use it with `useFocusTitleOnChange`.
 */
export function StepTitle({ text, display, testID }: { text: string; display?: boolean; testID: string }) {
  return <Txt role={display ? 'display' : 'pageTitle'} accessibilityRole="header" captureId={testID} style={styles.title}>{text}</Txt>;
}

/** Moves VoiceOver focus to a `StepTitle` after the frame that changed the step. Silent when it is not registered. */
export function focusTitle(id: string) {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => focusElement(id));
  else focusElement(id);
}

/** Focuses the title when `stepKey` changes after the first render (never on mount). Does not wait for the transition. */
export function useFocusTitleOnChange(stepKey: string, titleId: string) {
  const seen = useRef(stepKey);
  useEffect(() => {
    if (seen.current === stepKey) return;
    seen.current = stepKey;
    focusTitle(titleId);
  }, [stepKey, titleId]);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { marginTop: L.header.titleGap },
});
