import { useContext, useEffect, useRef, createContext, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { font, move, tone, type, z, type ToneId } from './tokens';

const Room = createContext<ToneId>('wait');
export const RoomProvider = Room.Provider;
export const useTone = () => tone[useContext(Room)];
/** Large text has its own order of the screen. */
export const useLarge = () => useTextScale().fontScale >= z.large;

/** The browser changes the room's tone smoothly; elsewhere it changes at once. */
export const melting = (still: boolean): ViewStyle => (Platform.OS === 'web' && !still ? { transitionProperty: 'background-color', transitionDuration: `${move.toneMs}ms` } as unknown as ViewStyle : {});

type TxtProps = TextProps & { size?: keyof typeof type; face?: keyof typeof font; soft?: boolean; color?: string; style?: StyleProp<TextStyle> };
export function Txt({ size = 'body', face = 'text', soft, color, style, ...rest }: TxtProps) {
  const { fontScale } = useTextScale(), ink = useTone(), [px, line, cap] = type[size], k = Math.min(fontScale, cap);
  return <Text allowFontScaling={false} {...rest} style={[{ fontFamily: font[face], fontSize: px * k, lineHeight: line * k, color: color ?? (soft ? ink.soft : ink.ink) }, style]} />;
}

type ButtonProps = { label: string; note?: string; onPress: () => void; kind?: 'main' | 'quiet'; accessibilityLabel?: string; testID?: string; style?: StyleProp<ViewStyle> };
/** The one large button: the action, and a smaller line that says exactly what it will do. */
export function BigButton({ label, note, onPress, kind = 'main', accessibilityLabel, testID, style }: ButtonProps) {
  const ink = useTone(), main = kind === 'main';
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (note ? `${label}, ${note}` : label)} onPress={onPress}
      style={({ pressed }) => [s.big, { backgroundColor: main ? ink.log : ink.quiet }, style, pressed && s.pressed]}>
      <Txt size={main ? 'button' : 'side'} face={main ? 'bold' : 'strong'} color={main ? ink.onLog : ink.ink}>{label}</Txt>
      {note ? <Txt size="sub" style={s.centre} color={main ? ink.onLog : ink.ink}>{note}</Txt> : null}
    </Pressable>
  );
}
export function Pill({ label, onPress, on, testID, hint, style }: { label: string; onPress: () => void; /** Makes it a switch. */ on?: boolean; testID?: string; hint?: string; style?: StyleProp<ViewStyle> }) {
  const ink = useTone();
  return (
    <Pressable testID={testID} accessibilityRole={on === undefined ? 'button' : 'switch'} accessibilityLabel={on === undefined ? label : label.replace(/ (on|off)$/, '')} accessibilityHint={hint}
      {...(on === undefined ? {} : { accessibilityState: { checked: on }, 'aria-checked': on })} onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: on ? ink.ink : ink.quiet }, style, pressed && s.pressed]}>
      <Txt size="pill" face="strong" color={on ? ink.room : ink.ink}>{label}</Txt>
    </Pressable>
  );
}
/** One setting with what it does, and a switch. The whole row takes the tap. */
export function SwitchRow({ label, note, on, onPress, testID }: { label: string; note: string; on: boolean; onPress: () => void; testID?: string }) {
  const ink = useTone();
  return (
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={label} accessibilityHint={note} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={({ pressed }) => [s.switchRow, pressed && s.pressed]}>
      <View style={s.fill}><Txt size="name" face="strong">{label}</Txt><Txt size="note" soft>{note}</Txt></View>
      <View style={[s.track, { backgroundColor: on ? ink.log : ink.soft }]}><View style={[s.knob, { backgroundColor: ink.onLog }, on && s.knobOn]} /></View>
    </Pressable>
  );
}
export function Stepper({ label, value, onLess, onMore, testID }: { label: string; value: string; onLess: () => void; onMore: () => void; testID: string }) {
  const ink = useTone(), knob = (sign: string, words: string, act: () => void, id: string) => (
    <Pressable testID={`${testID}-${id}`} accessibilityRole="button" accessibilityLabel={words} onPress={act} style={({ pressed }) => [s.stepper, { backgroundColor: ink.quiet }, pressed && s.pressed]}>
      <Txt size="number" face="text">{sign}</Txt>
    </Pressable>
  );
  return (
    <View style={s.stepperRow}>
      {knob('−', `Less: ${label}`, onLess, 'less')}
      <View style={s.stepperValue} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${label}: ${value}`}><Txt testID={`${testID}-value`} size="number" face="bold" style={s.centre}>{value}</Txt><Txt size="note" soft style={s.centre}>{label}</Txt></View>
      {knob('+', `More: ${label}`, onMore, 'more')}
    </View>
  );
}
/** New words rise a little into place, then hold still. */
export function Arrive({ id, still, children, style }: { id: string; still: boolean; /** Words only: touches pass through to the screen beneath. */ children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const at = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (still) { at.setValue(1); return undefined; }
    at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: move.cueMs, useNativeDriver: Platform.OS !== 'web' }); run.start();
    return () => run.stop();
  }, [id, still, at]);
  return <Animated.View pointerEvents="none" style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [z.rise, 0] }) }] }]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pressed: { opacity: z.pressed }, centre: { textAlign: 'center' },
  big: { minHeight: z.bar, borderRadius: z.barRadius, alignItems: 'center', justifyContent: 'center', paddingHorizontal: z.gapBig, paddingVertical: z.gap },
  pill: { minHeight: z.target, borderRadius: z.pill, paddingHorizontal: z.pillPad, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: z.gapBig, minHeight: z.row, paddingVertical: z.gap },
  track: { width: z.switchWide, height: z.switchHigh, borderRadius: z.switchHigh, padding: z.knobGap }, knob: { width: z.knob, height: z.knob, borderRadius: z.knob }, knobOn: { alignSelf: 'flex-end' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: z.gap }, stepper: { width: z.stepper, height: z.stepper, borderRadius: z.stepper, alignItems: 'center', justifyContent: 'center' }, stepperValue: { flex: 1 },
});
