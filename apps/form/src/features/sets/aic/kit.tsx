// The pieces the ten takes are built from. They follow Open Mat's controls: the same button, composer, pills and tab bar.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { ScreenId } from '../../../types';
import { SimulatedChrome, TABS } from '../../../variants/a/frame';
import { Icon, type IconName } from '../../shared/icons';
import { ASK, ASK_WARM, guideFor, initial, NO_GUIDE, RECEIVER, reduce, TO_CONFIRM, type Action, type Kind, type State } from './model';
import { CLEAR, faces, k, MOST, phone, rad, skins, sp, type Role, type Skin, type StyleId } from './tokens';

/* ---------------- where a take is drawn ---------------- */

export type Env = Readonly<{ style: StyleId; skin: Skin; scale: number; calm: boolean; width: number; height: number; top: number; bottom: number }>;
const EnvContext = createContext<Env>({ style: 'standard', skin: skins.standard, scale: 1, calm: true, ...phone, top: k.safeTop, bottom: k.safeBottom });
export const EnvProvider = EnvContext.Provider;
export const useEnv = () => useContext(EnvContext);
export const useSkin = () => useEnv().skin;
/** At large text, things that sit side by side go under each other. */
export const useRoomy = () => useEnv().scale > k.roomy;

export function useAic(...first: Action[]): [State, (...a: Action[]) => void] {
  const [state, step] = useReducer((s: State, list: Action[]) => list.reduce(reduce, s), initial, (s) => first.reduce(reduce, s));
  return [state, useCallback((...a: Action[]) => step(a), [])];
}

/* ---------------- text ---------------- */

export type TProps = TextProps & { r?: Role; c?: keyof Skin; style?: StyleProp<TextStyle> };
export function T({ r = 'body', c, style, ...rest }: TProps) {
  const { style: id, skin, scale } = useEnv(), f = faces[id][r], n = Math.min(scale, MOST[r] ?? scale);
  return <Text {...rest} allowFontScaling={scale === 1} maxFontSizeMultiplier={MOST[r]} style={[{ ...f, fontSize: f.fontSize * n, lineHeight: f.lineHeight * n, color: skin[c ?? 'ink'] }, style]} />;
}
export const Title = ({ children, r = 'title', style }: { children: ReactNode; r?: Role; style?: StyleProp<TextStyle> }) => <T r={r} accessibilityRole="header" style={style}>{children}</T>;
/** Who receives one kind of thing. The name is not decided, so it is marked as a gap wherever it appears. */
export function Who({ kind, first }: { kind: Kind; /** Starts a line, so it takes a capital. */ first?: boolean }) {
  const skin = useSkin(), name = RECEIVER[kind] ?? '';
  return <>{first ? name.charAt(0).toUpperCase() + name.slice(1) : name} <Text style={[s.gap, { backgroundColor: skin.mark, textDecorationColor: skin.edge }]}>{TO_CONFIRM}</Text></>;
}

/* ---------------- motion ---------------- */

/** Comes in once, to show what changed, and then stays still. With less motion it is simply there. */
export function Show({ children, order = 0, style, still, testID }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; still?: boolean; testID?: string }) {
  const { calm } = useEnv(), v = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (!calm) v.value = withDelay(order * k.stagger, withTiming(1, { duration: k.show })); }, [calm, order, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: still ? [] : [{ translateY: (1 - v.value) * k.rise }] }));
  return <Reanimated.View testID={testID} style={[style, a]}>{children}</Reanimated.View>;
}
/** A full-screen tone that changes calmly. */
function Ground({ color, children }: { color: string; children: ReactNode }) {
  const { calm } = useEnv(), v = useSharedValue(1), [pair, setPair] = useState<[string, string]>([color, color]);
  useEffect(() => { setPair((p) => (p[1] === color ? p : [p[1], color])); }, [color]);
  useEffect(() => { if (pair[0] === pair[1] || calm) { v.value = 1; return; } v.value = 0; v.value = withTiming(1, { duration: k.tone }); }, [pair, calm, v]);
  const a = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.value, [0, 1], pair) }));
  return <Reanimated.View style={[s.fill, { backgroundColor: pair[1] }, a]}>{children}</Reanimated.View>;
}

/* ---------------- controls ---------------- */

type Press = { label: string; onPress: () => void; testID?: string; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string };
/** `solid` for the one step that moves on; `soft` where two answers must weigh the same; `line` for a reply to tap. */
export function Btn({ label, onPress, testID, icon, disabled, style, hint, kind = 'solid' }: Press & { kind?: 'solid' | 'soft' | 'line' | 'link' }) {
  const skin = useSkin(), solid = kind === 'solid', ink = disabled ? skin.soft : solid ? skin.onAccent : kind === 'link' ? skin.accent : skin.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [kind === 'link' ? s.link : kind === 'line' ? s.pill : s.button, solid && { backgroundColor: disabled ? skin.quiet : pressed ? skin.down : skin.accent },
        kind === 'soft' && { backgroundColor: pressed ? skin.deep : skin.panel, borderColor: skin.edge, borderWidth: k.line }, kind === 'line' && { borderColor: skin.edge, backgroundColor: pressed ? skin.tint : skin.panel }, pressed && kind === 'link' && s.dim, style]}>
      {icon ? <Icon name={icon} size={k.iconSmall} color={ink} /> : null}
      <T r={kind === 'solid' || kind === 'soft' ? 'button' : 'strong'} style={[{ color: ink }, kind !== 'link' && s.middle, s.shrink]}>{label}</T>
    </Pressable>
  );
}
/** Yes and no. Always the same size, weight and colour, so neither is the easy one. */
export function Pair({ no, yes, stack, style }: { no: Press; yes: Press; stack?: boolean; style?: StyleProp<ViewStyle> }) {
  const roomy = useRoomy() || stack;
  return <View style={[roomy ? s.col : s.row, style]}><Btn kind="soft" {...no} style={!roomy && s.even} /><Btn kind="soft" {...yes} style={!roomy && s.even} /></View>;
}
export function IconBtn({ icon, label, onPress, testID, fill, color, disabled }: { icon: IconName; label: string; onPress: () => void; testID?: string; fill?: string; color?: string; disabled?: boolean }) {
  const skin = useSkin();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.round, { backgroundColor: fill }, pressed && s.dim]}><Icon name={icon} size={k.icon} color={color ?? skin.ink} /></Pressable>
  );
}
/** What just changed, with the way back beside it. */
export function Undone({ text, onUndo, testID = 'undo' }: { text: string; onUndo?: () => void; testID?: string }) {
  return (
    <Show style={s.undone}>
      <T accessibilityLiveRegion="polite" style={s.shrink}>{text}</T>
      {onUndo ? <Btn kind="link" label="Undo" icon="undo-2" onPress={onUndo} testID={testID} /> : null}
    </Show>
  );
}
export function Choice<V extends string>({ value, options, onChange, label, testID }: { value: V | null; options: readonly { value: V; label: string; a11y?: string }[]; onChange: (v: V) => void; label: string; testID: string }) {
  const skin = useSkin(), roomy = useRoomy();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.track, { backgroundColor: skin.quiet }, roomy && s.trackRoomy]}>
      {options.map((o) => (
        <Pressable key={o.value} testID={`${testID}-${o.value}`} accessibilityRole="radio" accessibilityLabel={o.a11y} accessibilityState={{ checked: o.value === value }} onPress={() => onChange(o.value)}
          style={[s.seg, roomy && s.segRoomy, o.value === value && { backgroundColor: skin.panel, borderColor: skin.accent }]}>
          <T r="strong" style={[s.middle, { color: o.value === value ? skin.ink : skin.soft }]}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** Open Mat's composer. Coach always offers a couple of taps above it. */
export function Composer({ value, onChange, onSend, placeholder = 'Ask Coach', label = 'Send', mic, chips = [], testID = 'composer' }: {
  value: string; onChange: (v: string) => void; onSend: () => void; placeholder?: string; label?: string; mic?: () => void; chips?: readonly string[]; testID?: string;
}) {
  const env = useEnv(), { skin } = env, f = faces[env.style].body, ready = value.trim().length > 0, line = f.lineHeight * env.scale;
  const rows = Math.min(4, Math.max(1, Math.ceil(value.length * env.scale / k.perLine)));
  return (
    <View style={s.composer}>
      {chips.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.chipsHost} contentContainerStyle={s.chips}>{chips.map((c, i) => <Btn key={c} kind="line" label={c} onPress={() => onChange(c)} testID={`chip-${i}`} style={{ maxWidth: env.width * k.chipWide }} />)}</ScrollView> : null}
      <View style={[s.field, { borderColor: skin.edge, backgroundColor: skin.panel }]}>
        <TextInput testID={testID} accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={skin.soft} multiline
          style={[s.input, { fontFamily: f.fontFamily, fontSize: f.fontSize * env.scale, lineHeight: line, color: skin.ink, height: rows * line + sp.s24 }, Platform.OS === 'web' && WEB_INPUT]} />
        {mic && !ready ? <IconBtn icon="mic" label="Speak instead" onPress={mic} testID="mic" fill={skin.tint} color={skin.accent} />
          : <IconBtn icon="send" label={label} onPress={onSend} disabled={!ready} testID="send" fill={ready ? skin.accent : skin.tint} color={ready ? skin.onAccent : skin.soft} />}
      </View>
    </View>
  );
}
const WEB_INPUT = { outlineStyle: 'none', resize: 'none' } as unknown as TextStyle;

/* ---------------- a screen ---------------- */

type AppState = { tab: ScreenId; home: ScreenId; go: (t: ScreenId) => void };
const AppContext = createContext<AppState>({ tab: 'coach', home: 'coach', go: () => undefined });
export const useApp = () => useContext(AppContext);
/** The small app round a take. Every other tab opens and works, whatever has been answered. */
export function App({ home, children }: { home: ScreenId; children: ReactNode }) {
  const [tab, go] = useState<ScreenId>(home), value = useMemo(() => ({ tab, home, go }), [tab, home]);
  return (
    <AppContext.Provider value={value}>
      <View style={[s.fill, tab !== home && s.hidden]}>{children}</View>
      {tab === home ? null : <Away key={tab} tab={tab} />}
    </AppContext.Provider>
  );
}
function TabBar() {
  const { skin, bottom } = useEnv(), { tab, go } = useApp();
  return (
    <View accessibilityRole="tablist" style={[s.tabs, { paddingBottom: bottom, backgroundColor: skin.panel, borderTopColor: skin.quiet }]}>
      {TABS.map((x) => (
        <Pressable key={x.id} testID={`tab-${x.id}`} accessibilityRole="tab" accessibilityLabel={x.label} accessibilityState={{ selected: x.id === tab }} onPress={() => go(x.id)} style={s.tab}>
          <View style={[s.tabPill, x.id === tab && { backgroundColor: skin.tint }]}><Icon name={x.icon} size={k.iconSmall} color={x.id === tab ? skin.accent : skin.ink} /></View>
          <T r="tab" numberOfLines={1} style={{ color: x.id === tab ? skin.accent : skin.ink }}>{x.label}</T>
        </Pressable>
      ))}
    </View>
  );
}
export function Screen({ children, footer, head, tone, tabs = true, scroll = true, testID, follow, pin }: {
  children: ReactNode; footer?: ReactNode; /** Keeps the footer in place even when large text leaves little room, as a set's controls must be. */ pin?: boolean; head?: ReactNode; tone?: string; tabs?: boolean; scroll?: boolean; testID?: string; /** When this changes, the page follows to its end, as a conversation does. */ follow?: unknown;
}) {
  const { skin, top, bottom, height, calm } = useEnv(), ref = useRef<ScrollView>(null), was = useRef(follow);
  useEffect(() => { if (was.current === follow) return undefined; was.current = follow; const h = setTimeout(() => ref.current?.scrollToEnd({ animated: !calm }), k.settle); return () => clearTimeout(h); }, [follow, calm]);
  // At large text the answers come after the words they are about, so nothing covers what has to be read first.
  const after = useRoomy() && scroll && !pin && !!footer;
  const body = <View style={[s.pad, !scroll && s.fill]}>{children}{after ? <View style={[s.after, !tabs && { marginBottom: bottom }]}>{footer}</View> : null}</View>;
  return (
    <Ground color={tone ?? skin.paper}>
      <View testID={testID} style={[s.fill, { paddingTop: top }]}>
        {head}
        {scroll ? <ScrollView ref={ref} style={s.fill} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{body}</ScrollView> : body}
        {footer && !after ? <View style={[s.pad, s.footer, !tabs && { paddingBottom: Math.max(bottom, sp.s12) }]}>{footer}</View> : null}
        {tabs ? <TabBar /> : null}
      </View>
      {height >= k.tall ? <SimulatedChrome /> : null}
    </Ground>
  );
}
/** Open Mat's nav row: where you are, and one way back. */
export function Nav({ title, back, right }: { title?: string; back?: { label: string; onPress: () => void; icon?: IconName }; right?: ReactNode }) {
  const skin = useSkin();
  return (
    <View style={s.nav}>
      {back ? <Pressable testID="back" accessibilityRole="button" accessibilityLabel={back.label} onPress={back.onPress} style={({ pressed }) => [s.back, pressed && s.dim]}><Icon name={back.icon ?? 'chevron-left'} size={k.icon} color={skin.ink} /><T r="strong" numberOfLines={1} style={s.shrink}>{back.label}</T></Pressable> : <T r="strong">{title}</T>}
      {right ?? null}
    </View>
  );
}
/** What the person said, on the right as in Open Mat's Coach. */
export function Mine({ children }: { children: ReactNode }) {
  const skin = useSkin();
  return <View style={[s.mine, { backgroundColor: skin.tint }]}><T>{children}</T></View>;
}
/** Where an answer came from. */
export function From({ ai, note }: { ai: boolean; note?: string }) {
  const skin = useSkin();
  return <View style={s.from}><Icon name={ai ? 'arrow-up-right' : 'bookmark'} size={k.iconSmall} color={skin.soft} /><T r="small" c="soft" style={s.shrink}>{note ?? (ai ? 'Written by AI' : 'From the written guide on this phone')}</T></View>;
}
/** One quiet line with an icon in front. */
export function Note({ icon, children, c = 'soft' }: { icon: IconName; children: ReactNode; c?: keyof Skin }) {
  const skin = useSkin();
  return <View style={s.note}><View style={s.noteIcon}><Icon name={icon} size={k.iconSmall} color={skin[c]} /></View><T c={c} style={s.fill}>{children}</T></View>;
}

/* ---------------- the rest of the app ---------------- */

export const LIFTS = [['Back squat', '3 × 6 at 60 kg'], ['Bench press', '3 × 8 at 40 kg'], ['Bent-over row', '3 × 8 at 35 kg']] as const;
const DAYS = [['Squat, press and row', 'Today'], ['Deadlift and overhead press', 'Thursday 31 December'], ['Lunges, push-ups and calves', 'Saturday 2 January']] as const;
const PAST = [['Deadlift and overhead press', 'Sunday 27 December · 9 sets'], ['Squat, press and row', 'Thursday 24 December · 9 sets'], ['Lunges, push-ups and calves', 'Tuesday 22 December · 8 sets']] as const;
/** Workouts, logging, the plan and history never wait for an answer about AI. */
function Away({ tab }: { tab: ScreenId }) {
  return tab === 'coach' ? <GuideCoach /> : <AwayPage tab={tab} />;
}
function GuideCoach() {
  const [text, setText] = useState(''), [q, setQ] = useState<string | null>(null);
  return (
    <Screen testID="away-coach" head={<Nav title="Coach" />} footer={<Composer value={text} onChange={setText} onSend={() => { setQ(text); setText(''); }} chips={text ? [] : [ASK_WARM, ASK]} />}>
      {q ? <Show key={q} style={s.col}><Mine>{q}</Mine><T>{guideFor(q) ?? NO_GUIDE}</T><From ai={false} /></Show> : <><Title>Ask about today.</Title><T c="soft" style={s.m8}>Coach answers from the written guide on this phone.</T></>}
    </Screen>
  );
}
function AwayPage({ tab }: { tab: ScreenId }) {
  const [done, setDone] = useState<readonly number[]>([]), skin = useSkin();
  const page = tab === 'plan' ? { title: 'This week', rows: DAYS } : tab === 'progress' ? { title: 'What you’ve done', rows: PAST } : null;
  return (
    <Screen testID={`away-${tab}`} head={<Nav title={TABS.find((x) => x.id === tab)?.label} />}>
      <Title>{page?.title ?? 'Squat, press and row'}</Title>
      <View style={s.list}>
        {page ? page.rows.map(([a, b]) => <View key={b}><T r="strong">{a}</T><T c="soft">{b}</T></View>)
          : LIFTS.map(([name, sets], i) => (
            <View key={name} style={s.awayRow}>
              <View style={s.fill}><T r="strong">{name}</T><T c="soft">{sets}</T></View>
              <Btn kind="line" label={done.includes(i) ? 'Logged' : 'Log'} icon={done.includes(i) ? 'check' : undefined} testID={`away-log-${i}`} style={done.includes(i) ? { backgroundColor: skin.tint } : undefined} onPress={() => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />
            </View>
          ))}
      </View>
      <T c="soft" style={s.gapTop}>None of this needs AI. It works the same whatever you choose.</T>
    </Screen>
  );
}

/* ---------------- telling a framing page which take is on screen ---------------- */

const TitleContext = createContext('');
export const TitleProvider = TitleContext.Provider;
/** Repeats the take's title on load and on every change of screen. */
export function useScreen(step: string) {
  const title = useContext(TitleContext);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.parent || window.parent === window) return undefined;
    // After the gallery's own message, so the take's name is the one that stays.
    const h = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0);
    return () => clearTimeout(h);
  }, [title, step]);
}

export const s = StyleSheet.create({
  fill: { flex: 1 }, hidden: { display: 'none' }, shrink: { flexShrink: 1 }, middle: { textAlign: 'center' }, dim: { opacity: k.pressed }, faded: { opacity: k.faded }, even: { flex: 1 }, struck: { textDecorationLine: 'line-through' },
  gap: { textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
  row: { flexDirection: 'row', gap: sp.s12 }, col: { gap: sp.s12 }, pad: { paddingHorizontal: k.gutter }, scroll: { flexGrow: 1, paddingBottom: sp.s24 }, after: { marginTop: sp.s24, gap: sp.s12 }, footer: { paddingTop: sp.s8, paddingBottom: sp.s12, gap: sp.s12 },
  button: { minHeight: k.button, borderRadius: rad.button, paddingHorizontal: sp.s16, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  link: { minHeight: k.target, minWidth: k.target, flexDirection: 'row', alignItems: 'center', gap: sp.s8, alignSelf: 'flex-start' },
  pill: { minHeight: k.target, borderRadius: rad.message, borderWidth: k.line, paddingHorizontal: sp.s16, paddingVertical: sp.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, alignSelf: 'flex-start' },
  round: { width: k.target, height: k.target, borderRadius: rad.capsule, alignItems: 'center', justifyContent: 'center' },
  undone: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.s16 },
  track: { flexDirection: 'row', borderRadius: rad.button, padding: sp.s4 }, trackRoomy: { flexWrap: 'wrap' }, seg: { flex: 1, minHeight: k.target, borderRadius: rad.message, borderWidth: k.line, borderColor: CLEAR, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s4 }, segRoomy: { flexBasis: k.half },
  composer: { gap: sp.s12 }, chipsHost: { flexGrow: 0, marginHorizontal: -k.gutter }, chips: { gap: sp.s8, paddingHorizontal: k.gutter, alignItems: 'center' }, field: { minHeight: k.button, borderRadius: rad.button, borderWidth: k.line, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: sp.s16, paddingRight: sp.s4, paddingVertical: sp.s4 }, input: { flex: 1, minHeight: k.target, paddingVertical: sp.s12 },
  tabs: { flexDirection: 'row', borderTopWidth: k.line }, tab: { flex: 1, minHeight: k.tab, alignItems: 'center', justifyContent: 'center', gap: sp.s2 }, tabPill: { width: k.pillW, height: k.pillH, borderRadius: rad.tabPill, alignItems: 'center', justifyContent: 'center' },
  nav: { minHeight: k.nav, paddingHorizontal: k.gutter, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s12, marginBottom: sp.s8 }, back: { minHeight: k.target, flexDirection: 'row', alignItems: 'center', gap: sp.s4, marginLeft: -sp.s8, flexShrink: 1 },
  mine: { maxWidth: k.bubble, alignSelf: 'flex-end', borderRadius: rad.message, borderBottomRightRadius: sp.s4, paddingHorizontal: sp.s16, paddingVertical: sp.s12 },
  from: { flexDirection: 'row', alignItems: 'center', gap: sp.s8 }, note: { flexDirection: 'row', gap: sp.s12 }, noteIcon: { paddingTop: sp.s2 },
  list: { marginTop: sp.s24, gap: sp.s20 }, awayRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: k.button }, gapTop: { marginTop: sp.s24 },
  m4: { marginTop: sp.s4 }, m8: { marginTop: sp.s8 }, m12: { marginTop: sp.s12 }, m16: { marginTop: sp.s16 }, m24: { marginTop: sp.s24 }, m32: { marginTop: sp.s32 }, m40: { marginTop: sp.s40 },
});
