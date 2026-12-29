// The parts all ten versions are built from: lettering, buttons, steppers, the undo beside a change, and motion that
// explains a change and then stops. Where these go is each version's own business.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type AccessibilityProps, type LayoutChangeEvent, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { choicesOf, clock, nowOf, restLeft, weightWords, type Act, type State } from './plan';
import { Person } from './person/Person';
import type { PersonProps } from './person/types';

export const C = { paper: '#fcfbf7', ink: '#193d38', green: '#0b6957', quiet: '#e4ecee', deep: '#d3dfe2', soft: '#48625d', pale: '#c5d8d3', mist: '#f1f5f4' } as const;
/** The colors one part of a screen is written in. */
export type Tone = Readonly<{ bg: string; ink: string; soft: string; link: string; /** Round buttons. */ step: string; stepInk: string; /** The one filled button. */ fill: string; onFill: string }>;
export const PAPER: Tone = { bg: C.paper, ink: C.ink, soft: C.soft, link: C.green, step: C.quiet, stepInk: C.ink, fill: C.green, onFill: C.paper };
export const QUIET: Tone = { bg: C.quiet, ink: C.ink, soft: C.soft, link: C.green, step: C.paper, stepInk: C.ink, fill: C.green, onFill: C.paper };
export const DEEP: Tone = { bg: C.ink, ink: C.paper, soft: C.pale, link: '#d9efe7', step: '#2c544e', stepInk: C.paper, fill: C.paper, onFill: C.ink };

export type RoomInfo = Readonly<{ w: number; h: number; small: boolean; scale: number; calm: boolean; now: number; top: number; bottom: number }>;
export const Room = createContext<RoomInfo>({ w: 402, h: 874, small: false, scale: 1, calm: true, now: 0, top: 20, bottom: 14 });
export const useRoom = (): RoomInfo => useContext(Room);
export type VersionProps = Readonly<{ state: State; act: Act }>;

/* ---- lettering ---- */
type TProps = TextProps & { size?: number; weight?: '400' | '600' | '700'; color?: string; /** Bricolage, for the one title or number of a screen. */ title?: boolean; /** The most this text grows with the phone's text size. */ most?: number; tight?: number; children: ReactNode };
export function T({ size = 17, weight = '400', color, title, most = 1.5, tight, style, children, ...rest }: TProps) {
  const tone = useContext(ToneContext), px = Math.round(size * Math.min(useRoom().scale, most) * 10) / 10;
  return <Text {...rest} allowFontScaling={false} style={[{ fontFamily: title ? 'Bricolage700' : `AtkinsonNext${weight}`, fontSize: px, lineHeight: Math.round(px * (tight ?? (title ? 1.08 : 1.32))), letterSpacing: title && px > 34 ? -px * 0.012 : 0, color: color ?? tone.ink }, style as StyleProp<TextStyle>]}>{whole(children)}</Text>;
}
/** Keeps a word with a hyphen in one piece at the end of a line. */
const whole = (children: ReactNode): ReactNode => (typeof children === 'string' ? children.replace(/(\w)-(\w)/g, '$1\u2060-\u2060$2') : Array.isArray(children) ? children.map(whole) : children);
export const ToneContext = createContext<Tone>(PAPER);
export const In = ({ tone, children }: { tone: Tone; children: ReactNode }) => <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>;
export const useTone = (): Tone => useContext(ToneContext);

const wide = (ch: string) => (' ' === ch ? 0.24 : "iljt.,'I".includes(ch) ? 0.31 : 'rf'.includes(ch) ? 0.4 : 'mwMW'.includes(ch) ? 0.87 : /[A-Z]/.test(ch) ? 0.68 : 0.56);
const long = (word: string) => [...word].reduce((n, ch) => n + wide(ch), 0) * 1.06;
/** The largest size at which these words fill a box without spilling, so a cue is as big as its place allows. */
export function fit(words: string, width: number, height: number, max: number, min = 20, line = 1.08): number {
  const parts = words.split(' ').map(long);
  for (let size = max; size > min; size -= 1) {
    const room = width / size; let rows = 1, at = 0, ok = true;
    for (const p of parts) { if (p > room) { ok = false; break; } if (at && at + 0.24 + p > room) { rows += 1; at = p; } else at += (at ? 0.24 : 0) + p; }
    if (ok && rows * size * line <= height) return size;
  }
  return min;
}

/** The size at which one line is just as wide as its place. */
export const across = (line: string, width: number, max: number): number => Math.floor(Math.min(max, width / (line.split(' ').map(long).reduce((a, b) => a + 0.24 + b))));

/* ---- things to press ---- */
type PressProps = AccessibilityProps & { onPress: () => void; onLongPress?: () => void; onPressOut?: () => void; delayLongPress?: number; testID?: string; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle>; disabled?: boolean; hitSlop?: number; children?: ReactNode };
export const Press = ({ style, down, children, ...rest }: PressProps) => <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, pressed && (down ?? k.down)]}>{children}</Pressable>;
export function Words({ label, onPress, testID, a11y, style, color, size = 17, icon, most = 1.35 }: { label: string; onPress: () => void; testID?: string; a11y?: string; style?: StyleProp<ViewStyle>; color?: string; size?: number; icon?: IconName; most?: number }) {
  const tone = useTone();
  return <Press onPress={onPress} testID={testID} accessibilityLabel={a11y ?? label} style={[k.words, style]}>{icon ? <Icon name={icon} size={18} color={color ?? tone.link} /> : null}<T size={size} weight="600" most={most} color={color ?? tone.link} numberOfLines={1}>{label}</T></Press>;
}
export function Big({ label, onPress, testID, quiet, style, size = 19, a11y }: { label: string; onPress: () => void; testID?: string; quiet?: boolean; style?: StyleProp<ViewStyle>; size?: number; a11y?: string }) {
  const tone = useTone();
  return <Press onPress={onPress} testID={testID} accessibilityLabel={a11y ?? label} style={[k.big, { backgroundColor: quiet ? tone.step : tone.fill }, style]}><T size={size} weight="700" most={1.35} color={quiet ? tone.stepInk : tone.onFill} style={k.centre}>{label}</T></Press>;
}
/** One tap, one step. Held down it keeps going. */
export function Step({ by, name, onStep, testID, size = 48 }: { by: 1 | -1; name: string; onStep: (by: 1 | -1) => void; testID: string; size?: number }) {
  const tone = useTone(), held = useRef<ReturnType<typeof setInterval> | null>(null), stop = () => { if (held.current) clearInterval(held.current); held.current = null; };
  useEffect(() => stop, []);
  return (
    <Press onPress={() => onStep(by)} onLongPress={() => { stop(); onStep(by); held.current = setInterval(() => onStep(by), 140); }} onPressOut={stop} delayLongPress={380} testID={`${testID}-${by > 0 ? 'up' : 'down'}`} accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${name}`}
      style={[k.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.step }]}><Icon name={by > 0 ? 'plus' : 'minus'} size={20} color={tone.stepInk} /></Press>
  );
}
export type StepperProps = { state: State; act: Act; field: 'reps' | 'weight'; /** Buttons under the number instead of either side. */ stacked?: boolean; size?: number; big?: number; style?: StyleProp<ViewStyle> };
export function Stepper({ state, act, field, stacked, size = 48, big = 26, style }: StepperProps) {
  const x = nowOf(state), d = x.draft, body = field === 'weight' && d.weight <= 0, value = field === 'reps' ? `${d.reps}` : body ? 'Bodyweight' : `${d.weight}`;
  const unit = field === 'reps' ? (x.eachSide ? 'each side' : 'reps') : body ? '' : x.hold === 'hands' ? 'lb each' : 'lb', name = field === 'reps' ? 'reps' : 'weight', tone = useTone(), onStep = (by: 1 | -1) => act({ type: 'step', field, by });
  const middle = (
    <View style={k.value} accessible accessibilityLabel={`${name}: ${field === 'reps' ? `${value} ${unit}` : weightWords(x, d.weight)}`} accessibilityLiveRegion="polite" testID={`lq3-${field}`}>
      <T size={body ? 17 : big} weight="700" most={1.2} tight={1.15} numberOfLines={1} style={[k.figures, k.centre]}>{value}</T>
      {unit ? <T size={15} most={1.2} tight={1.1} color={tone.soft} numberOfLines={1} style={k.centre}>{unit}</T> : null}
    </View>
  );
  const less = <Step by={-1} name={name} onStep={onStep} testID={`lq3-${field}`} size={size} />, more = <Step by={1} name={name} onStep={onStep} testID={`lq3-${field}`} size={size} />;
  return stacked ? <View style={[k.stacked, style]}>{middle}<View style={k.pair}>{less}{more}</View></View> : <View style={[k.stepper, style]}>{less}{middle}{more}</View>;
}

/** What just changed, with the way back beside it. */
export function UndoNote({ state, act, about, style, short }: VersionProps & { about: 'plan' | 'set'; style?: StyleProp<ViewStyle>; short?: boolean }) {
  const tone = useTone(), u = state.undo, tight = useRoom().scale > 1.15;
  if (!u || u.about !== about) return null;
  return <View style={[k.undo, style]} accessibilityLiveRegion="polite">{short ? null : <T size={16} color={tone.soft} most={1.35} numberOfLines={1} style={k.shrink}>{tight ? u.words.replace(/^Set \d+: /, '') : u.words}</T>}<Words label="Undo" most={short ? 1.1 : 1.35} onPress={() => act({ type: 'undo' })} testID="lq3-undo" a11y={`Undo: ${u.words}`} /></View>;
}
/** The other choices for today, opened in place. */
export function Choices({ state, act, style, line }: VersionProps & { style?: StyleProp<ViewStyle>; line?: StyleProp<ViewStyle> }) {
  const tone = useTone(), room = useRoom();
  return (
    <View style={[k.choices, style]} testID="lq3-choices">
      {choicesOf(state).map((c) => (
        <Press key={c.pick} testID={`lq3-pick-${c.pick}`} accessibilityLabel={`${c.say}. ${c.more}`} onPress={() => act({ type: 'pick', pick: c.pick })} style={[k.choice, { minHeight: room.small ? 50 : 58 }, line]}>
          <T size={19} weight="600">{c.say}</T><T size={16} color={tone.soft} tight={1.2}>{c.more}</T>
        </Press>
      ))}
    </View>
  );
}
/** Counts down quietly. The next set can start before it ends. */
export function RestLine({ state, act, style, words = 'Rest' }: VersionProps & { style?: StyleProp<ViewStyle>; words?: string }) {
  const tone = useTone(), left = restLeft(state, useRoom().now);
  if (!left) return null;
  return <View style={[k.undo, style]} testID="lq3-rest"><View accessible accessibilityRole="timer" accessibilityLabel={`Rest, ${clock(left)} left`} style={k.pair}><T size={16} color={tone.soft} most={1.35}>{words}</T><T size={17} weight="700" most={1.35} style={k.figures}>{clock(left)}</T></View><Words label="Skip" onPress={() => act({ type: 'rest-over' })} testID="lq3-skip" a11y="Skip the rest" /></View>;
}

/* ---- motion ---- */
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** A number that travels to its new value and stops. */
export function useGlide(to: number, ms = 340): Animated.Value {
  const { calm } = useRoom(), value = useRef(new Animated.Value(to)).current;
  useEffect(() => { Animated.timing(value, { toValue: to, duration: calm ? 0 : ms, easing: EASE, useNativeDriver: false }).start(); }, [to, calm, ms, value]);
  return value;
}
/** Comes in from one side when it is new. Give it a key so it knows what is new. */
export function Arrive({ children, x = 0, y = 14, ms = 340, wait = 0, style }: { children: ReactNode; x?: number; y?: number; ms?: number; wait?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useRoom(), value = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { Animated.timing(value, { toValue: 1, duration: calm ? 0 : ms, delay: calm ? 0 : wait, easing: EASE, useNativeDriver: false }).start(); }, [calm, ms, value, wait]);
  const from = (n: number) => value.interpolate({ inputRange: [0, 1], outputRange: [n, 0] });
  return <Animated.View style={[style, { opacity: value, transform: [{ translateX: from(x) }, { translateY: from(y) }] }]}>{children}</Animated.View>;
}
/** The size of a part once it is laid out. */
export function useBox(): [{ w: number; h: number }, (e: LayoutChangeEvent) => void] {
  const [box, set] = useState({ w: 0, h: 0 });
  return [box, (e) => { const { width: w, height: h } = e.nativeEvent.layout; set((b) => (Math.abs(b.w - w) < 1 && Math.abs(b.h - h) < 1 ? b : { w, h })); }];
}

/** The person, with one quiet way to see the movement again. The whole picture is the button. */
export function Watch({ style, onMissing, label = 'Show me', hide, beside, words, ...props }: Omit<PersonProps, 'calm' | 'ask'> & { style?: StyleProp<ViewStyle>; label?: string; /** Where the words sit. */ words?: StyleProp<ViewStyle>; /** Only the picture answers a tap; no words. */ hide?: boolean; /** The words stand beside the person instead of below. */ beside?: boolean }) {
  const { calm } = useRoom(), [ask, setAsk] = useState(0), [missing, setMissing] = useState(false), gone = useMemo(() => () => { setMissing(true); onMissing?.(); }, [onMissing]);
  if (missing) return null;
  return (
    <Press onPress={() => setAsk((n) => n + 1)} testID="lq3-watch" accessibilityLabel="Show the movement again" style={style} down={k.none}>
      <View style={[k.picture, hide ? null : beside ? k.leftOf : k.above]} pointerEvents="none"><Person {...props} calm={calm} ask={ask} onMissing={gone} /></View>
      {hide ? null : <View style={[k.watch, words]} pointerEvents="none"><Icon name="play" size={16} color={useToneLink()} /><T size={16} weight="600" most={1.35} color={useToneLink()}>{label}</T></View>}
    </Press>
  );
}
function useToneLink(): string { return useTone().link; }

export const web = Platform.OS === 'web';
/** Double taps on a button should not select its words. */
export const steady = web ? ({ userSelect: 'none' } as ViewStyle) : null;
export const k = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, centre: { textAlign: 'center' }, figures: { fontVariant: ['tabular-nums'] }, down: { opacity: 0.62 }, none: {}, row: { flexDirection: 'row', alignItems: 'center' }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  words: { minHeight: 44, minWidth: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  big: { minHeight: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }, round: { alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }, stacked: { alignItems: 'center', gap: 6 }, pair: { flexDirection: 'row', gap: 8, alignItems: 'baseline' }, value: { flexShrink: 1, alignItems: 'center', justifyContent: 'center', minWidth: 52 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, flexShrink: 1 }, choices: { gap: 2 }, choice: { justifyContent: 'center' },
  picture: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, above: { bottom: 30 }, leftOf: { right: 96 },
  watch: { position: 'absolute', right: 16, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
