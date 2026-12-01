// A rigid piece that slides between equal-width slots (the segmented thumb, the tab slip). It travels on the
// snappy spring and jumps under Reduce Motion; it is placed without travel on its first layout. It translates
// and never stretches.
import { useEffect } from 'react';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springConfig } from '../motion';
import { useReduceMotion } from '../motionProvider';

/** `index` is the slot, `unit` the width of one slot (0 until the layout is known). */
export function useSlide(index: number, unit: number) {
  const reduce = useReduceMotion();
  const x = useSharedValue(0);
  const placed = useSharedValue(0);
  useEffect(() => {
    if (unit <= 0) return;
    if (placed.value === 0) {
      placed.value = 1;
      x.value = index * unit;
      return;
    }
    x.value = withSpring(index * unit, springConfig('snappy', reduce));
  }, [index, unit, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return { x, style };
}
