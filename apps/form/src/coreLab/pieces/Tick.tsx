import { useEffect, useRef, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';

/** Nudges a number the way it changed: up when it grew, down when it shrank. The new number shows at once. */
export function Tick({ value, children }: { value: number; children: ReactNode }) {
  const calm = useReduceMotion();
  const last = useRef(value);
  const offset = useSharedValue(0);
  useEffect(() => {
    const change = value - last.current;
    last.current = value;
    if (!change || calm) return;
    offset.value = change > 0 ? 10 : -10;
    offset.value = withSpring(0, springConfig('lively', false));
  }, [calm, offset, value]);
  const nudge = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  return <Animated.View style={nudge}>{children}</Animated.View>;
}
