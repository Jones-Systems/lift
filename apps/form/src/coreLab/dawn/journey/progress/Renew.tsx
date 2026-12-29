import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { lift } from '../motion';
import { g } from './tokens';

/** Words and bars that take the place of others settle in instead of jumping. Give each version its own key. `still` for the first. */
export function Renew({ still, children, style }: { still: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(still || reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withTiming(1, { duration: g.time.renew, easing: lift });
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ opacity: g.renew.from + (1 - g.renew.from) * up.value, transform: [{ translateY: (1 - up.value) * g.renew.rise }] }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}
