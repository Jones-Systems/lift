// T10 Today. One line of light tells the day: it crosses the week as an arc of seven lights, drops from today's moon and
// circles the figure as a ring of moves (large lights) and sets (small ones). It lights as far as you have really got.
// Below: the group as a constellation that fills a moon, two tiny workouts, and the next nights with a workout in them.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { smooth, type Curve, type Point } from '../t09t10core/curve';
import { EXERCISES, GROUP, TODAY_ID, UPCOMING, WEEK, type Day, type HistoryRecord, type PlanItem } from '../t09t10core/data';
import { useArrived, useStage, type Stage } from '../t09t10core/stage';
import { elapsedSeconds, isShort, longMinutes, mmss, plural, sessionCounts, useDemo, useNow, workoutSets, type Session } from '../t09t10core/store';
import { Btn, ease, Figure, Halo, Icon, Press, Thread, Txt, useBreath, useLight, useScale10, useSvgId, type IconName } from './kit';
import { areaLight, g, k, size10, time10, type10 } from './kit.tokens';
import { arc, next, ring, room, sky, snack, st, start, tints } from './Today.tokens';

const ACircle = Reanimated.createAnimatedComponent(Circle);
const APath = Reanimated.createAnimatedComponent(Path);

/* ---------------- shared with Plan ---------------- */

/** Light that runs to `target` (a share of a thread) and on from there whenever the target moves. */
export function useReach(target: number, duration: number, delay = 0, from = 0): SharedValue<number> {
  const { reduce } = useStage();
  const value = useSharedValue(reduce ? target : from);
  useEffect(() => { value.value = reduce ? target : withDelay(delay, withTiming(target, { duration, easing: Easing.inOut(Easing.cubic) })); }, [target, duration, delay, reduce, value]);
  return value;
}
/** How far along a curve (0–1) each of the points it was drawn through sits. */
export function shareAt({ samples, length }: Curve, count: number): number[] {
  const per = (samples.length - 1) / Math.max(1, count - 1);
  const shares = [0];
  let walked = 0;
  for (let i = 1; i < samples.length; i += 1) {
    walked += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]);
    if (i % per === 0) shares.push(length ? walked / length : 0);
  }
  return shares;
}
/** Ranges and weights stay in one piece when a line wraps. */
export const whole = (text: string) => text.replace(/–/g, '\u2060–\u2060').replace(/ (kg|reps|sets?|moves?|min|each|lifted|seconds)/g, '\u00A0$1');
/** Today's finished workout, if there is one. Tiny workouts count toward minutes, not toward the plan. */
export const useDoneToday = (): HistoryRecord | undefined => useDemo().state.history.find((record) => record.date === TODAY_ID && !record.snack);
/** The short workouts finished today. */
const useSnacksToday = (): HistoryRecord[] => useDemo().state.history.filter((record) => record.date === TODAY_ID && record.snack);
/** Pictures that repeat what the words beside them already say. */
export const Hidden = ({ children }: { children: ReactNode }) => <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>;

/* ---------------- the week as an arc of lights ---------------- */

const dayWords = (day: Day, done: boolean, snacks: number) => `${day.long}. ${done ? 'Workout done' : day.kind === 'today' ? 'Today, workout planned' : day.kind === 'planned' ? 'Workout planned' : 'Rest day'}${
  snacks ? `, ${plural(snacks, 'short workout')} done` : ''}.`;

/** The x of today's light, so other threads can start from it. */
export function dayX(index: number, width: number): number {
  const margin = width < 350 ? arc.marginNarrow : arc.margin;
  return margin + (index * (width - margin * 2)) / 6;
}
export const TODAY_INDEX = WEEK.findIndex((day) => day.kind === 'today');

/** How tall the arc is, words included. */
const arcHeight = (compact: boolean, scale: number) => (compact ? arc.headCompact + arc.bowCompact : arc.head + arc.bow) + arc.label + arc.line * 2 * scale + 4;

/** Seven lights on one thread across the sky. Full moon with a tick: done. Today: the big one. Open ring: planned. A speck: rest. A bead beside today: a short workout done. */
export function WeekArc({ chosen, onPick, hint, compact = false }: { chosen?: string; onPick: (id: string) => void; hint?: string; compact?: boolean }) {
  const { width } = useStage();
  const { scale } = useScale10();
  const finished = !!useDoneToday();
  const snacks = useSnacksToday().length;
  const bow = compact ? arc.bowCompact : arc.bow;
  const head = compact ? arc.headCompact : arc.head;
  const step = dayX(1, width) - dayX(0, width);
  const at = useCallback((x: number): Point => [x, head + bow * ((x - width / 2) / (width / 2)) ** 2], [width, head, bow]);
  const points = useMemo<Point[]>(() => [at(-24), ...WEEK.map((_, i) => at(dayX(i, width))), at(width + 24)], [at, width]);
  const curve = useMemo(() => smooth(points), [points]);
  const shares = useMemo(() => shareAt(curve, points.length), [curve, points]);
  const lit = useReach(shares[TODAY_INDEX + 1], 900);
  const height = arcHeight(compact, scale);
  const picked = WEEK.findIndex((day) => day.id === chosen);
  return (
    <View style={{ height }} accessibilityRole={chosen ? 'tablist' : undefined}>
      {picked >= 0 ? <Spot points={points} index={picked} width={width} /> : null}
      <Svg width={width} height={height} style={k.absolute} pointerEvents="none"><Thread curve={curve} lit={lit} width={arc.thread} /></Svg>
      {Array.from({ length: Math.min(snacks, arc.beadsMost) }, (_, i) => <SnackBead key={i} at={at(dayX(TODAY_INDEX, width) + arc.bead + i * arc.beadStep)} index={i} />)}
      {WEEK.map((day, i) => {
        const [x, y] = points[i + 1];
        const done = day.kind === 'done' || (day.kind === 'today' && finished);
        return (
          <View key={day.id} style={[st.day, { left: x - step / 2, width: step }]}>
            <Press role={chosen ? 'tab' : 'button'} selected={chosen ? day.id === chosen : undefined} label={dayWords(day, done, day.kind === 'today' ? snacks : 0)} hint={hint} testID={`t10-day-${day.label.toLowerCase()}`}
              onPress={() => onPick(day.id)} radius={26} ring={g.clear} style={[st.round, { width: step, height }]}>
              <DayLight day={day} done={done} y={y} share={shares[i + 1]} lit={lit} chosen={day.id === chosen} />
              <View style={[st.dayWords, { top: y + arc.label }]}>
                <Txt role="label" color={day.id === (chosen ?? TODAY_ID) ? g.ink : g.soft} style={{ lineHeight: arc.line * scale }}>{day.letter}</Txt>
                <Txt role="strong" color={day.kind === 'today' ? g.mint : day.kind === 'rest' ? g.soft : g.ink} style={{ lineHeight: arc.line * scale }}>{day.date}</Txt>
              </View>
            </Press>
          </View>
        );
      })}
    </View>
  );
}
/** A short workout done today: one small bead on the thread, lit just after today's own light. */
function SnackBead({ at: [x, y], index }: { at: Point; index: number }) {
  const near = useLight(true, 760, 1000 + index * 200);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + near.value * 0.6 }] }));
  const half = arc.beadHalo / 2;
  return (
    <Reanimated.View pointerEvents="none" testID="t10-snack-bead" style={[k.center, k.absolute, { left: x - half, top: y - half }, style]}>
      <Halo size={arc.beadHalo} color={g.ember} opacity={0.95} />
      <Svg width={arc.beadHalo} height={arc.beadHalo} viewBox="-12 -12 24 24" style={k.absolute}><Circle r={3.4} fill={g.ember} /><Circle r={1.7} fill={g.white} /></Svg>
    </Reanimated.View>
  );
}
/** The pool of light under the chosen day. It slides along the arc to wherever you tap. */
function Spot({ points, index, width }: { points: readonly Point[]; index: number; width: number }) {
  const { reduce } = useStage();
  const at = useSharedValue(index);
  useEffect(() => { at.value = reduce ? index : withTiming(index, { duration: 460, easing: ease }); }, [index, reduce, at]);
  const first = points[1][0];
  const step = points[2][0] - first;
  const low = points[1][1];
  const top = Math.min(...points.map(([, y]) => y));
  const move = useAnimatedStyle(() => {
    const x = first + at.value * step;
    const off = (x - width / 2) / (first - width / 2);
    return { transform: [{ translateX: x - arc.spot / 2 }, { translateY: top + (low - top) * off * off - arc.spot / 2 + 18 }] };
  });
  return <Reanimated.View pointerEvents="none" style={[st.spot, move]}><Halo size={arc.spot} color={g.violet} opacity={0.62} /></Reanimated.View>;
}
function DayLight({ day, done, y, share, lit, chosen }: { day: Day; done: boolean; y: number; share: number; lit: SharedValue<number>; chosen: boolean }) {
  const id = useSvgId();
  const today = day.kind === 'today';
  const glows = done || today;
  const size = today ? arc.haloToday : done ? arc.haloDone : arc.haloPlanned;
  // Days the light has reached come on as it passes; days ahead stay a faint promise.
  const wake = useAnimatedStyle(() => {
    const on = glows ? Math.min(1, Math.max(0, (lit.value - share) / 0.02 + 1)) : 1;
    return { opacity: 0.25 + 0.75 * on, transform: [{ scale: 0.55 + 0.45 * on }] };
  });
  const core = useAnimatedStyle(() => {
    const on = glows ? Math.min(1, Math.max(0, (lit.value - share) / 0.02 + 1)) : 1;
    return { opacity: 0.6 + 0.4 * on, transform: [{ scale: 0.8 + 0.2 * on }] };
  });
  const box = { left: 0, right: 0, height: size, top: y - size / 2 };
  const r = today ? arc.moon : done ? arc.done : day.kind === 'planned' ? arc.planned : arc.rest;
  return (
    <View pointerEvents="none" style={[st.dayArt, box]}>
      {day.kind === 'rest' ? null : <Reanimated.View style={[k.absolute, wake]}><Halo size={size} color={today ? g.mint : done ? g.mint : g.violet} opacity={today ? 0.85 : done ? 0.6 : 0.4} /></Reanimated.View>}
      <Reanimated.View style={core}><Svg width={44} height={44} viewBox="-22 -22 44 44">
        <Defs><RadialGradient id={id} cx="-5" cy="-6" r="26" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="0.6" stopColor={g.mint} /><Stop offset="1" stopColor={tints.moonEdge} /></RadialGradient></Defs>
        {glows ? <Circle r={r} fill={today ? `url(#${id})` : g.mint} /> : day.kind === 'planned' ? <Circle r={r} fill={g.dusk} stroke={g.violet} strokeWidth={2.4} /> : <Circle r={r} fill={g.soft} />}
        {done ? <Path d={today ? 'M-6.5 0.5 L-2 5 L7 -4.5' : 'M-4.4 0.3 L-1.4 3.4 L4.6 -3'} stroke={g.dark} strokeWidth={today ? 3 : 2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
        {chosen && !today ? <Circle r={r + 5} fill="none" stroke={g.white} strokeWidth={1.6} strokeOpacity={0.9} /> : null}
      </Svg></Reanimated.View>
    </View>
  );
}
/** A ball of light with an edge you can see. `full` is bright enough for dark words; otherwise it is a dim glass bead for light ones. */
export function Ball({ size, color, full = true, children }: { size: number; color: string; full?: boolean; children?: ReactNode }) {
  const id = useSvgId();
  return (
    <View style={[k.center, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={k.absolute}>
        <Defs><RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={full ? g.white : tints.glassLight} /><Stop offset="0.72" stopColor={full ? color : tints.glass} /><Stop offset="1" stopColor={full ? color : tints.glassEdge} /></RadialGradient></Defs>
        <Circle cx={50} cy={50} r={49} fill={`url(#${id})`} />
      </Svg>
      <View>{children}</View>
    </View>
  );
}

/** Lights that hold words grow with the text size, up to `most`. */
export const useGrow = (most: number) => Math.min(most, Math.max(1, useScale10().scale));
/** A number inside a light, sized with that light rather than past it. */
export function Mark({ size, grow, color, children }: { size: 'label' | 'strong' | 'heading' | 'title'; grow: number; color: string; children: ReactNode }) {
  const base = type10[size];
  return <Txt role={size} color={color} align="center" style={{ fontSize: base.fontSize * grow, lineHeight: base.lineHeight * grow }}>{children}</Txt>;
}

/* ---------------- the ring of moves ---------------- */

type Slot = { move: boolean; ex: number; set: number; x: number; y: number; /** Its place on the ring, clockwise from the top. */ degrees: number; share: number };
type Orbit = { curve: Curve; slots: Slot[]; cx: number; cy: number; r: number; height: number };

/** A thread that falls from today's moon and circles the figure, with a place on it for every move and every set. */
function orbitOf(width: number, fromX: number, r: number, drop: number, items: readonly PlanItem[]): Orbit {
  const cx = width / 2;
  const cy = drop + ring.pad / 2 + r;
  const around = (degrees: number): Point => { const a = (degrees * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
  const pieces = 22;
  const first = 10;
  // It leaves the moon straight down, then bends into the ring.
  const across = cx - fromX;
  const points: Point[] = [[fromX, ring.root], [fromX + across * 0.05, cy - r - 13], [fromX + across * 0.42, cy - r - 1], ...Array.from({ length: pieces + 1 }, (_, i) => around(first + ((ring.end - first) * i) / pieces))];
  const curve = smooth(points);
  const joined = shareAt(curve, points.length)[3];
  const marks = items.flatMap((item, ex) => [{ move: true, ex, set: -1 }, ...item.sets.map((_, set) => ({ move: false, ex, set }))]);
  const gap = (from: number) => (marks[from].move || marks[from + 1]?.move ? ring.moveGap : ring.setGap);
  const total = marks.slice(0, -1).reduce((sum, _, i) => sum + gap(i), 0) || 1;
  let walked = 0;
  const slots = marks.map((mark, i) => {
    const degrees = ring.from + (ring.sweep * walked) / total;
    if (i < marks.length - 1) walked += gap(i);
    const [x, y] = around(degrees);
    return { ...mark, x, y, degrees, share: joined + ((1 - joined) * (degrees - first)) / (ring.end - first) };
  });
  return { curve, slots, cx, cy, r, height: cy + r + ring.pad / 2 };
}

function Bead({ slot, lit, state, color }: { slot: Slot; lit: SharedValue<number>; state: 'done' | 'now' | 'ahead'; color: string }) {
  const on = useAnimatedProps(() => ({ opacity: state === 'done' ? Math.min(1, Math.max(0, (lit.value - slot.share) / 0.01 + 1)) : state === 'now' ? 1 : 0 }));
  return (
    <>
      <Circle cx={slot.x} cy={slot.y} r={ring.bead} fill={tints.night} stroke={g.faint} strokeWidth={1.4} />
      <ACircle cx={slot.x} cy={slot.y} r={state === 'now' ? ring.beadNow : ring.beadLit} fill={state === 'now' ? g.white : color} animatedProps={on} />
    </>
  );
}
function MoveLight({ slot, orbit: { cx, cy, r }, item, lit, reached, state, shown, onPress }: { slot: Slot; orbit: Orbit; item: PlanItem; lit: SharedValue<number>; reached: boolean; state: 'done' | 'now' | 'ahead'; shown: boolean; onPress: () => void }) {
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const { reduce } = useStage();
  const grow = useGrow(1.36);
  const near = useSharedValue(shown ? 1 : 0);
  // When today gets shorter or longer, each light travels round the ring to its new place.
  const place = useSharedValue(slot.degrees);
  useEffect(() => { place.value = reduce ? slot.degrees : withTiming(slot.degrees, { duration: time10.travel, easing: ease }); }, [slot.degrees, reduce, place]);
  const travel = useAnimatedStyle(() => {
    const a = (place.value * Math.PI) / 180;
    return { transform: [{ translateX: cx + r * Math.sin(a) - size10.target / 2 }, { translateY: cy - r * Math.cos(a) - size10.target / 2 }] };
  });
  useEffect(() => { near.value = reduce ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, { duration: time10.ignite, easing: ease }); }, [shown, reduce, near]);
  const glowing = useAnimatedStyle(() => {
    const passed = Math.min(1, Math.max(0, (lit.value - slot.share) / 0.02 + 1));
    // A light on the way waits for the pulse; one further on lights as soon as you ask to see it.
    const lift = reached ? passed * (state === 'ahead' ? near.value : 1) : near.value;
    return { opacity: 0.3 + 0.7 * lift, transform: [{ scale: 0.7 + 0.45 * lift }] };
  });
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * (ring.orbShown / ring.orb - 1) }] }));
  const full = state === 'done' || shown;
  const words = `${exercise.name}, ${plural(item.sets.length, 'set')}${state === 'done' ? ', done' : state === 'now' ? ', now' : ''}`;
  return (
    <Reanimated.View style={[st.orbPlace, travel]}><Press onPress={onPress} label={words} hint="Shows this move" selected={shown} ring={color} style={st.orb}>
      <Reanimated.View pointerEvents="none" style={[k.absolute, glowing]}><Halo size={ring.halo} color={color} opacity={0.8} /></Reanimated.View>
      <Reanimated.View style={[st.orbCore, core]}>
        {state === 'now' && !shown ? <View style={[k.absolute, st.now, { width: ring.orbShown * grow, height: ring.orbShown * grow, borderColor: color }]} /> : null}
        <Ball size={ring.orb * grow} color={color} full={full} />
        <View style={k.absolute}>{state === 'done' ? <Icon name="check" size={size10.iconSmall} color={g.dark} /> : <Mark size="strong" grow={grow} color={full ? g.dark : g.ink}>{slot.ex + 1}</Mark>}</View>
      </Reanimated.View>
    </Press></Reanimated.View>
  );
}
/** The ring, its lights and the figure standing in the middle. Tap a light to see that move. */
function Ring({ width, r, drop, items, session, finished, shown, onShow, title }: {
  width: number; r: number; drop: number; items: readonly PlanItem[]; session: Session | null; finished: boolean; shown: number; onShow: (ex: number) => void; title: string | null;
}) {
  const orbit = useMemo(() => orbitOf(width, dayX(TODAY_INDEX, width), r, drop, items), [width, r, drop, items]);
  const isDone = (slot: Slot) => finished || (!!session && `${items[slot.ex].key}:${slot.set}` in session.log);
  const nowSlot = session ? orbit.slots.find((slot) => slot.ex === session.ex && slot.set === session.set) : undefined;
  const allDone = finished || session?.phase === 'done';
  const target = allDone ? 1 : (nowSlot ?? orbit.slots[0]).share;
  const lit = useReach(target, session || finished ? 1500 : 620, 780);
  const stateOf = (slot: Slot): 'done' | 'now' | 'ahead' => {
    if (slot.move) return orbit.slots.filter((other) => !other.move && other.ex === slot.ex).every(isDone) ? 'done' : session?.ex === slot.ex ? 'now' : 'ahead';
    return isDone(slot) ? 'done' : slot === nowSlot ? 'now' : 'ahead';
  };
  const size = r * ring.figure;
  const exercise = EXERCISES[items[shown].exerciseId];
  return (
    <View>
      <View style={{ height: orbit.height }}>
        <Svg width={width} height={orbit.height + ring.lift} viewBox={`0 ${-ring.lift} ${width} ${orbit.height + ring.lift}`} style={[k.absolute, { top: -ring.lift }]} pointerEvents="none">
          <Thread curve={orbit.curve} lit={lit} width={ring.thread} pulse={!allDone} />
        </Svg>
        <View style={[st.figure, { left: orbit.cx - size / 2, top: orbit.cy + r * ring.figureLift - size }]}><Figure exerciseId={exercise.id} size={size} /></View>
        <Svg width={width} height={orbit.height} style={k.absolute} pointerEvents="none">
          {orbit.slots.filter((slot) => !slot.move).map((slot) => <Bead key={`${items[slot.ex].key}:${slot.set}`} slot={slot} lit={lit} state={stateOf(slot)} color={areaLight[EXERCISES[items[slot.ex].exerciseId].area]} />)}
        </Svg>
        {orbit.slots.filter((slot) => slot.move).map((slot) => (
          <MoveLight key={items[slot.ex].key} slot={slot} orbit={orbit} item={items[slot.ex]} lit={lit} reached={slot.share <= target} state={stateOf(slot)} shown={slot.ex === shown} onPress={() => onShow(slot.ex)} />
        ))}
      </View>
      {title === null ? null : <View style={st.caption}><Txt role="label" color={g.soft} align="center" live={!session}>{title}</Txt></View>}
    </View>
  );
}

/* ---------------- the centre of the day ---------------- */

function Fact({ value, word, right }: { value: string; word: string; right?: boolean }) {
  return <Txt role="label" color={g.soft} align={right ? 'right' : 'left'}><Txt role="title">{value}</Txt>{`\n${word}`}</Txt>;
}
function Clock({ session, inline }: { session: Session; inline?: boolean }) {
  const now = useNow(session.pausedAt === null, 1000);
  const time = mmss(elapsedSeconds(session, now));
  return inline ? <Txt color={g.soft}>{`${time} so far`}</Txt> : <Fact value={time} word="so far" />;
}
/** The one bright thing to press. Its light breathes slowly. */
function StartLight({ label, icon, a11y, onPress, compact }: { label: string; icon: IconName; a11y: string; onPress: () => void; compact: boolean }) {
  const breath = useBreath(true, 4600);
  const grow = useGrow(1.6);
  const around = useAnimatedStyle(() => ({ opacity: 0.62 + breath.value * 0.38, transform: [{ scaleX: 1 + breath.value * 0.07 }, { scaleY: start.flat * (1 + breath.value * 0.1) }] }));
  return (
    <View style={[st.startWrap, compact && st.startWrapCompact]}>
      <Reanimated.View pointerEvents="none" style={[st.startHalo, around]}><Halo size={start.halo} color={g.mint} opacity={0.62} /></Reanimated.View>
      <Press onPress={onPress} label={a11y} testID="t10-start" style={[st.start, compact && st.startCompact]}>
        <Icon name={icon} size={size10.icon} color={g.dark} />
        <Mark size="heading" grow={grow} color={g.dark}>{label}</Mark>
      </Press>
    </View>
  );
}
/** The ring takes whatever height is left once the week, the name and Start have theirs, so Start is on the first screen. */
function ringRadius(stage: Stage, scale: number, tight: boolean, under: number, link: boolean): number {
  const large = scale >= 1.4;
  const { width, height, top, bottom, compact, narrow } = stage;
  const greeting = compact ? room.greetingCompact : large ? type10.heading.lineHeight * scale : room.greeting;
  const name = large ? type10.title.lineHeight * 1.45 * 2 : narrow ? room.nameNarrow : room.name;
  const press = compact ? room.startCompact : room.start;
  const others = greeting + arcHeight(tight, scale) + under + name + press + (link && !compact && !large ? room.short : 0) + room.gaps;
  const left = height - bottom - size10.dock - size10.dockGap - top - others - (tight ? ring.dropCompact : ring.drop) - ring.pad;
  return Math.max(ring.least, Math.min(ring.most, width / 2 - 46, left / 2));
}
/** What is on screen while another move is looked at during a workout, and one tap back to the move under way. */
function LookedAt({ words, back, onBack }: { words: string; back: { label: string; a11y: string }; onBack: () => void }) {
  const { large } = useScale10();
  return (
    <View style={st.looked}>
      <Txt role="strong" color={g.violet} align="center" live>{words}</Txt>
      <Press onPress={onBack} label={back.a11y} testID="t10-back-now" style={[st.back, large && st.backTall]}>
        <Icon name="arrow-left" size={size10.iconSmall} color={g.mint} /><Txt role="strong" color={g.mint}>{back.label}</Txt>
      </Press>
    </View>
  );
}
function Centre() {
  const { state, act } = useDemo();
  const stage = useStage();
  const { width, compact, narrow } = stage;
  const { large, scale } = useScale10();
  const record = useDoneToday();
  const { session, fullToday } = state;
  const [looked, setLooked] = useState<number | null>(null);
  const plan = state.workouts.full;
  const items = session?.items ?? plan.items;
  const shown = Math.min(looked ?? session?.ex ?? 0, items.length - 1);
  const away = !!session && shown !== session.ex;
  const tight = compact || large;
  const drop = tight ? ring.dropCompact : ring.drop;
  const counts = session ? sessionCounts(session) : null;
  const seen = items[shown];
  const seenDone = session ? seen.sets.filter((_, set) => `${seen.key}:${set}` in session.log).length : 0;
  const seenWords = seenDone === seen.sets.length ? `Done, ${plural(seenDone, 'set')}` : seenDone ? `${seenDone} of ${seen.sets.length} sets done` : `Coming later, ${plural(seen.sets.length, 'set')}`;
  const exercise = session ? EXERCISES[session.items[session.ex].exerciseId] : null;
  const allDone = session?.phase === 'done';
  // Where room is short in the middle of a workout, the set count takes the caption's place.
  const caption = !(session && tight);
  const under = (caption ? room.caption * scale : 0) + (session ? room.set * scale : 0);
  const link = !session && !record && (!!fullToday || !isShort(state));
  const r = ringRadius(stage, scale, tight, under, link);
  const current = exercise ? (allDone ? 'Every set is done' : exercise.name) : plan.name;
  const name = away ? EXERCISES[seen.exerciseId].name : current;
  const setWords = session ? `Set ${session.set + 1} of ${session.items[session.ex].sets.length}` : '';
  const minutes = record?.minutes ?? plan.minutes;
  const sets = workoutSets({ items });
  const facts = counts ? [`${counts.done} of ${counts.total} sets`] : [`${minutes} minutes`, plural(items.length, 'move'), plural(sets, 'set')];
  return (
    <View>
      <View>
        <Ring width={width} r={r} drop={drop} items={items} session={session} finished={!session && !!record} shown={shown} onShow={setLooked}
          title={caption ? session?.name ?? EXERCISES[seen.exerciseId].name : null} />
        {large ? null : (
          <>
            <View pointerEvents="none" style={[st.corner, st.cornerLeft, { top: drop - 6 }]}>{session ? <Clock session={session} /> : <Fact value={`${minutes}`} word={narrow ? 'min' : 'minutes'} />}</View>
            <View pointerEvents="none" style={[st.corner, st.cornerRight, { top: drop - 6 }]}><Fact value={counts ? `${counts.done} of ${counts.total}` : `${sets}`} word="sets" right /></View>
            <View pointerEvents="none" style={[st.corner, st.cornerLeft, caption ? st.cornerLow : st.cornerLowest]}><Fact value={`${items.length}`} word={items.length === 1 ? 'move' : 'moves'} /></View>
            <View pointerEvents="none" style={[st.corner, st.cornerRight, caption ? st.cornerLow : st.cornerLowest]}>
              <Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} />
              <Txt role="label" color={g.soft} align="right">{'Drag\nto turn'}</Txt>
            </View>
          </>
        )}
      </View>
      <View style={st.name}>
        <Txt role={large || narrow || name.length > room.nameLong ? 'title' : 'hero'} heading align="center">{name}</Txt>
        {away ? <LookedAt words={seenWords} onBack={() => setLooked(null)} back={{ label: narrow || allDone ? 'Back' : `Back to move ${session.ex + 1}`, a11y: allDone ? 'Back' : `Back to ${current}, ${setWords.toLowerCase()}` }} />
          : session && !allDone ? <Txt role="heading" color={g.mint} align="center">{setWords}</Txt> : null}
      </View>
      {session ? <StartLight compact={compact} icon="play" label={allDone ? 'Finish up' : 'Keep going'} a11y={allDone ? 'Finish up' : `Keep going. ${current}, ${setWords.toLowerCase()}`} onPress={() => act({ type: 'tab', to: 'workout' })} />
        : record ? <StartLight compact={compact} icon="check" label="See what you did" a11y={`See today’s ${record.title} in your history`} onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} />
          : <StartLight compact={compact} icon="play" label="Start" a11y={`Start ${plan.name}. You will see what is in it first.`} onPress={() => act({ type: 'choose', workoutId: 'full' })} />}
      {large ? (
        <View style={st.facts}>
          {session ? <Clock session={session} inline /> : null}
          {facts.map((fact) => <Txt key={fact} color={g.soft}>{fact}</Txt>)}
          <Txt color={g.soft} align="center">Drag the figure to turn it</Txt>
        </View>
      ) : null}
      {link ? (
        <View style={st.short}>
          {fullToday ? <Btn small tone="clear" icon="arrow-left" label={`Back to ${longMinutes(state)} minutes`} hint="Brings back the moves and sets that were left out" onPress={() => act({ type: 'lengthen' })} testID="t10-lengthen" />
            : <Btn small tone="clear" icon="timer" label="Only 20 minutes?" hint="Keeps the three big moves for today. You can go back to the longer one." onPress={() => act({ type: 'shorten' })} testID="t10-shorten" />}
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- the group: stars that fill a moon ---------------- */

type Person = { id: string; name: string; done: number; goal: number; note: string };
/** Where each star sits, as shares of the constellation. */
const SPOTS: Record<string, readonly [number, number]> = { you: [0.17, 0.3], maple: [0.47, 0.12], robin: [0.36, 0.72], juniper: [0.7, 0.44], sunny: [0.86, 0.86] };
const LINKS: readonly (readonly [string, string])[] = [['you', 'maple'], ['you', 'robin'], ['robin', 'juniper'], ['maple', 'juniper'], ['juniper', 'sunny'], ['maple', 'moon'], ['juniper', 'moon']];
/** The way a cheer travels from you to each of the others, star by star. */
const ROUTES: Record<string, readonly string[]> = { maple: ['you', 'maple'], robin: ['you', 'robin'], juniper: ['you', 'maple', 'juniper'], sunny: ['you', 'maple', 'juniper', 'sunny'] };
const cheerTime = (hops: number) => 420 + hops * 260;
/** Cheers already sent, so leaving Today and coming back does not take them away. */
const cheers = new Set<string>();

function Moon({ share, arrived, r = sky.moon, halo = sky.moonHalo, delay = 1250 }: { share: number; arrived: boolean; r?: number; halo?: number; delay?: number }) {
  const { reduce } = useStage();
  const grown = useSharedValue(reduce ? share : 0.02);
  useEffect(() => { if (arrived) grown.value = reduce ? share : withDelay(delay, withTiming(share, { duration: 1400, easing: Easing.inOut(Easing.cubic) })); }, [arrived, share, delay, reduce, grown]);
  const id = useSvgId();
  const lit = useAnimatedProps(() => {
    const f = Math.min(1, Math.max(0.02, grown.value));
    return { d: `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${(r * Math.abs(1 - 2 * f)).toFixed(2)} ${r} 0 0 ${f > 0.5 ? 1 : 0} 0 ${-r} Z` };
  });
  const bright = useAnimatedStyle(() => ({ opacity: 0.35 + grown.value * 0.65 }));
  return (
    <View pointerEvents="none" style={[k.center, { width: halo, height: halo }]}>
      <Reanimated.View style={[k.absolute, bright]}><Halo size={halo} color={g.gold} opacity={0.6} /></Reanimated.View>
      <Svg width={r * 2 + 4} height={r * 2 + 4} viewBox={`${-r - 2} ${-r - 2} ${r * 2 + 4} ${r * 2 + 4}`}>
        <Defs><RadialGradient id={id} cx={r * 0.15} cy={-r * 0.25} r={r * 1.5} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="1" stopColor={g.gold} /></RadialGradient></Defs>
        <Circle r={r} fill={tints.moonDark} />
        <APath animatedProps={lit} fill={`url(#${id})`} transform="rotate(-18)" />
      </Svg>
    </View>
  );
}
function StarArt({ person, chosen, cheered }: { person: Person; chosen: boolean; cheered: boolean }) {
  const { reduce } = useStage();
  const flare = useSharedValue(0);
  useEffect(() => { if (cheered && !reduce) flare.value = withDelay(cheerTime(ROUTES[person.id]?.length ?? 1) - 320, withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 1100, easing: ease }))); }, [cheered, reduce, flare, person.id]);
  const near = useLight(chosen, 300);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * 0.25 + flare.value * 0.7 }], opacity: Math.min(1, 0.8 + near.value * 0.2 + flare.value) }));
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * 0.16 + flare.value * 0.4 }] }));
  const full = person.done >= person.goal;
  const r = sky.spark + person.done * sky.sparkStep;
  const color = person.id === 'you' ? g.mint : full ? g.gold : g.violet;
  return (
    <View pointerEvents="none" style={st.starArt}>
      <Reanimated.View style={[k.absolute, halo]}><Halo size={sky.haloBase + person.done * sky.haloStep} color={color} opacity={0.85} /></Reanimated.View>
      <Reanimated.View style={core}><Svg width={52} height={52} viewBox="-26 -26 52 52"><Circle r={r * 0.62} fill={color} /><Circle r={r * 0.34} fill={g.white} /></Svg></Reanimated.View>
    </View>
  );
}
/** One thread between two stars, bowed a little so the sky never looks ruled. */
function between(from: Point, to: Point): Curve {
  const bend = 0.1;
  return smooth([from, [(from[0] + to[0]) / 2 + (to[1] - from[1]) * bend, (from[1] + to[1]) / 2 - (to[0] - from[0]) * bend], to]);
}
/** Several threads end to end, so a cheer can run through the stars on its way. */
function join(curves: readonly Curve[]): Curve {
  const samples = curves.flatMap((curve, i) => (i ? curve.samples.slice(1) : curve.samples));
  const d = curves.map((curve, i) => (i ? curve.d.replace(/^M[^C]*/, '') : curve.d)).join(' ');
  return { d, samples, length: curves.reduce((sum, curve) => sum + curve.length, 0), at: curves[0].at };
}
function CheerThread({ curve, hops, fresh }: { curve: Curve; hops: number; fresh: boolean }) {
  const lit = useReach(1, cheerTime(hops), 0, fresh ? 0 : 1);
  return <Thread curve={curve} lit={lit} width={sky.cheer} track={g.clear} pulse={fresh} />;
}
function Link({ curve, on, delay }: { curve: Curve; on: boolean; delay: number }) {
  const lit = useLight(on, 620, delay);
  return <Thread curve={curve} lit={lit} color={g.violet} width={sky.thread} track={g.clear} pulse={false} />;
}
/** Everyone's week so far, today's workout included once it is done. */
function useGroup(): { people: Person[]; gathered: number } {
  const you = useDoneToday() ? 1 : 0;
  const people = GROUP.people.map((person) => (person.id === 'you' ? { ...person, done: person.done + you } : person));
  return { people, gathered: people.reduce((sum, person) => sum + person.done, 0) };
}
/** The group's moon in small, on the first screen. Tapping it goes down to the constellation. */
function GroupLight({ onPress, short }: { onPress: () => void; short: boolean }) {
  const { gathered } = useGroup();
  return (
    <Press onPress={onPress} label={`${GROUP.name}: ${gathered} of ${GROUP.goal} workouts together this week`} hint="Goes to your group" ring={g.gold} radius={30} testID="t10-group" style={[st.groupLight, short && st.groupLightShort]}>
      <View style={st.groupMoon}><Moon share={gathered / GROUP.goal} arrived r={sky.moonSmall} halo={sky.moonSmallHalo} delay={300} /></View>
      <View>
        <Txt role="strong">{`${gathered} of ${GROUP.goal}`}</Txt>
        {short ? null : <Txt role="label" color={g.soft}>your group</Txt>}
      </View>
    </Press>
  );
}
function Group() {
  const { width } = useStage();
  const { large } = useScale10();
  const { people, gathered } = useGroup();
  const [chosen, setChosen] = useState<string | null>(null);
  const [sent, setSent] = useState<ReadonlySet<string>>(() => new Set(cheers));
  const [fresh, setFresh] = useState<string | null>(null);
  const [ref, arrived] = useArrived(0.45);
  const [headHeight, setHeadHeight] = useState<number>(sky.head);
  const left = Math.max(0, GROUP.goal - gathered);
  const places = useMemo(() => ({
    ...Object.fromEntries(Object.entries(SPOTS).map(([id, [x, y]]) => [id, [x * width, sky.starTop + y * (sky.height - sky.starTop - 62)] as Point])),
    // The lower edge of the moon, seen from the top of the constellation.
    moon: [width - sky.moonHalo * 0.3, sky.moonHalo * 0.43 + sky.moon * 0.86 - sky.above - headHeight] as Point,
  }) as Record<string, Point>, [width, headHeight]);
  const links = useMemo(() => LINKS.map(([from, to]) => ({ id: `${from}-${to}`, curve: between(places[from], places[to]) })), [places]);
  const routes = useMemo(() => Object.entries(ROUTES).map(([id, stops]) => ({
    id, hops: stops.length - 1, curve: join(stops.slice(1).map((stop, i) => between(places[stops[i]], places[stop]))),
  })), [places]);
  const person = people.find((one) => one.id === chosen);
  const cheer = (id: string) => { cheers.add(id); setFresh(id); setSent(new Set(cheers)); };
  const open = (id: string) => setChosen(id === chosen ? null : id);
  const words = (one: Person) => `${one.name}, ${one.done} of ${one.goal} workouts${sent.has(one.id) ? ', encouragement sent' : ''}`;
  const note = person ? (
    <View style={st.note} accessibilityLiveRegion="polite">
      <View style={large ? st.noteTall : st.noteRow}>
        <View style={large ? undefined : st.noteWords}>
          <Txt role="strong">{person.id === 'you' ? 'That’s you' : person.note}</Txt>
          <Txt color={g.soft}>{person.id === 'you' ? (person.done >= person.goal ? 'Your week is complete.' : `${plural(person.goal - person.done, 'more workout')} to complete your week.`)
            : sent.has(person.id) ? `Sent to ${person.name}.` : person.done >= person.goal ? `${person.name} has completed the week.` : `A kind word helps ${person.name} along.`}</Txt>
        </View>
        {person.id === 'you' ? null : sent.has(person.id) ? <View style={st.hint}><Icon name="check" size={size10.icon} color={g.mint} /><Txt role="strong" color={g.mint}>Sent</Txt></View>
          : <Btn small icon="heart" label={`Encourage ${person.name}`} onPress={() => cheer(person.id)} testID="t10-cheer" />}
      </View>
    </View>
  ) : null;
  return (
    <View style={st.section}>
      <View onLayout={(event) => setHeadHeight(event.nativeEvent.layout.height)} style={[st.groupHead, { paddingRight: large ? size10.gutter : sky.moonHalo * 0.62 }]}>
        <Txt role="title" heading>{GROUP.name}</Txt>
        <Txt color={g.soft}><Txt role="strong">{`${gathered} of ${GROUP.goal}`}</Txt>{left ? ` workouts this week. ${left} more to reach the goal.` : ' workouts. You reached the goal together.'}</Txt>
      </View>
      <View ref={large ? ref : undefined} pointerEvents="none" style={large ? k.center : [k.absolute, { right: -sky.moonHalo * 0.2, top: -sky.moonHalo * 0.07 }]}><Moon share={gathered / GROUP.goal} arrived={arrived} /></View>
      {large ? people.map((one) => (
        <View key={one.id}>
          <Press onPress={() => open(one.id)} label={words(one)} expanded={one.id === chosen} testID={`t10-star-${one.id}`} radius={40} ring={g.clear} style={[st.starRow, st.round]}>
            <StarArt person={one} chosen={one.id === chosen} cheered={fresh === one.id} />
            <View style={k.fill}><Txt role="strong">{one.name}</Txt><Txt role="label" color={g.soft}>{`${one.done} of ${one.goal}`}</Txt></View>
          </Press>
          {one.id === chosen ? note : null}
        </View>
      )) : (
        <>
          <View ref={ref} style={{ height: sky.height }}>
            <Svg width={width} height={sky.height + sky.over} viewBox={`0 ${-sky.over} ${width} ${sky.height + sky.over}`} style={[k.absolute, { top: -sky.over }]} pointerEvents="none">
              {links.map(({ id, curve }, i) => <Link key={id} curve={curve} on={arrived} delay={i * 170} />)}
              {routes.map(({ id, curve, hops }) => (sent.has(id) ? <CheerThread key={id} curve={curve} hops={hops} fresh={fresh === id} /> : null))}
            </Svg>
            {people.map((one) => {
              const [x, y] = places[one.id];
              return (
                <Press key={one.id} onPress={() => open(one.id)} label={words(one)} expanded={one.id === chosen} testID={`t10-star-${one.id}`} radius={40} ring={g.clear} style={[st.star, st.round, { left: x - sky.star / 2, top: y - sky.starTop }]}>
                  <StarArt person={one} chosen={one.id === chosen} cheered={fresh === one.id} />
                  <Txt role="strong" color={one.id === 'you' ? g.mint : g.ink}>{one.name}</Txt>
                  <Txt role="label" color={g.soft}>{`${one.done} of ${one.goal}`}</Txt>
                </Press>
              );
            })}
          </View>
          {note ?? <View style={st.note}><Txt color={g.soft}>Tap someone to see how their week is going.</Txt></View>}
        </>
      )}
    </View>
  );
}

/* ---------------- tiny workouts, and what is next ---------------- */

function SnackLight({ workoutId, back, playing }: { workoutId: string; back: boolean; playing: boolean }) {
  const { state, act } = useDemo();
  const { large } = useScale10();
  const { narrow } = useStage();
  const workout = state.workouts[workoutId];
  const done = useSnacksToday().some((record) => record.title === workout.name);
  const move = EXERCISES[workout.items[0].exerciseId];
  const right = back && !large;
  const align = right ? 'right' : 'left';
  const size = narrow ? snack.figureNarrow : snack.figure;
  return (
    <Press onPress={() => act({ type: 'choose', workoutId })} label={`${workout.name}, ${workout.minutes} minutes. ${workout.note}${done ? ' Done today.' : ''}`} hint="Shows what is in it before you start" radius={54} ring={g.clear} testID={`t10-${workoutId}`}
      style={[st.snack, st.round, large && st.snackTall, right && st.snackBack]}>
      <Hidden><Figure exerciseId={move.id} size={size} playing={playing} turnable={false} start={back ? -0.35 : 0.4} /></Hidden>
      <View style={large ? undefined : st.snackWords}>
        <Txt role="heading" align={align}>{workout.name}</Txt>
        <Txt color={g.soft} align={align}><Txt role="strong" color={areaLight[move.area]}>{whole(`${workout.minutes} min`)}</Txt>{` · ${workout.note}`}</Txt>
        {done ? <View style={[st.snackDone, right && st.snackBack]}><Icon name="check" size={size10.icon} color={g.ember} /><Txt role="strong" color={g.ember}>Done today</Txt></View> : null}
      </View>
    </Press>
  );
}
export function Snacks({ title = 'Exercise snacks' }: { title?: string }) {
  const [ref, arrived] = useArrived(0.3);
  return (
    <View ref={ref} style={st.section}>
      <View style={st.head}><Txt role="title" heading>{title}</Txt><Txt color={g.soft}>Two or three minutes still count.</Txt></View>
      <View style={st.snacks}><SnackLight workoutId="snack-legs" back={false} playing={arrived} /><SnackLight workoutId="snack-wall" back playing={arrived} /></View>
    </View>
  );
}
function Next() {
  const { state, act } = useDemo();
  const { width } = useStage();
  const { large } = useScale10();
  const [ref, arrived] = useArrived(0.3);
  const lit = useLight(arrived, 1100);
  const grow = useGrow(1.7);
  const soon = UPCOMING.filter((coming) => WEEK.some((day) => day.workoutId === coming.workoutId));
  const y = next.light / 2 + 16;
  const col = (width - size10.gutter * 2 - 16) / 2 + 16;
  const x = size10.gutter + next.light / 2;
  const curve = useMemo(() => smooth([[-20, y - 34], [x, y], [x + col, y + next.step], [width + 24, y + next.step - 20]]), [x, y, col, width]);
  const open = (workoutId: string) => { const day = WEEK.find((one) => one.workoutId === workoutId); if (day) { act({ type: 'day', id: day.id }); act({ type: 'tab', to: 'plan' }); } };
  return (
    <View ref={ref} style={st.section}>
      <View style={st.head}><Txt role="title" heading>Coming up</Txt></View>
      <View>
        {large ? null : <Svg width={width} height={y + next.step + 40} style={k.absolute} pointerEvents="none"><Thread curve={curve} lit={lit} color={g.violet} width={arc.thread} pulse={false} /></Svg>}
        <View style={[st.nextRow, large && st.nextColumn]}>
          {soon.map((coming, i) => {
            const workout = state.workouts[coming.workoutId];
            return (
              <View key={coming.workoutId} style={[k.fill, { paddingTop: large ? 0 : i * next.step }]}>
                <Press onPress={() => open(workout.id)} label={`${coming.when}, ${workout.name}, ${workout.minutes} minutes`} hint="Opens it in your plan" radius={30} ring={g.clear} style={[st.nextItem, st.round]}>
                  <View style={[st.nextLight, { width: next.light * grow, height: next.light * grow }]}>
                    <View style={k.absolute}><Halo size={next.halo} color={g.violet} opacity={0.75} /></View>
                    <Ball size={next.ball * grow} color={g.violet}><Mark size="heading" grow={grow} color={g.dark}>{coming.date}</Mark></Ball>
                  </View>
                  <Txt role="label" color={g.violet}>{coming.when}</Txt>
                  <Txt role="heading">{workout.name}</Txt>
                  <Txt color={g.soft}>{whole(`${workout.minutes} min · ${plural(workout.items.length, 'move')}`)}</Txt>
                </Press>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/* ---------------- the screen ---------------- */

function Hello({ onGroup }: { onGroup: () => void }) {
  const { state } = useDemo();
  const { compact, narrow } = useStage();
  const { large } = useScale10();
  const finished = !!useDoneToday();
  const started = useSnacksToday().length > 0;
  const day = WEEK[TODAY_INDEX];
  // Short phones and large text say it in one line; the arc right below already shows the day.
  const short = compact || large;
  const words = large ? (narrow ? 'Hi' : 'Hello') : state.session ? 'You’re in it now' : finished ? 'Well done today' : started ? 'A good start today' : 'Good to see you';
  return (
    <View style={[st.hello, compact && st.helloShort]}>
      <View style={k.fill}>
        <Txt role={compact && !large ? 'strong' : 'heading'} heading label={`${words}. ${day.long}`}>{words}</Txt>
        {short ? null : <Txt role="label" color={g.soft}>{day.long}</Txt>}
      </View>
      <GroupLight onPress={onGroup} short={short} />
    </View>
  );
}
export function TodayScreen() {
  const { act } = useDemo();
  const { top, bottom, compact, reduce } = useStage();
  const { large } = useScale10();
  const scroller = useRef<ScrollView>(null);
  const [first, setFirst] = useState(0);
  return (
    <ScrollView ref={scroller} showsVerticalScrollIndicator={false} style={k.fill} contentContainerStyle={{ paddingTop: top, paddingBottom: size10.dock + bottom + size10.dockGap + 24 }}>
      <View onLayout={(event) => setFirst(event.nativeEvent.layout.height)}>
        <Hello onGroup={() => scroller.current?.scrollTo({ y: first + sky.arrive, animated: !reduce })} />
        <WeekArc compact={compact || large} hint="Opens this day in your plan" onPick={(id) => { act({ type: 'day', id }); act({ type: 'tab', to: 'plan' }); }} />
        <Centre />
      </View>
      <Group />
      <Snacks />
      <Next />
    </ScrollView>
  );
}
