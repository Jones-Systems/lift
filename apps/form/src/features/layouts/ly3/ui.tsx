// The few pieces the ten layouts are made of: one voice for text, buttons and choices on any background, and the room that
// gives each layout its state, its safe edges and its size. Every colour of these layouts is in TONES.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { CARE, type Action, type State, type StateName } from './model';

export const TONES = {
  paper: { bg: '#fcfbf7', ink: '#193d38', soft: '#48635e', fill: '#e4ecee', press: '#d3dfe1', line: '#193d3826', main: '#0b6957', onMain: '#fcfbf7', link: '#0b6957', lip: '#07493d' },
  mist: { bg: '#e4ecee', ink: '#193d38', soft: '#43605b', fill: '#fcfbf7', press: '#cfdcdf', line: '#193d3829', main: '#0b6957', onMain: '#fcfbf7', link: '#0b6957', lip: '#07493d' },
  /** The one calm full-screen tone, for a side or a person that is chosen or working. */
  sage: { bg: '#cfe1da', ink: '#193d38', soft: '#365a52', fill: '#fcfbf7', press: '#bcd3ca', line: '#193d3829', main: '#0b6957', onMain: '#fcfbf7', link: '#0b5a4a', lip: '#07493d' },
} as const;
export type ToneId = keyof typeof TONES;
export type Tone = { [K in keyof (typeof TONES)['paper']]: string };
export const ToneContext = createContext<Tone>(TONES.paper);
export const Tint = ({ tone, children }: { tone: ToneId | Tone; children: ReactNode }) => <ToneContext.Provider value={typeof tone === 'string' ? TONES[tone] : tone}>{children}</ToneContext.Provider>;
export const useTone = () => useContext(ToneContext);

/** What every layout is given. */
export type RoomValue = { s: State; act: (a: Action) => void; from: StateName; still: boolean; w: number; h: number; top: number; bottom: number; short: boolean; big: boolean };
export const Room = createContext<RoomValue | null>(null);
export const useRoom = (): RoomValue => { const r = useContext(Room); if (!r) throw new Error('A layout needs its room'); return r; };

const TYPE = {
  hero: ['Bricolage700', 104, 104, 1.15], big: ['Bricolage700', 40, 43, 1.35], title: ['Bricolage700', 32, 36, 1.45], small: ['Bricolage700', 25, 30, 1.5],
  read: ['AtkinsonNext400', 23, 33, 1.7], strong: ['AtkinsonNext600', 18, 24, 2.35], body: ['AtkinsonNext400', 18, 25, 2.35], note: ['AtkinsonNext400', 16, 22, 2.35], label: ['AtkinsonNext600', 16, 21, 2.35],
} as const;
export type TypeId = keyof typeof TYPE;
export function useType(id: TypeId): TextStyle { const [fontFamily, size, line, most] = TYPE[id], k = Math.min(most, useTextScale().fontScale); return { fontFamily, fontSize: size * k, lineHeight: line * k, letterSpacing: id === 'hero' ? -3 : id === 'big' || id === 'title' ? -0.5 : 0 }; }

type TProps = { as?: TypeId; soft?: boolean; color?: string; heading?: boolean; center?: boolean; live?: boolean; lines?: number; style?: StyleProp<TextStyle>; testID?: string; onPress?: () => void; children: ReactNode };
export function T({ as = 'body', soft, color, heading, center, live, lines, style, testID, onPress, children }: TProps) {
  const tone = useTone(), font = useType(as);
  return <Text testID={testID} allowFontScaling={false} numberOfLines={lines} onPress={onPress} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} style={[font, { color: color ?? (soft ? tone.soft : tone.ink) }, center && s.center, style]}>{children}</Text>;
}

type Press = { label: string; onPress: () => void; testID?: string; hint?: string; style?: StyleProp<ViewStyle>; icon?: IconName; disabled?: boolean };
/** The one next step. */
export function Main({ label, onPress, testID, hint, style, icon, disabled }: Press) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.main, s.lip, { backgroundColor: tone.main, borderBottomColor: tone.lip }, style, (pressed || disabled) && s.dim]}>{icon ? <Icon name={icon} size={20} color={tone.onMain} /> : null}<T as="strong" color={tone.onMain} center>{label}</T></Pressable>;
}
/** Another way on. */
export function Soft({ label, onPress, testID, hint, style, icon }: Press) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [s.main, s.soft, { backgroundColor: pressed ? tone.press : tone.fill }, style]}>{icon ? <Icon name={icon} size={20} color={tone.ink} /> : null}<T as="strong" center>{label}</T></Pressable>;
}
export function Link({ label, onPress, testID, hint, style, icon, end }: Press & { end?: boolean }) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} onPress={onPress} hitSlop={4} style={({ pressed }) => [s.link, end && s.linkEnd, style, pressed && s.dim]}>{icon ? <Icon name={icon} size={20} color={tone.link} /> : null}<T as="label" color={tone.link} style={icon ? undefined : s.under}>{label}</T></Pressable>;
}
/** One answer among a few. */
export function Choice({ label, chosen, onPress, testID, style, children }: { label: string; chosen?: boolean; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!chosen }} accessibilityLabel={children ? label : undefined} onPress={onPress} style={({ pressed }) => [s.choice, { backgroundColor: chosen ? tone.main : pressed ? tone.press : tone.fill }, style]}>{children ?? <T as="label" color={chosen ? tone.onMain : tone.ink} center>{label}</T>}</Pressable>;
}
export function Round({ icon, label, onPress, testID, style, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const tone = useTone();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.round, { backgroundColor: pressed ? tone.press : tone.fill }, disabled && s.off, style]}><Icon name={icon} size={24} color={tone.ink} /></Pressable>;
}
/** What just changed, where it changed, with Undo beside it. */
export function Undo({ at, style }: { at?: string | readonly string[]; style?: StyleProp<ViewStyle> }) {
  const { s: state, act } = useRoom(), u = state.undo; if (!u || (at && !(typeof at === 'string' ? [at] : at).includes(u.at))) return null;
  return <View style={[s.undo, style]}><T as="note" soft live style={s.shrink} testID="ly3-changed">{u.text}</T><Link testID="ly3-undo" label="Undo" onPress={() => act({ type: 'undo' })} /></View>;
}
/** When to see someone, opened in place. */
export function Care({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View testID="ly3-care" style={[s.care, style]}><T as="strong">{CARE.title}</T><T as="body">{CARE.now}</T><T as="body">{CARE.soon}</T><T as="note" soft>{CARE.limit}</T></View>;
}

/** New words arrive once from just below or beside. With reduced motion they are simply there. */
export function Arrive({ on, from = 'below', style, children }: { on: string | number; from?: 'below' | 'left' | 'right' | 'fade'; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { still } = useRoom(), at = useRef(new Animated.Value(1)).current, first = useRef(true);
  useEffect(() => {
    if (first.current || still) { first.current = false; at.setValue(1); return; }
    at.setValue(0); Animated.timing(at, { toValue: 1, duration: 240, useNativeDriver: false }).start();
  }, [on, still, at]);
  const range = from === 'fade' ? 0 : from === 'left' ? -26 : from === 'right' ? 26 : 10, move = at.interpolate({ inputRange: [0, 1], outputRange: [range, 0] });
  return <Animated.View style={[style, { opacity: at, transform: from === 'below' ? [{ translateY: move }] : [{ translateX: move }] }]}>{children}</Animated.View>;
}
/** A page that scrolls only when it has to. */
export function Page({ children, style, testID, fit }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string; /** Only as tall as its words, so a picture above gets the rest. */ fit?: boolean }) {
  return <ScrollView testID={testID} style={fit ? s.fit : s.fill} contentContainerStyle={[s.page, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>;
}
export const canCopy = Platform.OS === 'web';

export const s = StyleSheet.create({
  fill: { flex: 1 }, fit: { flexGrow: 0, flexShrink: 1 }, over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, center: { textAlign: 'center' }, right: { textAlign: 'right' }, shrink: { flexShrink: 1 }, under: { textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, col: { gap: 12 }, mid: { alignItems: 'center', justifyContent: 'center' }, spread: { justifyContent: 'space-between', alignItems: 'center' },
  /** Quiet ways on, side by side; at large text they take a second row. */
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  page: { flexGrow: 1 }, main: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }, lip: { minHeight: 60, borderRadius: 30, borderBottomWidth: 4 }, soft: { paddingHorizontal: 20 },
  link: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }, linkEnd: { justifyContent: 'flex-end' }, choice: { minHeight: 52, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 12, justifyContent: 'center', alignItems: 'center' },
  round: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, off: { opacity: 0.3 }, dim: { opacity: 0.6 },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }, care: { gap: 10 },
});
