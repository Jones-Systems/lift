// Activity lane controls: the shared pill action (voice-coaching/ui/controls) and a direction-aware swap for
// content that changes with the selected day. Values come from tokens only; motion from the shared motion tokens
// and the live Reduce Motion setting.
import { useEffect, type ReactNode } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionDistance, motionDuration, springConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';

export { PillAction as ActivityAction, type ActionKind } from '../../voice-coaching/ui/controls';

/**
 * Content that arrives from the side it was chosen on (later days from the right, earlier from the left) with a
 * short fade. Key it by the value it shows so each change remounts it. Reduce Motion: fade only, no travel.
 */
export function DirectionalSwap({ direction, children, style, testID }: {
  direction: -1 | 0 | 1; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const reduce = useReduceMotion();
  const travel = reduce || direction === 0 ? 0 : direction * motionDistance.tab;
  const offset = useSharedValue(travel);
  // The first selection is shown at once; only a change of day animates.
  const opacity = useSharedValue(direction === 0 ? 1 : 0);
  useEffect(() => {
    offset.value = withSpring(0, springConfig('smooth', reduce));
    opacity.value = withTiming(1, fadeTiming(reduce, motionDuration.base));
  }, [offset, opacity, reduce]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: offset.value }] }));
  return <Reanimated.View testID={testID} style={[style, animated]}>{children}</Reanimated.View>;
}
