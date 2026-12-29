// The small parts all ten arrangements are made from: text, buttons, week and month, the log controls and the notes with
// Undo. The arrangements place them; nothing here decides what comes first on a screen.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { clock, dayName, fullName, shortName, SNACK, TODAY, WEEK, weekday, weight, type Day, type Length } from './data';
import { c, font, gutter, r } from './look';
import { allDone, logged, useToday, wordOf, type Place } from './state';

export type Env = { scale: number; calm: boolean; top: number; bottom: number; /** A phone with little height. */ short: boolean; /** Text well above the usual size: secondary words give way so the controls stay in reach. */ big: boolean };
export const EnvContext = createContext<Env>({ scale: 1, calm: false, top: 20, bottom: 12, short: false, big: false });
export const useEnv = () => useContext(EnvContext);

const SIZE = { giant: [128, 118], hero: [64, 66], title: [34, 38], head: [26, 31], lead: [20, 26], body: [17, 24], small: [16, 21] } as const;
/** Large text grows less the bigger it already is, so a title never pushes out what it names. */
const CAP = { giant: 1, hero: 1.15, title: 1.3, head: 1.4, lead: 1.6, body: 1.95, small: 1.5 } as const;
export type TProps = { v?: keyof typeof SIZE; strong?: boolean; display?: boolean; soft?: boolean; color?: string; center?: boolean; header?: boolean; lines?: number; live?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; testID?: string };
export function T({ v = 'body', strong, display, soft, color, center, header, lines, live, style, children, testID }: TProps) {
  const { scale } = useEnv(), k = Math.min(scale, CAP[v]), [size, line] = SIZE[v];
  return <Text testID={testID} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} allowFontScaling={false}
    style={[{ fontSize: size * k, lineHeight: line * k, fontFamily: display ? font.title : strong ? font.strong : font.body, color: color ?? (soft ? c.soft : c.ink), fontVariant: ['tabular-nums'] }, display && v !== 'body' && { letterSpacing: -0.4 }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

type Tap = { onPress: () => void; label?: string; testID?: string; style?: StyleProp<ViewStyle>; disabled?: boolean };
export function Btn({ children, onPress, tone = 'green', icon, label, testID, style, disabled, small }: Tap & { children: string; tone?: 'green' | 'quiet' | 'white' | 'text'; icon?: IconName; small?: boolean }) {
  const ink = tone === 'green' ? c.onGreen : tone === 'text' ? c.green : c.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label ?? children} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [k.btn, { minHeight: small ? 48 : 56, backgroundColor: tone === 'green' ? (pressed ? c.greenDown : c.green) : tone === 'quiet' ? (pressed ? c.quietDown : c.quiet) : tone === 'white' ? (pressed ? c.wash : c.white) : 'transparent' }, tone === 'text' && k.btnText, disabled && k.off, style]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}<T strong v={small || tone === 'text' ? 'body' : 'lead'} color={ink} center style={k.shrink}>{children}</T>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, testID, style, disabled, tone = 'quiet' }: Tap & { icon: IconName; label: string; tone?: 'quiet' | 'clear' | 'white' }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [k.round, tone !== 'clear' && { backgroundColor: tone === 'white' ? c.white : c.quiet }, pressed && { backgroundColor: c.quietDown }, disabled && k.off, style]}><Icon name={icon} size={22} color={c.ink} /></Pressable>;
}
export function Chip({ children, on, onPress, testID, style, label }: Tap & { children: string; on?: boolean }) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label ?? children} onPress={onPress} style={({ pressed }) => [k.chip, { backgroundColor: on ? c.green : pressed ? c.quietDown : c.quiet }, style]}><T strong center color={on ? c.onGreen : c.ink}>{children}</T></Pressable>;
}
export const Row = ({ children, style, gap = 12, wrap }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; wrap?: boolean }) => <View style={[k.row, { columnGap: gap, rowGap: Math.min(gap, 8) }, wrap && k.wrap, gap >= 18 && { rowGap: 0 }, style]}>{children}</View>;
export const Fill = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[k.fill, style]}>{children}</View>;

/** Comes in once, from where the change came from, and stops. */
export function Enter({ children, x = 0, y = 14, style, ms = 280 }: { children: ReactNode; x?: number; y?: number; ms?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [v, calm, ms]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that eases to its new value: used for sizes that explain a change. */
export function useEased(to: number, ms = 320): Animated.Value {
  const { calm } = useEnv(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) v.setValue(to); else Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [v, to, ms, calm]);
  return v;
}

/** What just changed, where it changed, with Undo beside it. `keep` holds the line's height so nothing below it moves. */
export function Note({ at, keep, style, color }: { at: Place | readonly Place[]; keep?: boolean; style?: StyleProp<ViewStyle>; color?: string }) {
  const { s, act } = useToday(), n = s.note, here = n && (Array.isArray(at) ? at.includes(n.place) : at === n.place);
  if (!here) return keep ? <View style={[k.note, style]} /> : null;
  return <View style={[k.note, style]} testID="lt3-note"><View style={{ flexShrink: 0 }}><Icon name="check" size={18} color={c.green} /></View><T v="small" live color={color} style={k.shrink}>{n.text}</T><Pressable testID="lt3-undo" accessibilityRole="button" accessibilityLabel={`Undo: ${n.text}`} onPress={() => act({ type: 'undo' })} style={k.undo}><T v="small" strong color={c.green} style={k.under}>Undo</T></Pressable></View>;
}

/* ---- days ---- */
export const dayLabel = (d: Day) => `${fullName(d.date)} ${d.date} October, ${d.date === TODAY ? 'today, ' : ''}${d.done ? 'workout done' : d.missed ? 'workout missed' : d.kind === 'rest' ? 'rest day' : `${d.length}-minute workout`}`;
/** What a day holds: a filled mark is done, an open one planned, a dash missed, nothing a rest. */
export function Mark({ d, size = 12 }: { d: Day; size?: number }) {
  if (d.done) return <View style={{ width: size, height: size, borderRadius: size, backgroundColor: c.green }} />;
  if (d.missed) return <View style={{ width: size, height: 3, marginVertical: (size - 3) / 2, borderRadius: 2, backgroundColor: c.soft }} />;
  if (d.kind === 'workout') return <View style={{ width: size, height: size, borderRadius: size, borderWidth: 2.5, borderColor: c.green }} />;
  return <View style={{ width: size, height: size }} />;
}
export function WeekRow({ onPick, style, plain }: { onPick?: (date: number) => void; style?: StyleProp<ViewStyle>; plain?: boolean }) {
  const { s, act } = useToday();
  return (
    <View style={[k.week, style]}>
      {WEEK.map((date) => { const d = s.days[date], on = date === s.selected; return (
        <Pressable key={date} testID={`lt3-day-${date}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={dayLabel(d)} onPress={() => (onPick ? onPick(date) : act({ type: 'select', date }))}
          style={({ pressed }) => [k.weekDay, on && { backgroundColor: plain ? c.white : c.quiet }, pressed && { backgroundColor: c.quietDown }]}>
          <T v="small" soft={!on} strong={date === TODAY} center lines={1}>{shortName(date).slice(0, 1)}</T><T v="lead" strong={on || date === TODAY} center color={date === TODAY ? c.green : c.ink}>{String(date)}</T><Mark d={d} />
        </Pressable>); })}
    </View>
  );
}
export function Month({ onPick, high = 48, from = 1, style }: { onPick: (date: number) => void; high?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const { s } = useToday(), cells: (number | null)[] = [...Array<null>(weekday(1)).fill(null), ...Array.from({ length: 31 }, (_, i) => i + 1)]; while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7)).filter((row) => row.some((d) => d && d >= from));
  return (
    <View style={style}>
      <View style={k.row}>{WEEK.map((d) => <View key={d} style={k.cellHead}><T v="small" soft center>{shortName(d).slice(0, 1)}</T></View>)}</View>
      {rows.map((row, i) => <View key={i} style={k.row}>{row.map((date, j) => { if (!date) return <View key={j} style={k.cellHead} />; const d = s.days[date], on = date === s.selected; return (
        <Pressable key={j} testID={`lt3-day-${date}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={dayLabel(d)} onPress={() => onPick(date)} style={[k.cell, { minHeight: high }]}>
          <View style={[k.cellIn, { height: high - 4 }, on && { backgroundColor: c.quiet }]}><T v="body" strong={on || date === TODAY || d.kind === 'workout'} soft={d.kind === 'rest' && !on && date !== TODAY} color={date === TODAY ? c.green : undefined} center>{String(date)}</T><Mark d={d} size={9} /></View>
        </Pressable>); })}</View>)}
    </View>
  );
}
/** `on` a panel the idle lengths are paper, so they never fade into it. `grow` shares the width and shortens the words. */
export function LengthChips({ style, grow, panel }: { style?: StyleProp<ViewStyle>; grow?: boolean; panel?: boolean }) {
  const { act, day } = useToday(), { big } = useEnv();
  return <Row gap={8} style={style}>{([10, 20, 35] as Length[]).map((n) => <Chip key={n} testID={`lt3-length-${n}`} on={day.length === n} label={`${n} minutes`} onPress={() => act({ type: 'length', length: n })} style={[panel && day.length !== n && { backgroundColor: c.paper }, grow && k.fill, grow && { paddingHorizontal: 4 }]}>{big && grow ? String(n) : `${n} min`}</Chip>)}</Row>;
}

/* ---- the workout ---- */
export function Stepper({ value, unit, name, onStep, tall, testID }: { value: string; unit: string; name: string; onStep: (by: number) => void; tall?: boolean; testID: string }) {
  const step = (by: 1 | -1) => <IconBtn testID={`${testID}-${by > 0 ? 'more' : 'less'}`} icon={by > 0 ? 'plus' : 'minus'} label={`${by > 0 ? 'More' : 'Less'} ${name}`} onPress={() => onStep(by)} />;
  const face = <View style={k.stepFace} accessible accessibilityLabel={`${value} ${unit}`}><T v="head" display center>{value}</T><T v="small" soft center lines={1}>{unit}</T></View>;
  return tall ? <View style={k.stepTall}>{step(1)}{face}{step(-1)}</View> : <View style={k.step}>{step(-1)}{face}{step(1)}</View>;
}
/** The words and actions of the workout under way. The same controls stay in place through sets and rests. */
export function useWork() {
  const { s, act } = useToday(), x = s.session; if (!x) return null;
  const m = x.moves[x.move], total = m.sets[x.length], done = allDone(x), resting = x.rest !== null && !done;
  const marks = Array.from({ length: total }, (_, i) => logged(x, x.move, i + 1));
  const main = done ? { label: 'Save workout', run: () => act({ type: 'finish' }) } : resting ? { label: `Start set ${x.set}`, run: () => act({ type: 'next' }) } : { label: 'Log set', run: () => act({ type: 'log' }) };
  const line = done ? 'Every set is logged' : resting ? (x.rest! > 0 ? `Rest ${clock(x.rest!)}` : 'Ready when you are') : `Set ${x.set} of ${total}`;
  return { x, m, total, done, resting, marks, main, line, act, aim: `Aim for ${m.reps}, ${weight(m.kg)}` };
}
export function LogSteps({ tall, only }: { tall?: boolean; only?: 'reps' | 'kg' }) {
  const w = useWork(); if (!w) return null; const { x, act } = w;
  return <>{only !== 'kg' ? <Stepper testID="lt3-reps" tall={tall} value={String(x.reps)} unit="reps" name="reps" onStep={(by) => act({ type: 'reps', by })} /> : null}
    {only !== 'reps' ? <Stepper testID="lt3-kg" tall={tall} value={x.kg === 0 ? '0' : String(x.kg)} unit={x.kg === 0 ? 'bodyweight' : 'kg'} name="weight" onStep={(by) => act({ type: 'kg', by })} /> : null}</>;
}
export const LogBtn = ({ style }: { style?: StyleProp<ViewStyle> }) => { const w = useWork(); return w ? <Btn testID="lt3-log" onPress={w.main.run} style={style}>{w.main.label}</Btn> : null; };
/** The sets of one movement, side by side: what was done, what is next. */
export function SetsAcross({ style, high = 56, panel }: { style?: StyleProp<ViewStyle>; high?: number; /** On a grey panel the set under way is paper. */ panel?: boolean }) {
  const w = useWork(), { big } = useEnv(); if (!w) return null;
  return <View style={[k.sets, style]}>{w.marks.map((l, i) => { const now = !l && !w.done && i + 1 === w.x.set; return (
    <View key={i} accessible accessibilityLabel={`Set ${i + 1}: ${l ? `${l.reps} reps, ${weight(l.kg)}` : now ? 'now' : 'to come'}`} style={[k.set, { minHeight: high, backgroundColor: l ? c.mint : now ? (panel ? c.paper : c.quiet) : 'transparent' }, !l && !now && k.setOpen, !l && !now && panel && { borderColor: c.quietDown }]}>
      <T v="small" soft={!now} strong={now} center lines={1}>{`Set ${i + 1}`}</T><T v="body" strong center lines={1}>{l ? (big ? String(l.reps) : `${l.reps} × ${l.kg || 'body'}`) : now ? 'Now' : '–'}</T>
    </View>); })}</View>;
}
export function Leave({ style }: { style?: StyleProp<ViewStyle> }) { const { act } = useToday(); return <IconBtn testID="lt3-leave" icon="chevron-down" label="Back to today. Your workout stays open" onPress={() => act({ type: 'back' })} style={style} />; }

/* ---- the snack ---- */
export function useSnack() {
  const { s, act } = useToday(); if (!s.snack) return null; const part = SNACK[s.snack.part], last = s.snack.part === SNACK.length - 1;
  return { ...s.snack, move: part, total: SNACK.length, share: 1 - s.snack.left / part.seconds, last, act, next: () => act({ type: 'snack-next' }), then: last ? null : SNACK[s.snack.part + 1].name };
}

/* ---- the coach ---- */
/** A box to write in, with answers to tap above it. The replies are samples; every one of them does something here. */
export function Ask({ answers, onSend, style, line, placeholder = 'Write to your coach' }: { /** Answers in one sideways row, for a phone with little height. */ line?: boolean; answers: readonly { label: string; run: () => void }[]; onSend: (text: string) => void; style?: StyleProp<ViewStyle>; placeholder?: string }) {
  const [text, setText] = useState(''), { scale } = useEnv(), send = () => { const t = text.trim(); if (t) { onSend(t); setText(''); } };
  const chips = answers.map((a) => <Chip key={a.label} testID={`lt3-answer-${a.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} onPress={a.run}>{a.label}</Chip>);
  return (
    <View style={[{ gap: 10 }, style]}>
      {line ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }} keyboardShouldPersistTaps="handled">{chips}</ScrollView> : <Row gap={8} wrap>{chips}</Row>}
      <View style={k.ask}><TextInput testID="lt3-ask" accessibilityLabel={placeholder} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={placeholder} placeholderTextColor={c.soft} allowFontScaling={false} style={[k.askIn, { fontSize: 17 * Math.min(scale, 1.6) }]} /><IconBtn testID="lt3-send" icon="send" label="Send" onPress={send} disabled={!text.trim()} style={{ margin: 4 }} /></View>
    </View>
  );
}
export const useNarrow = () => useWindowDimensions().width < 390;
export { dayName, gutter, wordOf };

export const k = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, off: { opacity: 0.45 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: r.full, paddingHorizontal: 22, paddingVertical: 8 }, btnText: { paddingHorizontal: 0, minHeight: 44, maxWidth: '100%' },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, chip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }, undo: { minHeight: 44, minWidth: 48, justifyContent: 'center' }, under: { textDecorationLine: 'underline' },
  week: { flexDirection: 'row' }, weekDay: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: r.mid, gap: 2, minHeight: 76 },
  cellHead: { flex: 1 }, cell: { flex: 1, alignItems: 'center', justifyContent: 'center' }, cellIn: { alignSelf: 'stretch', marginHorizontal: 1, borderRadius: r.small, alignItems: 'center', justifyContent: 'center' },
  step: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, stepTall: { alignItems: 'center', gap: 4 }, stepFace: { flexShrink: 1, minWidth: 52, alignItems: 'center' },
  sets: { flexDirection: 'row', gap: 8 }, set: { flex: 1, borderRadius: r.small, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 }, setOpen: { borderWidth: 1.5, borderColor: c.line },
  ask: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.white, borderRadius: 28, borderWidth: 1.5, borderColor: c.line }, askIn: { flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 18, color: c.ink, fontFamily: font.body },
});
