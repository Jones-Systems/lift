// A rigid piece that slides between equal-width slots (the segmented thumb, the tab slip). It springs on the snappy
// spring, and only when `index` changes. The first placement and a change of slot width (a rotation, a resize)
// jump instead, so the piece is re-placed rather than animated across the screen. Under Reduce Motion the spring
// completes at once. It translates and never stretches.
import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springConfig } from '../motion';
import { useReduceMotion } from '../motionProvider';

/** `index` is the slot, `unit` the width of one slot (0 until the layout is known). */
export function useSlide(index: number, unit: number) {
  const reduce = useReduceMotion();
  const x = useSharedValue(0);
  const placed = useSharedValue(0);
  // `unit` 0 here means "not placed yet"; the decision lives in JS so it never depends on a shared value read.
  const last = useRef({ index, unit: 0 });
  useEffect(() => {
    if (unit <= 0) return;
    const target = index * unit;
    const before = last.current;
    last.current = { index, unit };
    if (before.unit !== unit) {
      // First layout, or the slot width changed: place the piece, no travel.
      placed.value = 1;
      x.value = target;
    } else if (before.index !== index) {
      x.value = withSpring(target, springConfig('snappy', reduce));
    }
  }, [index, unit, reduce]);
  // Until the first placement the piece sits on its slot straight from the render, so its first frame is never
  // drawn at slot 0 and then moved.
  const first = index * unit;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: placed.value === 1 ? x.value : first }] }));
  return { x, style };
}
