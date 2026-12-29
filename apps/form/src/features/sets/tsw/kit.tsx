// The parts all ten versions are built from: three skins, type, buttons, sheets and the way out when something feels wrong.
// Layouts live in the version files; nothing here decides where a version's own content goes.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { answer, loadedBy, PLACES, setTo, startLight, TROUBLE, type Change, type Feel, type Known, type MoveId, type Place, type Trouble, type Weights } from './data';

export type Skin = Readonly<{
  id: 'standard' | 'refined' | 'clinical'; paper: string; ink: string; soft: string; accent: string; onAccent: string;
  /** Three quiet steps of one tone, light to mid. */ wash: string; wash2: string; wash3: string; line: string; white: string;
  title: string; body: string; strong: string; read: number; head: number; track: number; pace: number;
}>;
export const rackLabelHeight = 34;
export const SKINS: Record<Skin['id'], Skin> = {
  standard: { id: 'standard', paper: '#fcfbf7', ink: '#193d38', soft: '#4b655f', accent: '#0b6957', onAccent: '#ffffff', wash: '#e9f0ef', wash2: '#d9e6e3', wash3: '#b9d3cd', line: '#cfdcdb', white: '#ffffff', title: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 17, head: 30, track: -0.4, pace: 220 },
  refined: { id: 'refined', paper: '#f8f6f0', ink: '#26332f', soft: '#56625d', accent: '#2f4f47', onAccent: '#ffffff', wash: '#eeebe2', wash2: '#e3e2d6', wash3: '#c9cfc2', line: '#d8d5c8', white: '#fffefa', title: 'TswSerif', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 19, head: 34, track: -0.3, pace: 420 },
  clinical: { id: 'clinical', paper: '#f7fafc', ink: '#1b2d3e', soft: '#4d6176', accent: '#24659b', onAccent: '#ffffff', wash: '#e8eff5', wash2: '#d5e2ed', wash3: '#b2cade', line: '#c9d6e3', white: '#ffffff', title: 'Bricolage700', body: 'AtkinsonNext400', strong: 'AtkinsonNext600', read: 16, head: 26, track: -0.4, pace: 180 },
};

type Ctx = { skin: Skin; scale: number; calm: boolean };
const Kit = createContext<Ctx>({ skin: SKINS.standard, scale: 1, calm: false });
export const KitProvider = Kit.Provider;
export const useKit = (): Ctx => useContext(Kit);

export type VersionProps = Readonly<{ /** A main state from the address, or 'start'. */ at: string; /** Call on every screen change. */ seen: () => void }>;
/** The screen a version is on. Every change is announced to the page that frames the gallery. */
export function useScreen<S extends string>(first: S, seen: () => void): [S, (next: S) => void] {
  const [screen, set] = useState<S>(first), told = useRef(seen); told.current = seen;
  useEffect(() => { told.current(); }, [screen]);
  return [screen, set];
}

/* ---------------- type ---------------- */
type TProps = { children: ReactNode; size?: number; lead?: number; kind?: 'body' | 'strong' | 'title'; tone?: 'ink' | 'soft' | 'accent' | (string & {}); style?: StyleProp<TextStyle>; center?: boolean; header?: boolean; tab?: boolean; lines?: number; live?: boolean; label?: string; /** Largest text setting this word can follow where there is truly no more room. */ cap?: number };
export function T({ children, size, cap, lead, kind = 'body', tone = 'ink', style, center, header, tab, lines, live, label }: TProps) {
  const { skin, scale: asked } = useKit(), scale = cap ? Math.min(asked, cap) : asked, base = size ?? (kind === 'title' ? skin.head : skin.read), grown = base * (base > 40 ? Math.min(scale, 1.1) : base > 24 ? Math.min(scale, 1.35) : scale);
  const colour = tone === 'ink' ? skin.ink : tone === 'soft' ? skin.soft : tone === 'accent' ? skin.accent : tone;
  return (
    <Text numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: kind === 'title' ? skin.title : kind === 'strong' ? skin.strong : skin.body, fontSize: grown, lineHeight: grown * (lead ?? (base > 40 ? 1.04 : kind === 'title' ? 1.14 : 1.42)), color: colour, letterSpacing: kind === 'title' ? skin.track * (base / 30) : 0 }, center && ks.center, tab && ks.tab, style]}>
      {children}
    </Text>
  );
}

/* ---------------- movement ---------------- */
/** Arrives once, then stays still. With reduced motion it is simply there. */
export function Arrive({ children, on, style, from = 10, delay = 0 }: { children: ReactNode; on?: string | number; style?: StyleProp<ViewStyle>; from?: number; delay?: number }) {
  const { calm, skin } = useKit(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { v.setValue(1); return undefined; }
    v.setValue(0); const a = Animated.timing(v, { toValue: 1, duration: skin.pace + 60, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop();
  }, [on, calm, delay, skin.pace, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that glides to where it belongs. */
export function useGlide(to: number, ms?: number): Animated.Value {
  const { calm, skin } = useKit(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) { v.setValue(to); return undefined; } const a = Animated.timing(v, { toValue: to, duration: ms ?? skin.pace * 1.6, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [to, calm, ms, skin.pace, v]);
  return v;
}

/* ---------------- controls ---------------- */
type BtnProps = { label: string; onPress: () => void; kind?: 'main' | 'soft' | 'plain' | 'white'; icon?: IconName; hint?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; id?: string; left?: boolean; tone?: string };
export function Btn({ label, onPress, kind = 'main', icon, hint, disabled, style, id, left, tone }: BtnProps) {
  const { skin } = useKit(), back = kind === 'main' ? skin.accent : kind === 'soft' ? skin.wash : kind === 'white' ? skin.white : 'transparent', text = tone ?? (kind === 'main' ? skin.onAccent : skin.accent);
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [ks.btn, { backgroundColor: back }, kind === 'plain' && ks.plain, left && ks.left, pressed && ks.pressed, disabled && ks.off, style]}>
      {icon ? <Icon name={icon} size={20} color={text} /> : null}
      <T kind="strong" tone={text} center={!left} style={ks.shrink}>{label}</T>
    </Pressable>
  );
}
export function Round({ icon, label, onPress, tone, back, size = 48, id, disabled }: { icon: IconName; label: string; onPress: () => void; tone?: string; back?: string; size?: number; id?: string; disabled?: boolean }) {
  const { skin } = useKit();
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, backgroundColor: back ?? skin.wash, alignItems: 'center', justifyContent: 'center' }, pressed && ks.pressed, disabled && ks.off]}>
      <Icon name={icon} size={size > 50 ? 26 : 22} color={tone ?? skin.accent} />
    </Pressable>
  );
}
/** Lighter and heavier, always one dumbbell at a time. */
export function Nudge({ name, onLess, onMore, size = 52, back, tone, id = 'tsw' }: { name: string; onLess: () => void; onMore: () => void; size?: number; back?: string; tone?: string; id?: string }) {
  return <View style={ks.nudge}><Round id={`${id}-less`} icon="minus" label={`${name}: one lighter`} onPress={onLess} size={size} back={back} tone={tone} /><Round id={`${id}-more`} icon="plus" label={`${name}: one heavier`} onPress={onMore} size={size} back={back} tone={tone} /></View>;
}
export function Chip({ label, on, onPress, id, radio = true, back }: { label: string; on: boolean; onPress: () => void; id?: string; radio?: boolean; back?: string }) {
  const { skin } = useKit();
  return (
    <Pressable testID={id} accessibilityRole={radio ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [ks.chip, { backgroundColor: on ? skin.accent : back ?? skin.wash }, pressed && ks.pressed]}>
      <T kind="strong" size={16} tone={on ? skin.onAccent : skin.ink}>{label}</T>
    </Pressable>
  );
}

/* ---------------- frames ---------------- */
export const useWide = (): { w: number; h: number; short: boolean } => { const { width, height } = useWindowDimensions(), w = Math.min(width, 430), h = Math.min(height, 932); return { w, h, short: h < 720 }; };
export function useTop(): number { return useWide().short ? 12 : 22; }
/** One full screen: scrolls if it must, with its actions held at the foot. */
export function Screen({ children, foot, back, on, pad = 24, top, center, id, tabs, over }: { children: ReactNode; foot?: ReactNode; back?: string; on?: string | number; pad?: number; top?: ReactNode; center?: boolean; id?: string; tabs?: ReactNode; over?: ReactNode }) {
  const { skin } = useKit(), gap = useTop(), ref = useRef<ScrollView | null>(null);
  useEffect(() => { ref.current?.scrollTo({ y: 0, animated: false }); }, [on]);
  return (
    <View testID={id} style={[ks.fill, { backgroundColor: back ?? skin.paper }]}>
      <View style={{ height: gap }} />
      {top ? <View style={{ paddingHorizontal: 16 }}>{top}</View> : null}
      <ScrollView ref={ref} style={ks.fill} contentContainerStyle={[ks.grow, { paddingHorizontal: pad, paddingBottom: 16 }, center && ks.middle]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      {foot ? <View style={{ paddingHorizontal: Math.max(16, Math.min(pad, 24)), paddingTop: 8, paddingBottom: tabs ? 8 : 20, gap: 4 }}>{foot}</View> : null}
      {tabs}{over}
    </View>
  );
}
/** Way out on the left, the way to say something is wrong on the right. The same corner in every version. */
export function Bar({ onBack, onWrong, icon = 'chevron-left', label = 'Back', middle, back }: { onBack: () => void; onWrong?: () => void; icon?: IconName; label?: string; middle?: ReactNode; back?: string }) {
  const { skin } = useKit();
  return (
    <View style={ks.bar}>
      <Round icon={icon} label={label} onPress={onBack} size={44} back={back ?? skin.wash} tone={skin.ink} id="tsw-back" />
      <View style={ks.mid}>{middle}</View>
      {onWrong ? (
        <Pressable testID="tsw-wrong" accessibilityRole="button" accessibilityLabel="Something feels wrong" onPress={onWrong} style={({ pressed }) => [ks.wrong, { backgroundColor: back ?? skin.wash }, pressed && ks.pressed]}>
          <T kind="strong" size={16} cap={1.4} lines={1}>Feeling unwell</T>
        </Pressable>
      ) : null}
    </View>
  );
}
const TABS: readonly (readonly [id: 'today' | 'plan' | 'workout' | 'coach' | 'progress', label: string, icon: IconName])[] = [['today', 'Today', 'house'], ['plan', 'Plan', 'calendar-days'], ['workout', 'Workout', 'dumbbell'], ['coach', 'Coach', 'message-circle'], ['progress', 'Progress', 'chart-no-axes-combined']];
/** Where in Form this is: the app's own five tabs. They mark the place; the preview has nowhere else to go. */
export function Tabs({ on }: { on: 'today' | 'plan' | 'coach' | 'progress' }) {
  const { skin } = useKit();
  return (
    <View style={[ks.tabs, { backgroundColor: skin.paper }]} accessibilityRole="tablist">
      {TABS.map(([id, label, icon]) => (
        <View key={id} accessible accessibilityRole="tab" accessibilityState={{ selected: id === on }} accessibilityLabel={label} style={ks.tabItem}>
          <View style={[ks.tabSpot, id === on && { backgroundColor: skin.wash2 }]}><Icon name={icon} size={23} color={id === on ? skin.accent : skin.soft} /></View>
          <Text numberOfLines={1} style={[ks.tabText, { fontFamily: skin.strong, color: id === on ? skin.accent : skin.soft }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const { skin } = useKit();
  if (!open) return null;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: `${skin.ink}55` }]} />
      <Arrive from={40} style={[ks.sheet, { backgroundColor: skin.paper }]}><ScrollView accessibilityLabel={label} contentContainerStyle={ks.sheetIn} showsVerticalScrollIndicator={false}>{children}</ScrollView></Arrive>
    </View>
  );
}

/** What someone taps when they feel unwell. It never offers a fix: it stops, saves, and says when to see someone. */
export function Wrong({ open, onClose, onStop }: { open: boolean; onClose: () => void; onStop: (what: Trouble, place?: Place) => void }) {
  const { skin } = useKit(), [what, setWhat] = useState<Trouble | null>(null), [place, setPlace] = useState<Place | null>(null);
  useEffect(() => { if (open) { setWhat(null); setPlace(null); } }, [open]);
  if (!open) return null;
  if (!what) return (
    <Sheet open onClose={onClose} label="Something feels wrong">
      <T kind="title" size={26} header>What’s going on?</T>
      <View style={ks.stack}>{(Object.keys(TROUBLE) as Trouble[]).map((k) => <Btn key={k} id={`tsw-wrong-${k}`} kind={k === 'pause' ? 'plain' : 'soft'} left tone={skin.ink} label={TROUBLE[k].ask} onPress={() => setWhat(k)} />)}</View>
    </Sheet>
  );
  const info = TROUBLE[what], aside = place ? loadedBy(place) : [];
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal testID="tsw-stopped">
      <Screen back={skin.wash2} center foot={<>
        <Btn id="tsw-stop" label={what === 'pause' ? 'Save and stop' : 'Stop here'} onPress={() => onStop(what, place ?? undefined)} />
        {what === 'pause' ? <Btn kind="plain" label="Keep going" onPress={onClose} /> : what === 'pain' ? <Btn kind="plain" label="Tapped by mistake" onPress={onClose} /> : null}
      </>}>
        <T kind="title" size={36} header>{info.title}</T>
        {info.lines.map((x) => <T key={x} size={20} style={ks.gap}>{x}</T>)}
        {what === 'pain' ? <>
          <T kind="strong" style={ks.gapBig}>Where was it?</T>
          <View style={ks.wrap}>{PLACES.map((p) => <Chip key={p} label={p} on={place === p} back={skin.paper} onPress={() => setPlace(p)} />)}</View>
          {place ? <T style={ks.gap} live>{aside.length ? 'Moves that load that place are out until you put them back.' : 'This movement is out until you put it back.'}</T> : null}
        </> : null}
      </Screen>
    </View>
  );
}
/** What just changed, one plain reason, and Undo right beside it. */
export function Changed({ text, onUndo, back }: { text: string; onUndo?: () => void; back?: string }) {
  const { skin } = useKit();
  return (
    <Arrive on={text} style={[ks.changed, { backgroundColor: back ?? skin.wash }]}>
      <T size={16} live lead={1.35} style={ks.fill}>{text}</T>
      {onUndo ? <Pressable testID="tsw-undo" accessibilityRole="button" accessibilityLabel="Undo" onPress={onUndo} style={({ pressed }) => [ks.undo, pressed && ks.pressed]}><T kind="strong" size={16} tone="accent" style={ks.line}>Undo</T></Pressable> : null}
    </Arrive>
  );
}

/* ---------------- shared state ---------------- */
export function useWeights(first?: () => Weights) {
  const [now, setNow] = useState<Weights>(first ?? startLight), [past, setPast] = useState<{ w: Weights }[]>([]), [changes, setChanges] = useState<Change[]>([]);
  const put = useCallback((next: Weights, c: Change[]) => { setPast((p) => [...p, { w: now }]); setNow(next); setChanges(c); }, [now]);
  return useMemo(() => ({
    now, changes,
    feel: (id: MoveId, f: Feel, why?: string) => { const r = answer(now, id, f, why); put(r.next, r.changes); return r.changes; },
    set: (id: MoveId, lb: number, why?: string, known?: Known) => put(setTo(now, id, lb, why, known), lb === now[id].lb ? [] : [{ id, from: now[id].lb, to: lb, why: why ?? 'You chose this.' }]),
    replace: (w: Weights) => put(w, []), quiet: () => setChanges([]),
    undo: () => { const p = past[past.length - 1]; if (!p) return; setPast(past.slice(0, -1)); setNow(p.w); setChanges([]); }, canUndo: past.length > 0,
  }), [now, changes, past, put]);
}

export const ks = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, middle: { justifyContent: 'center' }, center: { textAlign: 'center' }, tab: { fontVariant: ['tabular-nums'] }, shrink: { flexShrink: 1 },
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }, plain: { minHeight: 48 }, left: { justifyContent: 'flex-start' },
  pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] }, off: { opacity: 0.4 }, nudge: { flexDirection: 'row', gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8 }, mid: { flex: 1, alignItems: 'center' }, wrong: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  tabs: { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 4, paddingBottom: 10 }, tabItem: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 2 }, tabSpot: { width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, tabText: { fontSize: 13, lineHeight: 16 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '88%', borderTopLeftRadius: 32, borderTopRightRadius: 32 }, sheetIn: { padding: 24, paddingBottom: 28, gap: 8 },
  stack: { gap: 10, marginTop: 12 }, gap: { marginTop: 14 }, gapBig: { marginTop: 28 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }, chip: { minHeight: 46, borderRadius: 23, paddingHorizontal: 18, justifyContent: 'center' },
  changed: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingLeft: 18, paddingRight: 6, paddingVertical: 8 }, undo: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center' }, line: { textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center' }, base: { flexDirection: 'row', alignItems: 'baseline' }, between: { justifyContent: 'space-between' }, wide: { width: '100%' },
});
