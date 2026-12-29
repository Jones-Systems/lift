// The lettering, the controls and the shared state the ten takes are made of. They follow the app's own controls: capsule
// buttons, a week strip, five tabs. A take decides only where things stand and what happens. Every target is 44 or more.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type FlexAlignType, type StyleProp, type TextInputProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { DAYS, doAct, hear, lower, moveOf, restSay, step, unit, weigh, type Act, type Day, type Draft, type Field as NumberField, type Heard, type Item, type Move } from './model';
import { useReorder, type Reorder } from './reorder';
import { clear, looks, phone, sheet, size, type, type Look, type Size } from './tokens';

/* ---------------- the frame ---------------- */

export type Room = { w: number; h: number; top: number; bottom: number; /** A shorter phone. */ low: boolean; /** The words are set large. */ big: boolean; still: boolean };
const LookContext = createContext<Look>(looks.standard), RoomContext = createContext<Room>(phone);
export const useLook = () => useContext(LookContext);
export const useRoom = () => useContext(RoomContext);

const TitleContext = createContext('');
/** Tells a page that frames this preview which take is open, on load and on every change of screen. */
export function useTell(at: string) {
  const title = useContext(TitleContext);
  // The gallery names the page when it mounts. This comes just after, so the take's own title stands.
  useEffect(() => { const later = setTimeout(() => { if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }, 0); return () => clearTimeout(later); }, [at, title]);
}
/** The phone screen a take lives in. */
export function Frame({ look, title, children }: { look: Look; title: string; children: ReactNode }) {
  const [s, setS] = useState({ w: 402, h: 874 }), { fontScale } = useTextScale(), still = useReduceMotion(), low = s.h < size.low;
  const room = useMemo<Room>(() => ({ ...s, low, top: low ? 22 : 52, bottom: low ? 12 : 24, big: fontScale >= size.big, still }), [s, low, fontScale, still]);
  return (
    <LookContext.Provider value={look}><RoomContext.Provider value={room}><TitleContext.Provider value={title}>
      <Box f bg={look.quiet} ai="center"><View testID="tbw" style={[st.page, { backgroundColor: look.paper }]} onLayout={({ nativeEvent: { layout: l } }) => setS((was) => (was.w === l.width && was.h === l.height ? was : { w: l.width, h: l.height }))}>{children}</View></Box>
    </TitleContext.Provider></RoomContext.Provider></LookContext.Provider>
  );
}

/* ---------------- boxes and words ---------------- */

type Short = {
  row?: boolean; wrap?: boolean; g?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mt?: number; mb?: number; ml?: number; mr?: number; mx?: number; f?: boolean | number; bg?: string; r?: number;
  h?: number; w?: number | `${number}%`; minH?: number; minW?: number; maxW?: number; maxH?: number; ai?: FlexAlignType; jc?: ViewStyle['justifyContent']; self?: FlexAlignType; bw?: number; bc?: string; bt?: number; bb?: number; clip?: boolean; op?: number; z?: number;
};
function sx(p: Short): ViewStyle {
  const s: ViewStyle = {}; if (p.row) { s.flexDirection = 'row'; s.alignItems = 'center'; } if (p.wrap) s.flexWrap = 'wrap'; if (p.g !== undefined) s.gap = p.g;
  if (p.p !== undefined) s.padding = p.p; if (p.px !== undefined) s.paddingHorizontal = p.px; if (p.py !== undefined) s.paddingVertical = p.py; if (p.pt !== undefined) s.paddingTop = p.pt; if (p.pb !== undefined) s.paddingBottom = p.pb; if (p.pl !== undefined) s.paddingLeft = p.pl; if (p.pr !== undefined) s.paddingRight = p.pr;
  if (p.mt !== undefined) s.marginTop = p.mt; if (p.mb !== undefined) s.marginBottom = p.mb; if (p.ml !== undefined) s.marginLeft = p.ml; if (p.mr !== undefined) s.marginRight = p.mr; if (p.mx !== undefined) s.marginHorizontal = p.mx;
  if (p.f) { s.flex = p.f === true ? 1 : p.f; s.minWidth = 0; } if (p.bg) s.backgroundColor = p.bg; if (p.r !== undefined) s.borderRadius = p.r; if (p.h !== undefined) s.height = p.h; if (p.w !== undefined) s.width = p.w;
  if (p.minH !== undefined) s.minHeight = p.minH; if (p.minW !== undefined) s.minWidth = p.minW; if (p.maxW !== undefined) s.maxWidth = p.maxW; if (p.maxH !== undefined) s.maxHeight = p.maxH; if (p.ai) s.alignItems = p.ai; if (p.jc) s.justifyContent = p.jc; if (p.self) s.alignSelf = p.self;
  if (p.bw !== undefined) s.borderWidth = p.bw; if (p.bc) s.borderColor = p.bc; if (p.bt !== undefined) s.borderTopWidth = p.bt; if (p.bb !== undefined) s.borderBottomWidth = p.bb; if (p.clip) s.overflow = 'hidden'; if (p.op !== undefined) s.opacity = p.op; if (p.z !== undefined) s.zIndex = p.z;
  return s;
}
const SHORT = ['row', 'wrap', 'g', 'p', 'px', 'py', 'pt', 'pb', 'pl', 'pr', 'mt', 'mb', 'ml', 'mr', 'mx', 'f', 'bg', 'r', 'h', 'w', 'minH', 'minW', 'maxW', 'maxH', 'ai', 'jc', 'self', 'bw', 'bc', 'bt', 'bb', 'clip', 'op', 'z'] as const;
const rest = <P extends Short>(p: P): Omit<P, keyof Short> => { const out = { ...p } as Record<string, unknown>; for (const k of SHORT) delete out[k]; return out as Omit<P, keyof Short>; };
export type BoxProps = Short & Omit<ViewProps, 'style'> & { style?: StyleProp<ViewStyle>; children?: ReactNode };
export function Box(p: BoxProps) { const { style, ...more } = rest(p); return <View {...more} style={[sx(p), style]} />; }
export type TapProps = Short & { onPress: () => void; label?: string; hint?: string; on?: boolean; off?: boolean; role?: 'button' | 'radio' | 'checkbox' | 'tab'; expanded?: boolean; testID?: string; style?: StyleProp<ViewStyle>; children?: ReactNode; down?: string };
/** Anything that can be tapped. */
export function Tap(p: TapProps) {
  const { onPress, label, hint, on, off, role = 'button', expanded, testID, style, children, down } = p, checks = role === 'radio' || role === 'checkbox';
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, ...(checks ? { checked: !!on } : on === undefined ? {} : { selected: on }), ...(expanded === undefined ? {} : { expanded }) }} disabled={off} onPress={onPress}
      style={({ pressed }) => [st.tap, sx(p), pressed && (down ? { backgroundColor: down } : st.pressed), off && st.off, style]}>{children}</Pressable>
  );
}

export type TProps = { s?: Size; b?: boolean; soft?: boolean; c?: string; face?: 'title' | 'text' | 'strong' | 'number' | 'italic'; center?: boolean; lines?: number; head?: boolean; live?: boolean; strike?: boolean; under?: boolean; f?: boolean; style?: StyleProp<TextStyle>; children?: ReactNode; testID?: string; onPress?: () => void; label?: string };
const TITLES: readonly Size[] = ['poster', 'title', 'head', 'sentence'];
export function useType(s: Size): { fontSize: number; lineHeight: number } { const { fontScale } = useTextScale(), [px, line, most] = type[s], k = Math.min(Math.max(1, fontScale), most); return { fontSize: Math.round(px * k), lineHeight: Math.round(line * k) }; }
export function T({ s = 'body', b, soft, c, face, center, lines, head, live, strike, under, f, style, children, testID, onPress, label }: TProps) {
  const look = useLook(), t = useType(s), font = look[face ?? (TITLES.includes(s) ? 'title' : s === 'number' ? 'number' : b || s === 'name' ? 'strong' : 'text')];
  return (
    <Text testID={testID} allowFontScaling={false} numberOfLines={lines} accessibilityRole={head ? 'header' : onPress ? 'button' : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined} onPress={onPress}
      style={[t, { fontFamily: font, color: c ?? (soft ? look.soft : look.ink) }, s === 'title' || s === 'poster' ? st.tight : null, center && st.center, f && st.fill, strike && st.strike, under && [st.under, { textDecorationColor: look.main }], style]}>{children}</Text>
  );
}
export function Ico({ name, s = size.icon, c }: { name: IconName; s?: number; c?: string }) { const look = useLook(); return <Icon name={name} size={s} color={c ?? look.ink} />; }

/* ---------------- controls ---------------- */

export function Btn({ label, note, icon, kind = 'main', off, onPress, testID, style, f }: { label: string; note?: string; icon?: IconName; kind?: 'main' | 'quiet' | 'line' | 'plain'; off?: boolean; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; f?: boolean }) {
  const l = useLook(), back = kind === 'main' ? l.main : kind === 'quiet' ? l.quiet : clear, c = kind === 'main' ? l.onMain : kind === 'quiet' ? l.ink : l.main;
  return (
    <Tap testID={testID} label={note ? `${label}. ${note}` : label} onPress={onPress} off={off} f={f} row g={8} jc="center" bg={back} minH={kind === 'plain' ? 44 : 54} px={kind === 'plain' ? 8 : 22} py={kind === 'plain' ? 6 : 10} r={kind === 'plain' ? l.small : 40} bw={kind === 'line' ? 1.5 : 0} bc={l.edge} down={kind === 'main' ? l.mainDown : l.quietDown} style={style}>
      {icon ? <Ico name={icon} s={19} c={c} /> : null}
      <View style={st.shrink}><T b c={c} center>{label}</T>{note ? <T s="small" c={c} center>{note}</T> : null}</View>
    </Tap>
  );
}
/** Words that can be tapped, as large a target as a button. */
export function Link({ label, icon, onPress, soft, testID, s = 'body', a11y, end, off }: { label: string; icon?: IconName; onPress: () => void; soft?: boolean; testID?: string; s?: Size; a11y?: string; /** Lines up with the right edge. */ end?: boolean; off?: boolean }) {
  const l = useLook(), c = soft ? l.soft : l.main;
  return <Tap testID={testID} label={a11y ?? label} onPress={onPress} off={off} row g={6} minH={44} minW={44} px={8} mx={-8} r={l.small} down={l.quiet} jc={end ? 'flex-end' : undefined}>{icon ? <Ico name={icon} s={19} c={c} /> : null}<View style={st.shrink}><T s={s} b c={c}>{label}</T></View></Tap>;
}
export function IconBtn({ name, label, onPress, c, bg, testID, off, s }: { name: IconName; label: string; onPress: () => void; c?: string; bg?: string; testID?: string; off?: boolean; s?: number }) {
  const l = useLook(); return <Tap testID={testID} label={label} onPress={onPress} off={off} w={44} h={44} r={22} bg={bg} ai="center" jc="center" down={l.quietDown}><Ico name={name} c={c} s={s} /></Tap>;
}
export function Chip({ label, on, onPress, testID, role = 'radio', icon, off }: { label: string; on?: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'button' | 'checkbox'; icon?: IconName; off?: boolean }) {
  const l = useLook();
  return <Tap testID={testID} label={label} role={role} on={on} off={off} onPress={onPress} row g={6} jc="center" minH={46} minW={46} px={16} py={8} r={24} bw={1.5} bc={on ? l.main : l.edge} bg={on ? l.wash : clear} down={l.quiet}>{icon ? <Ico name={icon} s={18} c={on ? l.main : l.ink} /> : null}<View style={st.shrink}><T s="small" b c={on ? l.main : l.ink} center>{label}</T></View></Tap>;
}
/** One number with less and more beside it. It keeps its place whatever the number is. */
export function Step({ name, value, less, more, canLess = true, canMore = true, testID, f = true, bg }: { name: string; value: string; less: () => void; more: () => void; canLess?: boolean; canMore?: boolean; testID?: string; f?: boolean; bg?: string }) {
  const l = useLook(), room = useRoom();
  return (
    <Box f={f} minW={room.big ? 260 : 148} g={2}>
      <T s="small" soft>{name}</T>
      <Box row bg={bg ?? l.quiet} r={l.small + 4} minH={50} jc="space-between">
        <Tap testID={testID && `${testID}-less`} label={`Less: ${name}`} onPress={less} off={!canLess} w={46} h={50} ai="center" jc="center" r={l.small + 4} down={l.quietDown}><Ico name="minus" s={20} c={l.main} /></Tap>
        <View style={st.shrink} accessible accessibilityLabel={`${name}: ${value}`}><T b center s={value.length > 8 ? 'small' : 'body'} testID={testID}>{value}</T></View>
        <Tap testID={testID && `${testID}-more`} label={`More: ${name}`} onPress={more} off={!canMore} w={46} h={50} ai="center" jc="center" r={l.small + 4} down={l.quietDown}><Ico name="plus" s={20} c={l.main} /></Tap>
      </Box>
    </Box>
  );
}
/** Sets, reps or seconds, weight and rest of one movement, as two rows of two. */
export function Numbers({ x, on, skip = [], bg }: { x: Item; on: (field: NumberField, by: 1 | -1) => void; skip?: readonly NumberField[]; bg?: string }) {
  const mv = moveOf(x.move), id = `tbw-${x.key}`, all: { f: NumberField; name: string; value: string; low: boolean }[] = [
    { f: 'sets', name: x.pair ? 'Rounds' : 'Sets', value: String(x.sets), low: x.sets <= 1 }, { f: 'amount', name: `${mv.hold ? 'Hold' : 'Reps'}${mv.sides ? ', each side' : ''}`, value: `${x.amount}${mv.hold ? ' sec' : ''}`, low: x.amount <= (mv.hold ? 5 : 1) },
    ...(mv.load === 'lb' ? [{ f: 'load' as const, name: 'Weight', value: weigh(x, 'On the day'), low: x.load === null }] : []), { f: 'rest', name: 'Rest', value: restSay(x.rest), low: x.rest <= 0 },
  ];
  return <Box row wrap g={10} ai="flex-end">{all.filter((n) => !skip.includes(n.f)).map((n) => <Step key={n.f} testID={`${id}-${n.f}`} name={n.name} value={n.value} canLess={!n.low} less={() => on(n.f, -1)} more={() => on(n.f, 1)} bg={bg} />)}</Box>;
}
export const unitName = (x: Item) => (unit(x) === 'sec' ? 'seconds' : 'reps');

export function Input({ inputRef, style, s = 'body', face = 'text', ...props }: TextInputProps & { inputRef?: Ref<TextInput>; s?: Size; face?: 'text' | 'title' | 'strong' }) {
  const l = useLook(), t = useType(s);
  return <TextInput ref={inputRef} placeholderTextColor={l.soft} allowFontScaling={false} selectionColor={l.main} {...props} style={[st.input, t, { fontFamily: l[face], color: l.ink }, style]} />;
}

/* ---------------- Coach, and what changed ---------------- */

/** What just changed, where it changed, with Undo beside it. */
export function Changed({ b, at, bg }: { b: Build; at: string; bg?: string }) {
  const l = useLook(); if (!b.note || b.at !== at) return null;
  return <Arrive><Box row g={10} jc="space-between" bg={bg ?? l.wash} r={l.small} pl={14} pr={6} minH={46} py={2} accessibilityLiveRegion="polite"><T s="small" f testID="tbw-note">{b.note}</T><Tap testID="tbw-undo" label="Undo" onPress={b.undo} minH={44} minW={56} px={10} row jc="center" g={5} r={l.small} down={l.quietDown}><Ico name="undo-2" s={17} c={l.main} /><T s="small" b c={l.main}>Undo</T></Tap></Box></Arrive>;
}

export type Answer = { label: string; go: () => void; testID?: string };
/** Coach always offers a couple of answers to tap, and a text box for anything else. `says` null shows the box alone. */
export function Coach({ says, answers = [], items, onAct, bg, place = 'Or tell Coach something else', icon = true, testID = 'tbw-coach' }: { says: ReactNode; answers?: readonly Answer[]; items: readonly Item[]; onAct: (act: Act, words: string) => void; bg?: string; place?: string; icon?: boolean; testID?: string }) {
  const l = useLook(), [words, setWords] = useState(''), [heard, setHeard] = useState<Heard | null>(null);
  const send = () => { const t = words.trim(); if (!t) return; setHeard(hear(t, items)); setWords(''); };
  const shown: readonly Answer[] = heard ? heard.answers.map((a) => ({ label: a.label, go: () => { setHeard(null); if (a.act.do !== 'none') onAct(a.act, a.label); } })) : answers, line = heard ? heard.says : says;
  return (
    <Box testID={testID} bg={bg ?? l.quiet} r={l.round + 4} px={16} pt={line ? 14 : 8} pb={8} g={10}>
      {line ? <Box row g={10} ai="flex-start">{icon ? <Box pt={2}><Ico name="message-circle" s={20} c={l.main} /></Box> : null}<Box f>{typeof line === 'string' ? <T live>{line}</T> : line}</Box></Box> : null}
      {shown.length ? <Box row wrap g={8}>{shown.map((a) => <Tap key={a.label} testID={a.testID} label={a.label} onPress={a.go} minH={46} px={16} py={8} r={24} jc="center" bg={l.raised} down={l.quietDown}><T s="small" b c={l.main}>{a.label}</T></Tap>)}</Box> : null}
      <Box row bg={l.raised} r={24} pl={16} pr={2} minH={48}>
        <Input testID={`${testID}-words`} value={words} onChangeText={setWords} onSubmitEditing={send} placeholder={place} accessibilityLabel={place} s="small" style={st.fill} returnKeyType="send" />
        <IconBtn name="send" label="Send to Coach" onPress={send} c={words.trim() ? l.main : l.soft} s={19} />
      </Box>
    </Box>
  );
}

/* ---------------- the page round it ---------------- */

const TABS: readonly { id: string; name: string; icon: IconName }[] = [{ id: 'today', name: 'Today', icon: 'house' }, { id: 'plan', name: 'Plan', icon: 'calendar-days' }, { id: 'workout', name: 'Workout', icon: 'dumbbell' }, { id: 'coach', name: 'Coach', icon: 'message-circle' }, { id: 'progress', name: 'Progress', icon: 'chart-no-axes-combined' }];
/** The app's five tabs. Only the way back to this take's own starting place does something here. */
export function Tabs({ at, home, onHome }: { at: string; /** The tab where this take begins. */ home?: string; onHome?: () => void }) {
  const l = useLook(), room = useRoom();
  return (
    <Box row bg={l.paper} bt={1} bc={l.line} pt={6} pb={room.bottom} px={4}>
      {TABS.map((t) => { const on = t.id === at; return <Tap key={t.id} role="tab" on={on} label={t.name} onPress={() => { if (t.id === home) onHome?.(); }} f ai="center" minH={52} jc="center" g={2}><Box bg={on ? l.wash : undefined} px={14} py={3} r={16}><Ico name={t.icon} s={21} c={on ? l.main : l.ink} /></Box><Text allowFontScaling={false} style={[st.tab, { fontFamily: l.strong, color: on ? l.main : l.ink }]}>{t.name}</Text></Tap>; })}
    </Box>
  );
}
/** A screen: what stays on top, what scrolls, and what stays at the foot. */
export function Page({ head, foot, tabs, children, r, bg, pad = true, g = 16 }: { head?: ReactNode; foot?: ReactNode; tabs?: ReactNode; children: ReactNode; /** Set when rows on this page can be dragged. */ r?: Reorder; bg?: string; pad?: boolean; g?: number }) {
  const l = useLook(), room = useRoom();
  return (
    <Box f bg={bg ?? l.paper}>
      <Box pt={room.top} px={l.side}>{head}</Box>
      <ScrollView ref={r?.scroller} onScroll={r?.onScroll} onLayout={r?.onFrame} scrollEventThrottle={16} scrollEnabled={!r?.lifted} style={st.fill} contentContainerStyle={sx({ px: pad ? l.side : 0, pt: 4, pb: 24, g })} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      {foot ? <Box px={l.side} pt={10} pb={tabs ? 10 : room.bottom} g={8} bg={bg ?? l.paper} bt={1} bc={l.line}>{foot}</Box> : null}
      {tabs}
    </Box>
  );
}
/** Back on the left, one thing to do on the right. */
export function Bar({ back, backLabel = 'Back', title, right }: { back?: () => void; backLabel?: string; title?: string; right?: ReactNode }) {
  return <Box row minH={48} jc="space-between" g={8}><Box row f>{back ? <Box ml={-12}><IconBtn testID="tbw-back" name="chevron-left" label={backLabel} onPress={back} /></Box> : null}{title ? <T b f lines={1}>{title}</T> : null}</Box>{right}</Box>;
}
/** The app's week strip. A dot marks a day that already has something on it. */
export function Week({ on, busy = {}, onPick, today = 'Tue' }: { on?: Day | null; busy?: Partial<Record<Day, string>>; onPick: (day: Day) => void; today?: Day }) {
  const l = useLook();
  return (
    <Box row jc="space-between" mx={-6}>
      {DAYS.map((d) => { const sel = d.id === on, has = busy[d.id] ?? d.has; return <Tap key={d.id} testID={`tbw-day-${d.id}`} role="radio" on={sel} label={`${d.name}, ${d.date}${has ? `. ${has}` : ''}`} onPress={() => onPick(d.id)} f ai="center" py={7} minH={74} r={20} bw={1.5} bc={sel ? l.main : clear} bg={sel ? l.wash : clear} down={l.quiet}><Text allowFontScaling={false} style={[st.day, { fontFamily: l.text, color: l.soft }]}>{d.id}</Text><T s="name" c={d.id === today && !sel ? l.main : undefined}>{d.date.split(' ')[1]}</T><Box w={6} h={6} r={3} mt={3} bg={has ? l.main : clear} /></Tap>; })}
    </Box>
  );
}

/* ---------------- motion ---------------- */

/** New things rise once and then stay still. With reduced motion they are simply there. */
export function Arrive({ children, style, from = size.rise, wait = 0 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; wait?: number }) {
  const { still } = useRoom(), { ms } = useLook(), v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { if (still) { v.setValue(1); return; } Animated.timing(v, { toValue: 1, duration: ms, delay: wait, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(); }, [ms, still, v, wait]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that travels to its new value, for a width, a height or a place. */
export function useGlide(to: number): Animated.Value {
  const { still } = useRoom(), { ms } = useLook(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (still) v.setValue(to); else Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [ms, still, to, v]);
  return v;
}

/* ---------------- moving rows ---------------- */

const GRIP = { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object;
export type Rows = Reorder & { row: (key: string, children: ReactNode, style?: StyleProp<ViewStyle>) => ReactNode; dots: (key: string, i: number) => ReactNode };
/** Rows that can be dragged by their dots or moved with the arrow keys. */
export function useRows({ keys, nameOf, move, hush, onTap }: { keys: readonly string[]; nameOf: (key: string) => string; move: (from: number, to: number) => void; hush: () => void; onTap?: (key: string) => void }): Rows {
  const l = useLook(), { still } = useRoom(), moved = (from: number, to: number) => { if (from !== to && to >= 0 && to < keys.length) move(from, to); };
  const r = useReorder({ ids: keys, calm: still, onLift: hush, onDrop: moved });
  return {
    ...r,
    row: (key, children, style) => <Animated.View key={key} ref={r.bind(key)} onLayout={r.measure(key)} style={[style, r.lifted === key && [st.lifted, { backgroundColor: l.raised }], { transform: [{ translateY: r.offset(key) }] }]}>{children}</Animated.View>,
    dots: (key, i) => <View {...r.grip(key, () => onTap?.(key), (by) => moved(i, i + by))} accessibilityLabel={`Move ${nameOf(key)}`} testID={`tbw-grip-${i + 1}`} style={[st.grip, GRIP]}><Ico name="grip-vertical" c={l.soft} /></View>,
  };
}
export const useItemRows = (b: Build, onTap?: (key: string) => void): Rows => useRows({ keys: b.d.items.map((x) => x.key), nameOf: (key) => moveOf(b.d.items.find((x) => x.key === key)?.move ?? 'plank').name, move: b.move, hush: b.hush, onTap });

/* ---------------- the workout being made ---------------- */

type Held = { d: Draft; was: Draft | null; note: string | null; at: string | null };
type Patch = Partial<Draft> | ((d: Draft) => Partial<Draft>);
export type Build = {
  d: Draft; note: string | null; at: string | null;
  /** Every change to the workout goes through here, so every change can be undone where it happened. */ change: (to: Patch, note?: string, at?: string) => void;
  undo: () => void; hush: () => void; num: (key: string, field: NumberField, by: 1 | -1) => void; act: (act: Act, words?: string, at?: string) => void; move: (from: number, to: number) => void;
};
export function useBuild(seed: () => Draft, shift: (items: readonly Item[], from: number, to: number) => Item[]): Build {
  const [h, set] = useReducer((s: Held, a: { to: Patch; note?: string; at?: string } | 'undo' | 'hush'): Held => {
    if (a === 'undo') return s.was ? { d: s.was, was: null, note: null, at: null } : s;
    if (a === 'hush') return s.note ? { ...s, note: null, at: null } : s;
    return { d: { ...s.d, ...(typeof a.to === 'function' ? a.to(s.d) : a.to) }, was: s.d, note: a.note ?? null, at: a.at ?? null };
  }, null, () => ({ d: seed(), was: null, note: null, at: null }));
  const change = useCallback((to: Patch, note?: string, at?: string) => set({ to, note, at }), []), undo = useCallback(() => set('undo'), []), hush = useCallback(() => set('hush'), []);
  return {
    d: h.d, note: h.note, at: h.at, change, undo, hush,
    num: (key, field, by) => change((d) => ({ items: step(d.items, key, field, by) })),
    act: (act, _words, at = 'list') => {
      const name = act.do === 'add' ? moveOf(act.move).name : act.do === 'drop' ? moveOf(h.d.items.find((x) => x.key === act.key)?.move ?? act.key).name : '', next = doAct(h.d.items, act), key = act.do === 'add' ? next[next.length - 1].key : at;
      change({ items: next }, act.do === 'add' ? `Added ${lower(name)}` : act.do === 'drop' ? `Took out ${lower(name)}` : 'One set less', at === 'item' ? key : at);
    },
    move: (from, to) => { const x = h.d.items[from]; change((d) => ({ items: shift(d.items, from, to) }), `Moved to ${to + 1} of ${h.d.items.length}`, x?.key); },
  };
}
/** A plain row for choosing one movement. */
export function MoveRow({ mv, has, onPress, note, testID, icon }: { mv: Move; has?: boolean; onPress: () => void; note?: string; testID?: string; icon?: IconName }) {
  const l = useLook();
  return <Tap testID={testID} role="checkbox" on={has} label={`${mv.name}. ${note ?? mv.about}`} onPress={onPress} row g={12} minH={62} py={8} down={l.quiet} r={l.small}><Box f><T s="name">{mv.name}</T><T s="small" soft>{note ?? mv.about}</T></Box><Box w={36} h={36} r={18} ai="center" jc="center" bg={has ? l.main : l.quiet}><Ico name={has ? 'check' : icon ?? 'plus'} s={19} c={has ? l.onMain : l.main} /></Box></Tap>;
}

export const st = StyleSheet.create({ ...sheet, over: { ...StyleSheet.absoluteFill }, input: { ...sheet.input, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) } });
