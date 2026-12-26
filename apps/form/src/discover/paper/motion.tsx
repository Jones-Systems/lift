import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, Platform, Pressable, View, type AccessibilityRole, type AccessibilityState, type Insets, type StyleProp, type ViewStyle,
} from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useCalm, useSkin } from '../theme';
import { p } from './paper.tokens';
import { useSeen } from './seen';

export const native = Platform.OS !== 'web';

/** Pinned: a piece swings to rest from a pin at its top edge when it first comes into view. Always visible. */
export function Pinned({ children, tilt = 3, delay = 0, style }: {
  children: ReactNode; /** Degrees it hangs at before settling. */ tilt?: number; delay?: number; style?: StyleProp<ViewStyle>;
}) {
  const calm = useCalm();
  const { ref, seen } = useSeen(calm);
  const swing = useRef(new Animated.Value(calm ? 0 : 1)).current;
  useEffect(() => {
    if (calm) { swing.setValue(0); return; }
    if (!seen) return;
    const settle = Animated.spring(swing, {
      toValue: 0, delay, stiffness: 130, damping: 16, mass: 0.9, useNativeDriver: native, isInteraction: false,
    });
    settle.start();
    return () => settle.stop();
  }, [seen, calm, swing, delay]);
  return <Animated.View ref={ref} style={[style, p.pin, {
    transform: [{ translateY: swing.interpolate({ inputRange: [0, 1], outputRange: [0, 12] }) },
      { rotate: swing.interpolate({ inputRange: [-1, 0, 1], outputRange: [-tilt / 2 + 'deg', '0deg', tilt / 2 + 'deg'] }) }],
  }]}>{children}</Animated.View>;
}

/** The web build reads only the aria names, and each kind of control may carry only its own. */
const said = (role: AccessibilityRole, state?: AccessibilityState) => ({
  'aria-checked': role === 'radio' || role === 'switch' || role === 'checkbox' ? state?.checked ?? false : undefined,
  'aria-selected': role === 'tab' ? state?.selected ?? false : undefined,
  // A pressed choice, such as a filter, that is neither a tab nor a radio.
  'aria-pressed': role === 'button' && state?.selected !== undefined ? state.selected : undefined,
  'aria-expanded': state?.expanded,
});
/** Everything tappable presses flat against the page, and springs back up. The tap itself is immediate. */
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
      { scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - 0.045 * lift] }) },
      { rotate: press.interpolate({ inputRange: [0, 1], outputRange: ['0deg', -0.4 * lift + 'deg'] }) }] }]}>
      {children}
    </Animated.View>
  </Pressable>;
}

/** Unfold: opens along a fold at one edge, the way a paper card does. */
export function useUnfold(open: boolean, onClosed?: () => void) {
  const calm = useCalm();
  const value = useRef(new Animated.Value(0)).current;
  const closed = useRef(onClosed);
  closed.current = onClosed;
  useEffect(() => {
    if (calm) { value.setValue(open ? 1 : 0); if (!open) closed.current?.(); return; }
    const animation = open
      ? Animated.spring(value, { toValue: 1, stiffness: 210, damping: 24, mass: 0.9, useNativeDriver: native, isInteraction: false })
      : Animated.timing(value, { toValue: 0, duration: 170, easing: Easing.in(Easing.quad), useNativeDriver: native, isInteraction: false });
    animation.start(({ finished }) => { if (finished && !open) closed.current?.(); });
    return () => animation.stop();
  }, [open, calm, value]);
  return value;
}
/** Transform for one panel of an unfolding sheet. `from` and `to` stagger the panels. */
export function fold(value: Animated.Value, hinge: 'top' | 'bottom', from = 0, to = 1) {
  const part = value.interpolate({ inputRange: [from, to], outputRange: [0, 1], extrapolateLeft: 'clamp' });
  return {
    transformOrigin: hinge,
    transform: [{ perspective: 900 }, { rotateX: part.interpolate({ inputRange: [0, 1, 1.2], outputRange: [hinge === 'top' ? '-78deg' : '78deg', '0deg', hinge === 'top' ? '9deg' : '-9deg'] }) }],
  };
}

/** Snip: one thin cut opens outward and is gone, each time `count` rises. A quiet yes. */
export function Snip({ count }: { count: number }) {
  const calm = useCalm();
  const skin = useSkin();
  const first = useRef(count);
  const [burst, setBurst] = useState(0);
  const fly = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (count <= first.current) { first.current = count; return; }
    first.current = count;
    haptic('light');
    if (calm) return;
    setBurst(count);
    fly.setValue(0);
    const animation = Animated.timing(fly, { toValue: 1, duration: 460, easing: Easing.out(Easing.cubic), useNativeDriver: native, isInteraction: false });
    animation.start(({ finished }) => { if (finished) setBurst(0); });
    return () => animation.stop();
  }, [count, calm, fly]);
  if (!burst) return null;
  return <View pointerEvents="none" style={p.snip}>
    <Animated.View style={[p.ring, { borderColor: skin.action, opacity: fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.9, 0.7, 0] }),
      transform: [{ scale: fly.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.5] }) }] }]} />
  </View>;
}
