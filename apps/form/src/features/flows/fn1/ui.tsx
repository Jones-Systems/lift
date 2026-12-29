// The few parts every screen of this flow is made of.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { c, icon, ms, riseBy, s, type as sizes, type TypeRole } from './tokens';

/** The preview's own text size on web, where the browser does not pass one on. 1 on a device: the system scales there. */
export const TextSize = createContext(1);
export const useRoomy = () => useContext(TextSize) > 1.3;

export function T({ kind = 'body', color = c.ink, style, ...rest }: TextProps & { kind?: TypeRole; color?: string; style?: StyleProp<TextStyle> }) {
  const { size, line, face, most } = sizes[kind], by = Math.min(useContext(TextSize), most);
  return <Text maxFontSizeMultiplier={most} {...rest} style={[{ fontSize: size * by, lineHeight: line * by, fontFamily: face, color }, style]} />;
}
export const Glyph = ({ name, color = c.ink, small = false }: { name: IconName; color?: string; small?: boolean }) => <Icon name={name} size={small ? icon.small : icon.size} color={color} />;

export function Button({ label, onPress, tone = 'green', testID }: { label: string; onPress: () => void; tone?: 'green' | 'light' | 'quiet'; testID?: string }) {
  const look = { green: [null, s.buttonPressed], light: [s.light, s.lightPressed], quiet: [s.quiet, s.quietPressed] }[tone];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} testID={testID} style={({ pressed }) => [s.button, look[0], pressed && look[1]]}>
      <T kind="name" color={tone === 'green' ? c.white : c.ink} style={s.centre}>{label}</T>
    </Pressable>
  );
}

/** Words that can be tapped, in a full-height target. */
export function TextButton({ label, onPress, color = c.green, before, underline = false, end = false, spoken, testID }: { label: string; onPress: () => void; color?: string; before?: IconName; underline?: boolean; end?: boolean; spoken?: string; testID?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={testID} style={[s.textButton, end && s.textButtonEnd]}>
      {before ? <Glyph name={before} color={color} small={before === 'undo-2'} /> : null}
      <T kind="name" color={color} style={[s.shrink, underline && s.under]}>{label}</T>
    </Pressable>
  );
}

export function Stepper({ value, unit, name, onStep, by = 1, onPaper = false, testID }: { value: number | null; unit: string; name: string; onStep: (by: number) => void; by?: number; onPaper?: boolean; testID: string }) {
  if (value === null) return <View style={[s.stepper, s.value]}><T kind="body" color={c.soft}>Bodyweight</T></View>;
  const round = (sign: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${sign > 0 ? 'More' : 'Less'} ${name}`} onPress={() => onStep(sign * by)} testID={`${testID}-${sign > 0 ? 'more' : 'less'}`} hitSlop={4} style={({ pressed }) => [s.round, onPaper && s.roundOnPaper, pressed && s.roundPressed]}>
      <Glyph name={sign > 0 ? 'plus' : 'minus'} />
    </Pressable>
  );
  return (
    <View style={s.stepper}>
      {round(-1)}
      <View style={s.value} accessible accessibilityLabel={`${value} ${unit}`} accessibilityLiveRegion="polite"><T kind="heading" style={s.tabular} testID={testID}>{value}</T><T kind="small" color={c.soft}>{unit}</T></View>
      {round(1)}
    </View>
  );
}

export function Chip({ label, on, onPress, spoken, testID }: { label: string; on: boolean; onPress: () => void; spoken?: string; testID?: string }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} accessibilityLabel={spoken ?? label} onPress={onPress} testID={testID} style={({ pressed }) => [s.chip, on ? s.chipOn : pressed && s.chipPressed]}>
      <T kind="body" color={on ? c.white : c.ink}>{label}</T>
    </Pressable>
  );
}

/** What just changed, with its Undo beside it. */
export function Fixed({ text, onUndo, testID }: { text: string; onUndo: () => void; testID?: string }) {
  return (
    <View style={[s.row, s.shrink]} accessibilityLiveRegion="polite">
      <T kind="small" color={c.soft} style={s.shrink}>{text}</T>
      <TextButton label="Undo" before="undo-2" spoken={`Undo. ${text}`} onPress={onUndo} testID={testID} />
    </View>
  );
}

/** The part of a full screen that fills the height, and scrolls once larger text needs more than there is. */
export const Body = ({ children }: { children: ReactNode }) => <ScrollView style={s.body} contentContainerStyle={s.bodyIn} showsVerticalScrollIndicator={false}>{children}</ScrollView>;

/** Comes in with a short rise, once. With reduced motion it is simply there. */
export function Rise({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReduceMotion(), [at] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => { if (still) at.setValue(1); else Animated.timing(at, { toValue: 1, duration: ms.rise, useNativeDriver: false }).start(); }, [at, still]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [riseBy, 0] }) }] }]}>{children}</Animated.View>;
}
