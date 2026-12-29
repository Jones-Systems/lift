// The parts all ten versions share: one look in three small shifts (standard, refined, clinical), and plain controls.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { useTextScale } from '../../../variants/a/theme';
import { clock } from './state';

/* ---------------- look ---------------- */
export type StyleName = 'standard' | 'refined' | 'clinical';
type Face = { font: string; size: number; line: number; cap: number; track?: number };
export type Role = 'title' | 'head' | 'lead' | 'body' | 'strong' | 'label' | 'num' | 'button';
export type Theme = { name: StyleName; paper: string; ink: string; soft: string; accent: string; down: string; tint: string; deep: string; white: string; line: string; gap: number; type: Record<Role, Face> };
const R = 'AtkinsonNext400', S = 'AtkinsonNext600', B = 'AtkinsonNext700';
const base: Record<Role, Face> = {
  title: { font: 'Bricolage700', size: 34, line: 39, cap: 1.45, track: -0.4 }, head: { font: B, size: 21, line: 27, cap: 1.7 }, lead: { font: R, size: 20, line: 28, cap: 1.9 }, body: { font: R, size: 17, line: 24, cap: 2.35 },
  strong: { font: S, size: 17, line: 24, cap: 2.35 }, label: { font: R, size: 16, line: 22, cap: 2.35 }, num: { font: 'Bricolage700', size: 56, line: 60, cap: 1.3, track: -1 }, button: { font: B, size: 18, line: 24, cap: 1.9 },
};
export const THEMES: Record<StyleName, Theme> = {
  standard: { name: 'standard', paper: '#fcfbf7', ink: '#193d38', soft: '#4b665f', accent: '#0b6957', down: '#084f42', tint: '#e4ecee', deep: '#d3dfe2', white: '#ffffff', line: '#d5e0dd', gap: 24, type: base },
  refined: { name: 'refined', paper: '#faf7f0', ink: '#25332f', soft: '#5a635c', accent: '#23514a', down: '#183b36', tint: '#efeae0', deep: '#e2dbcc', white: '#fffdf9', line: '#e2dbcc', gap: 28, type: {
    ...base, title: { font: 'SntSerif', size: 34, line: 41, cap: 1.45, track: -0.2 }, head: { font: 'SntSerif', size: 24, line: 31, cap: 1.7 }, lead: { font: R, size: 20, line: 30, cap: 1.9 }, body: { font: R, size: 18, line: 27, cap: 2.2 }, strong: { font: S, size: 18, line: 27, cap: 2.2 }, label: { font: R, size: 17, line: 24, cap: 2.2 }, num: { font: 'SntSerif', size: 54, line: 60, cap: 1.3 } } },
  clinical: { name: 'clinical', paper: '#f8fafc', ink: '#1d3245', soft: '#4c6174', accent: '#225f8c', down: '#184867', tint: '#e5edf3', deep: '#d0dde7', white: '#ffffff', line: '#d6e0e8', gap: 20, type: {
    ...base, title: { font: 'Bricolage700', size: 29, line: 34, cap: 1.5, track: -0.3 }, head: { font: B, size: 19, line: 25, cap: 1.8 }, body: { font: R, size: 16, line: 22, cap: 2.35 }, strong: { font: S, size: 16, line: 22, cap: 2.35 }, num: { font: 'Bricolage700', size: 50, line: 54, cap: 1.3, track: -1 } } },
};
type Env = { th: Theme; calm: boolean; announce: () => void };
const EnvContext = createContext<Env>({ th: THEMES.standard, calm: false, announce: () => undefined });
export const EnvProvider = EnvContext.Provider;
export const useTh = () => useContext(EnvContext).th;
export const useCalm = () => useContext(EnvContext).calm;
/** Large text: rows stack and pinned buttons join the page. */
export const useRoomy = () => useTextScale().fontScale >= 1.5;
export const useShort = () => useWindowDimensions().height < 740;

/** Colour and place changes ease on web, then stop. With Reduce Motion they simply change. */
export function useEase(props = 'background-color, color, transform, opacity, top, left, width', ms = 260): ViewStyle {
  const calm = useCalm();
  return (Platform.OS !== 'web' || calm ? {} : { transitionProperty: props, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }) as ViewStyle;
}
export function In({ children, style, k }: { children: ReactNode; style?: StyleProp<ViewStyle>; /** A new key plays it again. */ k?: string | number }) {
  const calm = useCalm(), [v] = useState(() => new Animated.Value(calm ? 1 : 0));
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } v.setValue(0); const run = Animated.timing(v, { toValue: 1, duration: 240, useNativeDriver: Platform.OS !== 'web' }); run.start(); return () => run.stop(); }, [calm, k, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>{children}</Animated.View>;
}

/** What opens in place. It brings itself into view, so nothing opens unseen below the edge. */
export function Opened({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const box = useRef<View>(null), calm = useCalm();
  useEffect(() => { const id = setTimeout(() => (box.current as unknown as { scrollIntoView?: (o: object) => void } | null)?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }), 60); return () => clearTimeout(id); }, [calm]);
  return <View ref={box}><In style={style}>{children}</In></View>;
}
const useFootPad = () => { const insets = useSafeAreaInsets(), short = useShort(), roomy = useRoomy(); return roomy ? 24 : short ? 10 : Math.max(14, insets.bottom - 8); };
/** The moment before the phone asks, and the moment after a no: one sheet at the foot of the page. */
export function Sheet({ children }: { children: ReactNode }) {
  const th = useTh(), pad = useFootPad();
  return <In style={[s.sheet, { backgroundColor: th.white, paddingBottom: pad, marginBottom: -pad, boxShadow: `0 -1px 0 ${th.line}, 0 -10px 30px rgba(25, 45, 50, 0.07)` } as ViewStyle]}>{children}</In>;
}

/* ---------------- words ---------------- */
export type Tone = 'ink' | 'soft' | 'accent' | 'white';
export function useFace(role: Role): TextStyle {
  const { fontScale } = useTextScale(), f = useTh().type[role], by = Math.min(fontScale, f.cap);
  return { fontFamily: f.font, fontSize: f.size * by, lineHeight: f.line * by, letterSpacing: f.track ?? 0 };
}
export function T({ as = 'body', tone = 'ink', style, ...rest }: TextProps & { as?: Role; tone?: Tone }) {
  const th = useTh(), face = useFace(as);
  return <Text allowFontScaling={false} {...(as === 'title' ? { accessibilityRole: 'header' as const } : {})} {...rest} style={[face, { color: th[tone] }, style]} />;
}

/* ---------------- controls ---------------- */
type Press = { label: string; spoken?: string; onPress: () => void; id?: string; style?: StyleProp<ViewStyle> };
export function Btn({ label, spoken, onPress, id, style, quiet = false }: Press & { quiet?: boolean }) {
  const th = useTh();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={id}
      style={({ pressed }) => [s.btn, { backgroundColor: quiet ? (pressed ? th.deep : th.tint) : pressed ? th.down : th.accent }, style]}>
      <T as="button" tone={quiet ? 'accent' : 'white'} style={s.center}>{label}</T>
    </Pressable>
  );
}
export function Act({ label, spoken, onPress, id, style, icon, tone = 'accent' }: Press & { icon?: IconName; tone?: Tone }) {
  const th = useTh();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={id} hitSlop={4} style={({ pressed }) => [s.act, pressed && s.dim, style]}>
      {icon ? <Icon name={icon} size={20} color={th[tone]} /> : null}<T as="strong" tone={tone} style={s.shrink}>{label}</T>
    </Pressable>
  );
}
export function Chip({ label, spoken, on, onPress, id, sub, style }: Press & { on: boolean; sub?: string }) {
  const th = useTh(), ease = useEase();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={spoken ?? (sub ? `${label}, ${sub}` : label)} onPress={onPress} testID={id}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? th.accent : th.white, borderColor: on ? th.accent : th.deep }, ease, pressed && !on && { backgroundColor: th.tint }, style]}>
      <T as="strong" tone={on ? 'white' : 'ink'}>{label}</T>{sub ? <T as="label" tone={on ? 'white' : 'soft'}>{sub}</T> : null}
    </Pressable>
  );
}
export function Switch({ label, sub, on, onPress, id, icon }: { icon?: IconName; label: string; sub?: string; on: boolean; onPress: () => void; id?: string }) {
  const th = useTh(), ease = useEase();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={sub ? `${label}. ${sub}` : label} onPress={onPress} testID={id} style={({ pressed }) => [s.switchRow, pressed && s.dim]}>
      {icon ? <Icon name={icon} size={22} color={th.soft} /> : null}<View style={s.flex}><T as="strong">{label}</T>{sub ? <T as="label" tone="soft">{sub}</T> : null}</View>
      <View style={[s.track, { backgroundColor: on ? th.accent : th.white, borderColor: on ? th.accent : th.soft }, ease]}><View style={[s.knob, { backgroundColor: on ? th.white : th.soft, transform: [{ translateX: on ? 20 : 0 }] }, ease]} /></View>
    </Pressable>
  );
}
export function RoundBtn({ icon, label, onPress, id, off = false }: { icon: IconName; label: string; onPress: () => void; id?: string; off?: boolean }) {
  const th = useTh();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={onPress} testID={id}
      style={({ pressed }) => [s.round, { backgroundColor: pressed ? th.deep : th.white, borderColor: th.deep }, off && s.off]}><Icon name={icon} size={22} color={th.accent} /></Pressable>
  );
}
/** A time with minus and plus, kept between two ends. */
export function TimeStep({ value, onChange, step = 15, min = 0, max = 1435, label, id }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label: string; id?: string }) {
  return (
    <View style={s.step}>
      <RoundBtn icon="minus" label={`${label} earlier, now ${clock(value)}`} onPress={() => onChange(Math.max(min, value - step))} off={value <= min} id={id ? `${id}-less` : undefined} />
      <T as="strong" style={s.stepText} accessibilityLiveRegion="polite">{clock(value)}</T>
      <RoundBtn icon="plus" label={`${label} later, now ${clock(value)}`} onPress={() => onChange(Math.min(max, value + step))} off={value >= max} id={id ? `${id}-more` : undefined} />
    </View>
  );
}
export function Field({ value, onChange, placeholder, label, id, as = 'body', max, onDone, style, multiline = false }: { value: string; onChange: (t: string) => void; placeholder: string; label: string; id?: string; as?: Role; max?: number; onDone?: () => void; style?: StyleProp<TextStyle>; multiline?: boolean }) {
  const th = useTh(), face = useFace(as);
  return <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={th.soft} accessibilityLabel={label} testID={id} maxLength={max} multiline={multiline} onSubmitEditing={onDone} allowFontScaling={false} returnKeyType="done"
    style={[face, s.field, { color: th.ink, backgroundColor: th.white, borderColor: th.deep }, style]} />;
}

/* ---------------- a change, said where it happened, with Undo beside it ---------------- */
type Note = { at: string; text: string };
export type Store<T> = { s: T; set: (patch: Partial<T>, note?: Note) => void; undo: () => void; note: Note | null; clear: () => void };
export function useStore<T extends object>(first: T): Store<T> {
  const [box, setBox] = useState<{ now: T; was: T | null; note: Note | null }>({ now: first, was: null, note: null });
  const set = useCallback((patch: Partial<T>, note?: Note) => setBox((b) => ({ now: { ...b.now, ...patch }, was: note ? b.now : b.was, note: note ?? b.note })), []);
  const undo = useCallback(() => setBox((b) => (b.was ? { now: b.was, was: null, note: null } : b)), []);
  const clear = useCallback(() => setBox((b) => ({ ...b, note: null, was: null })), []);
  return { s: box.now, set, undo, note: box.note, clear };
}
export function Undo({ store, at, style }: { store: Pick<Store<object>, 'note' | 'undo'>; at: string; style?: StyleProp<ViewStyle> }) {
  if (store.note?.at !== at) return null;
  return <In k={store.note.text} style={[s.undo, style]}><T as="label" style={s.shrink} accessibilityLiveRegion="polite">{store.note.text}</T><Act label="Undo" onPress={store.undo} id="undo" icon="undo-2" /></In>;
}

/* ---------------- pages ---------------- */
export function Page({ back, onBack, right, children, foot, tabs, fill, id, tone, scrollKey }: {
  back?: string; onBack?: () => void; right?: ReactNode; children: ReactNode; /** Stays at the bottom; at large text it joins the page. */ foot?: ReactNode; tabs?: ReactNode; /** Fills the height without scrolling when text is normal. */ fill?: boolean; id?: string; tone?: string; scrollKey?: string | number;
}) {
  const th = useTh(), { announce } = useContext(EnvContext), insets = useSafeAreaInsets(), short = useShort(), roomy = useRoomy(), ease = useEase('background-color', 420), scroller = useRef<ScrollView>(null);
  useEffect(() => { announce(); }, [announce, id]);
  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [scrollKey]);
  const top = short ? 14 : insets.top, bottom = useFootPad(), pad = { paddingHorizontal: 24 }, under = tone ?? th.paper;
  const bar = back || right ? (
    <View style={[s.bar, pad]}>
      {back ? <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${back}`} onPress={onBack} testID="back" style={({ pressed }) => [s.back, pressed && s.dim]}><Icon name="chevron-left" size={24} color={th.accent} /><T as="body" tone="accent">{back}</T></Pressable> : <View />}
      {right}
    </View>
  ) : <View style={s.barGap} />;
  const fade = Platform.OS === 'web' && !roomy ? <View pointerEvents="none" style={[s.fade, { backgroundImage: `linear-gradient(to top, ${under}, ${under}00)` } as ViewStyle]} /> : null;
  const footer = foot ? <View style={[s.foot, pad, { paddingBottom: tabs ? 10 : bottom }]}>{fade}{foot}</View> : null;
  return (
    <View style={[s.page, { backgroundColor: under, paddingTop: top }, ease]} testID={id}>
      {bar}
      <ScrollView ref={scroller} style={s.flex} contentContainerStyle={[pad, s.content, fill && !roomy && s.grow, { paddingBottom: foot && !roomy ? 12 : 28 }]} keyboardShouldPersistTaps="handled">
        {children}{roomy ? <View style={s.outdent}>{footer}</View> : null}
      </ScrollView>
      {roomy ? null : footer}
      {tabs ? <View style={{ paddingBottom: short ? 4 : insets.bottom - 6, backgroundColor: th.white }}>{tabs}</View> : null}
    </View>
  );
}
/** A quiet band across the whole width, for the one part that is open. */
export function Band({ children, on = true, style, tone }: { children: ReactNode; on?: boolean; style?: StyleProp<ViewStyle>; tone?: string }) {
  const th = useTh(), ease = useEase();
  return <View style={[s.band, { backgroundColor: on ? tone ?? th.tint : 'transparent' }, ease, style]}>{children}</View>;
}
export type RowProps = { label: string; sub?: string; onPress?: () => void; id?: string; open?: boolean; icon?: IconName; end?: string };
/** One line that opens something, in place or on its own page. Without onPress it is only a line. */
export function Row({ label, sub, onPress, id, open, icon, end }: RowProps) {
  const th = useTh(), roomy = useRoomy();
  const inside = <>{icon ? <Icon name={icon} size={22} color={th.soft} /> : null}<View style={s.flex}><T as="strong">{label}</T>{sub ? <T as="label" tone="soft">{sub}</T> : null}{end && roomy ? <T as="label" tone="accent">{end}</T> : null}</View>{end && !roomy ? <T as="label" tone="accent">{end}</T> : null}</>;
  if (!onPress) return <View style={s.row}>{inside}</View>;
  return <Pressable accessibilityRole="button" accessibilityState={open === undefined ? undefined : { expanded: open }} accessibilityLabel={[label, sub, end].filter(Boolean).join('. ')} onPress={onPress} testID={id} style={({ pressed }) => [s.row, pressed && s.dim]}>{inside}<Icon name={open === undefined ? 'chevron-right' : open ? 'chevron-up' : 'chevron-down'} size={22} color={th.accent} /></Pressable>;
}

export const s = StyleSheet.create({
  flex: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, dim: { opacity: 0.6 }, off: { opacity: 0.4 },
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  act: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 8 },
  chip: { minHeight: 48, borderRadius: 24, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10, justifyContent: 'center' },
  switchRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 }, track: { width: 50, height: 30, borderRadius: 15, borderWidth: 1.5, padding: 3 }, knob: { width: 21, height: 21, borderRadius: 11 },
  round: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' }, step: { flexDirection: 'row', alignItems: 'center', gap: 4 }, stepText: { minWidth: 80, textAlign: 'center', fontVariant: ['tabular-nums'] },
  field: { minHeight: 54, borderRadius: 27, borderWidth: 1, paddingHorizontal: 20, paddingVertical: 13, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  page: { ...StyleSheet.absoluteFill }, content: { width: '100%', maxWidth: 560, alignSelf: 'center' }, bar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, barGap: { height: 12 }, back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -8, paddingRight: 8 },
  fade: { position: 'absolute', left: 0, right: 0, top: -22, height: 22 }, sheet: { marginHorizontal: -24, marginTop: -10, paddingHorizontal: 24, paddingTop: 18, borderTopLeftRadius: 28, borderTopRightRadius: 28, gap: 8 },
  foot: { paddingTop: 10, gap: 6, width: '100%', maxWidth: 560, alignSelf: 'center' }, outdent: { marginHorizontal: -24, marginTop: 16 },
  band: { marginHorizontal: -24, paddingHorizontal: 24 }, row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, between: { justifyContent: 'space-between' }, top: { alignItems: 'flex-start' },
  g4: { height: 4 }, g8: { height: 8 }, g12: { height: 12 }, g16: { height: 16 }, g24: { height: 24 }, g32: { height: 32 },
});
export const G = ({ n = 16 }: { n?: number }) => <View style={{ height: n }} />;
