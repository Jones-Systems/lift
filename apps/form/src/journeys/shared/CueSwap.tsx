import React, { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { cueSwap, type CueSwapState, type Swap } from './cueSwapState';
import { s } from './tokens';

type Size = { width: number; height: number };
type Props = {
  swap: CueSwapState;
  /** The one live figure. It keeps its size and is only moved and scaled, so it never reloads. */
  figure: ReactNode;
  /** Where the athlete stands across the large figure, so the small one is filled by the person and not by the floor. */
  focus?: (large: Size) => { x: number; width: number };
  /** Controls that belong to the large figure only. */
  controls?: ReactNode;
  /** A glimpse of the cues above the large figure. Tapping it goes straight to them. */
  hint: ReactNode;
  /** Always laid out, even while hidden, so the space around this view is the same in both. */
  cues: ReactNode;
  corner: {
    /** The key that returns to the cues, what the small figure stands on, and a mark in front of it. */
    key: ReactNode; place: ReactNode; mark?: ReactNode;
  };
  /** `top` is the row above the large figure; `bleed` lets the figure reach past the sides. */
  size: { corner: Size & { top: number }; top: number; bleed: number };
  label: {
    /** What a screen reader calls each view. */ figure: string; cues: string;
    /** The buttons. */ hint: string; showFigure: string; showCues: string;
    /** Said quietly when the cues take over by themselves. */ changed: string;
  };
  style?: StyleProp<ViewStyle>;
};

/** Out of sight means out of reach too: for fingers, the keyboard and screen readers. */
function Layer({ off, style, children }: { off: boolean; style: React.ComponentProps<typeof Animated.View>['style']; children: ReactNode }) {
  const ref = useRef<View>(null);
  useLayoutEffect(() => {
    if (Platform.OS === 'web' && ref.current) (ref.current as unknown as HTMLElement).inert = off;
  }, [off]);
  return <Animated.View ref={ref as never} pointerEvents={off ? 'none' : 'box-none'} aria-hidden={off}
    accessibilityElementsHidden={off} importantForAccessibility={off ? 'no-hide-descendants' : 'auto'} style={style}>{children}</Animated.View>;
}

/**
 * A moving exercise that gives way to its cues and comes back when asked. `useCueSwap` decides when;
 * this only moves the parts. Nothing outside it changes size, and every tap works while it moves.
 */
export function CueSwap({ swap, figure, focus, controls, hint, cues, corner, size, label, style }: Props) {
  const quiet = useReduceMotion();
  const small = swap.view === 'cues';
  const alone = swap.by === 'auto';
  const [box, measure] = useState<Size | null>(null);
  const [changed, tell] = useState(false);
  const at = useSharedValue(small ? 1 : 0), shade = useSharedValue(1);
  const root = useRef<View>(null), button = useRef<View>(null);
  const shown = useRef(small);

  useLayoutEffect(() => {
    if (shown.current === small) return;
    shown.current = small;
    tell(small && alone);
    // The part being left may hold the keyboard. It goes to the button that is always here, never to anything new.
    if (Platform.OS === 'web') {
      const area = root.current as unknown as HTMLElement | null, active = document.activeElement;
      if (area && active && area.contains(active) && active.closest('[inert]')) (button.current as unknown as HTMLElement).focus({ preventScroll: true });
    }
    const to = small ? 1 : 0;
    if (!quiet) {
      at.value = alone ? withTiming(to, { duration: cueSwap.travel.auto, easing: Easing.inOut(Easing.cubic) })
        : withSpring(to, { duration: cueSwap.travel.tap, dampingRatio: 1 });
      return;
    }
    // Reduce Motion: fade out, change places unseen, fade in.
    const fade = { duration: cueSwap.fade, reduceMotion: ReduceMotion.Never };
    shade.value = withTiming(0, fade);
    const turn = setTimeout(() => { at.value = to; shade.value = withTiming(1, fade); }, cueSwap.fade);
    return () => { clearTimeout(turn); at.value = to; shade.value = 1; };
  }, [alone, at, quiet, shade, small]);

  const right = cueSwap.corner === 'right';
  const width = (box?.width ?? 0) + size.bleed * 2, height = Math.max(0, (box?.height ?? 0) - size.top);
  const focal = (box && focus?.({ width, height })) || { x: width / 2, width };
  const scale = box ? Math.min(size.corner.height / height, size.corner.width / focal.width) : 1;
  const inset = size.bleed + size.corner.width / 2;
  const x = (right ? width - inset : inset) - width / 2 - (focal.x - width / 2) * scale;
  const y = size.corner.top + size.corner.height / 2 - size.top - height / 2;

  const fades = useAnimatedStyle(() => ({ opacity: shade.value }));
  const travels = useAnimatedStyle(() => ({ transform: [
    { translateX: x * at.value }, { translateY: y * at.value }, { scale: 1 + (scale - 1) * at.value }] }));
  const leaves = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0, 0.2], [1, 0], 'clamp') }));
  // The glimpse swells as it goes and the cues arrive still growing, so one reads as becoming the other. They never overlap.
  const swells = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0, 0.25], [1, 0], 'clamp'), transform: [{ scale: 1 + at.value * 0.6 }] }));
  const grows = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0.3, 0.85], [0, 1], 'clamp'), transform: [{ scale: 0.68 + at.value * 0.32 }] }));
  const lands = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0.5, 1], [0, 1], 'clamp'), transform: [{ scale: 0.8 + at.value * 0.2 }] }));

  const other: Swap['view'] = small ? 'figure' : 'cues';
  const down = useRef<{ x: number; y: number; wants: Swap['view'] } | null>(null);
  const press = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
    const start = down.current;
    down.current = null;
    if (start && Math.max(Math.abs(pageX - start.x), Math.abs(pageY - start.y)) > cueSwap.slip) return;
    // What the finger landed on decides, even if the view changed by itself before it lifted.
    swap.show(start?.wants ?? other);
  };
  const side = right ? styles.right : styles.left;
  const large = [styles.under, { top: size.top, left: -size.bleed, right: -size.bleed }];

  return <Animated.View ref={root as never} role="group" accessibilityLabel={small ? label.cues : label.figure} testID={'swap-' + swap.view}
    onLayout={({ nativeEvent: { layout } }) => measure({ width: layout.width, height: layout.height })} style={[style, quiet && fades]}>
    <Animated.View pointerEvents="none" aria-hidden style={[styles.corner, side, size.corner, lands]}>{corner.place}</Animated.View>
    <Layer off={small} style={[styles.hint, { height: size.top }, swells]}>
      <Pressable testID="swap-hint" accessibilityRole="button" accessibilityLabel={label.hint} accessibilityHint={label.showCues}
        onPress={() => swap.show('cues')} style={styles.fill}>{hint}</Pressable>
    </Layer>
    <Layer off={!small} style={[styles.cues, grows]}>{cues}</Layer>
    <Layer off={small} style={[large, box ? travels : styles.unseen]}>{figure}</Layer>
    {!!controls && <Layer off={small} style={[large, leaves]}>{controls}</Layer>}
    {!!corner.mark && <Animated.View pointerEvents="none" aria-hidden style={[styles.corner, side, size.corner, lands]}>{corner.mark}</Animated.View>}
    <Animated.View pointerEvents="none" aria-hidden style={[styles.corner, side, right ? styles.end : styles.start, { height: size.top }, leaves]}>{corner.key}</Animated.View>
    {/* One button for both ways, so the keyboard and a screen reader stay put when it is used. */}
    <Pressable ref={button} testID="swap-corner" accessibilityRole="button" accessibilityLabel={small ? label.showFigure : label.showCues}
      onPressIn={({ nativeEvent: { pageX, pageY } }) => { down.current = { x: pageX, y: pageY, wants: other }; }} onPress={press}
      style={[styles.corner, side, size.corner, !small && { top: 0, height: size.top }]} />
    <Text accessibilityLiveRegion="polite" style={s.spoken}>{changed ? label.changed : ''}</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  corner: { position: 'absolute', top: 0 },
  right: { right: 0 }, left: { left: 0 },
  end: { alignItems: 'flex-end', justifyContent: 'center' }, start: { alignItems: 'flex-start', justifyContent: 'center' },
  hint: { position: 'absolute', top: 0, left: 0, right: 0, transformOrigin: 'left top' },
  cues: { flexGrow: 1, transformOrigin: 'left top' },
  under: { position: 'absolute', bottom: 0 },
  unseen: { opacity: 0 },
});
