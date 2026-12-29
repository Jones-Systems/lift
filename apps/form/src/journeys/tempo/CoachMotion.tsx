import React, { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { coachMotion as m, coachStyle as c } from './coach.tokens';
import { pull, spring } from './tokens';

/** 0 to 1, slowing to a stop without swinging past. */
function useRest(fresh: boolean, wait = 0) {
  const quiet = useReduceMotion();
  const at = useSharedValue(fresh && !quiet ? 0 : 1);
  useEffect(() => { at.value = quiet ? 1 : withDelay(wait, withSpring(1, m.rests)); }, [at, quiet, wait]);
  return { at, quiet };
}
/** Your words rise from the writing area. */
export function Fling({ children, fresh, style }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle> }) {
  const { at, quiet } = useRest(fresh);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.launch }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}
/** What Coach offers next rises into place under the words, one after another. */
export function Offer({ children, index }: { children: ReactNode; index: number }) {
  const { at, quiet } = useRest(true, index * pull.stagger);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.launch }] }));
  return <Animated.View style={!quiet && moving}>{children}</Animated.View>;
}
/** Coach's words lie on paper that eases out to its full length. The words themselves hold still to be read. */
export function Release({ children, fresh, style, back }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle>; back: StyleProp<ViewStyle> }) {
  const { at, quiet } = useRest(fresh);
  const band = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(at.value, [0, 1], [m.start, 1]) }] }));
  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.lift }] }));
  return <Animated.View style={[style, !quiet && whole]}>
    <Animated.View style={[back, band]} />
    {children}
  </Animated.View>;
}

function Beat({ index }: { index: number }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0);
  useEffect(() => {
    if (quiet) return;
    at.value = withDelay(index * 110, withRepeat(withSequence(withTiming(1, { duration: 170 }), withSpring(0, spring.snap), withDelay(260, withTiming(0, { duration: 0 }))), -1));
    return () => cancelAnimation(at);
  }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + at.value * 0.5 }] }));
  return <Animated.View style={[c.beat, index === 2 && c.warm, moving]} />;
}
/** Three marks beating while Coach composes. */
export const Beats = () => <>{[0, 1, 2].map(index => <Beat key={index} index={index} />)}</>;
