// The pieces the ten versions share: text, spacing, buttons, the phone around a screen, the emergency page and the workout.
// They follow the app as it is (Open Mat): its type, capsule buttons and tab bar. A version only brings its own layout.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { EMPTY, MOVES, reduce, SAY, SIGNS, stopWords, type Action, type Move, type State } from './state';
import { inset, LOOKS, motion, place, press, SERIF_ITALIC, type ColorName, type Kind, type Look, type Step, type StyleId } from './tokens';
import type { Warning } from '../../adaptive/safety';

/* ---------------- what a screen knows ---------------- */

type Phone = { look: Look; scale: number; calm: boolean; short: boolean; announce: () => void };
const PhoneContext = createContext<Phone>({ look: LOOKS.standard, scale: 1, calm: false, short: false, announce: () => undefined });
export const PhoneProvider = PhoneContext.Provider;
export const usePhone = () => useContext(PhoneContext);
/** From this text size up, things that sit side by side go under each other. */
export const useRoomy = () => usePhone().scale > 1.3;

export type StateName = 'find' | 'ask' | 'clear' | 'first' | 'wait' | 'back' | 'later' | 'workout' | 'stop' | 'problem' | 'private';
/** What every version is: a flow that can be opened at any of its main states. */
export type VersionProps = { start: StateName };
export type Starts<At extends string> = Record<StateName, { at: At; s: State }>;

/** One version's place and answers. `go` moves on, `back` returns, and every move tells the page around the app. */
export function useFlow<At extends string>(starts: Starts<At>, start: StateName) {
  const first = starts[start] ?? starts.find, [path, setPath] = useState<At[]>([first.at]), [s, act] = useReducer(reduce, first.s ?? EMPTY), { announce } = usePhone();
  const go = useCallback((at: At) => { setPath((p) => [...p, at]); announce(); }, [announce]);
  const back = useCallback(() => { setPath((p) => (p.length > 1 ? p.slice(0, -1) : p)); announce(); }, [announce]);
  /** Goes somewhere with nothing to go back to. */
  const reset = useCallback((at: At) => { setPath([at]); announce(); }, [announce]);
  return { at: path[path.length - 1], s, act: act as (a: Action) => void, go, back: path.length > 1 ? back : undefined, reset };
}

/* ---------------- boxes and text ---------------- */

type BoxStyle = {
  row?: boolean; wrap?: boolean; /** Fills what is left. */ f?: boolean; /** Gives way when there is no room. */ shrink?: boolean; g?: Step; p?: Step; px?: Step; py?: Step; pt?: Step; pb?: Step; pl?: Step; mt?: Step; mb?: Step; r?: Step; bg?: ColorName; edge?: ColorName; thick?: boolean;
  al?: ViewStyle['alignItems']; ju?: ViewStyle['justifyContent']; self?: ViewStyle['alignSelf']; w?: Step | 'full'; h?: Step; min?: Step; minW?: Step; hide?: boolean; abs?: { top?: Step; right?: Step; bottom?: Step; left?: Step };
};
function boxStyle(b: BoxStyle, look: Look): ViewStyle {
  const s: ViewStyle = {}; if (b.row) s.flexDirection = 'row'; if (b.wrap) s.flexWrap = 'wrap'; if (b.f) { s.flex = 1; s.minWidth = 0; } if (b.shrink) s.flexShrink = 1;
  if (b.g !== undefined) s.gap = b.g; if (b.p !== undefined) s.padding = b.p; if (b.px !== undefined) s.paddingHorizontal = b.px; if (b.py !== undefined) s.paddingVertical = b.py; if (b.pt !== undefined) s.paddingTop = b.pt; if (b.pb !== undefined) s.paddingBottom = b.pb; if (b.pl !== undefined) s.paddingLeft = b.pl;
  if (b.mt !== undefined) s.marginTop = b.mt; if (b.mb !== undefined) s.marginBottom = b.mb; if (b.r !== undefined) s.borderRadius = b.r; if (b.bg) s.backgroundColor = look.color[b.bg]; if (b.edge) { s.borderColor = look.color[b.edge]; s.borderWidth = b.thick ? 2 : 1; }
  if (b.al) s.alignItems = b.al; if (b.ju) s.justifyContent = b.ju; if (b.self) s.alignSelf = b.self; if (b.w !== undefined) s.width = b.w === 'full' ? '100%' : b.w; if (b.h !== undefined) s.height = b.h; if (b.min !== undefined) s.minHeight = b.min; if (b.minW !== undefined) s.minWidth = b.minW; if (b.hide) s.overflow = 'hidden';
  if (b.abs) { s.position = 'absolute'; Object.assign(s, b.abs); }
  return s;
}
const split = <P extends BoxStyle>(props: P): [BoxStyle, Omit<P, keyof BoxStyle>] => {
  const box: Record<string, unknown> = {}, rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) (BOX_KEYS.has(k) ? box : rest)[k] = v;
  return [box as BoxStyle, rest as Omit<P, keyof BoxStyle>];
};
const BOX_KEYS = new Set(['row', 'wrap', 'f', 'shrink', 'g', 'p', 'px', 'py', 'pt', 'pb', 'pl', 'mt', 'mb', 'r', 'bg', 'edge', 'thick', 'al', 'ju', 'self', 'w', 'h', 'min', 'minW', 'hide', 'abs']);

export function Box({ children, testID, label, live, style, ...props }: BoxStyle & { children?: ReactNode; testID?: string; label?: string; live?: boolean; style?: StyleProp<ViewStyle> }) {
  const { look } = usePhone(), [box] = split(props);
  return <View testID={testID} {...(label ? { accessible: true, accessibilityLabel: label } : {})} accessibilityLiveRegion={live ? 'polite' : undefined} style={[boxStyle(box, look), style]}>{children}</View>;
}

export type TProps = { k?: Kind; c?: ColorName; center?: boolean; header?: boolean; strike?: boolean; under?: boolean; italic?: boolean; most?: number; lines?: number; children: ReactNode; testID?: string; onPress?: () => void; style?: StyleProp<TextStyle> };
export function T({ k = 'body', c = 'ink', center, header, strike, under, italic, most, lines, children, testID, onPress, style }: TProps) {
  const { look, scale } = usePhone(), f = look.type[k], by = Math.min(scale, most ?? f.most);
  return (
    <Text testID={testID} onPress={onPress} numberOfLines={lines} accessibilityRole={header ? 'header' : onPress ? 'button' : undefined} allowFontScaling={false}
      style={[{ fontFamily: italic ? SERIF_ITALIC : f.family, fontSize: f.size * by, lineHeight: f.line * by, letterSpacing: f.track, color: look.color[c] }, center && { textAlign: 'center' }, (strike || under) && { textDecorationLine: strike ? 'line-through' : 'underline' }, style]}>{children}</Text>
  );
}
export const I = ({ n, c = 'ink', size = 22 }: { n: IconName; c?: ColorName; size?: number }) => { const { look } = usePhone(); return <Icon name={n} size={size} color={look.color[c]} />; };

/* ---------------- things to tap ---------------- */

type TapProps = BoxStyle & { onPress?: () => void; children: ReactNode; label?: string; hint?: string; testID?: string; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'link'; on?: boolean; open?: boolean; off?: boolean; style?: StyleProp<ViewStyle> };
export function Tap({ onPress, children, label, hint, testID, role = 'button', on, open, off, style, ...props }: TapProps) {
  const { look } = usePhone(), [box] = split(props);
  const state = { disabled: !!off, ...(role === 'radio' || role === 'checkbox' ? { checked: !!on } : on === undefined ? {} : { selected: on }), ...(open === undefined ? {} : { expanded: open }) };
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={off} onPress={onPress} style={({ pressed }) => [boxStyle({ min: 44, ju: 'center', ...box }, look), pressed && { opacity: press.pressed }, off && { opacity: press.off }, style]}>{children}</Pressable>;
}
export function Btn({ label, onPress, kind = 'main', icon, testID, off, small }: { label: string; onPress?: () => void; kind?: 'main' | 'quiet' | 'plain' | 'stop'; icon?: IconName; testID?: string; off?: boolean; small?: boolean }) {
  const { look } = usePhone(), ink: ColorName = kind === 'main' ? 'onAccent' : kind === 'stop' ? 'onStop' : kind === 'plain' ? 'accent' : 'ink';
  return (
    <Tap testID={testID} onPress={onPress} off={off} row g={8} al="center" ju="center" px={kind === 'plain' ? 8 : 20} py={kind === 'plain' ? 4 : 8} min={small || kind === 'plain' ? 48 : look.button} r={look.radius.button} bg={kind === 'main' ? 'accent' : kind === 'stop' ? 'stop' : kind === 'quiet' ? 'tint' : 'clear'}>
      {icon ? <I n={icon} c={ink} size={20} /> : null}<T k={small || kind === 'plain' ? 'strong' : 'button'} c={ink} center style={{ flexShrink: 1 }}>{label}</T>
    </Tap>
  );
}
/** One of a few answers. */
export function Pick({ label, on, onPress, testID, role = 'radio', bg = 'tint', grow }: { label: string; on?: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox' | 'button'; bg?: ColorName; /** Shares a row evenly. */ grow?: boolean }) {
  const { look } = usePhone();
  return <Tap role={role} on={role === 'button' ? undefined : !!on} testID={testID} onPress={onPress} px={16} py={8} min={48} f={grow} al="center" r={look.radius.chip} bg={on ? 'accent' : bg}><T k="strong" c={on ? 'onAccent' : 'ink'} center>{label}</T></Tap>;
}
export type Choice<V extends string> = { id: V; name: string };
/** A row of answers that wraps, or stacks at large text. */
export function Picks<V extends string>({ of, at, onPick, name, testID, even, bg }: { of: readonly Choice<V>[]; at?: V | null; onPick: (id: V) => void; name: string; testID?: string; even?: boolean; bg?: ColorName }) {
  const roomy = useRoomy();
  return <View accessibilityRole="radiogroup" accessibilityLabel={name} style={{ flexDirection: roomy ? 'column' : 'row', flexWrap: 'wrap', gap: 8 satisfies Step }}>{of.map((o) => <Pick key={o.id} label={o.name} on={o.id === at} onPress={() => onPick(o.id)} testID={testID ? `${testID}-${o.id}` : undefined} grow={even && !roomy} bg={bg} />)}</View>;
}
export const YES_NO = [{ id: 'no', name: 'No' }, { id: 'yes', name: 'Yes' }, { id: 'unsure', name: 'Not sure' }] as const;
export const TALKED = [{ id: 'yes', name: 'Yes, go ahead' }, { id: 'limits', name: 'Yes, with limits' }, { id: 'not-yet', name: 'Not yet' }] as const;

/** Undo, right where the change happened. It stays until the next change. */
export function UndoLine({ s, act, bg = 'accentSoft' }: { s: State; act: (a: Action) => void; bg?: ColorName }) {
  if (!s.undo) return null;
  return <Enter key={s.undo.label}><Box row wrap al="center" ju="space-between" g={8} px={16} py={4} r={22} bg={bg} live testID="asq-undo"><T k="small" style={{ flexShrink: 1 }}>{s.undo.label}</T><Btn kind="plain" small icon="undo-2" label="Undo" onPress={() => act({ type: 'undo' })} testID="asq-undo-button" /></Box></Enter>;
}

/** Arrives once: a short rise and fade, or only a fade with less motion. */
export function Enter({ children, order = 0, style }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = usePhone(), v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: calm ? motion.calm : motion.enter, delay: calm ? 0 : order * 45, useNativeDriver: false }).start(); }, [v, calm, order]);
  return <Animated.View style={[{ opacity: v, transform: calm ? [] : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [motion.rise, 0] }) }] }, style]}>{children}</Animated.View>;
}

/* ---------------- the phone around a screen ---------------- */

export type TabId = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: TabId; name: string; icon: IconName }[] = [
  { id: 'today', name: 'Today', icon: 'house' }, { id: 'plan', name: 'Plan', icon: 'calendar-days' }, { id: 'workout', name: 'Workout', icon: 'dumbbell' }, { id: 'coach', name: 'Coach', icon: 'message-circle' }, { id: 'progress', name: 'Progress', icon: 'chart-no-axes-combined' },
];
export function Screen({ children, top, foot, tab, onTab, bg = 'paper', name, scroll = true, px = 24, g = 20, footBg }: {
  children: ReactNode; top?: ReactNode; /** Stays at the bottom, above the tabs. */ foot?: ReactNode; tab?: TabId; onTab?: (id: TabId) => void; bg?: ColorName; name: string; scroll?: boolean; px?: Step; g?: Step; footBg?: ColorName;
}) {
  const { look, short } = usePhone(), up = short ? inset.topShort : inset.top, down = short ? inset.bottomShort : inset.bottom;
  const body = <Enter style={{ flexGrow: 1, gap: g, paddingHorizontal: px, paddingTop: top ? place.underBar : place.screenTop, paddingBottom: place.screenBottom }}>{children}</Enter>;
  return (
    <View testID={`asq-screen-${name}`} style={{ flex: 1, backgroundColor: look.color[bg], paddingTop: up }}>
      {top}
      {scroll ? <ScrollView key={name} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>{body}</ScrollView> : <View style={{ flex: 1 }}>{body}</View>}
      {foot ? <Box px={24} pt={12} pb={tab ? 12 : 8} g={4} bg={footBg}>{foot}</Box> : null}
      {tab ? (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: look.color.panel, paddingTop: 8 satisfies Step, paddingBottom: down }}>
          {TABS.map((x) => { const on = x.id === tab; return <Tap key={x.id} role="tab" on={on} label={x.name} onPress={() => onTab?.(x.id)} testID={`asq-tab-${x.id}`} f al="center" g={2}><Box w={56} h={32} r={16} al="center" ju="center" bg={on ? 'accentSoft' : 'clear'}><I n={x.icon} c={on ? 'accent' : 'soft'} /></Box><T k="tab" c={on ? 'accent' : 'soft'}>{x.name}</T></Tap>; })}
        </View>
      ) : <View style={{ height: down }} />}
    </View>
  );
}
/** Back on the left, one quiet thing on the right. */
export function Bar({ onBack, title, right, close }: { onBack?: () => void; title?: string; right?: ReactNode; close?: boolean }) {
  return (
    <Box row al="center" g={4} px={16} min={48}>
      {onBack ? <Tap onPress={onBack} label={close ? 'Close' : 'Back'} testID="asq-back" w={44} h={44} al="center" r={22} style={{ marginLeft: place.backEdge }}><I n={close ? 'x' : 'chevron-left'} /></Tap> : <Box w={4} />}
      <Box f>{title ? <T k="strong" most={1.4} lines={1}>{title}</T> : null}</Box>
      {right}
    </Box>
  );
}
/** Your own corner of the app: where answers about you are kept. */
export const Me = ({ onPress, flag }: { onPress: () => void; flag?: boolean }) => <Tap onPress={onPress} label={flag ? 'You and your answers, something is waiting' : 'You and your answers'} testID="asq-me" w={44} h={44} al="center" r={22} bg="tint" style={{ marginRight: place.barEdge }}><I n="user-round" size={20} />{flag ? <Box abs={{ top: place.flag, right: place.flag }} w={12} h={12} r={6} bg="care" /> : null}</Tap>;

/* ---------------- words on private things ---------------- */

export function Private({ s, act, onGone, line = SAY.private, compact }: { s: State; act: (a: Action) => void; onGone?: () => void; line?: string; compact?: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <Box g={8} testID="asq-private">
      <Box row g={12} al="flex-start"><Box pt={2}><I n="lock-keyhole" c="soft" size={18} /></Box><T k="small" c="soft" style={{ flex: 1 }}>{line}</T></Box>
      {compact ? null : sure ? (
        <Enter><Box g={12} p={16} r={22} bg="tint"><T>{s.waiting.length || s.reports.length || s.unnamed ? 'Delete everything you told Form? It will still remember that you should see someone first, but not why.' : 'Delete everything you told Form? It will ask again before your next workout.'}</T>
          <Box row wrap g={8}><Btn small label="Delete" onPress={() => { act({ type: 'forget' }); setSure(false); onGone?.(); }} testID="asq-forget-yes" /><Btn small kind="plain" label="Keep them" onPress={() => setSure(false)} /></Box></Box></Enter>
      ) : <Box self="flex-start" pl={22}><Btn kind="plain" small label={SAY.forget} onPress={() => setSure(true)} testID="asq-forget" /></Box>}
    </Box>
  );
}

/* ---------------- something is wrong now ---------------- */

/** The list of signs, the most serious first, one tap each. */
export function Signs({ onPick, bg = 'panel' }: { onPick: (w: Warning) => void; bg?: ColorName }) {
  return <Box g={8}>{SIGNS.map((x) => <Tap key={x.warning} onPress={() => onPick(x.warning)} testID={`asq-sign-${x.warning}`} row al="center" g={12} px={20} py={12} min={56} r={28} bg={bg}><T k="strong" style={{ flex: 1 }}>{x.name}</T><I n="chevron-right" c="soft" size={20} /></Tap>)}</Box>;
}
/**
 * What to do now, alone on the screen: the app's own words for this warning, one button, nothing else to read. It looks the
 * same in every version. Closing it opens nothing: the workout stays closed.
 */
export function StopPage({ s, onClose, extra }: { s: State; onClose: () => void; extra?: ReactNode }) {
  const { message, route } = stopWords(s), [first, ...rest] = message.split(/(?<=\.) /), [called, setCalled] = useState(false), call = route === 'emergency' || route === 'urgent';
  return (
    <Screen name="stop" bg="stopWash" foot={<>
      {call ? <Btn kind="stop" label={called ? 'Calling is off in this draft' : 'Call 911'} onPress={() => setCalled(true)} testID="asq-call" /> : null}
      <Btn kind="plain" label="Close" onPress={onClose} testID="asq-stop-close" />
    </>}>
      <Box pt={24} g={16} live>
        <T k="display" c="stop" header>{first}</T>
        {rest.map((line, i) => <T key={line} k={i < 2 ? 'lead' : 'body'}>{line}</T>)}
      </Box>
      {extra}
    </Screen>
  );
}
/** Before any other question: is something wrong right now? */
export function NowLink({ onPress, center }: { onPress: () => void; center?: boolean }) {
  const roomy = useRoomy();
  return <Tap onPress={onPress} testID="asq-now" row al="center" g={8} self={center ? 'center' : 'flex-start'} style={{ marginRight: place.barEdge }}><I n="circle-alert" c="stop" size={20} /><T k="strong" c="stop" most={1.6} style={{ flexShrink: 1 }}>{roomy ? 'Unwell now?' : 'Feeling unwell right now?'}</T></Tap>;
}
export function NowPage({ onBack, onPick }: { onBack: () => void; onPick: (w: Warning) => void }) {
  return <Screen name="now" bg="stopWash" top={<Bar onBack={onBack} />} foot={<Btn kind="quiet" label="None of these, go back" onPress={onBack} testID="asq-now-none" />}><T k="title" header>What’s happening right now?</T><Signs onPick={onPick} /></Screen>;
}

/* ---------------- the workout, with one place for a warning ---------------- */

/**
 * A set in progress. Set, reps, weight and Log set stand still at the bottom in every version; `signal` is the version's own
 * way of saying that something is wrong, and it stands still too.
 */
export function SetScreen({ move = MOVES[0], signal, onEnd, note, stat }: { move?: Move; signal: ReactNode; onEnd: () => void; note?: ReactNode; stat?: boolean }) {
  const [set, setSet] = useState(2), [reps, setReps] = useState(8), [lb, setLb] = useState(15), [log, setLog] = useState<readonly string[]>(['8 × 15']), roomy = useRoomy();
  const step = (name: string, value: number, unit: string, change: (d: number) => void) => (
    <Box row f={!roomy} al="center" ju="space-between" label={`${name}, ${value} ${unit}`}>
      <Tap onPress={() => change(-1)} label={`Less ${name}`} w={48} h={48} r={24} al="center" bg="tint"><I n="minus" /></Tap>
      <Box al="center"><T k="num" most={1.2}>{value}</T><T k="small" c="soft" most={1.2}>{unit}</T></Box>
      <Tap onPress={() => change(1)} label={`More ${name}`} w={48} h={48} r={24} al="center" bg="tint"><I n="plus" /></Tap>
    </Box>
  );
  return (
    <Screen name="workout" g={16} top={<Bar title={stat ? 'Movement 1 of 7 · 4:12' : 'Movement 1 of 7'} right={<Btn kind="plain" small label="Finish" onPress={onEnd} />} />} foot={<Box g={16}>
      {signal}
      <Box row={!roomy} g={24}>{step('reps', reps, 'reps', (d) => setReps((x) => Math.max(1, x + d)))}{step('weight', lb, 'lb', (d) => setLb((x) => Math.max(0, x + d * 5)))}</Box>
      <Btn label={set > 3 ? 'Finish' : `Log set ${set}`} onPress={() => { if (set > 3) { onEnd(); return; } setLog((x) => [...x, `${reps} × ${lb}`]); setSet((x) => x + 1); }} testID="asq-log" />
    </Box>}>
      <T k="title" header>{move.name}</T>
      <Box row g={8} label={`Set ${Math.min(set, 3)} of 3`}>{[1, 2, 3].map((n) => { const done = n < set, now = n === set; return <Box key={n} f min={52} r={22} al="center" ju="center" bg={done ? 'accentSoft' : now ? 'panel' : 'clear'} edge={now ? 'accent' : done ? 'clear' : 'line'} thick><T k="smallStrong" c={now || done ? 'ink' : 'soft'} most={1.3}>{done ? log[n - 1] ?? '8 × 15' : `Set ${n}`}</T></Box>; })}</Box>
      <Box g={14} pt={8}>{move.cues.map((x, i) => <T key={x} k={i ? 'body' : 'lead'} c={i ? 'soft' : 'ink'}>{x}</T>)}</Box>
      {note}
    </Screen>
  );
}

/* ---------------- a text box ---------------- */

export function Field({ value, onChange, placeholder, onSend, testID, tall, autoFocus }: { value: string; onChange: (x: string) => void; placeholder: string; onSend?: () => void; testID?: string; tall?: boolean; autoFocus?: boolean }) {
  const { look, scale } = usePhone(), f = look.type.body, by = Math.min(scale, 1.6);
  return (
    <Box row al="flex-end" g={8} r={28} edge="line" thick bg="panel" pl={20} py={4}>
      <TextInput testID={testID} accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={look.color.soft} multiline={tall} autoFocus={autoFocus} onSubmitEditing={onSend} allowFontScaling={false}
        style={[{ flex: 1, minWidth: 0, minHeight: (tall ? 104 : 44) satisfies Step, paddingVertical: 10 satisfies Step, fontFamily: f.family, fontSize: f.size * by, lineHeight: f.line * by, color: look.color.ink }, { outlineStyle: 'none' } as object]} />
      {onSend ? <Tap onPress={onSend} label="Send" testID={testID ? `${testID}-send` : undefined} off={!value.trim()} w={48} h={48} al="center" r={24}><I n="send" c="accent" /></Tap> : <Box w={16} />}
    </Box>
  );
}
export const useOnce = <X,>(make: () => X): X => useMemo(make, []); // eslint-disable-line react-hooks/exhaustive-deps
export const styleOf = (v: number): StyleId => (v <= 4 ? 'standard' : v <= 7 ? 'refined' : 'clinical');
