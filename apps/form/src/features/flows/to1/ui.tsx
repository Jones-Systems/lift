// The small set of parts this flow is built from: text that scales, two buttons, a stepper and a box that eases its height.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import { useTextScale } from '../../../variants/a/theme';
import { big, c, cap, d, font, ms, type } from './tokens';

export type Room = { width: number; height: number; top: number; bottom: number; tall: boolean };
export const RoomContext = createContext<Room>({ width: d.width, height: d.height, top: d.topTall, bottom: d.bottomTall, tall: true });
export const useRoom = (): Room => useContext(RoomContext);
export const CalmContext = createContext(false);
export const useCalm = (): boolean => useContext(CalmContext);
export const useBig = (): boolean => useTextScale().fontScale >= big;

type Role = keyof typeof type;
const FACE: Record<Role, string> = { title: font.title, titleSmall: font.title, lead: font.text, name: font.strong, body: font.text, small: font.text, stop: font.strong, button: font.strong, action: font.strong, value: font.bold, credit: font.text };
export function Txt({ role = 'body', color = c.ink, strong, center, style, children, ...rest }: { role?: Role; color?: string; strong?: boolean; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; testID?: string; accessibilityRole?: 'header'; accessibilityLiveRegion?: 'polite'; numberOfLines?: number }) {
  const { fontScale } = useTextScale(), narrow = useRoom().width < d.narrow, [size, line] = type[role === 'title' && narrow ? 'titleSmall' : role], k = Math.min(fontScale, (cap as Partial<Record<Role, number>>)[role] ?? fontScale);
  return <Text {...rest} allowFontScaling={false} style={[{ fontFamily: strong ? font.strong : FACE[role], fontSize: size * k, lineHeight: line * k, color }, center && s.center, style]}>{children}</Text>;
}

export function Button({ label, onPress, kind = 'main', testID, hint, end, style }: { /** Lines the words up with the right edge. */ end?: boolean; label: string; onPress: () => void; kind?: 'main' | 'onDeep' | 'plain' | 'plainDeep' | 'soft'; testID?: string; hint?: string; style?: StyleProp<ViewStyle> }) {
  const look = { main: [c.green, c.onGreen], onDeep: [c.paper, c.ink], plain: [undefined, c.green], plainDeep: [undefined, c.onDeep], soft: [c.quiet, c.ink] }[kind] as [string | undefined, string], full = kind === 'main' || kind === 'onDeep';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [full ? s.full : s.plain, !!look[0] && { backgroundColor: look[0] }, kind === 'soft' && s.soft, end && s.end, pressed && s.pressed, style]}>
      <Txt role={full ? 'button' : 'action'} color={look[1]} center>{label}</Txt>
    </Pressable>
  );
}

function Sign({ plus, color }: { plus: boolean; color: string }) {
  return <View style={s.sign}><View style={[s.bar, { backgroundColor: color }]} />{plus ? <View style={[s.bar, s.up, { backgroundColor: color }]} /> : null}</View>;
}
/** Minus, a value, plus. The two targets never move, whatever the value reads. */
export function Stepper({ value, label, less, more, onChange, deep, testID, canLess = true, canMore = true, style }: { value: string; label: string; less: string; more: string; onChange: (by: 1 | -1) => void; deep?: boolean; testID: string; canLess?: boolean; canMore?: boolean; style?: StyleProp<ViewStyle> }) {
  const ink = deep ? c.onDeep : c.ink, key = (by: 1 | -1, name: string, on: boolean) => (
    <Pressable testID={`${testID}-${by > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled: !on }} disabled={!on} onPress={() => onChange(by)} style={({ pressed }) => [s.step, { backgroundColor: deep ? c.deepControl : c.quiet }, !on && s.off, pressed && s.pressed]}><Sign plus={by > 0} color={ink} /></Pressable>
  );
  return (
    <View style={[s.stepper, style]}>
      {key(-1, less, canLess)}
      <View accessible accessibilityLabel={`${label}: ${value}`} accessibilityLiveRegion="polite" style={s.value}><Txt role="value" color={ink} center numberOfLines={1}>{value}</Txt><Txt role="small" color={deep ? c.onDeepSoft : c.soft} center numberOfLines={1}>{label}</Txt></View>
      {key(1, more, canMore)}
    </View>
  );
}

export function useSlide(to: number, duration: number = ms.move): Animated.Value {
  const calm = useCalm(), value = useRef(new Animated.Value(to)).current, last = useRef(to);
  useEffect(() => {
    if (last.current === to) return undefined; last.current = to;
    if (calm) { value.setValue(to); return undefined; }
    const run = Animated.timing(value, { toValue: to, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [to, calm, duration, value]);
  return value;
}

/** Eases to the height of whatever is in it, so rows below slide to their new place instead of jumping. */
export function Grow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm(), [high, setHigh] = useState<number | null>(null);
  if (calm || Platform.OS !== 'web') return <View style={style}>{children}</View>;
  return <GrowTo high={high} style={style}><View onLayout={(e) => setHigh(e.nativeEvent.layout.height)} style={high === null ? null : s.inner}>{children}</View></GrowTo>;
}
function GrowTo({ high, children, style }: { high: number | null; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const value = useRef(new Animated.Value(0)).current, seen = useRef(false);
  useEffect(() => {
    if (high === null) return undefined;
    if (!seen.current) { seen.current = true; value.setValue(high); return undefined; }
    const run = Animated.timing(value, { toValue: high, duration: ms.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [high, value]);
  return <Animated.View style={[style, high === null ? null : [s.clip, { height: seen.current ? value : high }]]}>{children}</Animated.View>;
}

/** Comes in once, quickly, and is then still. */
export function Enter({ children, style, rise = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; rise?: number }) {
  const calm = useCalm(), value = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { value.setValue(1); return undefined; } const run = Animated.timing(value, { toValue: 1, duration: ms.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, value]);
  return <Animated.View style={[style, { opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] }]}>{children}</Animated.View>;
}

/** Every screen that shows the figure shows this. */
export function Credit({ deep }: { deep?: boolean }) {
  return <Txt role="credit" color={deep ? c.onDeepSoft : c.faint} style={s.credit}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</Txt>;
}

const s = StyleSheet.create({
  center: { textAlign: 'center' }, clip: { overflow: 'hidden' }, inner: { position: 'absolute', left: 0, right: 0, top: 0 },
  full: { minHeight: d.button, borderRadius: d.radius, alignItems: 'center', justifyContent: 'center', paddingHorizontal: d.x24, paddingVertical: d.x12 },
  plain: { minHeight: d.target, minWidth: d.target, alignItems: 'center', justifyContent: 'center', paddingVertical: d.x8 },
  end: { alignItems: 'flex-end' }, soft: { borderRadius: d.x24, paddingHorizontal: d.x20 },
  pressed: { opacity: d.press }, off: { opacity: d.dim },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: d.bandGap }, value: { flex: 1, minWidth: d.value, alignItems: 'center' },
  step: { width: d.stepper, height: d.stepper, borderRadius: d.radius, alignItems: 'center', justifyContent: 'center' },
  sign: { width: d.x16, height: d.x16, alignItems: 'center', justifyContent: 'center' }, bar: { position: 'absolute', width: d.x16, height: d.bandGap }, up: { transform: [{ rotate: '90deg' }] },
  credit: { paddingTop: d.x16 },
});
