// The controls the ten versions share. They are the app's own: round buttons, soft pills, the five tabs, quiet paper.
// The skin only shifts type, paper and the one accent.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { initialData, type Data } from './model';
import { refinedType, size, skins, sp, type, type Skin, type SkinId } from './tokens';

/* ---------------- skin, text size, motion ---------------- */
type Env = { skin: Skin; scale: number; calm: boolean; roomy: boolean };
const EnvContext = createContext<Env>({ skin: skins.standard, scale: 1, calm: true, roomy: false });
export const useEnv = () => useContext(EnvContext);
export const useSkin = () => useContext(EnvContext).skin;
export function EnvProvider({ id, scale, children }: { id: SkinId; scale: number; children: ReactNode }) {
  const [calm, setCalm] = useState(() => (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false));
  useEffect(() => {
    let on = true; AccessibilityInfo.isReduceMotionEnabled?.().then((x) => { if (on) setCalm(!!x); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (x) => setCalm(!!x)); return () => { on = false; sub?.remove?.(); };
  }, []);
  return <EnvContext.Provider value={{ skin: skins[id], scale, calm, roomy: scale > 1.3 }}>{children}</EnvContext.Provider>;
}

/* ---------------- text ---------------- */
export type Kind = 'number' | 'hero' | 'title' | 'head' | 'lead' | 'body' | 'strong' | 'small' | 'smallStrong' | 'tab';
export function Txt({ kind = 'body', tone = 'ink', center, style, children, ...rest }: { kind?: Kind; tone?: 'ink' | 'soft' | 'action' | 'onAction' | 'mark'; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode } & Omit<TextProps, 'style' | 'children'>) {
  const { skin, scale } = useEnv(), big = kind === 'number' || kind === 'hero' || kind === 'title' || kind === 'head', table = skin.id === 'refined' ? refinedType : type;
  const base = kind === 'body' || kind === 'strong' ? [skin.bodySize, Math.round(skin.bodySize * 1.47)] : kind === 'smallStrong' ? table.small : table[kind];
  // Titles grow less than reading text, so a large size still leaves room for what they name.
  const k = kind === 'tab' ? Math.min(scale, 1.15) : big ? 1 + (scale - 1) * (kind === 'head' ? 0.55 : 0.35) : scale;
  const family = big ? skin.display : kind === 'strong' || kind === 'smallStrong' || kind === 'tab' ? skin.strong : skin.text;
  return <Text {...rest} accessibilityRole={rest.accessibilityRole ?? (kind === 'hero' || kind === 'title' ? 'header' : undefined)} style={[{ fontFamily: family, fontSize: base[0] * k, lineHeight: base[1] * k, color: skin[tone] }, center && s.center, style]}>{children}</Text>;
}

/* ---------------- motion that explains, then stops ---------------- */
export function Rise({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return; } Animated.timing(v, { toValue: 1, duration: size.riseMs, delay: order * 45, useNativeDriver: Platform.OS !== 'web' }).start(); }, [calm, order, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [size.riseBy, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A width or height that moves to its new value once. */
export function useGlide(to: number): Animated.Value {
  const { calm } = useEnv(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) v.setValue(to); else Animated.timing(v, { toValue: to, duration: size.slideMs, useNativeDriver: false }).start(); }, [calm, to, v]);
  return v;
}

/* ---------------- controls ---------------- */
type PressProps = { onPress?: () => void; testID?: string; style?: StyleProp<ViewStyle> };
export function Btn({ label, onPress, tone = 'main', icon, testID, style, disabled }: PressProps & { label: string; tone?: 'main' | 'quiet' | 'plain'; icon?: IconName; disabled?: boolean }) {
  const { skin } = useEnv(), ink = tone === 'main' ? skin.onAction : skin.action;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.btn, tone === 'main' && { backgroundColor: skin.action }, tone === 'quiet' && { backgroundColor: skin.quiet }, tone === 'plain' && s.btnPlain, (pressed || disabled) && s.pressed, style]}>
      {icon ? <Icon name={icon} size={size.iconSmall} color={ink} /> : null}
      <Txt kind="strong" center style={[{ color: ink }, s.shrink]}>{label}</Txt>
    </Pressable>
  );
}
/** Quiet words that do something. */
export function Go({ label, onPress, testID, icon = 'chevron-right', style }: PressProps & { label: string; icon?: IconName | null }) {
  const { skin } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.go, pressed && s.pressed, style]}><Txt kind="strong" tone="action" style={s.shrink}>{label}</Txt>{icon ? <Icon name={icon} size={size.iconSmall} color={skin.action} /> : null}</Pressable>;
}
export function Pill({ label, selected, onPress, testID, role = 'button', style }: PressProps & { label: string; selected?: boolean; role?: 'button' | 'radio' | 'checkbox' }) {
  const { skin } = useEnv();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={role === 'button' ? { selected: !!selected } : { checked: !!selected }} onPress={onPress} style={({ pressed }) => [s.pill, { backgroundColor: selected ? skin.action : skin.quiet }, pressed && s.pressed, style]}>
      <Txt kind="strong" center style={{ color: selected ? skin.onAction : skin.ink }}>{label}</Txt>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, testID, filled, style }: PressProps & { icon: IconName; label: string; filled?: boolean }) {
  const { skin } = useEnv();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.icon, { backgroundColor: filled ? skin.raised : undefined }, pressed && s.pressed, style]}><Icon name={icon} size={size.icon} color={skin.ink} /></Pressable>;
}
/** A place to write, with a button to send it. */
export function Say({ placeholder, onSend, testID, start = '', label, button = 'arrow-right' }: { placeholder: string; label?: string; onSend: (text: string) => void; testID?: string; start?: string; button?: IconName }) {
  const { skin, scale } = useEnv(), [text, setText] = useState(start), send = () => { const x = text.trim(); if (x) { onSend(x); setText(''); } };
  return (
    <View style={[s.say, { backgroundColor: skin.field, borderColor: skin.line }]}>
      <TextInput testID={testID} accessibilityLabel={label ?? placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={skin.soft} style={[s.input, { color: skin.ink, fontFamily: skin.text, fontSize: skin.bodySize * Math.min(scale, 1.5) }]} />
      <IconBtn icon={button} label="Add this" onPress={send} testID={testID ? `${testID}-send` : undefined} />
    </View>
  );
}

/* ---------------- the screen ---------------- */
export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly [Tab, string, IconName][] = [['today', 'Today', 'house'], ['plan', 'Plan', 'calendar-days'], ['workout', 'Workout', 'dumbbell'], ['coach', 'Coach', 'message-circle'], ['progress', 'Progress', 'chart-no-axes-combined']];
export function TabBar({ at, onTab }: { at: Tab; onTab: (tab: Tab) => void }) {
  const { skin } = useEnv();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { backgroundColor: skin.raised }]}>
      {TABS.map(([id, label, icon]) => (
        <Pressable key={id} testID={`bsp-tab-${id}`} accessibilityRole="tab" accessibilityState={{ selected: at === id }} onPress={() => onTab(id)} style={({ pressed }) => [s.tab, pressed && s.pressed]}>
          <View style={[s.tabSpot, at === id && { backgroundColor: skin.markFaint }]}><Icon name={icon} size={size.icon} color={at === id ? skin.action : skin.ink} /></View>
          <Txt kind="tab" center numberOfLines={1} tone={at === id ? 'action' : 'ink'}>{label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}
/** One screen: an optional way back, content that scrolls, something pinned under it, and the tabs. */
export function Screen({ children, back, onBack, title, right, footer, tab, onTab, bg, scroll = true, testID, pad = true, over }: {
  children: ReactNode; /** A sheet over the whole screen. */ over?: ReactNode; /** Where the back button goes, in words. */ back?: string; onBack?: () => void; title?: string; right?: ReactNode; footer?: ReactNode; tab?: Tab; onTab?: (t: Tab) => void; bg?: string; scroll?: boolean; testID?: string; pad?: boolean;
}) {
  const { skin } = useEnv(), body = <View style={[s.grow, pad && s.gutter]}>{children}</View>;
  return (
    <View testID={testID} style={[s.fill, { backgroundColor: bg ?? skin.paper }]}>
      {onBack || title || right ? (
        <View style={s.top}>
          {onBack ? <Pressable testID="bsp-back" accessibilityRole="button" accessibilityLabel={back ? `Back to ${back}` : 'Back'} onPress={onBack} style={({ pressed }) => [s.back, pressed && s.pressed]}><Icon name="chevron-left" size={size.icon} color={skin.action} />{back ? <Txt kind="strong" tone="action" numberOfLines={1}>{back}</Txt> : null}</Pressable> : null}
          {title ? <Txt kind="strong" numberOfLines={1} style={[s.shrink, onBack ? null : s.titleAlone]}>{title}</Txt> : null}
          <View style={s.grow} />{right}
        </View>
      ) : <View style={s.topRoom} />}
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>{body}</ScrollView> : body}
      {footer ? <View style={[s.footer, { backgroundColor: bg ?? skin.paper }]}>{footer}</View> : null}
      {tab && onTab ? <TabBar at={tab} onTab={onTab} /> : null}
      {over}
    </View>
  );
}
/** Something short over the screen. Tapping outside or the close button puts it away. */
export function Sheet({ children, title, onClose, testID }: { children: ReactNode; title: string; onClose: () => void; testID?: string }) {
  const { skin } = useEnv();
  return (
    <View style={s.over} testID={testID} accessibilityViewIsModal>
      <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: skin.ink, opacity: size.dim }]} />
      <Rise style={s.sheetHost}><View style={[s.sheet, { backgroundColor: skin.raised }]}>
        <View style={s.sheetTop}><Txt kind="head" accessibilityRole="header" style={s.shrink}>{title}</Txt><View style={s.grow} /><IconBtn icon="x" label="Close" onPress={onClose} testID="bsp-close" /></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </View></Rise>
    </View>
  );
}
export const Row = ({ children, gap = 2, wrap, top, style }: { children: ReactNode; gap?: number; wrap?: boolean; top?: boolean; style?: StyleProp<ViewStyle> }) => <View style={[s.row, { gap: sp(gap) }, wrap && s.wrap, top && s.rowTop, style]}>{children}</View>;
export const Gap = ({ h = 4 }: { h?: number }) => <View style={{ height: sp(h) }} />;
/** Someone who prefers not to point or read opens this: the choices, one of which can be on. */
export function Choices({ options, value, onPick, testID }: { options: readonly (readonly [string, string])[]; value?: string | null; onPick: (id: string) => void; testID?: string }) {
  return <Row wrap>{options.map(([id, label]) => <Pill key={id} role="radio" testID={testID ? `${testID}-${id}` : undefined} label={label} selected={value === id} onPress={() => onPick(id)} />)}</Row>;
}

/** Drag or tap along a track. `step` names a position for a screen reader. */
export function Scrub({ value, max, onChange, name, label, testID }: { value: number; max: number; onChange: (v: number) => void; name: (v: number) => string; label: string; testID?: string }) {
  const { skin } = useEnv(), [wide, setWide] = useState(1), pick = (e: { nativeEvent: { locationX: number } }) => onChange(Math.max(0, Math.min(max, Math.round(((e.nativeEvent.locationX - sp(3)) / Math.max(1, wide - sp(6))) * max)))), x = sp(3) + ((wide - sp(6)) * value) / max;
  return (
    <View testID={testID} onLayout={(e) => setWide(e.nativeEvent.layout.width)} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: name(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false} onResponderGrant={pick} onResponderMove={pick} style={s.scrub}>
      <View pointerEvents="none" style={[s.track, { backgroundColor: skin.quiet }]} /><View pointerEvents="none" style={[s.track, s.trackOn, { width: x, backgroundColor: skin.markSoft }]} /><View pointerEvents="none" style={[s.thumb, { left: x - sp(3.5), backgroundColor: skin.action, borderColor: skin.paper }]} />
    </View>
  );
}

/* ---------------- one store, with undo beside every change ---------------- */
export type Store = { data: Data; /** Changes the notes. `at` is where Undo shows, `label` is what happened. */ act: (at: string, label: string, change: (d: Data) => void) => void; undo: () => void; last: { at: string; label: string } | null; clear: () => void };
export function useStore(start?: (d: Data) => void): Store {
  const [data, setData] = useState<Data>(() => { const d = initialData(); start?.(d); return d; }), [last, setLast] = useState<{ at: string; label: string } | null>(null), before = useRef<Data | null>(null), now = useRef(data); now.current = data;
  const act = useCallback((at: string, label: string, change: (d: Data) => void) => { before.current = now.current; const next = JSON.parse(JSON.stringify(now.current)) as Data; change(next); now.current = next; setData(next); setLast({ at, label }); }, []);
  const undo = useCallback(() => { if (before.current) { setData(before.current); before.current = null; } setLast(null); }, []), clear = useCallback(() => setLast(null), []);
  return { data, act, undo, last, clear };
}
/** What just changed, where it changed, with Undo. */
export function Undo({ store, at, style }: { store: Store; at: string; style?: StyleProp<ViewStyle> }) {
  const { skin } = useEnv(); if (store.last?.at !== at) return null;
  return <Rise style={style}><View accessibilityLiveRegion="polite" style={s.undo}><Icon name="check" size={size.iconSmall} color={skin.action} /><Txt kind="small" style={s.shrink}>{store.last.label}</Txt><Pressable testID="bsp-undo" accessibilityRole="button" onPress={store.undo} style={({ pressed }) => [s.undoBtn, pressed && s.pressed]}><Txt kind="smallStrong" tone="action">Undo</Txt></Pressable></View></Rise>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1, flexShrink: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, pressed: { opacity: size.pressed }, gutter: { paddingHorizontal: size.gutter },
  btn: { minHeight: size.button, borderRadius: size.round, paddingHorizontal: sp(6), paddingVertical: sp(3), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp(2) }, btnPlain: { minHeight: size.target },
  go: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: sp(1), alignSelf: 'flex-start', paddingVertical: sp(2) },
  pill: { minHeight: size.target, borderRadius: size.round, paddingHorizontal: sp(4.5), paddingVertical: sp(2.5), justifyContent: 'center' },
  icon: { width: size.target, height: size.target, borderRadius: size.round, alignItems: 'center', justifyContent: 'center' },
  say: { flexDirection: 'row', alignItems: 'center', minHeight: size.field, borderRadius: sp(7), borderWidth: size.hair, paddingLeft: sp(4.5), paddingRight: sp(0.5) }, input: { flex: 1, minHeight: size.target, paddingVertical: sp(2), outlineWidth: 0 },
  tabs: { flexDirection: 'row', paddingTop: sp(2), paddingBottom: sp(3), paddingHorizontal: sp(1) }, tab: { flex: 1, minHeight: size.target, alignItems: 'center', gap: sp(0.5) }, tabSpot: { width: sp(13), height: sp(7.5), borderRadius: size.round, alignItems: 'center', justifyContent: 'center' },
  top: { minHeight: size.target, marginTop: sp(3), flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp(3) }, topRoom: { height: sp(6) }, titleAlone: { paddingLeft: sp(2.5) }, back: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', paddingRight: sp(3), flexShrink: 1 },
  scroll: { flexGrow: 1, paddingBottom: sp(5) }, footer: { paddingHorizontal: size.gutter, paddingTop: sp(2), paddingBottom: sp(4), gap: sp(1) },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' }, sheetHost: { maxHeight: size.sheetMost }, sheet: { borderTopLeftRadius: size.sheetTop, borderTopRightRadius: size.sheetTop, maxHeight: '100%', paddingTop: sp(3) },
  sheetTop: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.gutter, paddingRight: sp(3) }, sheetBody: { paddingHorizontal: size.gutter, paddingBottom: sp(7), paddingTop: sp(1) },
  row: { flexDirection: 'row', alignItems: 'center' }, rowTop: { alignItems: 'flex-start' }, wrap: { flexWrap: 'wrap' },
  scrub: { height: size.target, justifyContent: 'center' }, track: { height: sp(2), borderRadius: size.round }, trackOn: { position: 'absolute', left: 0 }, thumb: { position: 'absolute', width: sp(7), height: sp(7), borderRadius: size.round, borderWidth: size.ring },
  undo: { flexDirection: 'row', alignItems: 'center', gap: sp(2), minHeight: size.target }, undoBtn: { minHeight: size.target, minWidth: size.target, justifyContent: 'center', paddingHorizontal: sp(2) },
});
