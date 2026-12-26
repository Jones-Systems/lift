import { useEffect } from 'react';
import { cancelAnimation, Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

const hour = 3600;
/** Seconds that pass only while `running`. One long run keeps every loop continuous across a pause. */
export function useClock(running: boolean): SharedValue<number> {
  const seconds = useSharedValue(0);
  useEffect(() => {
    if (!running) return;
    seconds.value = withTiming(seconds.value + hour, { duration: hour * 1000, easing: Easing.linear });
    return () => cancelAnimation(seconds);
  }, [running, seconds]);
  return seconds;
}

// Seconds of one slow breath: in, then a longer way out.
const inhale = 4;
const exhale = 6;

export function breathingIn(seconds: number) {
  'worklet';
  return seconds % (inhale + exhale) < inhale;
}

/** 0 with empty lungs, 1 when full. */
export function lungs(seconds: number) {
  'worklet';
  const at = seconds % (inhale + exhale);
  const p = at < inhale ? at / inhale : 1 - (at - inhale) / exhale;
  return p * p * (3 - 2 * p);
}
