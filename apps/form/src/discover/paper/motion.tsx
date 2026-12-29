import React, { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated, Easing, Platform, Pressable, View, type AccessibilityRole, type AccessibilityState, type Insets, type StyleProp, type ViewStyle,
} from 'react-native';
import { haptic } from '../../features/shared/motion';
import Svg, { Path } from 'react-native-svg';
import { useCalm } from '../theme';
import { p } from './paper.tokens';
import { useSeen } from './seen';

export const native = Platform.OS !== 'web';
/** This design's one curve: quick to leave, long and soft to arrive. */
export const glide = Easing.bezier(0.2, 0.75, 0.2, 1);

/** A piece glides the last few points into place when it first comes into view. Always visible. */
export function Pinned({ children, delay = 0, from = 18, style }: {
  children: ReactNode; delay?: number; /** How far it travels, in points. */ from?: number; style?: StyleProp<ViewStyle>;
}) {
  const calm = useCalm();
  const { ref, seen } = useSeen(calm);
  const way = useRef(new Animated.Value(calm ? 0 : 1)).current;
  useEffect(() => {
    if (calm) { way.setValue(0); return; }
    if (!seen) return;
    const settle = Animated.timing(way, { toValue: 0, delay, duration: 520, easing: glide, useNativeDriver: native, isInteraction: false });
    settle.start();
    return () => settle.stop();
  }, [seen, calm, way, delay]);
  return <Animated.View ref={ref} style={[style, { transform: [{ translateY: way.interpolate({ inputRange: [0, 1], outputRange: [0, from] }) }] }]}>{children}</Animated.View>;
}

/** The web build reads only the aria names, and each kind of control may carry only its own. */
const said = (role: AccessibilityRole, state?: AccessibilityState) => ({
  'aria-checked': role === 'radio' || role === 'switch' || role === 'checkbox' ? state?.checked ?? false : undefined,
  'aria-selected': role === 'tab' ? state?.selected ?? false : undefined,
  // A pressed choice, such as a filter, that is neither a tab nor a radio.
  'aria-pressed': role === 'button' && state?.selected !== undefined ? state.selected : undefined,
  'aria-expanded': state?.expanded,
});
/** Everything tappable gives a little under the finger. The tap itself is immediate. */
export function Tap({ children, onPress, label, hint, role = 'button', state, disabled, style, hitSlop, testID, lift = 1 }: {
  children: ReactNode; onPress(): void; label: string; hint?: string; role?: AccessibilityRole; state?: AccessibilityState;
  disabled?: boolean; style?: StyleProp<ViewStyle>; hitSlop?: number | Insets; testID?: string; /** 0 keeps it still. */ lift?: number;
}) {
  const calm = useCalm();
  const press = useRef(new Animated.Value(0)).current;
  const move = (toValue: number) => {
    if (calm || !lift) return;
    Animated.spring(press, { toValue, stiffness: 420, damping: toValue ? 30 : 22, mass: 0.7, useNativeDriver: native, isInteraction: false }).start();
  };
  return <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} testID={testID}
    accessibilityState={{ disabled: !!disabled, ...state }} {...said(role, state)} disabled={disabled} hitSlop={hitSlop} onPress={onPress}
    onPressIn={() => move(1)} onPressOut={() => move(0)} style={[style, disabled && p.dim]}>
    <Animated.View style={[p.tapInner, { transform: [
      { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - 0.03 * lift] }) }] }]}>
      {children}
    </Animated.View>
  </Pressable>;
}

/** Opens a sheet or a note: 0 away, 1 in place. */
export function useUnfold(open: boolean, onClosed?: () => void) {
  const calm = useCalm();
  const value = useRef(new Animated.Value(0)).current;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  useEffect(() => {
    if (calm) { value.setValue(open ? 1 : 0); if (!open) closed.current?.(); return; }
    const animation = Animated.timing(value, { toValue: open ? 1 : 0, duration: open ? 380 : 150, easing: open ? glide : Easing.in(Easing.quad), useNativeDriver: native, isInteraction: false });
    animation.start(({ finished }) => { if (finished && !open) closed.current?.(); });
    return () => animation.stop();
  }, [open, calm, value]);
  return value;
}
/** Glides in from the edge it belongs to. `from` and `to` stagger parts of one sheet. */
export function fold(value: Animated.Value, hinge: 'top' | 'bottom', from = 0, to = 1, reach = 64) {
  return { transform: [{ translateY: value.interpolate({ inputRange: [from, to], outputRange: [hinge === 'top' ? -reach : reach, 0], extrapolate: 'clamp' }) }] };
}

/** A check mark that writes itself when something is saved. */
export function Tick({ color, size = 24, on = true }: { color: string; size?: number; on?: boolean }) {
  const calm = useCalm();
  const draw = useRef(new Animated.Value(on ? 1 : 0)).current;
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on) return;
    was.current = on;
    if (!on || calm) { draw.setValue(on ? 1 : 0); return; }
    haptic('light');
    const animation = Animated.timing(draw, { toValue: 1, duration: 320, easing: glide, useNativeDriver: false, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [on, calm, draw]);
  return <Svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'relative' }}>
    <Line d="m4.5 12.5 5 5L19.5 7" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray="22"
      strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [22, 0] })} opacity={draw.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: 'clamp' })} />
  </Svg>;
}
const Line = Animated.createAnimatedComponent(Path);

/** A number that rolls up or down to its new value when it changes. */
export function Roll({ value, children }: { value: number; children: ReactNode }) {
  const calm = useCalm();
  const last = useRef(value);
  const move = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const up = value > last.current;
    if (value === last.current) return;
    last.current = value;
    if (calm) return;
    move.setValue(up ? 10 : -10);
    const animation = Animated.timing(move, { toValue: 0, duration: 260, easing: glide, useNativeDriver: native, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [value, calm, move]);
  return <Animated.View style={{ transform: [{ translateY: move }] }}>{children}</Animated.View>;
}

/** A light tap under the finger each time `count` rises. */
export function Snip({ count }: { count: number }) {
  const first = useRef(count);
  useEffect(() => { if (count > first.current) haptic('light'); first.current = count; }, [count]);
  return null;
}
