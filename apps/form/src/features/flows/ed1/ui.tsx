// The few controls this flow uses: words, a pill, a big button, a stepper and small line icons.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { font, size, type Colors } from './look';

export const Skin = createContext<{ c: Colors; scale: number; calm: boolean; compact: boolean }>(null as never);
export const useSkin = () => useContext(Skin);

/** Family, size, line height, and the most this role grows with larger text. */
const ROLE = {
  title: [font.title, 32, 36, 1.35], big: [font.strong, 24, 30, 1.6], name: [font.strong, 19, 24, 2.4], cue: [font.strong, 21, 27, 1.9], body: [font.text, 17, 23, 2.4],
  strong: [font.strong, 17, 22, 2.4], note: [font.text, 16, 22, 2.4], tag: [font.text, 16, 21, 1.4], count: [font.strong, 17, 22, 1.4], small: [font.text, 15, 19, 2.4],
} as const;
type Words = { role?: keyof typeof ROLE; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; heading?: boolean; live?: boolean; testID?: string };
export function Txt({ role = 'body', color, style, children, heading, live, ...rest }: Words) {
  const { c, scale, compact } = useSkin(), [family, points, line, most] = ROLE[role], k = Math.min(scale, most) * (role === 'title' && compact ? 0.86 : 1);
  return (
    <Text {...rest} allowFontScaling={false} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: family, fontSize: points * k, lineHeight: line * k, color: color ?? c.ink }, style]}>{children}</Text>
  );
}

const ICON = {
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', swap: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',
  minus: 'M6 12h12', plus: 'M6 12h12M12 6v12', check: 'M5 12.5l4.5 4.5L19 7.5', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  again: 'M8 5.5v13l10.5-6.5z', list: 'M4 7h16M4 12h16M4 17h10',
} as const;
export type GlyphName = keyof typeof ICON;
export function Glyph({ name, color, points = 22 }: { name: GlyphName; color?: string; points?: number }) {
  const { c } = useSkin();
  return (
    <Svg width={points} height={points} viewBox="0 0 24 24" fill="none" stroke={color ?? c.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICON[name]} />
    </Svg>
  );
}

type Press = { onPress: () => void; label: string; testID: string; disabled?: boolean };
/** A quiet round-ended control. */
export function Pill({ onPress, label, testID, disabled, icon, words = label, solid }: Press & { icon?: GlyphName; words?: string; solid?: boolean }) {
  const { c } = useSkin(), ink = solid ? c.fillInk : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: solid ? c.fill : c.quiet }, pressed && s.pressed, disabled && s.off]}>
      {icon ? <Glyph name={icon} points={20} color={ink} /> : null}
      <Txt role="strong" color={ink} style={s.shrink}>{words}</Txt>
    </Pressable>
  );
}
/** Words that act, underlined, with a full-size target. */
export function Link({ onPress, label, testID, words = label, icon }: Press & { words?: string; icon?: GlyphName }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed]}>
      {icon ? <Glyph name={icon} points={19} /> : null}
      <Txt role="strong" style={[s.shrink, s.under]}>{words}</Txt>
    </Pressable>
  );
}
export function Round({ onPress, label, testID, disabled, icon, tone }: Press & { icon: GlyphName; tone?: 'fill' | 'bare' }) {
  const { c } = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, tone !== 'bare' && { backgroundColor: tone === 'fill' ? c.fill : c.quiet }, pressed && s.pressed, disabled && s.off]}>
      <Glyph name={icon} color={tone === 'fill' ? c.fillInk : c.ink} />
    </Pressable>
  );
}
export function Main({ onPress, label, testID, sub, strong = true, style }: Press & { sub?: string; strong?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, compact } = useSkin(), ink = strong ? c.mainInk : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={sub ? `${label}. ${sub}` : label} onPress={onPress}
      style={({ pressed }) => [s.main, { minHeight: compact ? 54 : 60, backgroundColor: strong ? c.main : c.quiet }, pressed && s.pressed, style]}>
      <Txt role="name" color={ink} style={s.center}>{label}</Txt>
      {sub ? <Txt role="small" color={ink} style={s.center}>{sub}</Txt> : null}
    </Pressable>
  );
}
/** Fades new controls in once. With reduced motion they are simply there. */
export function Arrive({ children }: { children: ReactNode }) {
  const { calm } = useSkin(), k = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) k.setValue(1); else Animated.timing(k, { toValue: 1, duration: 200, useNativeDriver: false }).start(); }, [calm, k]);
  return (
    <Animated.View pointerEvents="box-none" style={{ opacity: k, transform: [{ translateY: k.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>{children}</Animated.View>
  );
}
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View pointerEvents="box-none" style={[s.row, style]}>{children}</View>;

const s = StyleSheet.create({
  pill: { minHeight: size.target, borderRadius: size.target / 2, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: { minHeight: size.target, minWidth: size.target, flexDirection: 'row', alignItems: 'center', gap: 6 },
  round: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' },
  main: { borderRadius: 30, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: size.gap },
  pressed: { opacity: 0.65 }, off: { opacity: 0.35 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, under: { textDecorationLine: 'underline' },
});
