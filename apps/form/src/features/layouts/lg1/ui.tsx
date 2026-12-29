// The few pieces the ten versions share: a box and text that follow the reader's size, buttons, a stepper, the full-screen
// colour itself, and the session with its clock.
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { Body } from './body/Body';
import type { BodyProps } from './body/props';
import { MOVES, moveAt, openAt, plates, platesText, reduce, restLeft, type Action, type Phase, type State } from './model';
import { accent, clear, face, fade, ms, onAccent, pale, size, steel, type Face, type Theme, type Tone } from './tokens';

/* ---------------- the session ---------------- */

type Plain<T> = T extends { now: number } ? Omit<T, 'now'> : T;
export type Session = {
  s: State; act: (a: Plain<Action>) => void; now: number; /** Seconds of rest left. */ left: number; /** Share of the rest that has passed, 0 to 1. */ rested: number;
  daylight: boolean; setDaylight: (on: boolean) => void; calm: boolean;
  /** Room for the design: the window up to a large phone's width, and the space above and below that a phone keeps for itself. */ w: number; h: number; top: number; foot: number; short: boolean; /** Text is large enough that side-by-side things stack. */ big: boolean;
};
export function useSession(opening: string | null, daylightAtFirst: boolean, /** The design has its own arrangement for a phone held sideways. */ sideways = false): Session {
  const [s, dispatch] = useReducer(reduce, null, () => openAt(opening, Date.now())), [now, setNow] = useState(() => Date.now()), [daylight, setDaylight] = useState(daylightAtFirst);
  const calm = useReduceMotion(), window = useWindowDimensions(), { fontScale } = useTextScale(), insets = useSafeAreaInsets();
  useEffect(() => { if (s.phase === 'done') return undefined; const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, [s.phase]);
  const left = restLeft(s, Math.max(now, s.restAt));
  useEffect(() => { if (s.phase === 'rest' && left <= 0) dispatch({ type: 'rest-over', now: Date.now() }); }, [s.phase, left]);
  const act = useMemo(() => (a: Plain<Action>) => { const at = Date.now(); setNow(at); dispatch({ ...a, now: at } as Action); }, []);
  const h = window.height, short = h < size.tall;
  return { s, act, now, left, rested: s.phase === 'rest' ? 1 - left / s.restFor : 0, daylight, setDaylight, calm, w: sideways && h < size.lying && window.width > h ? window.width : Math.min(window.width, size.phone), h, short, top: short ? size.topShort : Math.min(insets.top, size.topTall), foot: short ? size.footShort : size.foot, big: fontScale > 1.3 };
}
export const toneOf = (x: Session, theme: Theme = steel, light: Theme = pale): Tone => (x.daylight ? light : theme)[x.s.phase];

/** One word for each state, always written out: colour never says it alone. */
export const WORD: Record<Phase, string> = { today: 'Today', ready: 'Get ready', work: 'Working', rest: 'Resting', done: 'Done' };

/* ---------------- box and text ---------------- */

type BoxProps = {
  children?: ReactNode; row?: boolean; g?: number; p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mx?: number; mt?: number; mb?: number; r?: number; /** Radius of the two top or two bottom corners alone. */ rt?: number; rb?: number; mw?: number; bg?: string; w?: number | `${number}%`; h?: number | `${number}%`; min?: number;
  f?: number; ai?: ViewStyle['alignItems']; jc?: ViewStyle['justifyContent']; wrap?: boolean; at?: { t?: number; r?: number; b?: number; l?: number }; clip?: boolean; touch?: 'none' | 'box-none'; style?: StyleProp<ViewStyle>; id?: string;
};
export function boxStyle({ row, g, p, px, py, pt, pb, pl, pr, mx, mt, mb, r, rt, rb, mw, bg, w, h, min, f, ai, jc, wrap, at, clip }: BoxProps): ViewStyle {
  return {
    flexDirection: row ? 'row' : 'column', gap: g, padding: p, paddingHorizontal: px, paddingVertical: py, paddingTop: pt, paddingBottom: pb, paddingLeft: pl, paddingRight: pr, marginHorizontal: mx, marginTop: mt, marginBottom: mb, borderRadius: r, borderTopLeftRadius: rt, borderTopRightRadius: rt, borderBottomLeftRadius: rb, borderBottomRightRadius: rb, borderCurve: 'continuous', backgroundColor: bg, maxWidth: mw, width: w, height: h, minHeight: min,
    flex: f, alignItems: ai, justifyContent: jc, flexWrap: wrap ? 'wrap' : undefined, overflow: clip ? 'hidden' : undefined, ...(at ? { position: 'absolute', top: at.t, right: at.r, bottom: at.b, left: at.l } : null),
  };
}
export const B = ({ children, style, touch, id, ...box }: BoxProps) => <View testID={id} pointerEvents={touch} style={[boxStyle(box), style]}>{children}</View>;

type TextProps = { children: ReactNode; s?: number; c?: string; f?: Face; tight?: number; line?: number; center?: boolean; right?: boolean; heading?: boolean; lines?: number; label?: string; live?: boolean; id?: string; style?: StyleProp<TextStyle> };
/** Text at a size in points. Reading text grows all the way with the reader's setting; big numbers are big already and grow a little. */
export function T({ children, s = 17, c, f = 'text', tight, line, center, right, heading, lines, label, live, id, style }: TextProps) {
  const { fontScale } = useTextScale(), grown = s * Math.min(fontScale, s >= 60 ? 1 : s >= 34 ? 1.18 : s >= 24 ? 1.4 : 2.35), big = s >= 34;
  return (
    <Text testID={id} allowFontScaling={false} accessibilityRole={heading ? 'header' : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines}
      style={[{ fontFamily: face[f], fontSize: grown, lineHeight: grown * (line ?? (big ? 1 : 1.32)), color: c, letterSpacing: tight !== undefined ? tight * grown : big ? -0.035 * grown : -0.005 * grown, textAlign: center ? 'center' : right ? 'right' : undefined, fontVariant: ['tabular-nums'] }, style]}>
      {children}
    </Text>
  );
}
/** A number that steps up or down by a few points when it changes, so the eye sees which way it went. */
export function Num({ value, calm, up, ...text }: { value: string; calm: boolean; /** Direction to come from. */ up?: boolean } & Omit<TextProps, 'children'>) {
  const y = useSharedValue(0), show = useSharedValue(1), was = useRef(value);
  useEffect(() => {
    if (was.current === value) return; const rose = up ?? parseFloat(value) > parseFloat(was.current); was.current = value; if (calm) return;
    y.value = (text.s ?? 17) * (rose ? 0.14 : -0.14); show.value = 0.35; y.value = withTiming(0, { duration: ms.tick, easing: Easing.out(Easing.cubic) }); show.value = withTiming(1, { duration: ms.tick });
  }, [value, calm, up, text.s, y, show]);
  const moving = useAnimatedStyle(() => ({ opacity: show.value, transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={moving}><T {...text}>{value}</T></Reanimated.View>;
}

/* ---------------- the colour ---------------- */

/** A colour that washes into the next one. This is the only thing on the screen that says what state you are in without words. */
export function Wash({ to, calm, style, children, r, length = ms.wash }: { to: string; calm: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; r?: number; length?: number }) {
  const [pair, setPair] = useState<[string, string]>([to, to]), k = useSharedValue(1);
  if (pair[1] !== to) setPair([pair[1], to]);
  useEffect(() => { k.value = 0; k.value = withTiming(1, { duration: calm ? ms.calm : length, easing: Easing.inOut(Easing.cubic) }); }, [pair, calm, length, k]);
  const moving = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(k.value, [0, 1], pair) }));
  return <Reanimated.View style={[{ borderRadius: r, borderCurve: 'continuous' }, style, moving]}>{children}</Reanimated.View>;
}
/** Comes in once with a short rise. With Reduce Motion it only fades. */
export function Enter({ children, calm, from = 14, wait = 0, style, x }: { children: ReactNode; calm: boolean; from?: number; wait?: number; x?: boolean; style?: StyleProp<ViewStyle> }) {
  const k = useSharedValue(0);
  useEffect(() => { const id = setTimeout(() => { k.value = withTiming(1, { duration: calm ? ms.calm : ms.slide * 0.8, easing: Easing.out(Easing.cubic) }); }, calm ? 0 : wait); return () => clearTimeout(id); }, [calm, wait, k]);
  const moving = useAnimatedStyle(() => ({ opacity: k.value, transform: calm ? [] : x ? [{ translateX: from * (1 - k.value) }] : [{ translateY: from * (1 - k.value) }] }));
  return <Reanimated.View style={[style, moving]}>{children}</Reanimated.View>;
}
/** A number between 0 and 1 that glides to its next value. */
export function useGlide(to: number, calm: boolean, length: number = ms.slide) {
  const k = useSharedValue(to);
  useEffect(() => { k.value = calm ? to : withTiming(to, { duration: length, easing: Easing.out(Easing.cubic) }); }, [to, calm, length, k]);
  return k;
}
export const mix = (a: string, b: string, k: number): string => { const x = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), y = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0')).join('')}`; };

/* ---------------- things to press ---------------- */

type PressProps = { children: ReactNode | ((pressed: boolean) => ReactNode); onPress: () => void; label?: string; id?: string; hint?: string; off?: boolean; on?: boolean; expanded?: boolean; style?: StyleProp<ViewStyle> };
export function Press({ children, onPress, label, id, hint, off, on, expanded, style }: PressProps) {
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, selected: on, expanded }} disabled={off} onPress={onPress} style={({ pressed }) => [style, pressed && st.pressed, off && st.off]}>
      {({ pressed }) => (typeof children === 'function' ? children(pressed) : children)}
    </Pressable>
  );
}
/** The one accent on the screen. It never changes with the state, so the next step is always found. */
export function Main({ label, sub, onPress, id = 'main', r = 31, bg = accent, c = onAccent, h = size.button, icon, style, f = 'button' }: { label: string; sub?: string; onPress: () => void; id?: string; r?: number; bg?: string; c?: string; h?: number; icon?: IconName; f?: Face; style?: StyleProp<ViewStyle> }) {
  return (
    <Press onPress={onPress} id={id} label={sub ? `${label}, ${sub}` : label} style={[boxStyle({ row: true, g: 10, r, bg, min: h, px: 22, py: 8, ai: 'center', jc: 'center' }), style]}>
      {icon ? <Icon name={icon} size={22} color={c} /> : null}
      <B ai="center" style={st.label}><T s={19} f={f} c={c} center>{label}</T>{sub ? <T s={16} c={c} center line={1.15}>{sub}</T> : null}</B>
    </Press>
  );
}
export function Soft({ label, onPress, id, tone, icon, bg, c, on, r = 24, grow, px = 18, style }: { label: string; onPress: () => void; id?: string; tone: Tone; icon?: IconName; bg?: string; c?: string; on?: boolean; r?: number; grow?: boolean; px?: number; style?: StyleProp<ViewStyle> }) {
  const ink = c ?? tone.ink;
  return (
    <Press onPress={onPress} id={id} label={label} on={on} style={[boxStyle({ row: true, g: 8, r, bg: bg ?? tone.panel, min: size.target, px, py: 6, ai: 'center', jc: 'center', f: grow ? 1 : undefined }), style]}>
      {icon ? <Icon name={icon} size={19} color={ink} /> : null}<T s={17} f="strong" c={ink} center>{label}</T>
    </Press>
  );
}
export function Round({ icon, label, onPress, id, tone, bg, c, d = size.target, on }: { icon: IconName; label: string; onPress: () => void; id?: string; tone: Tone; bg?: string; c?: string; d?: number; on?: boolean }) {
  return <Press onPress={onPress} id={id} label={label} on={on} style={boxStyle({ w: d, h: d, r: d / 2, bg: bg ?? tone.panel, ai: 'center', jc: 'center' })}><Icon name={icon} size={21} color={c ?? tone.ink} /></Press>;
}
/** Less, the number, more. It keeps its place in every state. */
export function Stepper({ x, field, tone, s = 34, grow = true, bg, stack }: { x: Session; field: 'reps' | 'weight'; tone: Tone; s?: number; grow?: boolean; bg?: string; stack?: boolean }) {
  const value = x.s[field], unit = field === 'reps' ? 'reps' : 'lb', what = field === 'reps' ? 'rep' : '5 pounds';
  // Two of them share a phone's width, so there the buttons are 44 points and the number gives way a little.
  const half = grow && !stack, d = half ? 44 : size.target, tall = half ? Math.min(s, x.w < 390 ? 25 : 28) : s;
  return (
    <B row ai="center" jc="space-between" g={half ? 0 : 2} p={half ? (x.w < 390 ? 3 : 5) : 5} min={half ? 54 : undefined} r={33} bg={bg ?? tone.panel} f={grow ? 1 : undefined} id={`step-${field}`}>
      <Round icon="minus" label={`One ${what} less`} onPress={() => x.act({ type: 'step', field, by: -1 })} tone={tone} bg={clear} d={d} id={`${field}-less`} />
      <B row={!stack} ai={stack ? 'center' : 'baseline'} g={stack ? 0 : half ? 3 : 4}><Num value={String(value)} calm={x.calm} s={tall} f="num" c={tone.ink} label={`${value} ${unit}`} /><T s={16} c={tone.soft} line={1.1}>{unit}</T></B>
      <Round icon="plus" label={`One ${what} more`} onPress={() => x.act({ type: 'step', field, by: 1 })} tone={tone} bg={clear} d={d} id={`${field}-more`} />
    </B>
  );
}
/** Pale for bright light, or full colour. */
export const Daylight = ({ x, tone, bg, c }: { x: Session; tone: Tone; bg?: string; c?: string }) => <Round icon="contrast" on={x.daylight} label={x.daylight ? 'Full color' : 'Pale, for daylight'} onPress={() => x.setDaylight(!x.daylight)} tone={tone} bg={bg} c={c} id="daylight" />;

/** What just happened, with Undo beside it. */
export function Undo({ x, tone, short }: { x: Session; tone: Tone; short?: boolean }) {
  if (!x.s.undo || !x.s.back) return null;
  return (
    <B row ai="center" jc="space-between" g={10}>
      <T s={17} c={tone.soft} live>{short ? x.s.undo.replace('Set logged: ', 'Logged ') : x.s.undo}</T>
      <Press onPress={() => x.act({ type: 'undo' })} id="undo" label={`Undo. ${x.s.undo}`} style={boxStyle({ row: true, g: 7, min: size.target, px: 14, r: 24, bg: tone.panel, ai: 'center' })}><Icon name="undo-2" size={18} color={tone.ink} /><T s={17} f="strong" c={tone.ink}>Undo</T></Press>
    </B>
  );
}

/* ---------------- drawings that report a number ---------------- */

/** One end of the bar with its plates, to scale, heaviest inside. */
export function Plates({ weight, tone, h = 64, fill, bar }: { weight: number; tone: Tone; h?: number; fill?: string; bar?: string }) {
  const high = { 45: 1, 35: 0.86, 25: 0.7, 10: 0.52, 5: 0.42, 2.5: 0.34 } as Record<number, number>, list = plates(weight);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Each side: ${platesText(weight)}`} style={boxStyle({ row: true, g: 3, ai: 'center', h })}>
      <B w={26} h={6} r={3} bg={bar ?? tone.soft} /><B w={6} h={h * 0.26} r={3} bg={bar ?? tone.soft} />
      {list.map((p, i) => <B key={i} w={p >= 25 ? 15 : 10} h={h * high[p]} r={5} bg={fill ?? tone.ink} />)}
      <B w={18} h={6} r={3} bg={bar ?? tone.soft} />
    </View>
  );
}
/** The person, only where seeing the movement helps. Press to see it once more. */
export function Person({ x, tone, children, style, mode = 'show', id = 'person', quiet, reps, ...body }: { /** No button to play it again. */ quiet?: boolean; /** Reps counted so far, for `once`. */ reps?: number; x: Session; tone: Tone; children?: ReactNode; style?: StyleProp<ViewStyle>; mode?: BodyProps['mode']; id?: string } & Partial<Omit<BodyProps, 'mode'>>) {
  const [again, setAgain] = useState(0), move = body.move ?? moveAt(x.s).id, name = MOVES.find((m) => m.id === move)?.name ?? '';
  return (
    <View style={style} testID={id}>
      <Body move={move} mode={again ? 'show' : mode} again={again || reps} mat={tone.mat} shade={tone.shade} {...body} calm={x.calm && !again} />
      {children}
      {quiet ? null : <Press onPress={() => setAgain((n) => n + 1)} id="see-again" label={`Show the ${name.toLowerCase()} once more`} style={[st.again, body.right !== undefined ? st.edge : null, { bottom: (body.bottom ?? 0) > 64 ? (body.bottom ?? 0) + 4 : 0 }]}><B w={44} h={44} r={22} bg={tone.panel} ai="center" jc="center"><Icon name="play" size={17} color={tone.ink} /></B></Press>}
    </View>
  );
}

const st = StyleSheet.create({ label: { flexShrink: 1 }, pressed: { transform: [{ scale: 0.975 }], opacity: fade.pressed }, off: { opacity: fade.off }, again: { position: 'absolute', right: 0, bottom: 0 }, edge: { right: size.edge } });
