// The shared pieces of the set: text, boxes, buttons, the app's own tab bar, the stop screen, and the tabs this set does
// not redesign. Layout belongs to each version; nothing here decides what a screen looks like.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { MOVEMENTS, MOVE_IDS, REVIEW, STOP_LINE, TODAY, WEEK, type MoveId } from './data';
import { Still } from './person/Still';
import { face, fade, frame, looks, ms, type Look } from './tokens';

type EnvValue = { look: Look; scale: number; calm: boolean; short: boolean; width: number; stop: () => void };
const EnvContext = createContext<EnvValue>({ look: looks.standard, scale: 1, calm: false, short: false, width: frame.width, stop: () => undefined });
export const useEnv = () => useContext(EnvContext);
/** True from the text size where things side by side go under each other. */
export const useRoomy = () => useEnv().scale > 1.4;
/** A picture's height on a screen that is meant to fit whole: smaller when the words are larger. */
export const useTall = () => { const roomy = useRoomy(); return (h: number) => (roomy ? Math.round(h * 0.7) : h); };
export type VersionProps = { start: string };

/* ---------------- text and boxes ---------------- */

type TProps = { s?: number; f?: 'body' | 'strong' | 'display' | 'number'; c?: string; lh?: number; center?: boolean; lines?: number; head?: boolean; live?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; label?: string };
/** Text grows with the chosen size; large display text grows less, so a title never pushes the controls away. */
export function T({ s, f = 'body', c, lh, center, lines, head, live, style, children, label }: TProps) {
  const { look, scale } = useEnv(), size = s ?? look.base, grow = size >= 38 ? Math.min(scale, 1.15) : size >= 24 ? Math.min(scale, 1.35) : scale, px = Math.round(size * grow), lead = lh ?? (size >= 38 ? 1.08 : size >= 24 ? 1.18 : size >= 20 ? 1.3 : look.lead);
  return <Text accessibilityRole={head ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label} numberOfLines={lines} maxFontSizeMultiplier={1} style={[{ fontFamily: f === 'display' ? look.display : f === 'number' ? look.number : face[f], color: c ?? look.ink, fontSize: px, lineHeight: Math.round(px * lead) }, center && st.center, f === 'number' && st.num, style]}>{children}</Text>;
}
export const Title = ({ children, s }: { children: ReactNode; s?: number }) => { const { look, short } = useEnv(); return <T s={s ?? (short ? look.title - 3 : look.title)} f="display" head>{children}</T>; };
export const Soft = ({ children, s, center, live }: { children: ReactNode; s?: number; center?: boolean; live?: boolean }) => { const { look } = useEnv(); return <T s={s} c={look.soft} center={center} live={live}>{children}</T>; };

type BoxProps = { row?: boolean; g?: number; p?: number; px?: number; py?: number; mt?: number; mb?: number; my?: number; flex?: number; bg?: string; r?: number; w?: ViewStyle['width']; h?: number; min?: number; al?: ViewStyle['alignItems']; ju?: ViewStyle['justifyContent']; wrap?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; label?: string };
export const Box = ({ row, g, p, px, py, mt, mb, my, flex, bg, r, w, h, min, al, ju, wrap, style, children, label }: BoxProps) => (
  <View accessible={label ? true : undefined} accessibilityLabel={label} style={[{ flexDirection: row ? 'row' : 'column', gap: g, padding: p, paddingHorizontal: px, paddingVertical: py, marginTop: mt ?? my, marginBottom: mb ?? my, flex, backgroundColor: bg, borderRadius: r, width: w, height: h, minHeight: min, alignItems: al, justifyContent: ju, flexWrap: wrap ? 'wrap' : undefined }, style]}>{children}</View>
);
export const I = ({ name, c, size = 22 }: { name: IconName; c?: string; size?: number }) => { const { look } = useEnv(); return <Icon name={name} size={size} color={c ?? look.ink} />; };

export function Tap({ onPress, label, hint, on, role = 'button', style, children, disabled, testID }: { onPress: () => void; label: string; hint?: string; on?: boolean; role?: 'button' | 'radio' | 'tab' | 'checkbox'; style?: StyleProp<ViewStyle>; children: ReactNode; disabled?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} onPress={onPress} accessibilityState={role === 'tab' ? { selected: !!on, disabled } : role === 'button' ? { disabled } : { checked: !!on, disabled }}
      style={({ pressed }) => [st.tap, style, pressed && st.pressed, disabled && st.off]}>{children}</Pressable>
  );
}
export function Btn({ label, onPress, kind = 'main', icon, grow, disabled, small, left, c }: { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'text'; icon?: IconName; grow?: boolean; disabled?: boolean; small?: boolean; /** Starts at the left edge, in line with the rows around it. */ left?: boolean; c?: string }) {
  const { look, short } = useEnv(), ink = c ?? (kind === 'main' ? look.onAccent : kind === 'quiet' ? look.ink : look.accent);
  return (
    <Tap label={label} onPress={onPress} disabled={disabled} style={[st.btn, { minHeight: small || short || kind === 'text' ? frame.target : frame.control, backgroundColor: kind === 'main' ? look.accent : kind === 'quiet' ? look.quiet : undefined, paddingHorizontal: left ? 0 : kind === 'text' ? 4 : small ? 16 : 20 }, left && st.start, kind === 'main' && look.lip !== look.accent && { borderBottomWidth: frame.lip, borderBottomColor: look.lip }, grow && st.fill]}>
      {icon ? <I name={icon} size={20} c={ink} /> : null}<T s={small ? 16 : 17} f="strong" c={ink} center={!left} lh={1.25} style={st.shrink}>{label}</T>
    </Tap>
  );
}
/** A few answers under each other or, when short, beside each other. The chosen one fills. */
export function Choices<X extends string | number>({ of, at, onPick, across }: { of: readonly (readonly [X, string])[]; at: X | null; onPick: (x: X) => void; across?: boolean }) {
  const { look } = useEnv(), roomy = useRoomy();
  return (
    <View accessibilityRole="radiogroup" style={across && !roomy ? st.across : st.stack}>
      {of.map(([id, label]) => <Tap key={String(id)} role="radio" on={at === id} label={label} onPress={() => onPick(id)} style={[st.choice, across && !roomy && st.fill, { borderRadius: look.radius, backgroundColor: at === id ? look.accent : look.quiet }]}><T f="strong" c={at === id ? look.onAccent : look.ink} center={across && !roomy} lh={1.28}>{label}</T></Tap>)}
    </View>
  );
}
/** Arrives once and stays. With reduced motion it is simply there. */
export function Rise({ children, id, style }: { children: ReactNode; id?: string | number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } v.setValue(0); const run = Animated.timing(v, { toValue: 1, duration: ms.rise, useNativeDriver: false }); run.start(); return () => run.stop(); }, [calm, id, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A line that opens in place to say more. */
export function More({ label, children, open: first = false }: { label: string; children: ReactNode; open?: boolean }) {
  const { look } = useEnv(), [open, setOpen] = useState(first);
  return (
    <View><Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={label} onPress={() => setOpen(!open)} style={({ pressed }) => [st.more, pressed && st.pressed]}><T f="strong" c={look.accent} style={st.shrink}>{label}</T><I name={open ? 'chevron-up' : 'chevron-down'} size={18} c={look.accent} /></Pressable>
      {open ? <Rise style={st.moreIn}>{children}</Rise> : null}</View>
  );
}
/** Says what changed where it changed, with Undo beside it. */
export function Undo({ said, onUndo }: { said: string | null; onUndo: () => void }) {
  const { look } = useEnv(); if (!said) return null;
  return <Rise id={said}><Box row g={10} al="center" min={frame.target}><I name="circle-check" size={20} c={look.accent} /><Box flex={1}><T live lh={1.3}>{said}</T></Box><Tap label={`Undo: ${said}`} onPress={onUndo} style={st.undo}><I name="undo-2" size={18} c={look.accent} /><T f="strong" c={look.accent}>Undo</T></Tap></Box></Rise>;
}
export const Dot = ({ on, size = 10 }: { on?: boolean; size?: number }) => { const { look } = useEnv(); return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on ? look.accent : look.deep }} />; };

/* ---------------- the screen ---------------- */

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: TabId; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ at, onGo }: { at: TabId; onGo: (tab: TabId) => void }) {
  const { look, short, scale } = useEnv();
  return (
    <View accessibilityRole="tablist" style={[st.tabs, { paddingBottom: short ? 4 : frame.foot }]}>
      {TABS.map((t) => { const on = t.id === at; return (
        <Tap key={t.id} role="tab" on={on} label={t.label} onPress={() => onGo(t.id)} style={st.tab}>
          <View style={[st.blob, { backgroundColor: on ? look.deep : undefined }]}><I name={t.icon} c={on ? look.ink : look.soft} /></View>
          <Text maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontFamily: on ? face.strong : face.body, fontSize: 13 * Math.min(scale, 1.1), color: on ? look.ink : look.soft }}>{t.label}</Text>
        </Tap>); })}
    </View>
  );
}
/** One phone screen: an optional way back, the page, and what is pinned under it. `scroll={false}` fits the screen whole, until
 * the words are too large for that. */
export function Stage({ children, foot, tabs, back, onBack, side, bg, id, scroll = true, flush }: { children: ReactNode; foot?: ReactNode; tabs?: ReactNode; back?: string; onBack?: () => void; side?: ReactNode; bg?: string; id?: string | number; scroll?: boolean; flush?: boolean }) {
  const { look, short } = useEnv(), roomy = useRoomy(), list = useRef<ScrollView | null>(null), pad = flush ? 0 : look.gutter;
  useEffect(() => { list.current?.scrollTo({ y: 0, animated: false }); }, [id]);
  return (
    <View style={[st.fill, { backgroundColor: bg ?? look.paper }]}>
      <View pointerEvents="none" style={[st.status, { height: short ? frame.topShort : frame.top }]}><T s={15} f="strong" lh={1.2}>9:41</T><I name="wifi" size={15} /></View>
      {onBack || side ? <Box row al="center" ju="space-between" px={look.gutter - 8} min={frame.target}>{onBack ? <Tap label={back ? `Back to ${back}` : 'Back'} onPress={onBack} style={st.back}><I name="chevron-left" /><T f="strong" lh={1.2}>{back ?? 'Back'}</T></Tap> : <View />}{side}</Box> : null}
      {scroll || roomy ? <ScrollView ref={list} style={st.fill} contentContainerStyle={[st.grow, { paddingHorizontal: pad, paddingTop: onBack ? 2 : 12, paddingBottom: 20 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={[st.fill, { paddingHorizontal: pad, paddingTop: onBack ? 0 : 8 }]}>{children}</View>}
      {foot ? <View style={{ paddingHorizontal: look.gutter, paddingTop: 8, paddingBottom: tabs ? 10 : short ? frame.footShort : frame.foot, gap: 8 }}>{foot}</View> : null}
      {tabs}
    </View>
  );
}

/* ---------------- pain and safety ---------------- */

/** On every screen where somebody moves. */
export function StopRow() {
  const { stop } = useEnv();
  return <Tap label={`${STOP_LINE}. Opens what to do.`} onPress={stop} style={st.stop}><I name="octagon-alert" size={20} /><T s={16} f="strong" lh={1.25} style={[st.shrink, st.under]}>{STOP_LINE}</T></Tap>;
}
function StopScreen({ onClose }: { onClose: (why: 'fine' | 'end') => void }) {
  const [urgent, setUrgent] = useState(false);
  return (
    <Stage foot={<Box g={8}><Btn label="Finish for today" onPress={() => onClose('end')} /><Btn kind="text" label="It was nothing, go back" onPress={() => onClose('fine')} /></Box>}>
      <Box g={16} mt={20}>
        <I name="octagon-alert" size={34} /><Title>Stop here and sit down.</Title>
        <T s={19}>Don’t test it again today. If a movement brings sharp pain, leave that movement out and have someone qualified look at it before you go on.</T>
        <Box g={6}><T f="strong">Get help now if you have</T><T>Chest pressure, fainting, sudden weakness, or breathlessness that isn’t like you.</T></Box>
        <Btn kind="quiet" icon="bell" label="Call emergency services" onPress={() => setUrgent(true)} />
        {urgent ? <T live>In the app this opens your phone’s emergency call. This sample calls no one.</T> : null}
        <Soft>Your place is kept. Today won’t count for or against anything.</Soft>
      </Box>
    </Stage>
  );
}
/** What has to be in place before a floor or hanging movement, ticked off, with an easy way out. */
export function SetUp({ move, onReady, onNot, ready = 'I’m set up' }: { move: MoveId; onReady: () => void; onNot: () => void; ready?: string }) {
  const { look } = useEnv(), [on, setOn] = useState<readonly number[]>([]), list = MOVEMENTS[move].place;
  return (
    <Box g={6}>
      {list.map((line, i) => { const is = on.includes(i); return (
        <Tap key={line} role="checkbox" on={is} label={line} onPress={() => setOn(is ? on.filter((x) => x !== i) : [...on, i])}><Box row g={12} al="center" py={6}><View style={[st.tick, { borderColor: is ? look.accent : look.soft, backgroundColor: is ? look.accent : undefined }]}>{is ? <I name="check" size={17} c={look.onAccent} /> : null}</View><Box flex={1}><T lh={1.3}>{line}</T></Box></Box></Tap>); })}
      <Box g={6} mt={8}><Btn label={ready} disabled={on.length < list.length} onPress={onReady} /><Btn kind="text" label="Not today" onPress={onNot} /></Box>
    </Box>
  );
}
export const Review = ({ move }: { move: MoveId }) => <More label="Who should ask first"><Soft s={16}>{MOVEMENTS[move].review} {REVIEW}</Soft></More>;

/* ---------------- choosing ---------------- */

/** The four movements as pictures, two by two. Used where a version has no better way of its own. */
export function FourMoves({ at, onPick, size = 104 }: { at: MoveId | null; onPick: (m: MoveId) => void; size?: number }) {
  const { look } = useEnv(), roomy = useRoomy();
  return (
    <Box row wrap g={10}>
      {MOVE_IDS.map((m) => <Tap key={m} role="radio" on={at === m} label={MOVEMENTS[m].name} onPress={() => onPick(m)} style={{ width: roomy ? '100%' : '48%', borderRadius: look.radius, padding: 10, backgroundColor: at === m ? look.deep : look.quiet }}><Box al="center" g={4}><Still pose={MOVEMENTS[m].real} at={m === 'floor' ? 0 : 1} height={size} /><T f="strong" center lh={1.25}>{MOVEMENTS[m].short}</T></Box></Tap>)}
    </Box>
  );
}
export function Field({ value, onChange, label, onSend }: { value: string; onChange: (v: string) => void; label: string; onSend?: () => void }) {
  const { look, scale } = useEnv();
  return (
    <Box row g={6} al="center" bg={look.raised} r={28} style={{ paddingLeft: 18, paddingRight: 6, borderWidth: 1.5, borderColor: look.line }}>
      <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={look.soft} value={value} onChangeText={onChange} onSubmitEditing={onSend} style={[st.fill, st.input, { minHeight: frame.control, fontFamily: face.body, fontSize: Math.round(17 * Math.min(scale, 1.5)), color: look.ink }]} />
      {onSend ? <Tap label="Send" onPress={onSend} style={[st.round, { backgroundColor: value.trim() ? look.accent : look.quiet }]}><I name="send" size={20} c={value.trim() ? look.onAccent : look.soft} /></Tap> : null}
    </Box>
  );
}

/* ---------------- the tabs this set leaves alone ---------------- */

const LIFTS = [['Press', '3 sets of 9, 20 kg'], ['Row', '3 sets of 10, 27.5 kg'], ['Carry', '4 times, 24 kg']] as const;
export const Lifts = ({ progress }: { progress?: boolean }) => <Box g={16}>{LIFTS.map(([a, b]) => <Box key={a}><T f="strong" lh={1.3}>{a}</T><Soft>{progress ? `${b}, up since November` : b}</Soft></Box>)}</Box>;
/** The rest of the app, so every tab leads somewhere real. `entry` is how this version is found from that tab. */
export function Elsewhere({ tab, onGo, entry }: { tab: TabId; onGo: (tab: TabId) => void; entry?: ReactNode }) {
  const { look } = useEnv(), [asked, setAsked] = useState<string | null>(null), [typed, setTyped] = useState('');
  const send = () => { if (typed.trim()) { setAsked(typed.trim()); setTyped(''); } };
  if (tab === 'coach') return (
    <Stage id="coach" tabs={<Tabs at={tab} onGo={onGo} />} foot={<Box g={8}><Box row g={8} wrap>{['Am I ready for the next step?', 'I missed a week'].map((q) => <Btn key={q} small kind="quiet" label={q} onPress={() => setAsked(q)} />)}</Box><Field value={typed} onChange={setTyped} label="Ask your coach" onSend={send} /></Box>}>
      <Title>Coach</Title>{entry}
      {asked ? <Box g={12} mt={20}><T f="strong">{asked}</T><Rise id={asked}><T>{/miss|week|gap/i.test(asked) ? 'Nothing is lost. Do the same step today, about half as much, and see how it feels.' : /ready|next|step/i.test(asked) ? 'If the last two practices were steady and nothing hurt, try one of the next step first. You can always go back.' : /pain|hurt/i.test(asked) ? 'Leave that movement out and have someone qualified look at it. I can’t tell what’s behind pain.' : 'I don’t have a good answer to that here. Try asking about your step, or a week you missed.'}</T></Rise></Box> : <Box mt={8}><Soft>Ask anything about your training.</Soft></Box>}
    </Stage>
  );
  const day = WEEK[TODAY];
  return (
    <Stage id={tab} tabs={<Tabs at={tab} onGo={onGo} />}>
      {tab === 'today' ? <Box g={4}><Soft>{`${day.day}, December ${day.date}`}</Soft><Title>{`${day.what}, ${day.minutes} minutes`}</Title></Box> : <Title>{tab === 'plan' ? 'This week' : tab === 'workout' ? 'Upper body' : 'Your progress'}</Title>}
      {entry ? <Box mt={18}>{entry}</Box> : null}
      <Box g={16} mt={22}>
        {tab === 'plan' ? WEEK.map((d, i) => <Box key={d.day} row g={12} al="center"><Box w={104}><T f={i === TODAY ? 'strong' : 'body'} lh={1.2}>{d.day}</T></Box><T c={d.what ? look.ink : look.soft} lh={1.2}>{d.what ? `${d.what}, ${d.minutes} min` : 'Free'}</T></Box>)
          : <Lifts progress={tab === 'progress'} />}
      </Box>
      {tab === 'workout' ? <Box mt={20}><Soft s={16}>It starts when you say so, not before.</Soft></Box> : null}
    </Stage>
  );
}

/* ---------------- time ---------------- */

/** Counts seconds up to `most` while running. Nothing sounds; the number and a line on the screen say when to stop. */
export function useSeconds(running: boolean, most: number): [number, (n: number) => void] {
  const [n, setN] = useState(0);
  useEffect(() => { if (!running || n >= most) return undefined; const id = setTimeout(() => setN(n + 1), ms.second); return () => clearTimeout(id); }, [running, n, most]);
  return [n, setN];
}

/* ---------------- the frame round a version ---------------- */

const EndContext = createContext<{ ended: number }>({ ended: 0 });
/** Goes up each time somebody ends the day from the stop screen, so a version can put its practice away. */
export const useEnded = (then: () => void) => { const { ended } = useContext(EndContext), was = useRef(ended), run = useRef(then); run.current = then; useEffect(() => { if (ended !== was.current) { was.current = ended; run.current(); } }, [ended]); };
export function Env({ look, scale, calm, size, children }: { look: Look; scale: number; calm: boolean; size: { width: number; height: number }; children: ReactNode }) {
  const [open, setOpen] = useState(false), [ended, setEnded] = useState(0);
  const value = useMemo<EnvValue>(() => ({ look, scale, calm, short: size.height < frame.short, width: size.width, stop: () => setOpen(true) }), [look, scale, calm, size.height, size.width]);
  return (
    <EnvContext.Provider value={value}><EndContext.Provider value={useMemo(() => ({ ended }), [ended])}>
      {children}{open ? <View accessibilityViewIsModal style={StyleSheet.absoluteFill}><StopScreen onClose={(why) => { setOpen(false); if (why === 'end') setEnded((n) => n + 1); }} /></View> : null}
    </EndContext.Provider></EnvContext.Provider>
  );
}

export const st = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center' }, num: { fontVariant: ['tabular-nums'] }, under: { textDecorationLine: 'underline' },
  tap: { minHeight: 44, justifyContent: 'center' }, pressed: { opacity: fade.pressed }, off: { opacity: fade.off },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%', gap: 10, paddingVertical: 8, borderRadius: 30 },
  start: { alignSelf: 'flex-start' }, across: { flexDirection: 'row', gap: 8 }, stack: { gap: 8 }, choice: { minHeight: 52, paddingHorizontal: 16, paddingVertical: 10 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }, moreIn: { paddingBottom: 8, gap: 8 }, undo: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  tabs: { flexDirection: 'row', paddingTop: 4 }, tab: { flex: 1, minHeight: frame.tab, alignItems: 'center', gap: 2 }, blob: { width: frame.blob, height: frame.blobHigh, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 28, paddingBottom: 4 }, back: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 12 },
  stop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 }, tick: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { minWidth: 0, borderWidth: 0 }, round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
