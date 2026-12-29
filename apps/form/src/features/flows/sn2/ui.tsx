// The few parts every screen of this flow is made of: text, buttons, choices and the minute blocks.
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { c, size, type as kinds, type Kind } from './look';
import { KITS, type Kit } from './model';

const NATIVE = Platform.OS !== 'web';

export function T({ kind = 'body', color = c.ink, style, children, ...rest }: TextProps & { kind?: Kind; color?: string; children: ReactNode }) {
  const { fontScale } = useTextScale(), { cap, ...base } = kinds[kind], k = Math.min(fontScale, cap);
  return <Text allowFontScaling={false} {...rest} style={[base as TextStyle, { color, fontSize: base.fontSize * k, lineHeight: base.lineHeight * k }, style]}>{children}</Text>;
}
/** Words that are too long for one row at this text size go under each other. */
export const useRoomy = () => useTextScale().fontScale < 1.4;

export function Button({ label, onPress, look = 'solid', grow, disabled, testID, hint }: { label: string; onPress: () => void; look?: 'solid' | 'light' | 'outline' | 'outlineDeep' | 'text' | 'textDeep'; grow?: boolean; disabled?: boolean; testID?: string; hint?: string }) {
  const color = look === 'solid' ? c.onDeep : look === 'light' ? c.ink : look === 'outlineDeep' || look === 'textDeep' ? c.onDeep : c.green;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, s[look], grow && s.grow, disabled && s.off, pressed && s.pressed]}>
      <T kind="button" color={disabled ? c.soft : color} style={s.center}>{label}</T>
    </Pressable>
  );
}

/** One of several things that are on or off. The tick says it as well as the colour. */
export function Choice({ label, on, onPress, deep, even, testID, role = 'checkbox' }: { label: string; on: boolean; onPress: () => void; deep?: boolean; even?: boolean; testID?: string; role?: 'checkbox' | 'button' }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={role === 'checkbox' ? { checked: on } : undefined} onPress={onPress}
      style={({ pressed }) => [s.choice, even && s.even, deep ? s.choiceDeep : s.choicePaper, on && (deep ? s.onDeep : s.onPaper), pressed && s.pressed]}>
      {on ? <Tick color={deep ? c.ink : c.onDeep} /> : null}
      <T kind="small" color={on ? (deep ? c.ink : c.onDeep) : deep ? c.onDeep : c.ink}>{label}</T>
    </Pressable>
  );
}
/** What is within reach. The three keep their places and sizes, so nothing below them moves when one is tapped. */
export function KitRow({ kit, onToggle, deep, testID }: { kit: readonly Kit[]; onToggle: (kit: Kit) => void; deep?: boolean; testID: string }) {
  const roomy = useRoomy();
  return <View style={[s.kits, !roomy && s.wrap]}>{KITS.map((k) => <Choice key={k.id} even={roomy} deep={deep} label={k.name} on={kit.includes(k.id)} testID={`${testID}-${k.id}`} onPress={() => onToggle(k.id)} />)}</View>;
}
export function Tick({ color }: { color: string }) {
  return <View style={s.tickBox}><View style={[s.tick, { borderColor: color }]} /></View>;
}

/** Less and more, with the number between them. */
export function Length({ value, onLess, onMore, least, most, deep, testID }: { value: number; onLess: () => void; onMore: () => void; least: number; most: number; deep?: boolean; testID: string }) {
  const ink = deep ? c.onDeep : c.ink;
  const end = (sign: '−' | '+', off: boolean, press: () => void, name: string) => (
    <Pressable testID={`${testID}-${name}`} accessibilityRole="button" accessibilityLabel={`One minute ${name}`} accessibilityState={{ disabled: off }} disabled={off} onPress={press}
      style={({ pressed }) => [s.step, { borderColor: deep ? c.deepLine : c.mistDeep }, off && s.faint, pressed && s.pressed]}><T kind="name" color={ink}>{sign}</T></Pressable>
  );
  return (
    <View style={s.length} accessibilityLabel={`${value} minutes`}>
      {end('−', value <= least, onLess, 'less')}
      <T kind="strong" color={ink} testID={`${testID}-value`} style={s.lengthValue}>{value} min</T>
      {end('+', value >= most, onMore, 'more')}
    </View>
  );
}

/** A minute that has just been done fills once, from the bottom, and stays. */
function Unit({ on, delay, still, high, wide, fill, rest }: { on: boolean; delay: number | null; still: boolean; high: number; wide: number; fill: string; rest: string }) {
  const grow = useRef(new Animated.Value(on && (delay === null || still) ? 1 : 0)).current;
  useEffect(() => {
    if (still || !on) { grow.setValue(on ? 1 : 0); return; }
    const run = Animated.timing(grow, { toValue: 1, duration: 320, delay: delay ?? 0, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }); run.start(); return () => run.stop();
  }, [on, delay, still, grow]);
  return <View style={{ width: wide, height: high, borderRadius: Math.min(3, high / 3), backgroundColor: rest, overflow: 'hidden' }}><Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: fill, opacity: grow }]} /></View>;
}
/** One block for each minute, stacked upwards. `fresh` minutes fill one after the other. */
export function Minutes({ total, done, fresh = 0, still, high = size.unit, wide = size.unitWide, fill = c.green, rest = c.mistDeep, gap = size.gap }: { total: number; done: number; fresh?: number; still: boolean; high?: number; wide?: number; fill?: string; rest?: string; gap?: number }) {
  return (
    <View style={{ flexDirection: 'column-reverse', gap }} importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: total }, (_, i) => <Unit key={i} on={i < done} delay={i >= done - fresh ? 180 + (i - (done - fresh)) * 240 : null} still={still} high={high} wide={wide} fill={fill} rest={rest} />)}
    </View>
  );
}

/** New words settle in where they belong, once. */
export function Arrive({ still, style, children }: { still: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const at = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { if (still) return undefined; const run = Animated.timing(at, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }); run.start(); return () => run.stop(); }, [at, still]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  center: { textAlign: 'center' }, grow: { flex: 1 }, pressed: { opacity: 0.72 }, faint: { opacity: 0.35 },
  button: { minHeight: size.button, borderRadius: size.button / 2, paddingHorizontal: 22, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: c.ink }, light: { backgroundColor: c.onDeep }, outline: { borderWidth: 1.5, borderColor: c.green }, outlineDeep: { borderWidth: 1.5, borderColor: c.deepLine },
  text: { paddingHorizontal: 8, minHeight: size.target }, textDeep: { paddingHorizontal: 8, minHeight: size.target }, off: { backgroundColor: c.mist },
  choice: { minHeight: size.target, borderRadius: size.target / 2, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  kits: { flexDirection: 'row', gap: 8 }, wrap: { flexWrap: 'wrap' }, even: { flex: 1, paddingHorizontal: 2, justifyContent: 'center', gap: 4 },
  choicePaper: { backgroundColor: c.mist }, choiceDeep: { backgroundColor: c.deepRaise }, onPaper: { backgroundColor: c.green }, onDeep: { backgroundColor: c.onDeep },
  tickBox: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }, tick: { width: 6, height: 11, marginTop: -3, borderRightWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '42deg' }] },
  length: { flexDirection: 'row', alignItems: 'center', gap: 6 }, lengthValue: { minWidth: 56, textAlign: 'center' }, step: { width: size.target, height: size.target, borderRadius: size.target / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
