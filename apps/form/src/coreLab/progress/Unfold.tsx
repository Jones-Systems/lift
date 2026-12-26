import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { springConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';

/**
 * Opens and closes a part of the page by gliding its lower edge, so everything beneath moves with it and nothing jumps.
 * This is the one motion that changes a height: the rows below really do have to move. It can be turned round midway.
 */
export function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const calm = useReduceMotion();
  const [kept, keep] = useState(open);
  const share = useSharedValue(open ? 1 : 0);
  const tall = useSharedValue(0);
  if (open && !kept) keep(true);
  const glide = (to: number) => {
    share.value = withSpring(to, springConfig('smooth', calm), done => {
      if (done && !to) runOnJS(keep)(false);
    });
  };
  useEffect(() => {
    // The first opening waits for its height, which arrives with the layout a moment later.
    if (calm) share.value = Number(open);
    else if (!open || tall.value) glide(Number(open));
  }, [calm, open]);
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    const first = !tall.value;
    tall.value = layout.height;
    if (first && open && share.value < 1) glide(1);
  };
  const edge = useAnimatedStyle(() => ({ height: share.value === 1 ? 'auto' : tall.value * Math.max(0, share.value) }));
  if (!open && (calm || !kept)) return null;
  return (
    <Animated.View style={[s.clip, edge]} pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
      <View onLayout={measure}>{children}</View>
    </Animated.View>
  );
}

/** The arrow of a row that opens. It turns over instead of being swapped. */
export function Chevron({ open, color, size = 24 }: { open: boolean; color: string; size?: number }) {
  const calm = useReduceMotion();
  const turn = useSharedValue(Number(open));
  useEffect(() => { turn.value = withSpring(Number(open), springConfig('smooth', calm)); }, [calm, open, turn]);
  const over = useAnimatedStyle(() => ({ transform: [{ rotate: `${180 * turn.value}deg` }] }));
  return <Animated.View style={over}><Icon name="chevron-down" size={size} color={color} /></Animated.View>;
}

const s = StyleSheet.create({ clip: { overflow: 'hidden' } });
