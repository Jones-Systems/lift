// The three looks (standard, refined, clinical) and the few parts every version is built from. All three are light: `deep` is
// the one calm tone a single moment may fill the screen with.
import { useFonts } from 'expo-font';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';

export type LookName = 'standard' | 'refined' | 'clinical';
export type Look = {
  name: LookName; bg: string; ink: string; soft: string; accent: string; onAccent: string; tint: string; tintDeep: string; line: string; deep: string; onDeep: string; onDeepSoft: string;
  display: string; displayItalic?: string; text: string; strong: string; bold: string; track: number; round: number; size: { hero: number; display: number; title: number; lead: number; body: number; small: number }; wait: string;
};
const TEXT = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700' };
export const LOOKS: Record<LookName, Look> = {
  standard: { name: 'standard', bg: '#fcfbf7', ink: '#193d38', soft: '#4a655f', accent: '#0b6957', onAccent: '#ffffff', tint: '#e4ecee', tintDeep: '#d2dfe2', line: '#d9dfdc', deep: '#e4ecee', onDeep: '#193d38', onDeepSoft: '#3f5b56', ...TEXT, display: 'Bricolage700', track: -0.4, round: 26, size: { hero: 38, display: 31, title: 22, lead: 19, body: 17, small: 16 }, wait: '#7a4b14' },
  refined: { name: 'refined', bg: '#fbfaf6', ink: '#1f322e', soft: '#50635d', accent: '#0b6957', onAccent: '#ffffff', tint: '#edede6', tintDeep: '#d9dbd2', line: '#dcddd5', deep: '#e8ece7', onDeep: '#1f322e', onDeepSoft: '#465a54', ...TEXT, display: 'TeqNewsreader400', displayItalic: 'TeqNewsreaderItalic400', track: -0.3, round: 14, size: { hero: 40, display: 34, title: 25, lead: 21, body: 18, small: 16 }, wait: '#7a4b14' },
  clinical: { name: 'clinical', bg: '#f8fafc', ink: '#1a2937', soft: '#4c6072', accent: '#1d5f94', onAccent: '#ffffff', tint: '#e6eef5', tintDeep: '#d3e0eb', line: '#d6dfe8', deep: '#e6eef5', onDeep: '#1a2937', onDeepSoft: '#455a6c', ...TEXT, display: 'AtkinsonNext600', track: -0.5, round: 16, size: { hero: 44, display: 28, title: 21, lead: 18, body: 16, small: 16 }, wait: '#80500f' },
};

export const useTeqFonts = () => useFonts({
  TeqNewsreader400: require('./assets/Newsreader_400Regular.ttf'), TeqNewsreader500: require('./assets/Newsreader_500Medium.ttf'), TeqNewsreaderItalic400: require('./assets/Newsreader_400Regular_Italic.ttf'),
})[0];

/* ---------------- context ---------------- */

const LookContext = createContext<Look>(LOOKS.standard), ScaleContext = createContext(1);
export function LookProvider({ look, scale, children }: { look: LookName; scale: number; children: ReactNode }) {
  return <LookContext.Provider value={LOOKS[look]}><ScaleContext.Provider value={scale}>{children}</ScaleContext.Provider></LookContext.Provider>;
}
export const useLook = () => useContext(LookContext);
/** The gallery's text size. On a phone the system scales text itself. Rows stack from 1.4 up. */
export function useLarge() { const own = useWindowDimensions().fontScale, web = useContext(ScaleContext); return Math.max(own, web) >= 1.4; }

/* ---------------- text ---------------- */

export type Role = 'hero' | 'display' | 'title' | 'lead' | 'body' | 'strong' | 'small';
const LEADING: Record<Role, number> = { hero: 1.08, display: 1.14, title: 1.24, lead: 1.4, body: 1.42, strong: 1.36, small: 1.38 };
export function T({ v = 'body', c, style, children, header, lines, center, live }: { v?: Role; c?: string; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; lines?: number; center?: boolean; live?: boolean }) {
  const look = useLook(), scale = useContext(ScaleContext);
  const big = v === 'hero' || v === 'display', grown = big ? Math.min(scale, 1.35) : v === 'title' ? Math.min(scale, 1.6) : scale;
  const size = Math.round((v === 'strong' ? look.size.body : look.size[v]) * grown);
  const family = big || (v === 'title' && look.name === 'refined') ? look.display : v === 'title' || v === 'strong' ? look.strong : look.text;
  return (
    <Text accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} maxFontSizeMultiplier={big ? 1.35 : 2.4}
      style={[{ color: c ?? look.ink, fontFamily: family, fontSize: size, lineHeight: Math.round(size * LEADING[v]), letterSpacing: big ? look.track : 0, textAlign: center ? 'center' : undefined }, style]}>
      {children}
    </Text>
  );
}

/* ---------------- touch ---------------- */

export function Tap({ label, hint, onPress, on, off, role = 'button', style, children, testID }: {
  label: string; hint?: string; onPress: () => void; on?: boolean; off?: boolean; role?: 'button' | 'checkbox' | 'radio' | 'tab' | 'link' | 'switch'; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={off}
      accessibilityState={{ disabled: !!off, ...(role === 'checkbox' || role === 'switch' ? { checked: !!on } : on === undefined ? {} : { selected: on }) }}
      onPress={onPress} style={({ pressed }) => [css.tap, style, pressed && css.pressed, off && css.off]}>
      {children}
    </Pressable>
  );
}
export function Btn({ label, onPress, kind = 'main', icon, off, style, on, wide = true, testID }: { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'plain' | 'onDeep'; icon?: IconName; off?: boolean; style?: StyleProp<ViewStyle>; on?: boolean; wide?: boolean; testID?: string }) {
  const look = useLook();
  const fill = kind === 'main' ? look.accent : kind === 'soft' ? look.tint : kind === 'onDeep' ? look.bg : 'transparent';
  const color = kind === 'main' ? look.onAccent : kind === 'plain' ? look.accent : look.ink;
  return (
    <Tap label={label} onPress={onPress} off={off} on={on} testID={testID} style={[css.btn, { backgroundColor: fill, borderRadius: look.round, alignSelf: wide ? 'stretch' : 'flex-start' }, kind === 'plain' && css.plain, kind === 'plain' && !wide && css.flush, style]}>
      {icon ? <Icon name={icon} size={20} color={color} /> : null}
      <T v="strong" c={color} center style={css.shrink}>{label}</T>
    </Tap>
  );
}
/** A choice among a few. Filled when chosen, plain when not, never a grid of boxes. */
export function Choice({ label, on, onPress, role = 'radio', deep, say }: { label: string; on: boolean; onPress: () => void; role?: 'radio' | 'checkbox'; deep?: boolean; say?: string }) {
  const look = useLook();
  return (
    <Tap label={say ?? label} role={role} on={on} onPress={onPress} style={[css.choice, { borderRadius: look.round, backgroundColor: on ? look.accent : deep ? look.bg : look.tint, borderColor: 'transparent' }]}>
      <T v="strong" c={on ? look.onAccent : look.ink}>{label}</T>
    </Tap>
  );
}
export function Stepper({ label, value, text, onMinus, onPlus, min, max, deep }: { label: string; value: number; text: string; onMinus: () => void; onPlus: () => void; min?: boolean; max?: boolean; deep?: boolean }) {
  const look = useLook();
  return (
    <View style={css.stepper} accessible={false}>
      <Tap label={`Less, ${label}`} onPress={onMinus} off={min} style={[css.round, { backgroundColor: deep ? look.bg : look.tint }]}><Icon name="minus" size={20} color={look.ink} /></Tap>
      <View style={css.stepText} accessibilityLabel={`${label}: ${text}`} accessibilityValue={{ now: value, text }}><T v="title" center live>{text}</T></View>
      <Tap label={`More, ${label}`} onPress={onPlus} off={max} style={[css.round, { backgroundColor: deep ? look.bg : look.tint }]}><Icon name="plus" size={20} color={look.ink} /></Tap>
    </View>
  );
}
/** Says what just changed, where it changed, with Undo beside it. */
export function Undo({ text, onUndo, deep }: { text: string | null; onUndo: () => void; deep?: boolean }) {
  const look = useLook();
  if (!text) return null;
  const color = look.accent;
  return (
    <Reveal key={text}>
      <View style={css.undo} accessibilityLiveRegion="polite">
        <T v="small" c={deep ? look.onDeepSoft : look.soft} style={css.grow}>{text}</T>
        <Tap label={`Undo. ${text}`} onPress={onUndo} style={css.undoBtn}><Icon name="undo-2" size={18} color={color} /><T v="strong" c={color}>Undo</T></Tap>
      </View>
    </Reveal>
  );
}
export function Field({ label, value, onChange, onDone, placeholder, deep }: { label: string; value: string; onChange: (text: string) => void; onDone?: () => void; placeholder?: string; deep?: boolean }) {
  const look = useLook(), scale = useContext(ScaleContext);
  return (
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} onSubmitEditing={onDone} returnKeyType="done" placeholder={placeholder} placeholderTextColor={deep ? look.onDeepSoft : look.soft} maxLength={80}
      style={[css.field, { color: deep ? look.onDeep : look.ink, fontFamily: look.text, fontSize: Math.round(look.size.body * scale), borderRadius: look.round, backgroundColor: deep ? look.bg : look.tint, borderColor: 'transparent' }]} />
  );
}

/* ---------------- motion ---------------- */

/** Comes in once, a short way, then rests. With reduced motion it is simply there. */
export function Reveal({ children, from = 8, side = 0, wait = 0, style }: { children: ReactNode; from?: number; side?: number; wait?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion(), at = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) { at.setValue(1); return; }
    const run = Animated.timing(at, { toValue: 1, duration: 260, delay: wait, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [at, reduce, wait]);
  return <Animated.View style={[{ opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }, { translateX: at.interpolate({ inputRange: [0, 1], outputRange: [side, 0] }) }] }, style]}>{children}</Animated.View>;
}

/* ---------------- screens ---------------- */

/** The app's own five tabs. Equipment lives inside them; it never adds a sixth. */
export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
export function Tabs({ at, onGo, deep }: { at: TabId; onGo: (tab: TabId) => void; deep?: boolean }) {
  const look = useLook();
  return (
    <View accessibilityRole="tablist" style={css.tabs}>
      {TABS.map((tab) => {
        const on = tab.id === at, color = deep ? (on ? look.onDeep : look.onDeepSoft) : on ? look.accent : look.soft;
        return (
          <Tap key={tab.id} role="tab" on={on} label={tab.label} onPress={() => onGo(tab.id)} style={css.tab}>
            <View style={[css.pill, on && { backgroundColor: look.tint }]}><Icon name={tab.icon} size={22} color={color} /></View>
            <Text numberOfLines={1} maxFontSizeMultiplier={1} style={{ color, fontFamily: on ? look.strong : look.text, fontSize: 16, lineHeight: 21 }}>{tab.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}
/** One screen: something that stays on top, a part that scrolls, and a dock that never moves. */
export function Page({ id, top, children, dock, tabs, color, pad = 22, end }: { /** Changes when something is added at the end, which is then brought into view. */ end?: number; id: string; top?: ReactNode; children: ReactNode; dock?: ReactNode; tabs?: ReactNode; color?: string; pad?: number }) {
  const look = useLook(), insets = useSafeAreaInsets(), scroll = useRef<ScrollView | null>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [id]);
  useEffect(() => { if (end === undefined) return; const wait = setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 60); return () => clearTimeout(wait); }, [end]);
  return (
    <View testID={`teq-${id}`} style={[css.page, { backgroundColor: color ?? look.bg, paddingTop: Math.max(insets.top, 14), paddingBottom: tabs ? 0 : Math.max(insets.bottom, 12) }]}>
      {top ? <View style={{ paddingHorizontal: pad }}>{top}</View> : null}
      <ScrollView ref={scroll} style={css.fill} contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: 28, flexGrow: 1 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {dock ? <View style={{ paddingHorizontal: pad, paddingTop: 10, paddingBottom: tabs ? 6 : 4, gap: 8 }}>{dock}</View> : null}
      {tabs ? <View style={{ paddingBottom: Math.max(insets.bottom, 6) }}>{tabs}</View> : null}
    </View>
  );
}
export function Back({ label, onPress, deep, right }: { label: string; onPress: () => void; deep?: boolean; right?: ReactNode }) {
  const look = useLook(), color = deep ? look.onDeep : look.ink;
  return (
    <View style={css.back}>
      <Tap label={`Back to ${label}`} onPress={onPress} style={css.backBtn}><Icon name="chevron-left" size={22} color={color} /><T v="strong" c={color}>{label}</T></Tap>
      {right}
    </View>
  );
}
export const Gap = ({ h = 16 }: { h?: number }) => <View style={{ height: h }} />;
export const Wrap = ({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[css.wrap, { gap }, style]}>{children}</View>;

/* ---------------- state with undo ---------------- */

/** Every change can be taken back one step at a time, and says in words what it was. */
export function useUndo<S extends object>(start: S) {
  const [line, setLine] = useState<{ now: S; past: { was: S; text: string }[] }>({ now: start, past: [] });
  const set = useCallback((patch: Partial<S>, text?: string) => setLine((old) => ({ now: { ...old.now, ...patch }, past: text ? [...old.past, { was: old.now, text }].slice(-20) : old.past })), []);
  const undo = useCallback((keep?: Partial<S>) => setLine((old) => { const last = old.past[old.past.length - 1]; return last ? { now: { ...last.was, ...keep }, past: old.past.slice(0, -1) } : old; }), []);
  const settle = useCallback(() => setLine((old) => ({ ...old, past: [] })), []);
  return useMemo(() => ({ s: line.now, set, undo, settle, last: line.past[line.past.length - 1]?.text ?? null }), [line, set, undo, settle]);
}

/** For parts deep inside a version that open a screen of their own. */
export const TellContext = createContext<() => void>(() => undefined);
export const useTell = () => useContext(TellContext);
/** What the gallery hands every version. */
export type VersionProps = { state: string | null; onScreen: () => void };
/** Tells the frame around the app that the screen changed. */
export function useScreen(name: string, onScreen: () => void) { useEffect(() => { onScreen(); }, [name, onScreen]); }

const css = StyleSheet.create({
  flush: { paddingHorizontal: 0 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, grow: { flex: 1 },
  tap: { minHeight: 44, justifyContent: 'center' }, pressed: { opacity: 0.62 }, off: { opacity: 0.42 },
  btn: { minHeight: 52, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }, plain: { minHeight: 46, paddingVertical: 8, paddingHorizontal: 6 },
  choice: { minHeight: 46, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 1, alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 }, round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, stepText: { flex: 1, minWidth: 72 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 12 }, undoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  field: { minHeight: 52, paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1 },
  tabs: { flexDirection: 'row', paddingTop: 6 }, tab: { flex: 1, minHeight: 54, alignItems: 'center', gap: 1 },
  page: { flex: 1, minHeight: 0 }, back: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -6, paddingRight: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
