// The few controls this flow is made of. Every target is at least 48 high and grows with the text.
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../shared/motionProvider';
import { Icon, type IconName } from '../../shared/icons';
import { useTextScale, useTypeStyle } from '../../../variants/a/theme';
import { color, fade, move, radius, size, space, stroke, titleCap, type } from './tokens';

type Role = keyof typeof type;
export type Tone = 'ink' | 'soft' | 'green' | 'accent' | 'onGreen' | 'onDeep' | 'onDeepSoft';

/** The gallery's text size. On a phone the system scales text itself, so this answers 1 there. */
export function useScale(): { scale: number; own: boolean; large: boolean } {
  const { fontScale } = useTextScale(), { noNativeScaling: own } = useTypeStyle('body');
  return { scale: own ? fontScale : 1, own, large: fontScale >= titleCap };
}
function sized(role: Role, scale: number): TextStyle {
  const by = role === 'title' ? Math.min(scale, titleCap) : scale, spec = type[role];
  return { ...spec, fontSize: spec.fontSize * by, lineHeight: spec.lineHeight * by };
}
export function T({ as = 'body', tone = 'ink', style, children, heading, lines, live }: { as?: Role; tone?: Tone; style?: StyleProp<TextStyle>; children: ReactNode; heading?: boolean; lines?: number; live?: boolean }) {
  const { scale, own } = useScale();
  return <Text accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} allowFontScaling={!own} style={[sized(as, scale), { color: color[tone] }, style]}>{children}</Text>;
}

export type Kind = 'main' | 'plain' | 'light' | 'outline' | 'deepOutline';
const FILL: Record<Kind, { back: string; down: string; edge: string; tone: Tone }> = {
  main: { back: color.green, down: color.greenDown, edge: color.green, tone: 'onGreen' },
  plain: { back: color.field, down: color.quietDown, edge: color.field, tone: 'ink' },
  light: { back: color.onDeep, down: color.quietDown, edge: color.onDeep, tone: 'ink' },
  outline: { back: color.none, down: color.quietDown, edge: color.edge, tone: 'ink' },
  deepOutline: { back: color.none, down: color.deepRaised, edge: color.deepEdge, tone: 'onDeep' },
};
export function Button({ label, icon, kind = 'main', off, hint, onPress, style, testID }: { label: string; icon?: IconName; kind?: Kind; off?: boolean; hint?: string; onPress: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const f = FILL[kind];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.button, { backgroundColor: pressed ? f.down : f.back, borderColor: pressed ? f.down : f.edge }, off && s.off, style]}>
      {icon ? <Icon name={icon} size={size.iconSmall} color={color[f.tone]} /> : null}
      <T as="label" tone={f.tone} style={s.middle}>{label}</T>
    </Pressable>
  );
}
/** A word you can tap. It carries no box, but its target is as large as a button's. */
export function Link({ label, icon, after, tone = 'green', onPress, testID, a11y, expanded, style }: { label: string; icon?: IconName; after?: IconName; tone?: Tone; onPress: () => void; testID?: string; a11y?: string; expanded?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed, style]}>
      {icon ? <View style={s.whole}><Icon name={icon} size={size.iconSmall} color={color[tone]} /></View> : null}
      <T as="smallStrong" tone={tone} style={s.shrink}>{label}</T>
      {after ? <Icon name={after} size={size.iconSmall} color={color.soft} /> : null}
    </Pressable>
  );
}
export function IconButton({ name, label, onPress, tone = 'ink', testID, expanded }: { name: IconName; label: string; onPress: () => void; tone?: Tone; testID?: string; expanded?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={expanded === undefined ? undefined : { expanded }} onPress={onPress} style={({ pressed }) => [s.iconButton, pressed && s.pressed]}>
      <Icon name={name} size={size.icon} color={color[tone]} />
    </Pressable>
  );
}
export function Choice({ label, note, chosen, onPress, testID }: { label: string; note?: string; chosen: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: chosen }} onPress={onPress} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
      <View style={[s.radio, chosen && s.radioOn]}>{chosen ? <View style={s.radioDot} /> : null}</View>
      <View style={s.grow}><T as={chosen ? 'strong' : 'body'}>{label}</T>{note ? <T as="small" tone="soft">{note}</T> : null}</View>
    </Pressable>
  );
}
export function Field({ style, inputRef, ...props }: TextInputProps & { inputRef?: Ref<TextInput> }) {
  const { scale, own } = useScale();
  return <TextInput ref={inputRef} placeholderTextColor={color.soft} allowFontScaling={!own} {...props} style={[sized('body', scale), s.field, Platform.OS === 'web' && ({ outlineColor: color.green } as object), style]} />;
}

/** New things arrive with one short rise, then stay still. With reduced motion they are simply there. */
export function Arrive({ children, style, from = move.rise }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const still = useReduceMotion(), at = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { if (still) at.setValue(1); else Animated.timing(at, { toValue: 1, duration: move.enterMs, useNativeDriver: Platform.OS !== 'web' }).start(); }, [at, still]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  button: { minHeight: size.button, borderRadius: radius.control, borderWidth: stroke.control, paddingHorizontal: space.m, paddingVertical: space.s, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  middle: { textAlign: 'center', flexShrink: 1 },
  off: { opacity: fade.off }, pressed: { opacity: fade.pressed }, grow: { flex: 1 }, shrink: { flexShrink: 1 }, whole: { flexShrink: 0 },
  link: { minHeight: size.target, minWidth: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s },
  iconButton: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: size.button, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.s },
  radio: { width: size.icon, height: size.icon, borderRadius: radius.round, borderWidth: stroke.control, borderColor: color.edge, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: color.green, borderWidth: stroke.chosen },
  radioDot: { width: size.dot, height: size.dot, borderRadius: radius.round, backgroundColor: color.green },
  field: { minHeight: size.field, borderRadius: radius.control, borderWidth: stroke.line, borderColor: color.edge, backgroundColor: color.field, color: color.ink, paddingHorizontal: space.m, paddingVertical: space.m },
});
