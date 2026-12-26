// T10 Today. One line of light tells the day: it crosses the week as an arc of seven lights, drops from today's moon and
// circles the figure as a ring of moves (large lights) and sets (small ones). It lights as far as you have really got.
// Below: the group as a constellation that fills a moon, two tiny workouts, and the next nights with a workout in them.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { smooth, type Curve, type Point } from '../t09t10core/curve';
import { EXERCISES, GROUP, TODAY_ID, UPCOMING, WEEK, type Day, type HistoryRecord, type PlanItem } from '../t09t10core/data';
import { useArrived, useStage } from '../t09t10core/stage';
import { elapsedSeconds, mmss, plural, sessionCounts, useDemo, useNow, workoutSets, type Session } from '../t09t10core/store';
import { Btn, ease, Figure, Halo, Icon, Press, Thread, Txt, useBreath, useLight, useScale10, useSvgId, type IconName } from './kit';
import { areaLight, g, k, size10, time10 } from './kit.tokens';
import { arc, fade, next, ring, room, sky, snack, st, start, tints } from './Today.tokens';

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
/** Today's finished workout, if there is one. Tiny workouts count toward minutes, not toward the plan. */
export const useDoneToday = (): HistoryRecord | undefined => useDemo().state.history.find((record) => record.date === TODAY_ID && !record.snack);

/** Keeps words from running under the clock once a page has scrolled. */
export function useTopFade() {
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => { y.value = event.contentOffset.y; });
  const shown = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, y.value / 28)) }));
  return { onScroll, shown };
}
/** It is painted with the same evening light the sky has there, so only the words fade, never the sky. `lean` is the sky's lean for this tab. */
export function TopFade({ shown, lean, extra = 0 }: { shown: ReturnType<typeof useTopFade>['shown']; lean: number; extra?: number }) {
  const { top, width } = useStage();
  const id = useSvgId();
  const height = top + extra + fade.below;
  const big = Math.max(width, fade.leastSky) * fade.sky;
  const cx = width / 2 + (lean - 0.5) * width * 0.9;
  const cy = Math.sin(lean * 3) * 30 - big * 0.02;
  return (
    <Reanimated.View pointerEvents="none" style={[st.topFade, { height }, shown]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`${id}a`} x1="0" x2="0" y1="0" y2="1"><Stop offset="0" stopColor={g.white} /><Stop offset={(height - fade.below * 1.4) / height} stopColor={g.white} /><Stop offset="1" stopColor={g.white} stopOpacity={0} /></LinearGradient>
          <RadialGradient id={`${id}b`} cx={cx} cy={cy} r={big / 2} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.violetDeep} stopOpacity={0.62} /><Stop offset="0.45" stopColor={g.violetDeep} stopOpacity={0.22} /><Stop offset="1" stopColor={g.violetDeep} stopOpacity={0} /></RadialGradient>
          <Mask id={`${id}m`}><Rect width={width} height={height} fill={`url(#${id}a)`} /></Mask>
        </Defs>
        <G mask={`url(#${id}m)`}><Rect width={width} height={height} fill={g.night} /><Rect width={width} height={height} fill={`url(#${id}b)`} /></G>
      </Svg>
    </Reanimated.View>
  );
}

/* ---------------- the week as an arc of lights ---------------- */

const dayWords = (day: Day, done: boolean) => `${day.long}. ${done ? 'Workout done' : day.kind === 'today' ? 'Today, workout planned' : day.kind === 'planned' ? 'Workout planned' : 'Rest day'}.`;

/** The x of today's light, so other threads can start from it. */
export function dayX(index: number, width: number): number {
  const margin = width < 350 ? arc.marginNarrow : arc.margin;
  return margin + (index * (width - margin * 2)) / 6;
}
export const TODAY_INDEX = WEEK.findIndex((day) => day.kind === 'today');

/** Seven lights on one thread across the sky. Full moon with a tick: done. Today: the big one. Open ring: planned. A speck: rest. */
export function WeekArc({ chosen, onPick, hint, compact = false }: { chosen?: string; onPick: (id: string) => void; hint?: string; compact?: boolean }) {
  const { width } = useStage();
  const { scale } = useScale10();
  const finished = !!useDoneToday();
  const bow = compact ? arc.bowCompact : arc.bow;
  const head = compact ? arc.headCompact : arc.head;
  const step = dayX(1, width) - dayX(0, width);
  const points = useMemo<Point[]>(() => {
    const at = (x: number): Point => [x, head + bow * ((x - width / 2) / (width / 2)) ** 2];
    return [at(-24), ...WEEK.map((_, i) => at(dayX(i, width))), at(width + 24)];
  }, [width, head, bow]);
  const curve = useMemo(() => smooth(points), [points]);
  const shares = useMemo(() => shareAt(curve, points.length), [curve, points]);
  const lit = useReach(shares[TODAY_INDEX + 1], 900);
  const height = head + bow + arc.label + arc.line * 2 * scale + 4;
  const picked = WEEK.findIndex((day) => day.id === chosen);
  return (
    <View style={{ height }} accessibilityRole={chosen ? 'tablist' : undefined}>
      {picked >= 0 ? <Spot points={points} index={picked} width={width} /> : null}
      <Svg width={width} height={height} style={k.absolute} pointerEvents="none"><Thread curve={curve} lit={lit} width={arc.thread} /></Svg>
      {WEEK.map((day, i) => {
        const [x, y] = points[i + 1];
        const done = day.kind === 'done' || (day.kind === 'today' && finished);
        return (
          <View key={day.id} style={[st.day, { left: x - step / 2, width: step }]}>
            <Press role={chosen ? 'tab' : 'button'} selected={chosen ? day.id === chosen : undefined} label={dayWords(day, done)} hint={hint} testID={`t10-day-${day.label.toLowerCase()}`}
              onPress={() => onPick(day.id)} radius={26} ring={g.clear} style={{ width: step, height }}>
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
  const box = { left: 0, right: 0, height: size, top: y - size / 2 };
  const r = today ? arc.moon : done ? arc.done : day.kind === 'planned' ? arc.planned : arc.rest;
  return (
    <View pointerEvents="none" style={[st.dayArt, box]}>
      {day.kind === 'rest' ? null : <Reanimated.View style={[k.absolute, wake]}><Halo size={size} color={today ? g.mint : done ? g.mint : g.violet} opacity={today ? 0.85 : done ? 0.6 : 0.4} /></Reanimated.View>}
      <Svg width={44} height={44} viewBox="-22 -22 44 44">
        <Defs><RadialGradient id={id} cx="-5" cy="-6" r="26" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="0.6" stopColor={g.mint} /><Stop offset="1" stopColor={tints.moonEdge} /></RadialGradient></Defs>
        {glows ? <Circle r={r} fill={today ? `url(#${id})` : g.mint} /> : day.kind === 'planned' ? <Circle r={r} fill={g.dusk} stroke={g.violet} strokeWidth={2.4} /> : <Circle r={r} fill={g.soft} />}
        {today && !done ? <Seas /> : null}
        {done ? <Path d={today ? 'M-6.5 0.5 L-2 5 L7 -4.5' : 'M-4.4 0.3 L-1.4 3.4 L4.6 -3'} stroke={g.dark} strokeWidth={today ? 3 : 2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
        {chosen && !today ? <Circle r={r + 5} fill="none" stroke={g.white} strokeWidth={1.6} strokeOpacity={0.9} /> : null}
      </Svg>
    </View>
  );
}
/** Two soft seas on today's moon. */
const Seas = () => <><Circle cx={4.5} cy={3} r={4.6} fill={tints.moonShade} opacity={0.55} /><Circle cx={-6} cy={6.5} r={2.6} fill={tints.moonShade} opacity={0.5} /></>;

/** A ball of light with an edge you can see. `full` is bright enough for dark words; otherwise it is a dim glass bead for light ones. */
export function Ball({ size, color, full = true, children }: { size: number; color: string; full?: boolean; children?: ReactNode }) {
  const id = useSvgId();
  return (
    <View style={[k.center, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={k.absolute}>
        <Defs><RadialGradient id={id} cx="38" cy="32" r="72" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={full ? g.white : tints.glassLight} /><Stop offset="0.5" stopColor={full ? color : tints.glass} /><Stop offset="1" stopColor={full ? color : tints.glassEdge} /></RadialGradient></Defs>
        <Circle cx={50} cy={50} r={49} fill={`url(#${id})`} />
      </Svg>
      <View>{children}</View>
    </View>
  );
}

/* ---------------- the ring of moves ---------------- */

type Slot = { move: boolean; ex: number; set: number; x: number; y: number; share: number };
type Orbit = { curve: Curve; slots: Slot[]; cx: number; cy: number; height: number };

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
    return { ...mark, x, y, share: joined + ((1 - joined) * (degrees - first)) / (ring.end - first) };
  });
  return { curve, slots, cx, cy, height: cy + r + ring.pad / 2 };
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
function MoveLight({ slot, item, lit, state, shown, onPress }: { slot: Slot; item: PlanItem; lit: SharedValue<number>; state: 'done' | 'now' | 'ahead'; shown: boolean; onPress: () => void }) {
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const { reduce } = useStage();
  const near = useSharedValue(shown ? 1 : 0);
  useEffect(() => { near.value = reduce ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, { duration: time10.ignite, easing: ease }); }, [shown, reduce, near]);
  const glowing = useAnimatedStyle(() => {
    const passed = Math.min(1, Math.max(0, (lit.value - slot.share) / 0.02 + 1));
    const lift = Math.max(near.value, state === 'ahead' ? 0 : passed);
    return { opacity: 0.3 + 0.7 * lift, transform: [{ scale: 0.7 + 0.45 * lift }] };
  });
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * (ring.orbShown / ring.orb - 1) }] }));
  const full = state === 'done' || shown;
  const words = `${exercise.name}, ${plural(item.sets.length, 'set')}${state === 'done' ? ', done' : state === 'now' ? ', now' : ''}`;
  return (
    <Press onPress={onPress} label={words} hint="Shows this move" selected={shown} ring={color} style={[st.orb, { left: slot.x - size10.target / 2, top: slot.y - size10.target / 2 }]}>
      <Reanimated.View pointerEvents="none" style={[k.absolute, glowing]}><Halo size={ring.halo} color={color} opacity={0.8} /></Reanimated.View>
      <Reanimated.View style={[st.orbCore, core]}>
        <Ball size={ring.orb} color={color} full={full} />
        <View style={k.absolute}>{state === 'done' ? <Icon name="check" size={size10.iconSmall} color={g.dark} /> : <Txt role="strong" color={full ? g.dark : g.ink}>{slot.ex + 1}</Txt>}</View>
      </Reanimated.View>
    </Press>
  );
}
/** The ring, its lights and the figure standing in the middle. Tap a light to see that move. */
function Ring({ width, r, drop, items, session, finished, title }: { width: number; r: number; drop: number; items: readonly PlanItem[]; session: Session | null; finished: boolean; title: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const orbit = useMemo(() => orbitOf(width, dayX(TODAY_INDEX, width), r, drop, items), [width, r, drop, items]);
  const isDone = (slot: Slot) => finished || (!!session && `${items[slot.ex].key}:${slot.set}` in session.log);
  const nowSlot = session ? orbit.slots.find((slot) => slot.ex === session.ex && slot.set === session.set) : undefined;
  const allDone = finished || session?.phase === 'done';
  const target = allDone ? 1 : (nowSlot ?? orbit.slots[0]).share;
  const lit = useReach(target, session || finished ? 1500 : 620, 780);
  const shown = Math.min(picked ?? session?.ex ?? 0, items.length - 1);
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
          <MoveLight key={items[slot.ex].key} slot={slot} item={items[slot.ex]} lit={lit} state={stateOf(slot)} shown={slot.ex === shown} onPress={() => setPicked(slot.ex)} />
        ))}
      </View>
      <View style={st.caption}><Txt role="label" color={g.soft} align="center" live>{session && shown === session.ex ? title : exercise.name}</Txt></View>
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
  const around = useAnimatedStyle(() => ({ opacity: 0.62 + breath.value * 0.38, transform: [{ scaleX: 1 + breath.value * 0.07 }, { scaleY: start.flat * (1 + breath.value * 0.1) }] }));
  return (
    <View style={st.startWrap}>
      <Reanimated.View pointerEvents="none" style={[st.startHalo, around]}><Halo size={start.halo} color={g.mint} opacity={0.62} /></Reanimated.View>
      <Press onPress={onPress} label={a11y} testID="t10-start" style={[st.start, compact && st.startCompact]}>
        <Icon name={icon} size={size10.icon} color={g.dark} />
        <Txt role="heading" color={g.dark}>{label}</Txt>
      </Press>
    </View>
  );
}
function Centre() {
  const { state, act } = useDemo();
  const { width, height, top, bottom, compact, narrow } = useStage();
  const { large, scale } = useScale10();
  const record = useDoneToday();
  const { session } = state;
  const plan = state.workouts.full;
  const items = session?.items ?? plan.items;
  const drop = compact ? ring.dropCompact : ring.drop;
  // The ring takes whatever height is left once the week, the name and Start have theirs.
  const others = (compact ? room.greetingCompact + arc.headCompact + arc.bowCompact : room.greeting + arc.head + arc.bow) + arc.label + arc.line * 2 + 4
    + room.caption + (session ? room.set : 0) + (narrow ? room.nameNarrow : room.name) + (compact ? room.startCompact : room.start + (session ? 0 : room.short)) + room.gaps;
  const left = height - bottom - size10.dock - size10.dockGap - top - others;
  const r = large ? ring.leastLarge : Math.max(ring.least, Math.min(ring.most, width / 2 - 46, (left - drop - ring.pad) / 2));
  const counts = session ? sessionCounts(session) : null;
  const exercise = session ? EXERCISES[session.items[session.ex].exerciseId] : null;
  const allDone = session?.phase === 'done';
  const name = session && exercise ? (allDone ? 'Every set is done' : exercise.name) : plan.name;
  const setWords = session ? `Set ${session.set + 1} of ${session.items[session.ex].sets.length}` : '';
  const facts = session && counts ? [`${counts.done} of ${counts.total} sets`] : [`${record?.minutes ?? plan.minutes} minutes`, plural(items.length, 'move'), plural(workoutSets({ items }), 'set')];
  const corners = !large;
  return (
    <View>
      <View>
        <Ring width={width} r={r} drop={drop} items={items} session={session} finished={!session && !!record} title={session?.name ?? plan.name} />
        {corners ? (
          <>
            <View pointerEvents="none" style={[st.corner, st.cornerLeft, { top: drop - 6 }]}>
              {session ? <Clock session={session} /> : <Fact value={`${record?.minutes ?? plan.minutes}`} word={narrow ? 'min' : 'minutes'} />}
            </View>
            <View pointerEvents="none" style={[st.corner, st.cornerRight, { top: drop - 6 }]}>
              {counts ? <Fact value={`${counts.done} of ${counts.total}`} word="sets" right /> : <Fact value={`${workoutSets({ items })}`} word="sets" right />}
            </View>
            <View pointerEvents="none" style={[st.corner, st.cornerLeft, { bottom: room.caption - 8 }]}><Fact value={`${items.length}`} word={items.length === 1 ? 'move' : 'moves'} /></View>
            <View pointerEvents="none" style={[st.corner, st.cornerRight, { bottom: room.caption - 8 }]}>
              <Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} />
              <Txt role="label" color={g.soft} align="right">{'Drag\nto turn'}</Txt>
            </View>
          </>
        ) : <View style={[st.hint, k.center]}><Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} /><Txt role="label" color={g.soft}>Drag to turn</Txt></View>}
      </View>
      <View style={st.name}>
        <Txt role={narrow && scale < 1.2 ? 'title' : 'hero'} heading align="center">{name}</Txt>
        {session && !allDone ? <Txt role="heading" color={g.mint} align="center">{setWords}</Txt> : null}
      </View>
      {large ? <View style={st.facts}>{session ? <Clock session={session} inline /> : null}{facts.map((fact) => <Txt key={fact} color={g.soft}>{fact}</Txt>)}</View> : null}
      {session ? <StartLight compact={compact} icon="play" label={allDone ? 'Finish up' : 'Keep going'} a11y={allDone ? 'Finish up' : `Keep going. ${name}, ${setWords.toLowerCase()}`} onPress={() => act({ type: 'tab', to: 'workout' })} />
        : record ? <StartLight compact={compact} icon="sparkles" label="See what you did" a11y={`See today’s ${record.title} in your history`} onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} />
          : <StartLight compact={compact} icon="play" label="Start" a11y={`Start ${plan.name}. You will see what is in it first.`} onPress={() => act({ type: 'choose', workoutId: 'full' })} />}
      {!session && !record && plan.minutes > 20 ? <View style={st.short}><Btn small tone="clear" icon="timer" label="Short on time?" hint="Makes today a 20 minute workout. You can undo it." onPress={() => act({ type: 'shorten' })} testID="t10-shorten" /></View> : null}
    </View>
  );
}

/* ---------------- the group: stars that fill a moon ---------------- */

type Person = { id: string; name: string; done: number; goal: number; note: string };
/** Where each star sits, as shares of the constellation. */
const SPOTS: Record<string, readonly [number, number]> = { you: [0.17, 0.3], maple: [0.47, 0.12], robin: [0.36, 0.72], juniper: [0.7, 0.44], sunny: [0.86, 0.86] };
const LINKS: readonly (readonly [string, string])[] = [['you', 'maple'], ['you', 'robin'], ['robin', 'juniper'], ['maple', 'juniper'], ['juniper', 'sunny'], ['maple', 'moon'], ['juniper', 'moon']];
/** Cheers already sent, so leaving Today and coming back does not take them away. */
const cheers = new Set<string>();

const sparkle = (r: number) => { const c = r * 0.17; return `M0 ${-r} Q${c} ${-c} ${r} 0 Q${c} ${c} 0 ${r} Q${-c} ${c} ${-r} 0 Q${-c} ${-c} 0 ${-r} Z`; };

function Moon({ share, arrived }: { share: number; arrived: boolean }) {
  const { reduce } = useStage();
  const grown = useSharedValue(reduce ? share : 0.02);
  useEffect(() => { if (arrived) grown.value = reduce ? share : withDelay(1250, withTiming(share, { duration: 1400, easing: Easing.inOut(Easing.cubic) })); }, [arrived, share, reduce, grown]);
  const r = sky.moon;
  const id = useSvgId();
  const lit = useAnimatedProps(() => {
    const f = Math.min(1, Math.max(0.02, grown.value));
    return { d: `M0 ${-r} A${r} ${r} 0 0 1 0 ${r} A${(r * Math.abs(1 - 2 * f)).toFixed(2)} ${r} 0 0 ${f > 0.5 ? 1 : 0} 0 ${-r} Z` };
  });
  const bright = useAnimatedStyle(() => ({ opacity: 0.35 + grown.value * 0.65 }));
  return (
    <View pointerEvents="none" style={[k.center, { width: sky.moonHalo, height: sky.moonHalo }]}>
      <Reanimated.View style={[k.absolute, bright]}><Halo size={sky.moonHalo} color={g.gold} opacity={0.6} /></Reanimated.View>
      <Svg width={r * 2 + 4} height={r * 2 + 4} viewBox={`${-r - 2} ${-r - 2} ${r * 2 + 4} ${r * 2 + 4}`}>
        <Defs><RadialGradient id={id} cx="6" cy="-10" r={r * 1.5} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="1" stopColor={g.gold} /></RadialGradient></Defs>
        <Circle r={r} fill={tints.night} />
        <APath animatedProps={lit} fill={`url(#${id})`} transform="rotate(-18)" />
        <Circle cx={14} cy={12} r={7} fill={g.gold} opacity={0.5} /><Circle cx={20} cy={-10} r={4} fill={g.gold} opacity={0.45} />
      </Svg>
    </View>
  );
}
function StarArt({ person, chosen, cheered }: { person: Person; chosen: boolean; cheered: boolean }) {
  const { reduce } = useStage();
  const flare = useSharedValue(0);
  useEffect(() => { if (cheered && !reduce) flare.value = withDelay(820, withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 1100, easing: ease }))); }, [cheered, reduce, flare]);
  const near = useLight(chosen, 300);
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * 0.25 + flare.value * 0.7 }], opacity: Math.min(1, 0.8 + near.value * 0.2 + flare.value) }));
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * 0.16 + flare.value * 0.4 }, { rotate: `${flare.value * 45}deg` }] }));
  const full = person.done >= person.goal;
  const r = sky.spark + person.done * sky.sparkStep;
  const color = person.id === 'you' ? g.mint : full ? g.gold : g.violet;
  return (
    <View pointerEvents="none" style={st.starArt}>
      <Reanimated.View style={[k.absolute, halo]}><Halo size={sky.haloBase + person.done * sky.haloStep} color={color} opacity={0.85} /></Reanimated.View>
      <Reanimated.View style={core}><Svg width={52} height={52} viewBox="-26 -26 52 52"><Path d={sparkle(r)} fill={g.white} /><Circle r={r * 0.3} fill={color} /></Svg></Reanimated.View>
    </View>
  );
}
function CheerThread({ curve, fresh }: { curve: Curve; fresh: boolean }) {
  const lit = useReach(1, 860, 0, fresh ? 0 : 1);
  return <Thread curve={curve} lit={lit} width={sky.thread} track={g.clear} pulse={fresh} />;
}
function Link({ from, to, on, delay }: { from: Point; to: Point; on: boolean; delay: number }) {
  const curve = useMemo(() => {
    const bend = 0.1;
    return smooth([from, [(from[0] + to[0]) / 2 + (to[1] - from[1]) * bend, (from[1] + to[1]) / 2 - (to[0] - from[0]) * bend], to]);
  }, [from, to]);
  const lit = useLight(on, 620, delay);
  return <Thread curve={curve} lit={lit} color={g.violet} width={sky.thread} track={g.clear} pulse={false} />;
}
function Group() {
  const { width } = useStage();
  const { large } = useScale10();
  const you = useDoneToday() ? 1 : 0;
  const people: Person[] = GROUP.people.map((person) => (person.id === 'you' ? { ...person, done: person.done + you } : person));
  const [chosen, setChosen] = useState<string | null>(null);
  const [sent, setSent] = useState<ReadonlySet<string>>(() => new Set(cheers));
  const [fresh, setFresh] = useState<string | null>(null);
  const [ref, arrived] = useArrived(0.2);
  const gathered = people.reduce((sum, person) => sum + person.done, 0);
  const left = Math.max(0, GROUP.goal - gathered);
  const places = useMemo(() => ({
    ...Object.fromEntries(Object.entries(SPOTS).map(([id, [x, y]]) => [id, [x * width, sky.starTop + y * (sky.height - sky.starTop - 62)] as Point])),
    moon: [width - sky.moonHalo * 0.3, -sky.moon * 0.35] as Point,
  }) as Record<string, Point>, [width]);
  const threads = useMemo(() => Object.fromEntries(people.map((person) => {
    const [from, to] = [places.you, places[person.id]];
    return [person.id, smooth([from, [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 26], to])];
  // Only the places decide the threads; the people never change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [places]);
  const person = people.find((one) => one.id === chosen);
  const cheer = (id: string) => { cheers.add(id); setFresh(id); setSent(new Set(cheers)); };
  const open = (id: string) => setChosen(id === chosen ? null : id);
  const words = (one: Person) => `${one.name}, ${one.done} of ${one.goal} workouts${sent.has(one.id) ? ', cheer sent' : ''}`;
  const note = person ? (
    <View style={st.note} accessibilityLiveRegion="polite">
      <View style={st.noteRow}>
        <View style={st.noteWords}>
          <Txt role="strong">{person.id === 'you' ? 'That’s you' : person.note}</Txt>
          <Txt color={g.soft}>{person.id === 'you' ? (person.done >= person.goal ? 'Your week is full. Lovely.' : `${plural(person.goal - person.done, 'more workout')} and your week is full.`)
            : sent.has(person.id) ? `Your cheer reached ${person.name}.` : person.done >= person.goal ? `${person.name} has a full week.` : `${person.name} would love a cheer.`}</Txt>
        </View>
        {person.id === 'you' ? null : sent.has(person.id) ? <View style={st.hint}><Icon name="check" size={size10.icon} color={g.mint} /><Txt role="strong" color={g.mint}>Sent</Txt></View>
          : <Btn small icon="sparkles" label="Send a cheer" a11y={`Send ${person.name} a cheer`} onPress={() => cheer(person.id)} testID="t10-cheer" />}
      </View>
    </View>
  ) : null;
  return (
    <View ref={ref} style={st.section}>
      <View style={[st.groupHead, { paddingRight: large ? size10.gutter : sky.moonHalo * 0.62 }]}>
        <Txt role="title" heading>{GROUP.name}</Txt>
        <Txt color={g.soft}><Txt role="strong">{`${gathered} of ${GROUP.goal}`}</Txt>{left ? ` workouts this week. ${left} more make a full moon.` : ' workouts. A full moon!'}</Txt>
      </View>
      <View pointerEvents="none" style={large ? k.center : [k.absolute, { right: -sky.moonHalo * 0.2, top: -sky.moonHalo * 0.07 }]}><Moon share={gathered / GROUP.goal} arrived={arrived} /></View>
      {large ? people.map((one) => (
        <View key={one.id}>
          <Press onPress={() => open(one.id)} label={words(one)} expanded={one.id === chosen} radius={40} ring={g.clear} style={st.starRow}>
            <StarArt person={one} chosen={one.id === chosen} cheered={fresh === one.id} />
            <View style={k.fill}><Txt role="strong">{one.name}</Txt><Txt role="label" color={g.soft}>{`${one.done} of ${one.goal}`}</Txt></View>
          </Press>
          {one.id === chosen ? note : null}
        </View>
      )) : (
        <>
          <View style={{ height: sky.height }}>
            <Svg width={width} height={sky.height + sky.over} viewBox={`0 ${-sky.over} ${width} ${sky.height + sky.over}`} style={[k.absolute, { top: -sky.over }]} pointerEvents="none">
              {LINKS.map(([from, to], i) => <Link key={`${from}-${to}`} from={places[from]} to={places[to]} on={arrived} delay={i * 170} />)}
              {people.map((one) => (one.id !== 'you' && sent.has(one.id) ? <CheerThread key={one.id} curve={threads[one.id]} fresh={fresh === one.id} /> : null))}
            </Svg>
            {people.map((one) => {
              const [x, y] = places[one.id];
              return (
                <Press key={one.id} onPress={() => open(one.id)} label={words(one)} expanded={one.id === chosen} testID={`t10-star-${one.id}`} radius={40} ring={g.clear} style={[st.star, { left: x - sky.star / 2, top: y - sky.starTop }]}>
                  <StarArt person={one} chosen={one.id === chosen} cheered={fresh === one.id} />
                  <Txt role="strong" color={one.id === 'you' ? g.mint : g.ink}>{one.name}</Txt>
                  <Txt role="label" color={g.soft}>{`${one.done} of ${one.goal}`}</Txt>
                </Press>
              );
            })}
          </View>
          {note ?? <View style={st.note}><Txt color={g.soft}>Tap a star to read their news and send a cheer.</Txt></View>}
        </>
      )}
    </View>
  );
}

/* ---------------- tiny workouts, and what is next ---------------- */

function SnackLight({ workoutId, back }: { workoutId: string; back: boolean }) {
  const { state, act } = useDemo();
  const { large } = useScale10();
  const workout = state.workouts[workoutId];
  const color = back ? g.ember : g.gold;
  const right = back && !large;
  return (
    <Press onPress={() => act({ type: 'choose', workoutId })} label={`${workout.name}, ${workout.minutes} minutes. ${workout.note}`} hint="Shows what is in it before you start" radius={54} ring={g.clear} testID={`t10-${workoutId}`}
      style={[st.snack, right && st.snackBack]}>
      <View style={st.snackOrb}>
        <View style={k.absolute}><Halo size={snack.halo} color={color} opacity={0.7} /></View>
        <Ball size={snack.ball} color={color}><Txt align="center" color={g.dark} role="label"><Txt role="title" color={g.dark}>{workout.minutes}</Txt>{'\nmin'}</Txt></Ball>
      </View>
      <View style={st.snackWords}>
        <Txt role="heading" align={right ? 'right' : 'left'}>{workout.name}</Txt>
        <Txt color={g.soft} align={right ? 'right' : 'left'}>{workout.note}</Txt>
      </View>
    </Press>
  );
}
export function Snacks({ title = 'A little spark' }: { title?: string }) {
  return (
    <View style={st.section}>
      <View style={st.head}><Txt role="title" heading>{title}</Txt><Txt color={g.soft}>Tiny workouts that still count.</Txt></View>
      <View style={st.snacks}><SnackLight workoutId="snack-legs" back={false} /><SnackLight workoutId="snack-wall" back /></View>
    </View>
  );
}
function Next() {
  const { state, act } = useDemo();
  const { width } = useStage();
  const { large } = useScale10();
  const [ref, arrived] = useArrived(0.3);
  const lit = useLight(arrived, 1100);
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
                <Press onPress={() => open(workout.id)} label={`${coming.when}, ${workout.name}, ${workout.minutes} minutes`} hint="Opens it in your plan" radius={30} ring={g.clear} style={st.nextItem}>
                  <View style={st.nextLight}>
                    <View style={k.absolute}><Halo size={next.halo} color={g.violet} opacity={0.75} /></View>
                    <Ball size={next.ball} color={g.violet}><Txt role="heading" color={g.dark}>{coming.date}</Txt></Ball>
                  </View>
                  <Txt role="label" color={g.violet}>{coming.when}</Txt>
                  <Txt role="heading">{workout.name}</Txt>
                  <Txt color={g.soft}>{`${workout.minutes} min · ${plural(workout.items.length, 'move')}`}</Txt>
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

function Hello(): ReactNode {
  const { state } = useDemo();
  const { compact, narrow } = useStage();
  const { large } = useScale10();
  const finished = !!useDoneToday();
  const words = state.session ? 'You’re in it now' : finished ? 'Lovely work today' : 'Good to see you';
  const day = WEEK[TODAY_INDEX];
  const inRow = compact && !large;
  return (
    <View style={[st.hello, inRow && st.helloRow]}>
      <Txt role={inRow ? 'strong' : 'heading'} heading>{words}</Txt>
      <Txt role="label" color={g.soft}>{inRow && narrow ? `${day.label}, October ${day.date}` : day.long}</Txt>
    </View>
  );
}
export function TodayScreen() {
  const { act } = useDemo();
  const { top, bottom, compact } = useStage();
  const { onScroll, shown } = useTopFade();
  return (
    <View style={k.fill}>
      <Reanimated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} style={k.fill} contentContainerStyle={{ paddingTop: top, paddingBottom: size10.dock + bottom + size10.dockGap + 24 }}>
        <Hello />
        <WeekArc compact={compact} hint="Opens this day in your plan" onPick={(id) => { act({ type: 'day', id }); act({ type: 'tab', to: 'plan' }); }} />
        <Centre />
        <Group />
        <Snacks />
        <Next />
      </Reanimated.ScrollView>
      <TopFade shown={shown} lean={0} />
    </View>
  );
}
