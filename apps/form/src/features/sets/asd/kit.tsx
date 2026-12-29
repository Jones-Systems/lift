// Pieces every take is built from: the shared state, text that follows the reader's size, and controls of 44 points or more.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { kept, lastChange, NAME, OPTIONS, reduce, said, START, TEXT_SCALE, type Action, type Change, type Item, type SettingKey, type Settings, type State } from './data';
import { LOOKS, type Look, type Role } from './looks';

/* ---------- state ---------- */
type Setup = { look: Look; text: number; calm: boolean; s: State; act: (a: Action) => void; onScreen: (name: string) => void };
const Ctx = createContext<Setup | null>(null);
export function useForm() { const v = useContext(Ctx); if (!v) throw new Error('outside a take'); return v; }
export function FormProvider({ look, from, text, calm, onScreen, children }: { look: Look['id']; from?: State; text: number; calm: boolean; onScreen: (name: string) => void; children: ReactNode }) {
  const [s, act] = useReducer(reduce, from ?? START);
  const value = useMemo(() => ({ look: LOOKS[look], text: text * TEXT_SCALE[s.settings.text], calm, s, act, onScreen }), [look, text, calm, s, onScreen]);
  return <Ctx.Provider value={value}><View style={{ flex: 1, backgroundColor: value.look.paper }}>{children}</View></Ctx.Provider>;
}
/** Draws its children as they would look with other settings or fewer things. What is really set stays as it is. */
export function Trying({ settings, removed, children }: { settings: Partial<Settings>; removed: readonly string[]; children: ReactNode }) {
  const v = useForm(), next = useMemo(() => { const all = { ...v.s.settings, ...settings }; return { ...v, text: (v.text / TEXT_SCALE[v.s.settings.text]) * TEXT_SCALE[all.text], s: { ...v.s, settings: all, removed: [...v.s.removed, ...removed] } }; }, [v, settings, removed]);
  return <Ctx.Provider value={next}>{children}</Ctx.Provider>;
}
/** Tells the gallery which screen shows, on every change. */
export function useScreen(name: string) { const { onScreen } = useForm(); useEffect(() => { onScreen(name); }, [name, onScreen]); }
export function useSystemCalm(): boolean {
  const [calm, setCalm] = useState(() => Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    let here = true; AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (here) setCalm(on); }, () => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setCalm); return () => { here = false; sub.remove(); };
  }, []);
  return calm;
}
export function useSafe() {
  const { height } = useWindowDimensions(), given = useContext(SafeAreaInsetsContext);
  // The web preview has no status bar of its own, so it leaves the space a phone of that height would.
  if (Platform.OS === 'web') return height >= 740 ? { top: 52, bottom: 26 } : { top: 26, bottom: 12 };
  return { top: given?.top ?? 0, bottom: given?.bottom ?? 0 };
}

/* ---------- text and icons ---------- */
const whole = (t: string) => t.replace(/(\d) (lb|kg|AM|PM|in|cm)\b/g, '$1\u00a0$2').replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d)/g, '$1\u00a0$2');
export function Txt({ as = 'body', tone, style, children, ...rest }: TextProps & { as?: Role; tone?: string; style?: StyleProp<TextStyle> }) {
  const { look, text } = useForm(), [size, line, family] = look.type[as];
  // Lettering that is already large grows less than reading text.
  const k = as === 'title' || as === 'number' ? 1 + (text - 1) * 0.4 : as === 'head' ? 1 + (text - 1) * 0.75 : text;
  return <Text {...rest} accessibilityRole={rest.accessibilityRole ?? (as === 'title' ? 'header' : undefined)} style={[{ fontSize: size * k, lineHeight: line * k, fontFamily: family, color: tone ?? look.ink }, as === 'number' && st.tabular, style]}>{typeof children === 'string' ? whole(children) : children}</Text>;
}
export function Glyph({ name, size = 22, tone }: { name: IconName; size?: number; tone?: string }) { const { look, text } = useForm(); return <View style={{ flexShrink: 0 }}><Icon name={name} size={Math.round(size * (1 + (text - 1) * 0.5))} color={tone ?? look.ink} /></View>; }

/* ---------- motion ---------- */
/** Arrives with a short rise. With reduced motion it is simply there. */
export function Arrive({ children, style, from = 10, delay = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; delay?: number }) {
  const { calm, look } = useForm(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const run = Animated.timing(v, { toValue: 1, duration: look.id === 'refined' ? 420 : 240, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, delay, look.id, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A brief tint on the thing that just changed, never on first sight. */
export function Wash({ on, children, style }: { on: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { look, calm } = useForm(), v = useRef(new Animated.Value(0)).current, seen = useRef(on);
  useEffect(() => { if (Object.is(seen.current, on)) return; seen.current = on; v.setValue(1); Animated.timing(v, { toValue: 0, duration: calm ? 1 : 1100, delay: calm ? 900 : 300, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(); }, [on, calm, v]);
  return <Animated.View style={[{ flexShrink: 1, marginHorizontal: -6, paddingHorizontal: 6, borderRadius: look.small, backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [`${look.wash}00`, look.wash] }) }, style]}>{children}</Animated.View>;
}

/* ---------- screens ---------- */
export function Page({ children, back, onBack, right, foot, tone, testID }: { children: ReactNode; back?: string; onBack?: () => void; right?: ReactNode; foot?: ReactNode; tone?: string; testID?: string }) {
  const { look } = useForm(), safe = useSafe();
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: tone ?? look.paper }}>
      <ScrollView style={st.fill} contentContainerStyle={{ paddingTop: safe.top, paddingHorizontal: look.edge, paddingBottom: foot ? 24 : safe.bottom + 28, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {onBack || right ? <View style={st.bar}>{onBack ? <Link icon="arrow-left" label={back ?? 'Back'} onPress={onBack} style={{ marginLeft: -10 }} tone={look.ink} /> : <View />}{right}</View> : null}
        <Arrive style={{ flexGrow: 1 }}>{children}</Arrive>
      </ScrollView>
      {foot ? <View style={{ paddingHorizontal: look.edge, paddingTop: 10, paddingBottom: safe.bottom, backgroundColor: tone ?? look.paper, gap: 8 }}>{foot}</View> : null}
    </View>
  );
}
/** A panel from the bottom for one decision. The screen behind stays where it was. */
export function Sheet({ children, onClose, label: spoken }: { children: ReactNode; onClose: () => void; label: string }) {
  const { look } = useForm(), safe = useSafe(), { height } = useWindowDimensions();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: look.scrim }]} />
      <Arrive from={40} style={[st.sheet, { maxHeight: height - safe.top - 12, backgroundColor: look.paper, borderTopLeftRadius: look.corner + 6, borderTopRightRadius: look.corner + 6 }]}>
        <ScrollView accessibilityLabel={spoken} contentContainerStyle={{ padding: look.edge, paddingBottom: safe.bottom + 14, gap: 14 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </Arrive>
    </View>
  );
}
export function TabBar<T extends string>({ tabs, on, onTab }: { tabs: readonly { id: T; name: string; icon: IconName }[]; on: T; onTab: (id: T) => void }) {
  const { look } = useForm(), safe = useSafe();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingBottom: Math.max(6, safe.bottom - 12), paddingTop: 6, paddingHorizontal: 12, backgroundColor: look.lifted }}>
      {tabs.map((tab) => <Pressable key={tab.id} testID={`tab-${tab.id}`} accessibilityRole="tab" accessibilityState={{ selected: tab.id === on }} onPress={() => onTab(tab.id)} style={({ pressed }) => [st.tab, pressed && { opacity: 0.6 }]}>
        <Glyph name={tab.icon} tone={tab.id === on ? look.deep : look.soft} /><Text style={{ fontSize: 13, lineHeight: 17, fontFamily: look.type.strong[2], color: tab.id === on ? look.deep : look.soft }}>{tab.name}</Text>
      </Pressable>)}
    </View>
  );
}

/* ---------- controls ---------- */
/** The app's own button: its face sinks into its lip while a finger is down. */
export function Button({ label: text, onPress, kind = 'main', icon, disabled, testID, style }: { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'alert'; icon?: IconName; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { look } = useForm(), [face, lip, ink] = { main: [look.deep, look.deepDown, look.onDeep], quiet: [look.quiet, look.quietDown, look.ink], alert: [look.alert, look.ink, look.onDeep] }[kind];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[{ maxWidth: '100%' }, style]}>
      {({ pressed }) => <View style={[st.lip, { backgroundColor: lip }, disabled && st.off]}><View style={[st.button, { backgroundColor: face }, pressed && st.sunk]}>
        {icon ? <Glyph name={icon} size={20} tone={ink} /> : null}<Txt as="strong" tone={ink} style={{ textAlign: 'center', flexShrink: 1 }}>{text}</Txt>
      </View></View>}
    </Pressable>
  );
}
export function Link({ label: text, onPress, icon, tone, style, testID, spoken }: { label: string; onPress: () => void; icon?: IconName; tone?: string; style?: StyleProp<ViewStyle>; testID?: string; spoken?: string }) {
  const { look } = useForm(), ink = tone ?? look.deep;
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? text} onPress={onPress} style={({ pressed }) => [st.link, { borderRadius: look.small }, pressed && { backgroundColor: look.quiet }, style]}>
    {icon ? <Glyph name={icon} size={19} tone={ink} /> : null}<Txt as="smallStrong" tone={ink} style={{ flexShrink: 1 }}>{text}</Txt></Pressable>;
}
/** A few answers side by side. The chosen one is filled and ticked, so colour is never the only sign. */
export function Pick<K extends SettingKey>({ setting, tall, flat }: { setting: K; tall?: boolean; flat?: boolean }) {
  const { s, act } = useForm();
  return <Choose name={NAME[setting]} tall={tall} flat={flat} value={s.settings[setting] as string | number | boolean} options={OPTIONS[setting] as readonly { value: string | number | boolean; label: string }[]} onPick={(to) => act({ do: 'set', key: setting, to: to as Settings[SettingKey] })} testID={`set-${setting}`} />;
}
export function Choose<V extends string | number | boolean>({ name, value, options, onPick, tall, flat, testID }: { /** One line that never wraps, for a row that slides. */ flat?: boolean; name: string; value: V | null; options: readonly { value: V; label: string; detail?: string }[]; onPick: (v: V) => void; tall?: boolean; testID?: string }) {
  const { look } = useForm();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={name} style={tall ? { gap: 6 } : flat ? { flexDirection: 'row', gap: 8 } : st.wrap}>
      {options.map((o) => { const on = o.value === value, ink = on ? look.onDeep : look.ink;
        return (
          <Pressable key={String(o.value)} testID={testID ? `${testID}-${String(o.value)}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onPick(o.value)}
            style={({ pressed }) => [st.choice, tall && { justifyContent: 'flex-start', paddingVertical: 11 }, { borderRadius: tall ? look.small : 24, backgroundColor: on ? look.deep : look.quiet }, pressed && { opacity: 0.75 }]}>
            {on ? <Glyph name="check" size={18} tone={ink} /> : null}
            <View style={{ flexShrink: 1 }}><Txt as="smallStrong" tone={ink}>{o.label}</Txt>{o.detail ? <Txt as="small" tone={on ? ink : look.soft}>{o.detail}</Txt> : null}</View>
          </Pressable>); })}
    </View>
  );
}
export function Switch({ on, onPress, name, testID }: { on: boolean; onPress: () => void; name: string; testID?: string }) {
  const { look, calm } = useForm(), v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: on ? 1 : 0, duration: calm ? 1 : 170, useNativeDriver: false }).start(); }, [on, calm, v]);
  return <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel={name} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress} style={st.switchHit}>
    <Animated.View style={[st.track, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: ['#7c8c8d', look.deep] }) }]}><Animated.View style={[st.knob, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }] }]} /></Animated.View></Pressable>;
}
export function Field({ value, onChange, name, hint, code, secret, onSubmit, testID, autoFocus }: { value: string; onChange: (t: string) => void; name: string; hint?: string; code?: boolean; secret?: boolean; onSubmit?: () => void; testID?: string; autoFocus?: boolean }) {
  const { look, text } = useForm(), [size, , family] = look.type.body;
  return <TextInput testID={testID} accessibilityLabel={name} placeholder={hint} placeholderTextColor={look.soft} value={value} onChangeText={onChange} onSubmitEditing={onSubmit} secureTextEntry={secret} keyboardType={code ? 'number-pad' : 'default'} autoCapitalize="none" autoCorrect={false} autoFocus={autoFocus} autoComplete={code ? 'one-time-code' : secret ? 'current-password' : 'off'}
    style={[st.field, { fontSize: size * text, fontFamily: family, color: look.ink, backgroundColor: look.lifted, borderColor: '#7c8c8d', borderRadius: 18, minHeight: 54 }]} />;
}

/* ---------- what changed, with its way back ---------- */
export function Undo({ change, words }: { change: Change | null; words?: string }) {
  const { act } = useForm();
  if (!change) return null;
  return <Done key={change.id} text={words ?? `${NAME[change.key]}: ${said(change.key, change.to as never)}`} onUndo={() => act({ do: 'undo', id: change.id })} />;
}
export function UndoFor({ keys, words }: { keys: SettingKey[]; words?: string }) { const { s } = useForm(); return <Undo change={lastChange(s, ...keys)} words={words} />; }
export function Done({ text, onUndo, undoLabel = 'Undo' }: { text: string; onUndo?: () => void; undoLabel?: string }) {
  const { look } = useForm();
  return <Arrive from={4}><View style={st.done}><View style={[st.row, { gap: 8, flexShrink: 1 }]}><Glyph name="check" size={18} tone={look.deep} /><Txt as="small" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>{text}</Txt></View>{onUndo ? <Link testID="undo" label={undoLabel} icon="undo-2" onPress={onUndo} /> : null}</View></Arrive>;
}
/** Something went wrong: what happened, and what is still true. */
export function Trouble({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  const { look } = useForm();
  return <Arrive><View accessibilityLiveRegion="polite" style={{ backgroundColor: look.alertWash, borderRadius: look.small, padding: 14, gap: 4 }}><View style={st.row}><Glyph name="circle-alert" size={20} tone={look.alert} /><Txt style={{ flex: 1 }}>{text}</Txt></View>{action && onAction ? <Link label={action} onPress={onAction} tone={look.alert} style={{ marginLeft: 20 }} /> : null}</View></Arrive>;
}
export function openLink(url: string) { void Linking.openURL(url).catch(() => undefined); }

/** Removing things, with the way back kept until the reader leaves the page. */
export type Removed = { ids: string[]; text: string };
export function useRemoval(was: Removed | null = null) {
  const { s, act } = useForm(), [last, setLast] = useState<Removed | null>(was);
  const remove = useCallback((items: readonly Item[], text: string) => { const ids = items.map((i) => i.id); act({ do: 'remove', ids }); setLast({ ids, text }); }, [act]);
  const back = useCallback(() => { if (last) act({ do: 'putBack', ids: last.ids }); setLast(null); }, [act, last]);
  return { remove, last: last && last.ids.some((id) => s.removed.includes(id)) ? last : null, back, clear: () => setLast(null) };
}
export const useKept = () => { const { s } = useForm(); return { of: (g: Item['group']) => kept(s, g), all: kept(s) }; };

export const st = StyleSheet.create({
  fill: { flex: 1 }, tabular: { fontVariant: ['tabular-nums'] }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginBottom: 4 }, sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 50, gap: 2 }, lip: { borderRadius: 30, paddingBottom: 5 }, button: { minHeight: 53, borderRadius: 30, paddingHorizontal: 22, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, sunk: { transform: [{ translateY: 4 }] }, off: { opacity: 0.45 },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' }, choice: { minHeight: 46, maxWidth: '100%', paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  switchHit: { minHeight: 48, minWidth: 60, alignItems: 'center', justifyContent: 'center' }, track: { width: 54, height: 32, borderRadius: 16, padding: 3 }, knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' },
  field: { borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 12, width: '100%' }, done: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});
