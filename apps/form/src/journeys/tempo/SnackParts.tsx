import React, { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { useTone } from './Ground';
import { Icon, type SymbolName } from './Icon';
import { Squeeze } from './motion';
import { k } from './snack.tokens';
import { color, deep, s, spring } from './tokens';
import { T } from './ui';

/**
 * Takes the keyboard and the screen reader to the heading of the page that is now open, because the control that led here is gone.
 * Only a browser loses its place like this. A heading never shows a ring.
 */
export function land() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  // A page opened by its address took nobody away from anything.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  setTimeout(() => {
    const heading = [...document.querySelectorAll<HTMLElement>('[data-testid="heading"]')].filter(node => node.offsetParent !== null).pop();
    if (!heading) return;
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
}
/** Lands again whenever `mark` changes, for a page that becomes another in place. */
export function useLanding(mark: unknown) { useEffect(() => { land(); }, [mark]); }

/** The web build only reads aria state, so a chosen button says so there too. */
export const chosen = (on: boolean) => ({ accessibilityState: { selected: on }, ...(Platform.OS === 'web' ? { 'aria-pressed': on } : {}) });
/** Words that support the main ones, on either ground. */
export function useSoft() { return useTone() === 'deep' ? s.soft : s.muted; }

/** A quiet button: words, with a small symbol when it helps. */
export function Quiet({ label, icon, onPress, hint, style }: { label: string; icon?: SymbolName; onPress(): void; hint?: string; style?: StyleProp<ViewStyle> }) {
  const tint = useTone() === 'deep' ? deep.ink : color.action;
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={[k.link, style]}>
    {icon && <Icon name={icon} size={18} tint={tint} />}<T kind="label" style={{ color: tint }}>{label}</T>
  </Squeeze>;
}

/** A small mark that settles into place when it first appears. */
export function Land({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0.3);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.snap); }, [at, quiet]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Animated.View style={[style, grow]}>{children}</Animated.View>;
}

export function Track({ on }: { on: boolean }) {
  const light = useTone() === 'light';
  const quiet = useReduceMotion();
  const at = useSharedValue(Number(on));
  useEffect(() => { at.value = quiet ? Number(on) : withSpring(Number(on), spring.snap); }, [at, on, quiet]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: 24 * at.value }] }));
  return <View style={[k.track, light && k.trackLight, on && (light ? k.trackOnLight : k.trackOn)]}><Animated.View style={[k.knob, on ? !light && k.knobOn : light ? k.knobOffLight : k.knobOff, slide]} /></View>;
}
/** The whole row is the switch. */
export function Switch({ label, detail, value, onChange, kind = 'label', style, children }: {
  label: string; detail?: string; value: boolean; onChange(next: boolean): void; kind?: 'label' | 'action' | 'body'; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const soft = useSoft();
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={detail} accessibilityState={{ checked: value }} aria-checked={value}
    onPress={() => onChange(!value)} style={({ pressed }) => [k.toggle, style, pressed && s.pressed]}>
    {children}
    <View style={k.choiceText}>
      <T kind={kind}>{label}</T>
      {!!detail && <T kind="detail" style={soft}>{detail}</T>}
    </View>
    <Track on={value} />
  </Pressable>;
}
