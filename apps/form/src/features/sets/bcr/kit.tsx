// The shared pieces of the cardio set: text, boxes, buttons, the app's tab bar, the walk clock and the stop screen. Layout
// belongs to each version; nothing here decides what a screen looks like.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { DAYS, TALKS, TODAY, type Talk } from './cardio';
import { frame, looks, sp, timing, type Look } from './tokens';

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
type EnvValue = { look: Look; scale: number; calm: boolean; short: boolean; width: number; height: number; stopOpen: boolean; openStop: () => void };
const EnvContext = createContext<EnvValue>({ look: looks.standard, scale: 1, calm: false, short: false, width: frame.width, height: frame.height, stopOpen: false, openStop: () => undefined });
export const useEnv = () => useContext(EnvContext);
/** Larger text from the phone's settings: rows that share a line may need two. */
export const useBig = () => useEnv().scale > 1.25;
export type VersionProps = { start: string };

/* ---------------- text and boxes ---------------- */

type TProps = {
  s?: number; f?: 'display' | 'body' | 'strong'; c?: string; lh?: number; center?: boolean; num?: boolean; lines?: number;
  head?: boolean; live?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; label?: string; testID?: string;
  /** The most this text may grow. Only for short labels in a fixed grid, such as the days of a week. */
  cap?: number;
};
/** Text grows with the chosen size. Big display text grows less, so a title never pushes the controls away. */
export function T({ s, f = 'body', c, lh, center, num, lines, head, live, style, children, label, testID, cap = 9 }: TProps) {
  const { look, scale } = useEnv(), size = s ?? look.base, k = Math.min(cap, size >= 40 ? Math.min(scale, 1.15) : size >= 26 ? Math.min(scale, 1.35) : scale);
  const lead = lh ?? (size >= 40 ? 1.06 : size >= 26 ? 1.16 : size >= 21 ? 1.28 : look.lead), px = Math.round(size * k);
  return (
    <Text testID={testID} accessibilityRole={head ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label} numberOfLines={lines}
      maxFontSizeMultiplier={1} style={[{ fontFamily: look[f], color: c ?? look.ink, fontSize: px, lineHeight: Math.round(px * lead) }, center && st.center, num && (f !== 'display' || look.name !== 'clinical') && st.num, style]}>{children}</Text>
  );
}
type BoxProps = {
  row?: boolean; g?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mt?: number; mb?: number; flex?: number; bg?: string; r?: number; w?: ViewStyle['width']; h?: number; minH?: number;
  al?: ViewStyle['alignItems']; ju?: ViewStyle['justifyContent']; wrap?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; testID?: string; label?: string;
};
export function Box({ row, g, p, px, py, pt, pb, pl, pr, mt, mb, flex, bg, r, w, h, minH, al, ju, wrap, style, children, testID, label }: BoxProps) {
  return (
    <View testID={testID} accessible={label ? true : undefined} accessibilityLabel={label} style={[{
      flexDirection: row ? 'row' : 'column', gap: g, padding: p, paddingHorizontal: px, paddingVertical: py, paddingTop: pt, paddingBottom: pb, paddingLeft: pl, paddingRight: pr, marginTop: mt, marginBottom: mb,
      flex, backgroundColor: bg, borderRadius: r, width: w, height: h, minHeight: minH, alignItems: al, justifyContent: ju, flexWrap: wrap ? 'wrap' : undefined }, style]}>{children}</View>
  );
}
export function Tap({ onPress, label, hint, on, role = 'button', style, children, disabled, testID }: {
  onPress: () => void; label: string; hint?: string; on?: boolean; role?: 'button' | 'radio' | 'tab' | 'checkbox'; style?: StyleProp<ViewStyle>; children: ReactNode; disabled?: boolean; testID?: string;
}) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress}
      accessibilityState={role === 'tab' ? { selected: !!on, disabled } : role === 'button' ? { disabled } : { checked: !!on, disabled }}
      style={({ pressed }) => [st.tap, style, pressed && st.pressed, disabled && st.disabled]}>{children}</Pressable>
  );
}
export function Btn({ label, onPress, kind = 'main', icon, bg, c, grow, disabled, small, testID }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'text'; icon?: IconName; bg?: string; c?: string; grow?: boolean; disabled?: boolean; small?: boolean; testID?: string;
}) {
  const { look, short } = useEnv(), ink = c ?? (kind === 'main' ? look.onAccent : kind === 'quiet' ? look.ink : look.accent);
  return (
    <Tap testID={testID} label={label} onPress={onPress} disabled={disabled} style={[st.btn, {
      minHeight: small || short || kind === 'text' ? frame.target : frame.control, borderRadius: look.pill, backgroundColor: bg ?? (kind === 'main' ? look.accent : kind === 'quiet' ? look.quiet : undefined),
      paddingHorizontal: kind === 'text' ? sp.s4 : small ? sp.s16 : sp.s20 }, kind === 'main' && look.lip !== look.accent && { borderBottomWidth: frame.lip, borderBottomColor: look.lip }, grow && st.fill, kind === 'text' && st.btnText]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T s={small ? 17 : 18} f="strong" c={ink} center lh={1.25} style={st.shrink}>{label}</T>
    </Tap>
  );
}
export const I = ({ name, c, size = 22 }: { name: IconName; c?: string; size?: number }) => { const { look } = useEnv(); return <Icon name={name} size={size} color={c ?? look.ink} />; };

/** Something new settles in once and stops. With reduced motion it is simply there. */
export function Rise({ children, style, id }: { children: ReactNode; style?: StyleProp<ViewStyle>; id?: string | number }) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { v.setValue(1); return undefined; }
    v.setValue(0);
    const run = Animated.timing(v, { toValue: 1, duration: timing.rise, useNativeDriver: false });
    run.start(); return () => run.stop();
  }, [calm, id, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [sp.rise, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A number that glides to its next value once. */
export function useGlide(value: number, duration: number = timing.bar) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(value)).current;
  useEffect(() => {
    if (calm) { v.setValue(value); return undefined; }
    const run = Animated.timing(v, { toValue: value, duration, useNativeDriver: false });
    run.start(); return () => run.stop();
  }, [calm, duration, v, value]);
  return v;
}
/** A rounded bar whose filled share glides when it changes. */
export function Bar({ share, h = 12, c, bg, ghost }: { share: number; h?: number; c?: string; bg?: string; ghost?: number }) {
  const { look } = useEnv(), clamp = (n: number) => Math.max(0, Math.min(1, n)), v = useGlide(clamp(share)), g = useGlide(clamp(ghost ?? 0)), wide = { inputRange: [0, 1], outputRange: ['0%', '100%'] };
  return (
    <View accessible={false} style={[st.clip, { height: h, borderRadius: h / 2, backgroundColor: bg ?? look.quiet }]}>
      {ghost === undefined ? null : <Animated.View style={[st.abs, { height: h, borderRadius: h / 2, width: g.interpolate(wide), backgroundColor: look.mid }]} />}
      <Animated.View style={{ height: h, borderRadius: h / 2, width: v.interpolate(wide), backgroundColor: c ?? look.accent }} />
    </View>
  );
}

/* ---------------- the screen ---------------- */

/** One phone screen. A new background color washes over the old one; that is the only full-screen motion in the set. */
export function Stage({ bg, time = '9:41', children, foot, tabs, scroll = true, flush, id }: {
  bg?: string; time?: string; children: ReactNode; foot?: ReactNode; tabs?: ReactNode; scroll?: boolean; flush?: boolean; id?: string | number;
}) {
  const { look, short, calm } = useEnv(), to = bg ?? look.paper, [wash, setWash] = useState({ from: to, to }), v = useRef(new Animated.Value(1)).current, list = useRef<ScrollView | null>(null);
  useEffect(() => { setWash((was) => (was.to === to ? was : { from: was.to, to })); }, [to]);
  useEffect(() => {
    if (wash.from === wash.to || calm) { v.setValue(1); return undefined; }
    v.setValue(0);
    const run = Animated.timing(v, { toValue: 1, duration: timing.color, useNativeDriver: false });
    run.start(); return () => run.stop();
  }, [wash, calm, v]);
  useEffect(() => { list.current?.scrollTo({ y: 0, animated: false }); }, [id]);
  const pad = flush ? 0 : look.gutter;
  return (
    <Animated.View style={[st.fill, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [wash.from, wash.to] }) }]}>
      <View pointerEvents="none" style={[st.status, { height: short ? frame.topShort : frame.top }]}><T s={16} f="strong" num cap={1}>{time}</T><I name="wifi" size={16} /></View>
      {scroll ? <ScrollView ref={list} style={st.fill} contentContainerStyle={[st.grow, { paddingHorizontal: pad, paddingBottom: sp.s20 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={[st.fill, { paddingHorizontal: pad }]}>{children}</View>}
      {foot ? <View style={{ paddingHorizontal: look.gutter, paddingTop: sp.s8, paddingBottom: tabs ? sp.s12 : short ? frame.footShort : frame.foot, gap: sp.s8 }}>{foot}</View> : null}
      {tabs}
    </Animated.View>
  );
}

const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
/** The app's own five tabs. */
export function Tabs({ at, onGo }: { at: TabId; onGo: (tab: TabId) => void }) {
  const { look, short, scale } = useEnv();
  return (
    <View accessibilityRole="tablist" style={[st.tabs, { backgroundColor: look.paper, paddingBottom: short ? sp.s4 : frame.foot }]}>
      {TABS.map((t) => {
        const on = t.id === at;
        return (
          <Tap key={t.id} role="tab" on={on} label={t.label} onPress={() => onGo(t.id)} style={st.tab}>
            <View style={[st.blob, { backgroundColor: on ? look.quiet2 : undefined }]}><I name={t.icon} size={23} c={on ? look.ink : look.soft} /></View>
            <Text maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontFamily: on ? look.strong : look.body, fontSize: 14 * Math.min(scale, 1.1), color: on ? look.ink : look.soft }}>{t.label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const ELSEWHERE: Record<Exclude<TabId, 'coach'>, { title: string; lines: readonly (readonly [string, string])[] }> = {
  today: { title: 'Today', lines: [['No lifting today', 'Legs were yesterday. Upper body is on Friday.']] },
  plan: { title: 'This week’s lifting', lines: [['Tuesday', 'Legs, heavy. Done.'], ['Friday', 'Upper body, about 40 minutes.']] },
  workout: { title: 'Upper body', lines: [['Planned for Friday', 'Press, row, pull-down and carries, about 40 minutes. It starts when you say so.']] },
  progress: { title: 'Your lifts lately', lines: [['Squat', '50 kg for 8, up from 45 kg in October'], ['Row', '27.5 kg for 10, the same as last month'], ['Press', '20 kg for 9, up one rep']] },
};
function answerTo(question: string) {
  if (/easy|slow|legs|hard/i.test(question)) return 'Keep it slow enough to hold a conversation the whole way. That sits well next to a heavy leg day.';
  if (/enough|week|count/i.test(question)) return 'Minutes when you can talk but not sing count once. Minutes when you only get a few words out count twice. General guidance is about 150 a week, plus strength on two days.';
  return 'I don’t have a good answer to that here. Try asking about your week, or how hard to go.';
}
/** The parts of the app this set doesn't redesign, so every tab leads somewhere real. */
export function Elsewhere({ tab, onGo, lead }: { tab: TabId; onGo: (tab: TabId) => void; lead?: { title: string; line: string; to: TabId } }) {
  const { look } = useEnv(), [asked, setAsked] = useState<string | null>(null), [typed, setTyped] = useState('');
  if (tab === 'coach') return (
    <Stage id="coach" tabs={<Tabs at={tab} onGo={onGo} />} foot={(
      <Box g={10}>
        <Box row g={8} wrap>{['How easy after leg day?', 'What counts in my week?'].map((q) => <Btn key={q} small kind="quiet" label={q} onPress={() => setAsked(q)} />)}</Box>
        <Field value={typed} onChange={setTyped} label="Ask your coach" onSend={() => { if (typed.trim()) { setAsked(typed.trim()); setTyped(''); } }} />
      </Box>
    )}>
      <T s={32} f="display" head style={st.titleTop}>Coach</T>
      {asked ? <Box g={16} mt={24}><T f="strong">{asked}</T><Rise id={asked}><T s={look.base + 2}>{answerTo(asked)}</T></Rise></Box> : <Box mt={12}><T c={look.soft}>Ask anything about your training.</T></Box>}
    </Stage>
  );
  const page = ELSEWHERE[tab];
  return (
    <Stage id={tab} tabs={<Tabs at={tab} onGo={onGo} />}>
      <T s={32} f="display" head style={st.titleTop}>{page.title}</T>
      <Box g={22} mt={24}>{page.lines.map(([a, b]) => <Box key={a} g={2}><T s={20} f="strong">{a}</T><T c={look.soft}>{b}</T></Box>)}</Box>
      {lead && tab === 'today' ? <Tap label={`${lead.title} ${lead.line}`} onPress={() => onGo(lead.to)} style={{ marginTop: sp.s28, backgroundColor: look.quiet, borderRadius: look.radius, padding: sp.s18 }}><Box row g={12} al="center"><Box flex={1}><T s={20} f="strong">{lead.title}</T><T c={look.soft}>{lead.line}</T></Box><I name="chevron-right" c={look.soft} /></Box></Tap> : null}
    </Stage>
  );
}

export function Field({ value, onChange, label, onSend, big }: { value: string; onChange: (v: string) => void; label: string; onSend?: () => void; big?: boolean }) {
  const { look, scale } = useEnv(), size = Math.round((big ? 20 : 17) * Math.min(scale, 1.5));
  return (
    <Box row g={6} al="center" bg={look.raised} r={look.pill} pl={18} pr={6} style={{ borderWidth: sp.line, borderColor: look.line }}>
      <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={look.soft} value={value} onChangeText={onChange} onSubmitEditing={onSend} returnKeyType="send"
        style={[st.fill, st.input, { minHeight: frame.control, fontFamily: look.body, fontSize: size, color: look.ink }]} />
      {onSend ? <Tap label="Send" onPress={onSend} style={[st.round, { backgroundColor: value.trim() ? look.accent : look.quiet }]}><I name="send" size={20} c={value.trim() ? look.onAccent : look.soft} /></Tap> : null}
    </Box>
  );
}

/** An on and off row. Anything with a voice starts off, and the words on the screen never depend on it. */
export function Toggle({ on, label, line, onPress, bg }: { on: boolean; label: string; line: string; onPress: () => void; bg?: string }) {
  const { look } = useEnv();
  return (
    <Tap role="checkbox" on={on} label={label} onPress={onPress}>
      <Box row al="center" g={12}><Box flex={1}><T s={look.name === 'clinical' ? 20 : 19} f="strong">{label}</T><T s={16} c={look.soft}>{line}</T></Box>
        <View style={{ width: sp.s56, height: sp.s32, borderRadius: sp.s16, padding: sp.s4, backgroundColor: on ? look.accent : bg ?? look.quiet2, alignItems: on ? 'flex-end' : 'flex-start' }}><View style={{ width: sp.s24, height: sp.s24, borderRadius: sp.s12, backgroundColor: look.raised }} /></View></Box>
    </Tap>
  );
}

/** Shows where a change happened, with Undo beside it. */
export function Undone({ said, onUndo }: { said: string | null; onUndo: () => void }) {
  const { look } = useEnv(); if (!said) return null;
  return (
    <Rise id={said}><Box row g={12} al="center" ju="space-between" minH={frame.target}>
      <Box flex={1}><T live c={look.soft}>{said}</T></Box>
      <Tap label={`Undo: ${said}`} onPress={onUndo} style={st.undo}><I name="undo-2" size={18} c={look.accent} /><T f="strong" c={look.accent}>Undo</T></Tap>
    </Box></Rise>
  );
}

/** How hard, as height: one, two or three bars. The words always stand beside it. */
export function Level({ talk, size = 20, c }: { talk: Talk; size?: number; c?: string }) {
  const { look } = useEnv(), n = TALKS.indexOf(talk), wide = Math.round(size / 4);
  return (
    <View accessible={false} style={[st.level, { height: size, gap: wide / 2 }]}>
      {TALKS.map((t, i) => <View key={t} style={{ width: wide, height: size * (0.4 + 0.3 * i), borderRadius: wide / 2, backgroundColor: c ?? look.accent, opacity: i <= n ? 1 : sp.ghost }} />)}
    </View>
  );
}
/** The app's seven days. `mark` says what each day held; `on` is the chosen day. */
export function DayStrip({ on, mark, onPick, today = TODAY }: { today?: number; on?: number; mark: (day: number) => 'done' | 'plan' | 'none'; onPick?: (day: number) => void }) {
  const { look } = useEnv();
  return (
    <Box row ju="space-between">
      {DAYS.map((d, i) => {
        const m = mark(i), now = i === today, body = (
          <Box al="center" g={4}>
            <T s={14} f="strong" c={look.soft} lh={1.2} cap={1.15}>{d.slice(0, 3)}</T>
            <View style={[st.day, { backgroundColor: now ? look.accent : m === 'done' ? look.quiet2 : m === 'plan' ? look.quiet : undefined }, on === i && { borderWidth: sp.s2, borderColor: look.ink }]}>
              {m === 'done' ? <I name="check" size={17} c={now ? look.onAccent : look.ink} /> : <T s={16} f="strong" c={now ? look.onAccent : look.ink} num lh={1.2} cap={1.15}>{7 + i}</T>}
            </View>
          </Box>
        );
        return onPick ? <Tap key={d} role="radio" on={on === i} label={`${d} ${7 + i}`} onPress={() => onPick(i)}>{body}</Tap> : <View key={d}>{body}</View>;
      })}
    </Box>
  );
}

/* ---------------- while moving ---------------- */

/**
 * The time of a sample walk, in seconds. It runs `rate` times faster than a real one so the screens can be looked at; with
 * reduced motion it keeps real time. It stands still while paused and while the stop screen is open.
 */
export function useWalk(from: number, running: boolean, rate = 40) {
  const { calm, stopOpen } = useEnv(), [at, setAt] = useState(from), go = running && !stopOpen, speed = calm ? 1 : rate;
  useEffect(() => {
    if (!go) return undefined;
    const id = setInterval(() => setAt((n) => n + speed * (timing.tick / 1000)), timing.tick); return () => clearInterval(id);
  }, [go, speed]);
  return [at, setAt] as const;
}
/** On every moving screen: the signs that mean stop. It pauses the walk and opens the help screen. */
export function StopLine() {
  const { openStop } = useEnv();
  return (
    <Tap testID="stop-line" label="Chest pressure, faint, or unusually breathless? Stop and get help." hint="Pauses and opens help" onPress={openStop} style={st.stop}>
      <I name="octagon-alert" size={24} /><Box flex={1}><T s={16} lh={1.3}>Chest pressure, faint, or unusually breathless? <T s={16} f="strong" lh={1.3} style={st.under}>Stop and get help</T></T></Box>
    </Tap>
  );
}
function StopScreen({ onClose }: { onClose: () => void }) {
  const { look } = useEnv(), [show, setShow] = useState<'main' | 'card'>('main'), [called, setCalled] = useState(false);
  if (show === 'card') return (
    <Stage bg={look.raised} foot={<Btn kind="quiet" label="Back" onPress={() => setShow('main')} />}>
      <Box flex={1} ju="center"><T s={44} f="display" head>I feel unwell. Please stay with me and call an ambulance.</T></Box>
    </Stage>
  );
  return (
    <Stage foot={(
      <Box g={10}>
        <Btn icon="bell" label="Call emergency services" onPress={() => setCalled(true)} />
        {called ? <T live>In the app this opens your phone’s emergency call. This sample calls no one.</T> : null}
        <Btn kind="quiet" label="Show someone near me" onPress={() => setShow('card')} />
        <Btn kind="text" label="Go back. The timer stays paused." onPress={onClose} />
      </Box>
    )}>
      <Box flex={1} g={16} pt={24}>
        <I name="octagon-alert" size={36} />
        <T s={40} f="display" head>Stop here and sit down.</T>
        <T s={20}>Don’t walk it off. Chest pressure, feeling faint, or breathlessness that isn’t like you needs help now.</T>
        <T s={18} c={look.soft}>If it passes, still see a doctor before you go out again.</T>
      </Box>
    </Stage>
  );
}

export function Env({ look, scale, calm, size, children }: { look: Look; scale: number; calm: boolean; size: { width: number; height: number }; children: ReactNode }) {
  const [stopOpen, setStop] = useState(false), openStop = useCallback(() => setStop(true), []);
  const value = useMemo<EnvValue>(() => ({ look, scale, calm, short: size.height < frame.short, width: size.width, height: size.height, stopOpen, openStop }), [look, scale, calm, size.height, size.width, stopOpen, openStop]);
  return (
    <EnvContext.Provider value={value}>
      {children}
      {stopOpen ? <View style={st.over} accessibilityViewIsModal><StopScreen onClose={() => setStop(false)} /></View> : null}
    </EnvContext.Provider>
  );
}

export const dayName = (day: number, today: number = TODAY) => (day === today ? 'Today' : day === today - 1 ? 'Yesterday' : DAYS[day]);

export const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, num: { fontVariant: ['tabular-nums'] }, under: { textDecorationLine: 'underline' },
  tap: { minHeight: sp.s44, justifyContent: 'center' }, pressed: { opacity: sp.pressed }, disabled: { opacity: sp.off }, titleTop: { marginTop: sp.s12 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10, paddingVertical: sp.s8 }, btnText: { alignSelf: 'center' },
  status: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: sp.s28, paddingBottom: sp.s4 },
  tabs: { flexDirection: 'row', paddingTop: sp.s4 }, tab: { flex: 1, minHeight: frame.tab, alignItems: 'center', gap: sp.s2 },
  blob: { width: frame.blob, height: frame.blobHigh, borderRadius: sp.s16, alignItems: 'center', justifyContent: 'center' },
  day: { width: sp.s40, height: sp.s40, borderRadius: sp.s20, alignItems: 'center', justifyContent: 'center' }, level: { flexDirection: 'row', alignItems: 'flex-end' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: sp.s6, paddingHorizontal: sp.s8 }, round: { width: sp.s44, height: sp.s44, borderRadius: sp.s24, alignItems: 'center' },
  stop: { flexDirection: 'row', alignItems: 'center', gap: sp.s10, paddingVertical: sp.s4 }, over: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10 },
  input: { paddingVertical: sp.s8, outlineStyle: 'none' as never }, row: { flexDirection: 'row', alignItems: 'center' }, abs: { position: 'absolute' }, clip: { overflow: 'hidden' }, end: { alignSelf: 'flex-end' }, self: { alignSelf: 'flex-start' },
});
