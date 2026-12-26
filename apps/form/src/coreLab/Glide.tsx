import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Platform, type LayoutChangeEvent, type StyleProp, type View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springConfig } from '../features/shared/motion';
import { useReduceMotion } from '../features/shared/motionProvider';

/**
 * Slides one part of a list to its new place when something above it changes, instead of jumping there. Give `ref`,
 * `onLayout` and `style` to the part. `top` is where it was last seen. A web page is measured before it is painted.
 */
export function useGlide() {
  const calm = useReduceMotion();
  const ref = useRef<View | null>(null);
  const top = useRef<number | null>(null);
  const shift = useSharedValue(0);
  const settle = (next: number, page?: HTMLElement) => {
    const from = top.current;
    top.current = next;
    if (from === null || from === next || calm) return;
    const start = shift.value + from - next;
    // The first frame already shows the old place, so nothing flashes at the new one.
    if (page) page.style.transform = `translateY(${start}px)`;
    shift.value = start;
    shift.value = withSpring(0, springConfig('smooth', calm));
  };
  useLayoutEffect(() => {
    const page = ref.current as unknown as HTMLElement | null;
    if (Platform.OS === 'web' && page) settle(page.offsetTop, page);
  });
  const onLayout = (event: LayoutChangeEvent) => { if (Platform.OS !== 'web') settle(event.nativeEvent.layout.y); };
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  return { ref, top, onLayout, style };
}

/** What follows a list. It keeps its distance while the rows above it open, close, come and go. Give it the page's color. */
export function Glide({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const glide = useGlide();
  return <Animated.View ref={glide.ref} onLayout={glide.onLayout} style={[style, glide.style]}>{children}</Animated.View>;
}
