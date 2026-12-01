// Press feedback for the entry controls: the surface changes colour only, over the 90 ms press timing, with no
// scale, travel or shadow. Under Reduce Motion it is still colour only (a short crossfade).
import { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionDuration } from '../motion';
import { useReduceMotion } from '../motionProvider';

/** Animated background for a pressable surface: `rest` colour, `pressed` colour while a finger is down. */
export function useColorPress(rest: string, pressed: string) {
  const reduce = useReduceMotion();
  const amount = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(amount.value, [0, 1], [rest, pressed]) }));
  return {
    style,
    onPressIn: () => { amount.value = withTiming(1, fadeTiming(reduce, motionDuration.press)); },
    onPressOut: () => { amount.value = withTiming(0, fadeTiming(reduce, motionDuration.press)); },
  };
}
