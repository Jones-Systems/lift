// The few pieces every step of this flow is made of.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { quietFocus, s, size, tones, type, type Tone, type TypeId } from './to3tokens';

export const Look = createContext<{ tone: Tone; still: boolean }>({ tone: tones.paper, still: false });
export const useLook = () => useContext(Look);
/** Text large enough that rows become columns and the buttons move up. */
export const useBig = () => useTextScale().fontScale >= size.big;
export function useType(id: TypeId): TextStyle {
  const scale = Math.min(size.scaleCap, useTextScale().fontScale), k = id === 'title' || id === 'number' ? Math.min(size.titleCap, scale) : scale, base = type[id];
  return { ...base, fontSize: base.fontSize * k, lineHeight: base.lineHeight * k };
}

type TProps = { as?: TypeId; soft?: boolean; color?: string; heading?: boolean; style?: StyleProp<TextStyle>; testID?: string; live?: boolean; children: ReactNode };
export function T({ as = 'body', soft, color, heading, style, testID, live, children }: TProps) {
  const { tone } = useLook(), font = useType(as);
  return <Text testID={testID} allowFontScaling={false} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} style={[font, { color: color ?? (soft ? tone.soft : tone.ink) }, style]}>{children}</Text>;
}

type ButtonProps = { label: string; onPress: () => void; testID?: string; hint?: string; style?: StyleProp<ViewStyle> };
export function Main({ label, onPress, testID, hint, style }: ButtonProps) {
  const { tone } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [s.main, { backgroundColor: tone.main }, style, pressed && s.pressed]}><T as="strong" color={tone.onMain} style={s.center}>{label}</T></Pressable>;
}
export function Second({ label, onPress, testID, hint, style }: ButtonProps) {
  const { tone } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [s.second, { borderColor: tone.line }, style, pressed && { backgroundColor: tone.press }]}><T as="strong" style={s.center}>{label}</T></Pressable>;
}
export function Pill({ label, onPress, testID }: ButtonProps) {
  const { tone } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.pill, { backgroundColor: pressed ? tone.press : tone.faint }]}><T as="strong">{label}</T></Pressable>;
}
export function LinkText({ label, onPress, testID, icon, style }: ButtonProps & { icon?: IconName }) {
  const { tone } = useLook();
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.link, icon && s.back, style, pressed && s.pressed]}>{icon ? <Icon name={icon} color={tone.link} /> : null}<T as="smallStrong" color={tone.link} style={icon ? undefined : s.linkText}>{label}</T></Pressable>;
}
/** What just changed, where it changed, with Undo beside it. Its height is kept while there is nothing to say. */
export function Note({ text, onUndo }: { text: string; onUndo?: () => void }) {
  return (
    <View style={[s.between, s.note]}>
      <T as="small" soft live style={s.shrink} testID="to3-note">{text}</T>
      {onUndo ? <LinkText testID="to3-undo" label="Undo" onPress={onUndo} style={s.undo} /> : null}
    </View>
  );
}

/** New words arrive quickly from just below, once, and a keyboard or screen reader carries on from them. With reduced motion they are simply there. */
export function Arrive({ on, children }: { on: string; children: ReactNode }) {
  const { still } = useLook(), at = useRef(new Animated.Value(1)).current, first = useRef(true), box = useRef<View | null>(null);
  useEffect(() => {
    if (!first.current && Platform.OS === 'web') (box.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    if (first.current || still) { first.current = false; at.setValue(1); return; }
    at.setValue(0); Animated.timing(at, { toValue: 1, duration: size.enterMs, useNativeDriver: false }).start();
  }, [on, still, at]);
  return <Animated.View ref={box} {...(Platform.OS === 'web' ? { tabIndex: -1 as const } : {})} style={{ ...quietFocus, opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [size.enter, 0] }) }] }}>{children}</Animated.View>;
}
