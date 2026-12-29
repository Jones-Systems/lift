// Shared parts of the workout: its clock, the line of movements across the top, numbers with a large minus and plus,
// and the light that follows an easy breath while resting.
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { Person } from './body/Person';
import { CAP, gap, needle, settle, size, type } from './settings';
import { Txt, useEnv } from './ui';
import { clockText, doneIn, type Part, type Session, type Spot } from './workout-model';
import { dim } from './tokens';

/* ---------------- the frame ---------------- */

export type Frame = Readonly<{ width: number; height: number }>;
/** The room the workout really has, which on a large screen is less than the window. */
export const FrameContext = createContext<Frame>({ width: dim.workoutParts.inline.width, height: dim.workoutParts.inline.height });
export const useFrame = (): Frame => useContext(FrameContext);

/* ---------------- the clock ---------------- */

/** Seconds of the workout and of the current rest. Only the few numbers that show them listen to it. */
export class WorkoutClock {
  seconds: number; left = 0; private readonly heard = new Set<() => void>();
  constructor(seconds = 0) { this.seconds = seconds; }
  readonly listen = (f: () => void): (() => void) => { this.heard.add(f); return () => { this.heard.delete(f); }; };
  private tell(): void { this.heard.forEach((f) => f()); }
  /** Returns true once a rest has run out. */
  pass(dt: number, resting: boolean): boolean { this.seconds += dt; if (resting) this.left = Math.max(0, this.left - dt); this.tell(); return resting && this.left === 0; }
  setLeft(n: number): void { this.left = Math.max(0, Math.min(600, n)); this.tell(); }
  setSeconds(n: number): void { this.seconds = n; this.tell(); }
}
const useWhole = (clock: WorkoutClock, read: (c: WorkoutClock) => number): number => useSyncExternalStore(clock.listen, () => read(clock), () => read(clock));
export const useSeconds = (clock: WorkoutClock): number => useWhole(clock, (c) => Math.floor(c.seconds));
export const useLeft = (clock: WorkoutClock): number => useWhole(clock, (c) => Math.ceil(c.left));

/* ---------------- top row ---------------- */

export function TopRow({ clock, onLeave, onPause }: { clock: WorkoutClock; onLeave: () => void; onPause: () => void }) {
  const { tone, scale } = useEnv(), k = Math.min(scale, CAP), time = useSeconds(clock), [minutes, rest] = clockText(time).split(':');
  return (
    <View style={s.top}>
      <Pressable testID="on16-workout-leave" accessibilityRole="button" accessibilityLabel="Leave the workout" onPress={onLeave} style={({ pressed }) => [s.round, { backgroundColor: pressed ? tone.liftOn : 'transparent' }]}><Icon name="x" size={24} color={tone.ink} /></Pressable>
      <View style={s.time} accessible accessibilityRole="timer" accessibilityLabel={`Workout time ${clockText(time)}`}><Txt role="heading" cap align="center" style={{ fontVariant: ['tabular-nums'] }} testID="on16-workout-time">{minutes}<Text style={{ fontVariant: ['proportional-nums'] }}>:</Text>{rest}</Txt></View>
      <Pressable testID="on16-workout-pause" accessibilityRole="button" accessibilityLabel="Pause" onPress={onPause} style={({ pressed }) => [s.pause, { backgroundColor: pressed ? tone.liftOn : tone.lift }]}><Icon name="pause" size={18} color={tone.ink} /><Txt role="smallStrong" cap style={{ fontSize: type.smallStrong.size * k, lineHeight: type.smallStrong.line * k }}>Pause</Txt></Pressable>
    </View>
  );
}

/* ---------------- the line of movements ---------------- */

/** The width of one movement on the line: all of them together where the screen allows it, or a line that can be slid. */
export const railEach = (screen: number, count: number): number => { const share = (Math.min(screen, size.maxWidth) - gap.s16 * 2) / count; return share >= 44 ? share : size.target; };
/** One large mark for each movement, and a short step for each of its sets. A step fills when its set is logged. */
export function Rail({ session, onGo }: { session: Session; onGo: (to: Spot) => void }) {
  const { calm } = useEnv(), { width } = useFrame(), scroll = useRef<ScrollView | null>(null), here = session.phase === 'rest' ? session.from?.part ?? session.at.part : session.at.part;
  const each = railEach(width, session.parts.length), dense = each < 60;
  useEffect(() => { scroll.current?.scrollTo({ x: Math.max(0, (here - 1.5) * each), animated: !calm }); }, [here, each, calm]);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={s.railScroll} contentContainerStyle={s.rail} testID="on16-rail">
      {session.parts.map((p, i) => (
        <Pressable key={p.key} testID={`on16-rail-${i}`} accessibilityRole="button" accessibilityState={{ selected: i === here }} onPress={() => { const open = p.sets.findIndex((x) => !x.done); onGo({ part: i, set: open < 0 ? p.sets.length - 1 : open }); }}
          accessibilityLabel={`${p.move.name}, ${p.skipped ? 'left out' : `${doneIn(p)} of ${p.sets.length} sets done`}${i === here ? ', open now' : ''}`} style={[s.railPart, { width: each }, dense && s.railDense]}>
          <View style={dense && s.knobDense}><Knob part={p} here={i === here} /></View>
          {p.sets.map((x, j) => <Step key={j} done={x.done} next={session.at.part === i && session.at.set === j} out={p.skipped} dense={dense} />)}
        </Pressable>
      ))}
    </ScrollView>
  );
}
function Knob({ part, here }: { part: Part; here: boolean }) {
  const { tone, calm, look } = useEnv(), all = doneIn(part) === part.sets.length, k = useSharedValue(here ? 1 : 0);
  useEffect(() => { k.value = calm ? (here ? 1 : 0) : withSpring(here ? 1 : 0, needle); }, [here, calm, k]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 0.64 + k.value * 0.36 }] })), pip = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, k.value) }] }));
  return <View style={s.knobRoom}><Reanimated.View style={[s.knob, { borderWidth: here || all ? 0 : look === 'easy' ? 4 : 3, borderColor: part.skipped ? tone.faint : tone.line, backgroundColor: here || all ? tone.mark : 'transparent' }, grow]}><Reanimated.View style={[s.knobPip, { backgroundColor: tone.room }, pip]} /></Reanimated.View></View>;
}
function Step({ done, next, out, dense }: { done: boolean; next: boolean; out: boolean; dense: boolean }) {
  const { tone, calm, look } = useEnv(), k = useSharedValue(done ? 1 : 0), ring = useSharedValue(done ? 1 : 0), first = useRef(true), thick = look === 'easy' ? 6 : 4;
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // The needle runs along the step, passes its end by a hair and settles; a thin ring leaves the end once.
    k.value = calm ? (done ? 1 : 0) : withSpring(done ? 1 : 0, { damping: 11, stiffness: 120, mass: 0.9 });
    ring.value = done && !calm ? 0 : 1; if (done && !calm) ring.value = withDelay(150, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [done, calm, k, ring]);
  const run = useAnimatedStyle(() => ({ width: `${Math.max(0, k.value) * 100}%` })), end = useAnimatedStyle(() => ({ left: `${Math.max(0, k.value) * 100}%`, opacity: Math.min(1, Math.max(0, k.value) * 3) })), wave = useAnimatedStyle(() => ({ left: `${Math.max(0, k.value) * 100}%`, opacity: ring.value === 0 ? 0 : (1 - ring.value) * 0.8, transform: [{ scale: 0.5 + ring.value * 1.7 }] }));
  return (
    <View style={s.step}>
      <View style={[s.stepLine, { height: thick, backgroundColor: next && !done ? tone.soft : tone.line, opacity: out ? 0.25 : next && !done ? 1 : 0.62 }]} />
      <Reanimated.View style={[s.stepRun, { height: thick, marginTop: -thick / 2, backgroundColor: tone.mark }, run]} />
      <Reanimated.View pointerEvents="none" style={[s.stepWave, { borderColor: tone.mark }, wave]} />
      {dense ? null : <Reanimated.View style={[s.stepEnd, { backgroundColor: tone.mark }, end]} />}
    </View>
  );
}

/* ---------------- numbers ---------------- */

/** A number that moves a little the way it changed, then settles. */
export function Roll({ value, children }: { value: number; children: ReactNode }) {
  const { calm } = useEnv(), y = useSharedValue(0), was = useRef(value);
  useEffect(() => { if (was.current === value) return; const up = value > was.current; was.current = value; if (!calm) { cancelAnimation(y); y.value = up ? 9 : -9; y.value = withSpring(0, needle); } }, [value, calm, y]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}
/** Adds one on a tap and keeps going while it is held. */
export function StepButton({ icon, label, onStep, disabled, testID, small }: { icon: IconName; label: string; onStep: () => void; disabled?: boolean; testID: string; small?: boolean }) {
  const { tone } = useEnv(), again = useRef<ReturnType<typeof setInterval> | null>(null), latest = useRef(onStep); latest.current = onStep;
  const stop = () => { if (again.current) clearInterval(again.current); again.current = null; }; useEffect(() => stop, []);
  const wide = small ? 50 : 56;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onStep} delayLongPress={380} onLongPress={() => { stop(); again.current = setInterval(() => latest.current(), 110); }} onPressOut={stop}
      style={({ pressed }) => [s.stepButton, { width: wide, height: wide, borderRadius: wide / 2, backgroundColor: pressed ? tone.liftOn : tone.lift, opacity: disabled ? 0.35 : 1 }]}><Icon name={icon} size={24} color={tone.ink} /></Pressable>
  );
}
/** One line of a set: the number large at the left, minus and plus where a thumb reaches them. */
export function Amount({ id, value, big, unit, less, more, small }: { id: string; value: number; big: string; unit: string; less: { label: string; go: () => void; off?: boolean } | null; more: { label: string; go: () => void } | null; small?: boolean }) {
  const { scale } = useEnv(), k = Math.min(scale, CAP) * (small ? 0.84 : 1), words = !/^\d/.test(big);
  return (
    <View style={s.amount}>
      <View style={s.amountText} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${big} ${unit}`} testID={`on16-${id}`}>
        <Roll value={value}><Txt role="reading" style={words ? { fontSize: 25 * k, lineHeight: 46 * k } : { fontSize: 44 * k, lineHeight: 48 * k }}>{big}</Txt></Roll>{unit ? <Txt soft style={s.amountUnit}>{unit}</Txt> : null}
      </View>
      {less && more ? <View style={s.amountButtons}><StepButton small={small} icon="minus" label={less.label} onStep={less.go} disabled={less.off} testID={`on16-${id}-less`} /><StepButton small={small} icon="plus" label={more.label} onStep={more.go} testID={`on16-${id}-more`} /></View> : null}
    </View>
  );
}

/* ---------------- the person's place ---------------- */

export type Place = Readonly<{ x: number; y: number; width: number; height: number }>;
/** One person for the whole workout. They glide between the large place of a set and the small one beside what comes next. */
export function Stage({ home, away, small, ...person }: ComponentProps<typeof Person> & { /** The large place, which also sets how sharply they are drawn. */ home: Place; away: Place | null; small: boolean }) {
  const { calm } = useEnv(), to = small && away ? 1 : 0, k = useSharedValue(to), x = away ? away.x + away.width / 2 - home.x - home.width / 2 : 0, y = away ? away.y + away.height / 2 - home.y - home.height / 2 : 0, size_ = away ? away.height / Math.max(1, home.height) : 1;
  useEffect(() => { k.value = calm ? to : withSpring(to, { damping: 25, stiffness: 140, mass: 1 }); }, [to, calm, k]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x * k.value }, { translateY: y * k.value }, { scale: 1 + (size_ - 1) * k.value }] }));
  return <Reanimated.View pointerEvents={small ? 'none' : 'auto'} style={[{ position: 'absolute', left: home.x, top: home.y, width: home.width, height: home.height }, move]}><Person {...person} style={StyleSheet.absoluteFill} /></Reanimated.View>;
}

/* ---------------- light and arrival ---------------- */

const BREATH = 5000;
/** Lamp light at the floor that thins out into the green of the room, without an edge anywhere. */
const GLOW = [[0, '#f3cf8f', 0.5], [0.12, '#eac98f', 0.38], [0.24, '#d3c08f', 0.29], [0.36, '#b4b897', 0.225], [0.48, '#9bb39e', 0.175], [0.6, '#8ab0a1', 0.11], [0.72, '#7fae9f', 0.06], [0.84, '#7fae9f', 0.025], [0.93, '#7fae9f', 0.008], [1, '#7fae9f', 0]] as const;
/** While resting, the room's own light rises from the floor for five seconds and sinks for five. */
export function BreathLight({ on, moving, onTurn }: { on: boolean; moving: boolean; onTurn: (inward: boolean) => void }) {
  const { calm, look } = useEnv(), k = useSharedValue(0.35), seen = useSharedValue(on ? 1 : 0), turn = useRef(onTurn); turn.current = onTurn;
  useEffect(() => { seen.value = withTiming(on ? 1 : 0, { duration: calm ? 0 : 900, easing: Easing.inOut(Easing.quad) }); }, [on, calm, seen]);
  useEffect(() => {
    if (!on || !moving || calm) { k.value = withTiming(0.5, { duration: calm ? 0 : 1200 }); return undefined; }
    let inward = true; const go = () => { turn.current(inward); k.value = withTiming(inward ? 1 : 0, { duration: BREATH, easing: Easing.inOut(Easing.sin) }); inward = !inward; };
    go(); const id = setInterval(go, BREATH); return () => clearInterval(id);
  }, [on, moving, calm, k]);
  const light = useAnimatedStyle(() => ({ opacity: seen.value * (0.4 + k.value * 0.6), transform: [{ translateY: `${(1 - k.value) * 34}%` }] }));
  const strong = look === 'easy' ? 0.6 : 1;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip]}>
      <Reanimated.View style={[s.breath, Platform.OS === 'web' && ({ willChange: 'transform, opacity' } as unknown as ViewStyle), light]}>
        <Svg width="100%" height="100%"><Defs><RadialGradient id="on16-breath" cx="50%" cy="100%" r="100%">
          {GLOW.map(([at, color, seen_]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={seen_ * strong} />)}
        </RadialGradient></Defs><Rect width="100%" height="100%" fill="url(#on16-breath)" /></Svg>
      </Reanimated.View>
    </View>
  );
}
/** Comes a short way into place and settles. Readable and tappable from its first frame. */
export function Arrive({ x = 0, y = 0, delay = 0, faint, style, children }: { x?: number; y?: number; delay?: number; /** Starts unseen, for words that something else crosses first. */ faint?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { calm } = useEnv(), low = faint ? 0 : 0.45, k = useSharedValue(calm ? 1 : 0);
  useEffect(() => { k.value = calm ? 1 : withDelay(delay, withSpring(1, settle)); }, [calm, delay, k]);
  const move = useAnimatedStyle(() => ({ opacity: low + Math.min(1, k.value) * (1 - low), transform: [{ translateX: (1 - k.value) * x }, { translateY: (1 - k.value) * y }] }));
  return <Reanimated.View style={[move, style]}>{children}</Reanimated.View>;
}
/** Counts up to a number and slows as it gets there. */
export function useCount(to: number, delay = 0, length = 1300): number {
  const { calm } = useEnv(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => {
    if (calm) { setN(to); return undefined; }
    let raf = 0; const start = Date.now() + delay, tick = () => { const t = Math.min(1, Math.max(0, (Date.now() - start) / length)); setN(Math.round(to * (1 - (1 - t) ** 4))); if (t < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [to, delay, length, calm]);
  return n;
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' }, breath: { position: 'absolute', left: dim.workoutParts.breath.left, right: dim.workoutParts.breath.right, top: dim.workoutParts.breath.top, bottom: dim.workoutParts.breath.bottom },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gap.s12, minHeight: dim.workoutParts.top.minHeight, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, round: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center', marginRight: dim.workoutParts.round.marginRight }, time: { flex: 1 },
  pause: { minHeight: size.target, minWidth: dim.workoutParts.pause.minWidth, borderRadius: size.target / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gap.s8, paddingHorizontal: gap.s16 },
  railScroll: { flexGrow: 0, width: '100%', maxWidth: size.maxWidth, alignSelf: 'center' }, rail: { paddingHorizontal: gap.s16 }, railPart: { height: size.target, flexDirection: 'row', alignItems: 'center', gap: dim.workoutParts.railPart.gap, paddingRight: dim.workoutParts.railPart.paddingRight }, railDense: { gap: dim.workoutParts.railDense.gap, paddingRight: dim.workoutParts.railDense.paddingRight }, knobDense: { marginRight: dim.workoutParts.knobDense.marginRight },
  knobRoom: { width: dim.workoutParts.knobRoom.width, height: dim.workoutParts.knobRoom.height }, knob: { width: dim.workoutParts.knob.width, height: dim.workoutParts.knob.height, borderRadius: dim.workoutParts.knob.borderRadius, alignItems: 'center', justifyContent: 'center' }, knobPip: { width: dim.workoutParts.knobPip.width, height: dim.workoutParts.knobPip.height, borderRadius: dim.workoutParts.knobPip.borderRadius },
  step: { flex: 1, height: dim.workoutParts.step.height, justifyContent: 'center' }, stepLine: { borderRadius: dim.workoutParts.stepLine.borderRadius }, stepRun: { position: 'absolute', left: 0, top: dim.workoutParts.stepRun.top, borderRadius: dim.workoutParts.stepRun.borderRadius }, stepEnd: { position: 'absolute', width: dim.workoutParts.stepEnd.width, height: dim.workoutParts.stepEnd.height, borderRadius: dim.workoutParts.stepEnd.borderRadius, marginLeft: -gap.s8, top: dim.workoutParts.stepEnd.top }, stepWave: { position: 'absolute', width: dim.workoutParts.stepWave.width, height: dim.workoutParts.stepWave.height, borderRadius: dim.workoutParts.stepWave.borderRadius, borderWidth: dim.workoutParts.stepWave.borderWidth, marginLeft: dim.workoutParts.stepWave.marginLeft, top: dim.workoutParts.stepWave.top },
  amount: { flexDirection: 'row', alignItems: 'center', gap: gap.s12, minHeight: dim.workoutParts.amount.minHeight }, amountText: { flex: 1, flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: gap.s8 }, amountUnit: { flexShrink: 1 }, amountButtons: { flexDirection: 'row', gap: gap.s12 }, stepButton: { alignItems: 'center', justifyContent: 'center' },
});
