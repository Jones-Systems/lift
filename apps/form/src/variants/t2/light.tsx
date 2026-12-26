// Performance Lab's light: pools, arcs, the set ring, an orbiting dot, a pulse, and the week as an arc of lit days.
// Everything here is decoration unless it says otherwise, so it is hidden from assistive tech.
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { WEEK, type Day, type DayId } from '../lab/data';
import { useDevice } from '../lab/device';
import { useReveal } from '../lab/reveal';
import { spring, Txt } from './kit';
import { lamp, light } from './light.tokens';
import { c } from './tokens';

const NEVER = { reduceMotion: ReduceMotion.Never } as const;
const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A timed animation can report a moment before it began on a busy first frame, which an easing curve turns into a leap. */
function unit(v: number): number {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

/* ---------------- geometry ---------------- */

/** A point on a circle. 0 degrees is the top, and angles run clockwise like a clock. */
export function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  'worklet';
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  return `M${r1(a.x)} ${r1(a.y)}A${r1(r)} ${r1(r)} 0 ${to - from > 180 ? 1 : 0} 1 ${r1(b.x)} ${r1(b.y)}`;
}

export type RingArc = { item: number; set: number; from: number; to: number };
export type RingMark = { item: number; at: number };
/**
 * Splits a circle into one arc per set, grouped by exercise, with room for a mark where each exercise begins.
 * `notch` leaves that many degrees open around `notchAt`, for a satellite to sit in.
 */
export function ringOf(sets: readonly number[], r: number, { stroke = lamp.arc, notch = 0, notchAt = 225 }: { stroke?: number; notch?: number; notchAt?: number } = {}): { arcs: RingArc[]; marks: RingMark[] } {
  const degrees = (px: number) => (px / r) * (180 / Math.PI);
  const total = sets.reduce((sum, n) => sum + n, 0);
  const between = total - sets.length;
  const markRoom = degrees(lamp.mark * 2 + stroke + 10);
  const gap = degrees(stroke + 5);
  const room = 360 - notch - markRoom * sets.length - gap * between;
  const step = Math.max(degrees(3), room / Math.max(1, total));
  // Very long workouts run out of circle, so everything shrinks together.
  const squeeze = Math.min(1, (360 - notch) / (step * total + markRoom * sets.length + gap * between));
  const arcs: RingArc[] = [];
  const marks: RingMark[] = [];
  let at = notchAt + notch / 2;
  sets.forEach((count, item) => {
    marks.push({ item, at: at + (markRoom * squeeze) / 2 });
    at += markRoom * squeeze;
    for (let set = 0; set < count; set += 1) {
      arcs.push({ item, set, from: at, to: at + step * squeeze });
      at += (step + (set < count - 1 ? gap : 0)) * squeeze;
    }
  });
  return { arcs, marks };
}

/* ---------------- light ---------------- */

/** A soft pool of light. Round by nature, so it never needs an edge. */
export function Pool({ size, tone = c.lime, strength = 0.3, style }: { size: number; tone?: string; strength?: number; style?: StyleProp<ViewStyle> }) {
  const id = `pool${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" aria-hidden style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={tone} stopOpacity={strength} />
            <Stop offset="0.45" stopColor={tone} stopOpacity={strength * 0.55} />
            <Stop offset="1" stopColor={tone} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A pool that slowly breathes. Still under Reduce Motion. */
export function Breath({ size, tone = c.aqua, strength = 0.34, periodMs = lamp.breathMs, style }: { size: number; tone?: string; strength?: number; periodMs?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) p.value = withRepeat(withTiming(1, { duration: periodMs / 2, easing: Easing.inOut(Easing.sin), ...NEVER }), -1, true);
    return () => cancelAnimation(p);
  }, [reduceMotion, periodMs, p]);
  const breathe = useAnimatedStyle(() => ({ transform: [{ scale: 0.86 + p.value * 0.14 }] }));
  return <Reanimated.View pointerEvents="none" aria-hidden style={[{ width: size, height: size }, style, breathe]}><Pool size={size} tone={tone} strength={strength} /></Reanimated.View>;
}

/** One slow dot of light on its way round, with a short tail. Idle life, a single transform. */
export function Orbiter({ size, r, tone = c.limeLight, dot = 4.5, periodMs = lamp.orbitMs, from = 0, back = false }: { size: number; r: number; tone?: string; dot?: number; periodMs?: number; from?: number; back?: boolean }) {
  const { reduceMotion } = useApp();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) turn.value = withRepeat(withTiming(1, { duration: periodMs, easing: Easing.linear, ...NEVER }), -1, false);
    return () => cancelAnimation(turn);
  }, [reduceMotion, periodMs, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${from + (back ? -360 : 360) * turn.value}deg` }] }));
  const mid = size / 2;
  const tail = back ? [[2, 9], [9, 17], [17, 27]] : [[-9, -2], [-17, -9], [-27, -17]];
  return (
    // Clipped to a circle, so the turning square behind it never counts as overflow.
    <View pointerEvents="none" aria-hidden style={[light.fill, light.hide, { width: size, height: size, borderRadius: mid }]}><Reanimated.View style={spin}>
      <Svg width={size} height={size}>
        {tail.map(([a, b], i) => <Path key={a} d={arcPath(mid, mid, r, a, b)} stroke={tone} strokeOpacity={0.4 - i * 0.13} strokeWidth={dot * (1 - i * 0.22)} fill="none" />)}
        <Circle cx={mid} cy={mid - r} r={dot} fill={tone} />
      </Svg>
    </Reanimated.View></View>
  );
}

export type DialProps = {
  size: number;
  /** Sets per exercise, in order. An empty list draws an unbroken circle. */
  sets: readonly number[];
  lit?: (item: number, set: number) => boolean;
  /** The set in front of you: its arc glows softly. */
  current?: { item: number; set: number } | null;
  tone?: string; unlit?: string; unlitMark?: string; stroke?: number;
  notch?: number; notchAt?: number;
  /** Changes when the dial should turn to something new; `spin` says which way it swings in from. */
  turnKey?: string; spin?: 1 | -1;
  orbit?: boolean;
  children?: ReactNode;
};
/** The instrument: one arc per set round whatever is in the middle, a larger mark where each exercise begins. */
export function Dial({ size, sets, lit, current, tone = c.lime, unlit = lamp.unlit, unlitMark = lamp.unlitMark, stroke = lamp.arc, notch = 0, notchAt = 225, turnKey = '', spin = 1, orbit = true, children }: DialProps) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const mid = size / 2;
  const r = mid - lamp.glow / 2 - 1;
  const { arcs, marks } = ringOf(sets, r, { stroke, notch, notchAt });
  const draw = (list: readonly RingArc[]) => list.map((a) => arcPath(mid, mid, r, a.from, a.to)).join('');
  const isLit = (a: RingArc) => lit?.(a.item, a.set) ?? false;
  const isCurrent = (a: RingArc) => current?.item === a.item && current.set === a.set;
  const done = draw(arcs.filter(isLit));
  const open = draw(arcs.filter((a) => !isLit(a)));
  const now = draw(arcs.filter((a) => isCurrent(a) && !isLit(a)));

  const turn = useSharedValue(reduceMotion ? 1 : 0);
  const sweep = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!shown || reduceMotion) { if (reduceMotion) { turn.value = 1; sweep.value = 1; } return undefined; }
    turn.value = 0;
    sweep.value = 0;
    turn.value = withSpring(1, spring('float'));
    sweep.value = withTiming(1, { duration: lamp.sweepMs, easing: Easing.inOut(Easing.cubic), ...NEVER });
    return () => { cancelAnimation(turn); cancelAnimation(sweep); };
  }, [shown, reduceMotion, turnKey, turn, sweep]);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - turn.value) * -100 * spin}deg` }, { scale: 0.9 + turn.value * 0.1 }] }));
  const around = 2 * Math.PI * r;
  // The light runs from one side of the opening to the other, and is gone before it would cross it.
  const ends = 1 - notch / 360;
  const flash = useAnimatedProps(() => {
    const head = 1.16 * unit(sweep.value);
    return { strokeDashoffset: around * (spin === 1 ? 0.16 - head : 0.36 + head), strokeOpacity: 0.9 * unit((ends - head) / 0.2) };
  });

  return (
    <View ref={ref} style={[{ width: size, height: size }, light.centre]}>
      <Reanimated.View pointerEvents="none" aria-hidden style={[light.fill, swing]}>
        <Svg width={size} height={size}>
          {sets.length === 0 ? <Circle cx={mid} cy={mid} r={r} stroke={unlit} strokeWidth={lamp.arcThin} fill="none" /> : null}
          {open ? <Path d={open} stroke={unlit} strokeWidth={stroke * lamp.slim} strokeLinecap="round" fill="none" /> : null}
          {done ? <Path d={done} stroke={tone} strokeOpacity={lamp.glowOpacity} strokeWidth={lamp.glow} strokeLinecap="round" fill="none" /> : null}
          {done ? <Path d={done} stroke={tone} strokeWidth={stroke} strokeLinecap="round" fill="none" /> : null}
          {marks.map((m) => { const p = polar(mid, mid, r, m.at); const on = arcs.filter((a) => a.item === m.item).every(isLit); const here = current?.item === m.item; return <Circle key={m.item} cx={p.x} cy={p.y} r={here ? lamp.mark + 2 : lamp.mark} fill={on || here ? tone : unlitMark} />; })}
          {!reduceMotion && sets.length > 0 ? <AnimatedCircle cx={mid} cy={mid} r={r} stroke={c.limeLight} strokeWidth={stroke * 0.6} strokeLinecap="round" fill="none" strokeDasharray={`${around * 0.16} ${around * 1.2}`} rotation={notchAt + (spin * notch) / 2 - 90} originX={mid} originY={mid} animatedProps={flash} /> : null}
        </Svg>
        {now ? <Glowing d={now} size={size} tone={tone} stroke={stroke} /> : null}
      </Reanimated.View>
      {orbit ? <Orbiter size={size} r={r - stroke - 7} from={notchAt + 60} /> : null}
      {children}
    </View>
  );
}
/** The arc you are working on, brightening and dimming like a held breath. */
function Glowing({ d, size, tone, stroke }: { d: string; size: number; tone: string; stroke: number }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 0.6 : 0.25);
  useEffect(() => {
    if (!reduceMotion) p.value = withRepeat(withTiming(0.95, { duration: 1100, easing: Easing.inOut(Easing.sin), ...NEVER }), -1, true);
    return () => cancelAnimation(p);
  }, [reduceMotion, p]);
  const glow = useAnimatedStyle(() => ({ opacity: p.value }));
  return <Reanimated.View style={[light.fill, glow]}><Svg width={size} height={size}><Path d={d} stroke={tone} strokeWidth={stroke} strokeLinecap="round" fill="none" /></Svg></Reanimated.View>;
}

/** A small ring of arcs that fills clockwise: how far one person, or one exercise, has got. */
export function MiniRing({ size, total, done, tone = c.lime, unlit = lamp.unlit, stroke = lamp.arcThin }: { size: number; total: number; done: number; tone?: string; unlit?: string; stroke?: number }) {
  const mid = size / 2;
  const r = mid - stroke / 2 - 0.5;
  const gap = total > 1 ? ((stroke + 5) / r) * (180 / Math.PI) : 0;
  const step = 360 / Math.max(1, total);
  const d = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => arcPath(mid, mid, r, (from + i) * step + gap / 2, (from + i + 1) * step - gap / 2 - (total === 1 ? 0.1 : 0))).join('');
  return (
    <Svg pointerEvents="none" aria-hidden width={size} height={size} style={light.fill}>
      {done < total ? <Path d={d(done, total)} stroke={unlit} strokeWidth={stroke} strokeLinecap="round" fill="none" /> : null}
      {done > 0 ? <Path d={d(0, Math.min(done, total))} stroke={tone} strokeWidth={stroke} strokeLinecap="round" fill="none" /> : null}
    </Svg>
  );
}

/** One soft pulse of light that runs along the middle of its row, from `from` to `to`, each time `beat` goes up: a greeting on its way. Nothing under Reduce Motion. */
export function Pulse({ beat, from, to, tone }: { beat: number; from: number; to: number; tone: string }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(1);
  const [first] = useState(beat);
  useEffect(() => {
    if (beat === first || reduceMotion) return undefined;
    p.value = 0;
    p.value = withTiming(1, { duration: lamp.pulseMs, easing: Easing.inOut(Easing.quad), ...NEVER });
    return () => cancelAnimation(p);
  }, [beat, first, reduceMotion, p]);
  const run = useAnimatedStyle(() => {
    const v = unit(p.value);
    // Longest at its fastest, and gone as it reaches the ring.
    return { opacity: v >= 1 ? 0 : Math.min(1, 0.35 + v * 12, (1 - v) * 8), transform: [{ translateX: from + (to - from) * v - lamp.pulse / 2 }, { scaleX: 1 + Math.sin(v * Math.PI) * 1.1 }] };
  });
  if (reduceMotion) return null;
  return <Reanimated.View pointerEvents="none" aria-hidden style={[light.pulse, run]}><Pool size={lamp.pulse} tone={tone} strength={0.85} /></Reanimated.View>;
}
/** Comes up to full brightness once `on`, just as the pulse arrives, and stays there. */
export function Brighten({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useApp();
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => { p.value = reduceMotion || !on ? (on ? 1 : 0) : withDelay(lamp.pulseMs * 0.72, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad), ...NEVER })); }, [on, reduceMotion, p]);
  const glow = useAnimatedStyle(() => ({ opacity: unit(p.value) }));
  return <Reanimated.View pointerEvents="none" aria-hidden style={[style, glow]}>{children}</Reanimated.View>;
}

/* ---------------- the week ---------------- */

const dayWords = (day: Day, doneToday: boolean): string => {
  const what = day.kind === 'done' || (day.kind === 'today' && doneToday) ? 'done' : day.kind === 'today' ? 'today' : day.kind === 'planned' ? 'workout planned' : 'rest day';
  return `${day.long}, October ${day.date}, ${what}`;
};
/** The seven days as an arc: done days ticked, today in lime, a ring that glides to the day you choose. */
export function WeekArc({ width, day, doneToday, onPick }: { width: number; day: DayId; doneToday: boolean; onPick: (day: DayId) => void }) {
  const { reduceMotion } = useApp();
  const { short, large } = useDevice();
  const size = lamp.week.size;
  const sag = short ? lamp.week.sagShort : lamp.week.sag;
  const pad = 4;
  const step = (width - pad * 2 - size) / (WEEK.length - 1);
  const at = (i: number) => { const t = i / (WEEK.length - 1) * 2 - 1; const drop = (1 - Math.sqrt(1 - 0.72 * t * t)) / (1 - Math.sqrt(0.28)); return { x: pad + size / 2 + i * step, y: size / 2 + pad + drop * sag }; };
  const chosen = WEEK.findIndex((d) => d.id === day);
  const slide = useSharedValue(chosen);
  useEffect(() => { slide.value = reduceMotion ? chosen : withSpring(chosen, spring('float')); }, [chosen, reduceMotion, slide]);
  const points = WEEK.map((_, i) => at(i));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const ring = useAnimatedStyle(() => {
    const v = Math.min(6, Math.max(0, slide.value));
    const i = Math.min(5, Math.floor(v));
    const f = v - i;
    return { transform: [{ translateX: xs[i] + (xs[i + 1] - xs[i]) * f - 28 }, { translateY: ys[i] + (ys[i + 1] - ys[i]) * f - 28 }] };
  });
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withSpring(1, spring('float')); }, [reduceMotion, p]);
  if (large) return <WeekLane width={width} day={day} doneToday={doneToday} onPick={onPick} />;
  const line = (from: number, to: number) => points.slice(from, to + 1).map((q, i) => `${i ? 'L' : 'M'}${r1(q.x)} ${r1(q.y)}`).join('');
  const todayAt = WEEK.findIndex((d) => d.kind === 'today');
  return (
    <View accessibilityRole="tablist" accessibilityLabel="This week" style={{ width, height: size + sag + pad * 2 }}>
      <Svg pointerEvents="none" aria-hidden width={width} height={size + sag + pad * 2} style={light.fill}>
        <Path d={line(todayAt, 6)} stroke={c.lift2} strokeWidth={lamp.week.line} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d={line(0, todayAt)} stroke={lamp.unlit} strokeWidth={lamp.week.line} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
      {WEEK.map((d, i) => <DayMark key={d.id} day={d} at={points[i]} order={i} p={p} chosen={d.id === day} doneToday={doneToday} onPick={onPick} />)}
      <Reanimated.View pointerEvents="none" aria-hidden style={[light.dayRing, ring]} />
    </View>
  );
}
/** Quiet washes only: the one bright fill on a screen belongs to its main button. */
const markFill = (day: Day, doneToday: boolean): { fill: string; tone: string } => {
  if (day.kind === 'done' || (day.kind === 'today' && doneToday)) return { fill: c.limeWash, tone: c.lime };
  if (day.kind === 'today') return { fill: c.lift, tone: c.lime };
  return day.kind === 'planned' ? { fill: c.lift3, tone: c.ink } : { fill: c.lift, tone: c.soft };
};
function DayMark({ day, at, order, p, chosen, doneToday, onPick }: { day: Day; at: { x: number; y: number }; order: number; p: SharedValue<number>; chosen: boolean; doneToday: boolean; onPick: (day: DayId) => void }) {
  const { fill, tone } = markFill(day, doneToday);
  const lit = day.kind === 'done' || (day.kind === 'today' && doneToday);
  // The days fan out from the middle of the arc instead of appearing one by one.
  const fan = (3 - order) * 16;
  const arrive = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.value) * fan }, { translateY: (1 - p.value) * Math.abs(fan) * 0.5 }] }));
  return (
    <Reanimated.View style={[light.day, { left: at.x - 24, top: at.y - 24 }, arrive]}>
      <Pressable testID={`t2-day-${day.id}`} accessibilityRole="tab" accessibilityLabel={dayWords(day, doneToday)} aria-selected={chosen} onPress={() => onPick(day.id)}
        style={[light.day, { backgroundColor: fill }, day.kind === 'today' && !chosen && light.dayToday]}>
        <Txt kind="choice" maxFontSizeMultiplier={lamp.week.cap} tone={tone} style={light.dayName}>{day.short}</Txt>
        {lit ? <Icon name="check" size={17} color={tone} /> : <Txt kind="choice" maxFontSizeMultiplier={lamp.week.cap} tone={tone} style={light.dayName}>{day.date}</Txt>}
      </Pressable>
      {day.kind === 'planned' ? <View pointerEvents="none" style={light.dayPlanned} /> : null}
    </Reanimated.View>
  );
}
/** The same week for the largest text: a sideways lane of capsules, nothing dropped but the arc. */
function WeekLane({ width, day, doneToday, onPick }: { width: number; day: DayId; doneToday: boolean; onPick: (day: DayId) => void }) {
  const { reduceMotion } = useApp();
  const lane = useRef<ScrollView>(null);
  const places = useRef<Partial<Record<DayId, number>>>({});
  const moved = useRef(false);
  // Keeps the chosen day in view, with a little of the day before it showing.
  const seek = useCallback(() => {
    const x = places.current[day];
    if (x !== undefined) lane.current?.scrollTo({ x: Math.max(0, x - lamp.week.peek), animated: moved.current && !reduceMotion });
  }, [day, reduceMotion]);
  useEffect(() => { seek(); moved.current = true; }, [seek]);
  return (
    <ScrollView ref={lane} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="This week" style={{ width }} contentContainerStyle={light.dayLane} onContentSizeChange={seek}>
      {WEEK.map((d) => {
        const { fill, tone } = markFill(d, doneToday);
        return (
          <Pressable key={d.id} testID={`t2-day-${d.id}`} accessibilityRole="tab" accessibilityLabel={dayWords(d, doneToday)} aria-selected={d.id === day} onPress={() => onPick(d.id)} onLayout={(event) => { places.current[d.id] = event.nativeEvent.layout.x; }}
            style={[light.dayTall, { backgroundColor: fill }, d.kind === 'today' && light.dayToday, d.id === day && light.dayChosen]}>
            <Txt kind="strong" tone={tone}>{d.short} {d.date}</Txt>
            {d.kind === 'done' || (d.kind === 'today' && doneToday) ? <Icon name="check" size={22} color={tone} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A run of beads along an arc. The light travels along it once it is on screen, bringing up each bead in turn. */
export function Beads({ size, r, from, to, total, lit, tone = c.lime, unlit = lamp.dimBead, stroke = lamp.arc }: { size: number; r: number; from: number; to: number; total: number; lit: number; tone?: string; unlit?: string; stroke?: number }) {
  const { reduceMotion } = useApp();
  const { ref, shown } = useReveal();
  const mid = size / 2;
  const step = (to - from) / total;
  const trim = ((stroke / 2 + 2.5) / r) * (180 / Math.PI);
  const bead = (i: number) => arcPath(mid, mid, r, from + i * step + trim, from + (i + 1) * step - trim);
  const p = useSharedValue(reduceMotion ? lit : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? lit : withDelay(140, withTiming(lit, { duration: 180 * lit + 200, easing: Easing.inOut(Easing.quad), ...NEVER })); }, [shown, reduceMotion, lit, p]);
  return (
    <View ref={ref} pointerEvents="none" aria-hidden style={[light.fill, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Path d={Array.from({ length: total }, (_, i) => bead(i)).join('')} stroke={unlit} strokeWidth={stroke * lamp.slim} strokeLinecap="round" fill="none" />
        {Array.from({ length: lit }, (_, i) => <Bead key={i} d={bead(i)} i={i} p={p} tone={tone} stroke={stroke} />)}
      </Svg>
    </View>
  );
}
function Bead({ d, i, p, tone, stroke }: { d: string; i: number; p: SharedValue<number>; tone: string; stroke: number }) {
  const on = useAnimatedProps(() => { const v = unit(p.value - i); return { strokeOpacity: v, strokeWidth: stroke * (1 + Math.sin(v * Math.PI) * 0.25) }; });
  return <AnimatedPath d={d} stroke={tone} strokeLinecap="round" fill="none" animatedProps={on} />;
}
