// Feedback motion for inline states: a one-shot error shake, a change-highlight wash and the haptic
// discipline for choices. Shake is travel, so Reduce Motion skips it (the message and icon already carry the
// meaning) and Reduce Motion turning on mid-shake lands it at rest; the highlight is a colour fade, which
// stays under Reduce Motion. Haptics answer user actions and acknowledged state changes only.
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { haptic, motionDistance, motionDuration, motionEasing, timingConfig, type HapticIntent } from './motion';
import { useReduceMotion, useReduceMotionSettle } from './motionProvider';
import { t } from './tokens';

/** Offsets of one shake as fractions of motionDistance.shake: out, back, and three shrinking swings to rest. */
const SHAKE_STEPS = [-1, 1, -2 / 3, 2 / 3, -1 / 3, 0] as const;

/** Horizontal shake for a failed confirm or submit. `shake()` restarts if already playing; no-op under Reduce Motion. */
export function useShake() {
  const x = useSharedValue(0);
  const reduce = useReduceMotionSettle(() => {
    cancelAnimation(x);
    x.value = 0;
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = useCallback(() => {
    if (reduce) return;
    cancelAnimation(x);
    const config = timingConfig(motionDuration.shake / SHAKE_STEPS.length, false, motionEasing.inOut);
    const [first, ...rest] = SHAKE_STEPS.map((step) => withTiming(step * motionDistance.shake, config));
    x.value = 0;
    x.value = withSequence(first, ...rest);
  }, [reduce, x]);
  return { style, shake };
}

/** Plays a shake whenever `trigger` changes after mount (for example a submit-attempt counter). */
export function Shake({ trigger, children, style, testID }: {
  trigger: number | string | null | undefined; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { style: animated, shake } = useShake();
  const previous = useRef(trigger);
  useEffect(() => {
    if (Object.is(previous.current, trigger)) return;
    previous.current = trigger;
    if (trigger !== null && trigger !== undefined) shake();
  }, [trigger, shake]);
  return <Animated.View testID={testID} style={[style, animated]}>{children}</Animated.View>;
}

export type HighlightTone = 'action' | 'success' | 'error' | 'warning';

const WASH: Record<HighlightTone, string> = {
  action: t.color.selection,
  success: t.color.successSurface,
  error: t.color.errorSurface,
  warning: t.color.warningSurface,
};

/** Background wash that holds briefly, then fades out; marks a value that just changed. */
export function useHighlight() {
  const reduce = useReduceMotion();
  const color = useSharedValue<string>(t.color.transparent);
  const style = useAnimatedStyle(() => ({ backgroundColor: color.value }));
  const highlight = useCallback((tone: HighlightTone = 'action') => {
    cancelAnimation(color);
    color.value = WASH[tone];
    color.value = withDelay(
      motionDuration.highlightHold,
      withTiming(t.color.transparent, timingConfig(motionDuration.highlightFade, reduce, motionEasing.out, true)),
    );
  }, [reduce, color]);
  return { style, highlight };
}

/** Plays a highlight whenever `trigger` changes after mount. */
export function Highlight({ trigger, tone, children, style, testID }: {
  trigger: unknown; tone?: HighlightTone; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { style: animated, highlight } = useHighlight();
  const previous = useRef(trigger);
  useEffect(() => {
    if (Object.is(previous.current, trigger)) return;
    previous.current = trigger;
    highlight(tone);
  }, [trigger, tone, highlight]);
  return <Animated.View testID={testID} style={[style, animated]}>{children}</Animated.View>;
}

/**
 * Haptic for a user's choice among options (a day, a segment, a filter). `choose(next)` fires `intent` only when
 * `next` differs from the value currently chosen, so re-tapping the selected option, a programmatic re-render or
 * a repeated event for the same choice stays silent. Returns whether it fired. Never fires on mount.
 */
export function useChoiceHaptic<T>(current: T, intent: HapticIntent = 'selection'): (next: T) => boolean {
  const latest = useRef(current);
  // The last choice acknowledged with a haptic, so a second event before the parent adopts it stays silent.
  const acknowledged = useRef<{ value: T } | null>(null);
  if (!Object.is(latest.current, current)) {
    latest.current = current;
    acknowledged.current = null;
  }
  return useCallback((next: T) => {
    if (Object.is(next, latest.current)) return false;
    if (acknowledged.current && Object.is(acknowledged.current.value, next)) return false;
    acknowledged.current = { value: next };
    haptic(intent);
    return true;
  }, [intent]);
}
