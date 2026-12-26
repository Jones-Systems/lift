// T10 Plan. The chosen day is one winding thread of light with its moves as lights either side. A move opens in place: its
// light spreads, the figure steps out of it, and the thread bends round it. Mint is what has been done, violet what is still
// to come, and the same thread runs on, fainter, into the next workouts. Editing keeps you on the thread and changes the
// workout itself: the lights line up on one side, and the move you hold stays put while the others slide round it.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Curve, Point } from '../t09t10core/curve';
import {
  AREAS, EXERCISE_LIST, EXERCISES, recordKg, recordSets, UPCOMING, WEEK, type Area, type Day, type HistoryRecord, type PlanItem, type Workout,
} from '../t09t10core/data';
import { useSheet } from '../t09t10core/sheet';
import { useStage } from '../t09t10core/stage';
import { itemText, kgText, plural, sessionCounts, setText, useDemo, workoutSets } from '../t09t10core/store';
import { Btn, ease, Figure, Halo, Icon, Press, RoundBtn, Thread, Txt, useBreath, useLight, useScale10, useSvgId } from './kit';
import { areaLight, dissolve, g, k, size10, sp } from './kit.tokens';
import { bar, lane, library, open, quiet, soon, sp10 } from './Plan.tokens';
import { SwapList } from './Swap';
import { Ball, Hidden, Mark, Snacks, useDoneToday, useGrow, WeekArc, whole } from './Today';

const AEllipse = Reanimated.createAnimatedComponent(Ellipse);
const APath = Reanimated.createAnimatedComponent(Path);
/** Leaves gently and settles, so the eye can follow a row past its neighbour. */
const passing = Easing.bezier(0.4, 0.08, 0.2, 1);
/** Keyboard focus on the web: moving a row in the page would otherwise drop it. */
const focused = () => (Platform.OS === 'web' && typeof document !== 'undefined' ? document.activeElement as HTMLElement | null : null);

/* ---------------- the winding thread ---------------- */

/** A snake through the points that always leaves and arrives heading straight down, so it never crosses the words beside it. */
function wind(points: readonly Point[]): { curve: Curve; shares: number[] } {
  const steps = 14;
  const samples: [number, number][] = [[points[0][0], points[0][1]]];
  const lengths = [0];
  const marks = [0];
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const bend = (y1 - y0) * lane.bend;
    d += ` C${x0.toFixed(1)} ${(y0 + bend).toFixed(1)} ${x1.toFixed(1)} ${(y1 - bend).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps; const v = 1 - u;
      const x = (v * v * v + 3 * v * v * u) * x0 + (3 * v * u * u + u * u * u) * x1;
      const y = v * v * v * y0 + 3 * v * v * u * (y0 + bend) + 3 * v * u * u * (y1 - bend) + u * u * u * y1;
      const last = samples[samples.length - 1];
      lengths.push(lengths[lengths.length - 1] + Math.hypot(x - last[0], y - last[1]));
      samples.push([x, y]);
    }
    marks.push(lengths[lengths.length - 1]);
  }
  const length = lengths[lengths.length - 1];
  const at = (share: number): [number, number] => samples[Math.min(samples.length - 1, Math.max(0, lengths.findIndex((walked) => walked >= share * length)))];
  return { curve: { d, length, at, samples }, shares: marks.map((walked) => (length ? walked / length : 0)) };
}

type LaneRow = {
  id: string;
  /** Where this row's light sits. Rows without one (a heading) only make room. */
  x?: number;
  y?: number;
  /** The thread runs down this edge beside an opened row. */
  round?: 'left' | 'right';
  /** From the middle of the light to its top edge. */
  reach?: number;
  /** The thread has crossed over before this row begins, so it stays clear of its words. */
  early?: boolean;
  node: ReactNode;
};
const LaneContext = createContext<{ lit: SharedValue<number> | null; shares: Record<string, number> }>({ lit: null, shares: {} });
/** How far a row still is from its place, and how long its way past the held move is (0 when it does not pass it). */
type Slide = { off: SharedValue<number>; way: SharedValue<number> };
type Slides = Record<string, Slide>;

/** One row of the lane. When rows change places it slides from where it was to where it belongs. */
function Slot({ id, slides, front, onHeight, children }: { id: string; slides: { current: Slides }; front: boolean; onHeight: (id: string, height: number) => void; children: ReactNode }) {
  const off = useSharedValue(0);
  const way = useSharedValue(0);
  useLayoutEffect(() => {
    const all = slides.current;
    all[id] = { off, way };
    return () => { delete all[id]; };
  }, [id, off, way, slides]);
  // Passing behind the held move it dims for a moment, so two names are never read through each other.
  const style = useAnimatedStyle(() => ({
    opacity: way.value ? 1 - lane.passDim * Math.sin(Math.PI * Math.min(1, Math.abs(off.value) / way.value)) : 1,
    transform: [{ translateY: off.value }],
  }));
  return <Reanimated.View style={[front && sp10.front, style]} onLayout={(event) => onHeight(id, event.nativeEvent.layout.height)}>{children}</Reanimated.View>;
}
type Bend = { from: SharedValue<number[]>; to: SharedValue<number[]>; at: SharedValue<number> };
/** The thread while editing. It bends from its old path to the new one as the moves on it change places. */
function BendingThread({ bend: { from, to, at }, color }: { bend: Bend; color: string }) {
  const path = useAnimatedProps(() => {
    const now = (i: number) => (from.value[i] ?? to.value[i]) + (to.value[i] - (from.value[i] ?? to.value[i])) * at.value;
    let d = `M${now(0).toFixed(1)} ${now(1).toFixed(1)}`;
    for (let i = 2; i < to.value.length; i += 2) {
      const [x0, y0, x1, y1] = [now(i - 2), now(i - 1), now(i), now(i + 1)];
      const deep = (y1 - y0) * lane.bend;
      d += ` C${x0.toFixed(1)} ${(y0 + deep).toFixed(1)} ${x1.toFixed(1)} ${(y1 - deep).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
    return { d };
  });
  return (
    <>
      <APath animatedProps={path} stroke={color} strokeOpacity={0.22} strokeWidth={lane.thread * 3.4} strokeLinecap="round" fill="none" />
      <APath animatedProps={path} stroke={color} strokeWidth={lane.thread} strokeLinecap="round" fill="none" />
    </>
  );
}

type LaneProps = {
  rows: readonly LaneRow[];
  litTo?: string;
  from: number;
  color: string;
  /** The opened row, and what is in it: a new move there is brought into view as well. */
  focus: string | null;
  inside?: string;
  onFocus: (y: number, arriving: boolean) => void;
  busy?: boolean;
  /** Keeps the opened row where it is on the screen when its place in the lane changes by this much. */
  onHold?: (by: number) => void;
};
/** Stacks the rows, measures them and draws one thread through every light. Light runs to `litTo`; the rest stays faint. */
function Lane({ rows, litTo, from, color, focus, inside, onFocus, busy = false, onHold }: LaneProps) {
  const { width, reduce } = useStage();
  // Tall rows (large text, or tools while editing) fill the gap the thread likes to sweep through. It then keeps
  // straight until the row is over and crosses in the space between.
  const crisp = useScale10().large || busy;
  const [heights, setHeights] = useState<Record<string, number>>({});
  const onHeight = useRef((id: string, height: number) => setHeights((old) => (old[id] === height ? old : { ...old, [id]: height }))).current;
  const tops: Record<string, number> = {};
  let total = 0;
  for (const row of rows) { tops[row.id] = total; total += heights[row.id] ?? lane.row; }
  const shape = `${crisp}:${total}|` + rows.map((row) => `${row.id}:${row.x}:${row.y}:${row.round}:${tops[row.id]}`).join('|');
  const { curve, shares, points } = useMemo(() => {
    // It sets off just above the first light, clear of any words over it.
    const points: Point[] = [[from, (tops[rows.find((row) => row.y !== undefined)?.id ?? ''] ?? 0) + 9 - lane.gap]];
    const index: Record<string, number> = {};
    const end = [...rows].reverse().find((row) => row.y !== undefined);
    for (const row of rows) {
      if (row.x === undefined || row.y === undefined) continue;
      const top = tops[row.id];
      const bottom = top + (heights[row.id] ?? lane.row);
      if (row.early && points.length > 1) points.push([row.x, top + soon.land]);
      else if (crisp && points.length > 1) points.push([row.x, top + row.y - (row.reach ?? lane.orb * 0.42)]);
      index[row.id] = points.length;
      points.push([row.x, top + row.y]);
      if (!row.round) {
        if (crisp && row !== end && bottom - lane.leaveCrisp > top + row.y) points.push([row.x, bottom - lane.leaveCrisp]);
        continue;
      }
      const edge = (n: number) => { const x = lane.margin + (n % 2) * lane.sway; return row.round === 'left' ? x : width - x; };
      const first = top + row.y + lane.orb * 0.8;
      const last = bottom - (crisp ? lane.leaveCrisp : lane.leave);
      const count = Math.max(1, Math.round((last - first) / lane.stride));
      for (let n = 0; n <= count; n += 1) points.push([edge(n), first + ((last - first) * n) / count]);
    }
    const wound = wind(points);
    return { points, curve: wound.curve, shares: Object.fromEntries(Object.entries(index).map(([id, at]) => [id, wound.shares[at]])) as Record<string, number> };
    // `shape` holds everything the path is made from.
  }, [shape, from, width]);

  /* Rows that change places slide there, whatever they were doing before, and the thread bends along with them. */
  const slides = useRef<Slides>({});
  const bend: Bend = { from: useSharedValue<number[]>([]), to: useSharedValue(points.flat()), at: useSharedValue(1) };
  const order = rows.map((row) => row.id).join(' ');
  const was = useRef({ order, tops, points, busy });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { order, tops, points, busy };
    if (before.points === points && before.order === order) return;
    const swapping = busy && before.busy && before.order !== order;
    const held = swapping && focus !== null && before.tops[focus] !== undefined && tops[focus] !== undefined ? tops[focus] - before.tops[focus] : 0;
    const old = before.points.flat();
    const next = points.flat();
    if (swapping && !reduce && old.length === next.length) {
      const { from: a, to: b, at } = bend;
      const now = a.value.length === old.length ? old.map((value, i) => a.value[i] + (value - a.value[i]) * at.value) : old;
      a.value = now.map((value, i) => (i % 2 ? value + held : value));
      b.value = next;
      at.value = 0;
      at.value = withTiming(1, { duration: lane.slide, easing: passing });
    } else { bend.from.value = next; bend.to.value = next; bend.at.value = 1; }
    if (!swapping) return;
    if (held) onHold?.(held);
    if (reduce) return;
    for (const [id, top] of Object.entries(tops)) {
      const slide = slides.current[id];
      const by = before.tops[id] === undefined ? 0 : before.tops[id] + held - top;
      if (!slide || !by) continue;
      slide.off.value += by;
      // Only the row that changes sides of the held move travels further than the page does.
      slide.way.value = held && Math.abs(by) > Math.abs(held) + 1 ? Math.abs(slide.off.value) : 0;
      slide.off.value = withTiming(0, { duration: lane.slide, easing: passing });
    }
  });

  const target = litTo ? shares[litTo] ?? 0 : 0;
  const lit = useSharedValue(reduce ? target : 0);
  const ready = rows.every((row) => heights[row.id] !== undefined);
  const latest = useRef({ tops, shares });
  latest.current = { tops, shares };
  const seen = useRef(focus);
  useEffect(() => {
    if (!ready) return;
    if (reduce) { lit.value = target; return; }
    // Opening a move sends the light round it again, from just above.
    if (seen.current !== focus) { seen.current = focus; if (focus) lit.value = Math.max(0, (latest.current.shares[focus] ?? 0) - 0.04); }
    lit.value = withTiming(target, { duration: 1500, easing: ease });
  }, [ready, target, focus, reduce, lit]);
  const last = useRef<string | null>(null);
  useEffect(() => {
    const arriving = focus !== null && last.current === focus;
    last.current = focus;
    if (!focus) return undefined;
    // Rows report their new size a frame later.
    const timer = setTimeout(() => onFocus(latest.current.tops[focus] ?? 0, arriving), 90);
    return () => clearTimeout(timer);
  }, [focus, inside, onFocus]);
  const value = useMemo(() => ({ lit, shares }), [lit, shares]);
  return (
    <LaneContext.Provider value={value}>
      <View style={sp10.lane}>
        <Svg width={width} height={total + lane.gap} viewBox={`0 ${-lane.gap} ${width} ${total + lane.gap}`} style={[k.absolute, k.unclipped, { top: -lane.gap }]} pointerEvents="none">
          {busy ? <BendingThread bend={bend} color={color} /> : <Thread curve={curve} lit={lit} color={color} width={lane.thread} />}
        </Svg>
        {rows.map((row) => <Slot key={row.id} id={row.id} slides={slides} front={row.id === focus} onHeight={onHeight}>{row.node}</Slot>)}
      </View>
    </LaneContext.Provider>
  );
}
type Place = { right: boolean; inset: number; x: number };
/**
 * Which side each light sits on and how far in, so the path wanders. Large text needs the width, so there it hugs the edge.
 * While editing they all keep to the left, so a move only ever travels up or down and its buttons never change sides.
 */
function usePlaces(editing = false): (index: number) => Place {
  const { width, narrow } = useStage();
  const { large } = useScale10();
  const drift = editing ? (narrow ? lane.driftEditNarrow : lane.driftEdit) : narrow ? lane.driftNarrow : lane.drift;
  return (index) => {
    const right = !editing && index % 2 === 1;
    const inset = large ? 0 : drift[index % drift.length];
    const edge = size10.gutter + inset + lane.orb / 2;
    return { right, inset, x: right ? width - edge : edge };
  };
}
/** Slides a light sideways from its last place whenever `x` changes. Its words come along, unless they have changed sides: then they stay still. */
function useDrift(x: number): { light: SharedValue<number>; words: SharedValue<number> } {
  const { reduce } = useStage();
  const was = useRef(x);
  const light = useSharedValue(0);
  const words = useSharedValue(0);
  useLayoutEffect(() => {
    const by = was.current - x;
    was.current = x;
    if (!by || reduce) return;
    for (const off of Math.abs(by) > lane.sameSide ? [light] : [light, words]) {
      off.value += by;
      off.value = withTiming(0, { duration: lane.slide, easing: passing });
    }
  }, [x, reduce, light, words]);
  return { light, words };
}
/** Runs 0 → 1 when a different move takes this place, once the sheet it came from has left. `opening` plays it at first sight too. */
function useArrival(exerciseId: string, opening: boolean): SharedValue<number> {
  const { reduce } = useStage();
  const was = useRef<string | null>(null);
  const near = useSharedValue(opening && !reduce ? 0 : 1);
  useLayoutEffect(() => {
    const first = was.current === null;
    if (was.current === exerciseId) return;
    was.current = exerciseId;
    if (reduce || (first && !opening)) return;
    near.value = 0;
    near.value = withDelay(first ? 0 : lane.arriveWait, withTiming(1, { duration: lane.arrive, easing: ease }));
  }, [exerciseId, opening, reduce, near]);
  return near;
}
/** The biggest text sets long names a size down, so a word never breaks in two. */
const useNameRole = () => (useScale10().scale > 2 ? 'strong' : 'heading');

/* ---------------- lights on the thread ---------------- */

/** A bubble of light with the move held still inside it, and one bead on its rim for every set. */
function Bubble({ exerciseId, sets, size = lane.orb, figure = lane.figure, empty, tick, dim }: { exerciseId: string; sets: number; size?: number; figure?: number; empty?: boolean; tick?: boolean; dim?: boolean }) {
  const id = useSvgId();
  const color = areaLight[EXERCISES[exerciseId].area];
  return (
    <View style={[k.center, { width: size, height: size }]}>
      <Svg width={size + 12} height={size + 12} viewBox="-52 -52 104 104" style={k.absolute}>
        <Defs><RadialGradient id={id} cx="0" cy="-6" r="50" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.haze} /><Stop offset="0.68" stopColor={g.dusk} /><Stop offset="0.92" stopColor={color} stopOpacity={dim ? 0.12 : 0.42} /><Stop offset="1" stopColor={color} stopOpacity={dim ? 0.3 : 0.75} /></RadialGradient></Defs>
        <Circle r={45} fill={g.dusk} /><Circle r={45} fill={`url(#${id})`} />
        {Array.from({ length: sets }, (_, i) => {
          const angle = ((i - (sets - 1) / 2) * 21 * Math.PI) / 180;
          return <Circle key={i} cx={Math.sin(angle) * lane.beadRing} cy={Math.cos(angle) * lane.beadRing} r={lane.bead} fill={g.white} stroke={color} strokeWidth={1.6} />;
        })}
      </Svg>
      {empty ? <View><Icon name="chevron-up" size={size10.icon} color={g.ink} /></View> : <Hidden><Figure exerciseId={exerciseId} size={figure} playing={false} turnable={false} /></Hidden>}
      {tick ? <View style={[k.absolute, { right: 0, top: 0 }]}><Ball size={26} color={g.mint}><Icon name="check" size={18} color={g.dark} /></Ball></View> : null}
    </View>
  );
}
/** The glow behind a light on the thread. It comes on when the travelling light gets there. */
function Lit({ id, size, color }: { id: string; size: number; color: string }) {
  const { lit, shares } = useContext(LaneContext);
  const share = shares[id] ?? 1;
  const glow = useAnimatedStyle(() => {
    const on = lit ? Math.min(1, Math.max(0, (lit.value - share) / 0.03 + 1)) : 0;
    return { opacity: 0.22 + 0.78 * on, transform: [{ scale: 0.6 + 0.4 * on }] };
  });
  return <Reanimated.View pointerEvents="none" style={[k.absolute, glow]}><Halo size={size} color={color} opacity={0.72} /></Reanimated.View>;
}

type MoveRowProps = { id: string; item: PlanItem; index: number; opened: boolean; editing?: boolean; tick?: boolean; label?: string; hint: string; onToggle: () => void; children: ReactNode };
/** One move on the thread: its light, its name, and what opens under it. */
function MoveRow({ id, item, index, opened, editing = false, tick, label, hint, onToggle, children }: MoveRowProps) {
  const { right, inset, x } = usePlaces(editing)(index);
  const { large } = useScale10();
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const toward = right ? { paddingRight: size10.gutter + inset } : { paddingLeft: size10.gutter + inset };
  const align = right && !large ? 'right' : 'left';
  const nameRole = useNameRole();
  const drift = useDrift(x);
  const near = useArrival(exercise.id, false);
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: drift.light.value }] }));
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: drift.words.value + (near.value - 1) * lane.arriveStep * (right ? -1 : 1) }] }));
  const burst = useAnimatedStyle(() => ({ opacity: near.value < 1 ? 1 - near.value : 0, transform: [{ scale: 0.4 + near.value * 1.1 }] }));
  return (
    <View>
      {opened ? <Spread right={right} color={color} /> : null}
      <Press onPress={onToggle} expanded={opened} label={`${index + 1}. ${exercise.name}. ${itemText(item)}${tick ? '. Done' : ''}`} hint={hint} ring={g.clear} radius={50}
        testID={`t10-move-${index}`} style={[sp10.row, large && sp10.rowTall, right && sp10.back, toward]}>
        <Reanimated.View style={[sp10.orb, light]}>
          <Lit id={id} size={lane.halo} color={color} />
          <Reanimated.View pointerEvents="none" style={[k.absolute, burst]}><Halo size={lane.halo * 1.2} color={g.white} opacity={0.9} /></Reanimated.View>
          <Bubble exerciseId={exercise.id} sets={item.sets.length} empty={opened && !editing} tick={tick && !opened} />
        </Reanimated.View>
        <Reanimated.View style={[sp10.words, words]}>
          {label ? <Txt role="label" color={color} align={align} live>{label}</Txt> : null}
          <Txt role={nameRole} align={align}>{exercise.name}</Txt>
          <Txt color={g.soft} align={align}>{whole(itemText(item))}</Txt>
        </Reanimated.View>
      </Press>
      {opened ? <View style={right ? { paddingLeft: size10.gutter, paddingRight: lane.pad } : { paddingLeft: lane.pad, paddingRight: size10.gutter }}>{children}</View> : null}
    </View>
  );
}
/** The light that opens out behind a move. */
function Spread({ right, color }: { right: boolean; color: string }) {
  const { width } = useStage();
  const wide = useLight(true, 760);
  const size = width * open.spread;
  const from = right ? width - size10.gutter - lane.orb / 2 : size10.gutter + lane.orb / 2;
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + wide.value * 0.65, transform: [{ translateX: (from - width / 2) * (1 - wide.value) }, { translateY: -size * 0.24 * (1 - wide.value) }, { scale: 0.12 + wide.value * 0.88 }] }));
  return <Reanimated.View pointerEvents="none" style={[k.absolute, { left: width / 2 - size / 2, top: lane.row + 90 - size / 2 }, style]}><Halo size={size} color={color} opacity={0.3} /></Reanimated.View>;
}

/* ---------------- an opened move ---------------- */

function SetBeads({ item, chosen, onChoose }: { item: PlanItem; chosen?: number; onChoose?: (index: number) => void }) {
  const { narrow, width, reduce } = useStage();
  const { scale } = useScale10();
  const strip = useRef<ScrollView>(null);
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const grow = Math.min(scale, 1.7);
  const least = (narrow ? open.columnNarrow : open.column) * Math.max(1, scale * 0.94);
  // A few sets spread out; many slide sideways.
  const column = Math.max(least, Math.min(least * 1.25, (width - lane.pad - size10.gutter) / item.sets.length));
  const ball = open.set * grow;
  const line = item.sets.map((_, i) => `${i ? 'L' : 'M'}${column * (i + 0.5)} ${ball / 2}`).join(' ');
  // Room for the halo of the chosen set.
  const air = ball * open.air;
  // The chosen set, or the one just added, slides into view.
  useEffect(() => {
    if (chosen !== undefined) strip.current?.scrollTo({ x: Math.max(0, column * (chosen - 1)), animated: !reduce });
  }, [chosen, column, item.sets.length, reduce]);
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} style={[sp10.setsAround, { marginTop: -air }]} contentContainerStyle={[sp10.sets, { paddingTop: air }]} accessibilityRole={onChoose ? 'tablist' : undefined}>
      <Svg width={column * item.sets.length} height={ball} style={[sp10.setThread, { top: air + sp.s4 }]} pointerEvents="none"><Path d={line} stroke={color} strokeOpacity={0.5} strokeWidth={3} strokeLinecap="round" /></Svg>
      {item.sets.map((set, i) => {
        const on = onChoose ? i === chosen : false;
        const body = (
          <>
            <View style={{ width: ball, height: ball }}>
              {on ? <View style={[k.absolute, { left: -air, top: -air }]}><Halo size={ball + air * 2} color={g.white} opacity={0.9} /></View> : null}
              <Ball size={ball} color={color} full={on || !onChoose}>
                <Txt role="label" align="center" color={on || !onChoose ? g.dark : g.ink} style={{ fontSize: 15 * grow, lineHeight: 18 * grow }}>
                  <Txt role="heading" color={on || !onChoose ? g.dark : g.ink} style={{ fontSize: 22 * grow, lineHeight: 24 * grow }}>{set.reps}</Txt>{exercise.timed ? '\nsec' : '\nreps'}
                </Txt>
              </Ball>
            </View>
            <Txt role="label" align="center" color={on || !onChoose ? g.ink : g.soft}>{kgText(exercise, set.kg)}</Txt>
          </>
        );
        const words = `Set ${i + 1}: ${setText(exercise, set)}`;
        return onChoose
          ? <Press key={i} role="tab" selected={on} label={words} ring={g.clear} radius={30} onPress={() => onChoose(i)} testID={`t10-set-${i}`} style={[sp10.set, { width: column }]}>{body}</Press>
          : <View key={i} accessible accessibilityLabel={words} style={[sp10.set, { width: column }]}>{body}</View>;
      })}
    </ScrollView>
  );
}
/** How to do a move, and every set of it. */
function Detail({ item, right, onSwap }: { item: PlanItem; right: boolean; onSwap?: () => void }) {
  const { width } = useStage();
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const size = Math.min(open.figureMost, width * open.figure);
  const near = useArrival(exercise.id, true);
  // The figure steps out of its light and up to full size.
  const out = useAnimatedStyle(() => ({ transform: [{ translateX: (right ? 1 : -1) * (1 - near.value) * size * 0.3 }, { translateY: (near.value - 1) * size * 0.4 }, { scale: 0.32 + near.value * 0.68 }] }));
  return (
    <View style={sp10.panel}>
      <View style={sp10.stage}>
        <Reanimated.View style={out}><Figure exerciseId={exercise.id} size={size} /></Reanimated.View>
        <View pointerEvents="none" style={sp10.hint}><Icon name="chevrons-left-right" size={size10.iconSmall} color={g.soft} /><Txt role="label" color={g.soft}>Drag to turn</Txt></View>
      </View>
      <Txt role="heading" color={color}>{exercise.cue}</Txt>
      <SetBeads item={item} />
      <View style={sp10.steps}>
        {exercise.steps.map((step, i) => (
          <View key={step} style={[sp10.step, { paddingLeft: i * open.indent }]}><Txt role="heading" color={color}>{i + 1}</Txt><View style={k.fill}><Txt>{step}</Txt></View></View>
        ))}
      </View>
      <View style={sp10.feel}><Icon name="heart" size={size10.icon} color={color} /><View style={k.fill}><Txt color={g.soft}>Feel it: <Txt role="strong">{exercise.feel.toLowerCase()}</Txt></Txt></View></View>
      {onSwap ? <View style={right ? k.row : [k.row, { justifyContent: 'flex-end' }]}><Btn small tone="veil" icon="repeat" label="Swap this move" style={sp10.fits} testID="t10-swap" onPress={onSwap} /></View> : null}
    </View>
  );
}
/** Opens the stand-ins for one move of a workout. Moves already in it are left out. */
function useSwapSheet(workout: Workout): (item: PlanItem) => void {
  const { openSheet } = useSheet();
  return (item) => openSheet({ title: 'Swap this move', body: <SwapSheet workout={workout} item={item} /> });
}
function SwapSheet({ workout, item }: { workout: Workout; item: PlanItem }) {
  const { act } = useDemo();
  const { closeSheet } = useSheet();
  return <SwapList exerciseId={item.exerciseId} inside={workout.items.map((one) => one.exerciseId)} onPick={(id) => { act({ type: 'swap', workoutId: workout.id, key: item.key, exerciseId: id }); closeSheet(); }} />;
}

/* ---------------- editing a move ---------------- */

function Stepper({ value, unit, less, more, onLess, onMore, lowest }: { value: string; unit: string; less: string; more: string; onLess: () => void; onMore: () => void; lowest: boolean }) {
  const { large } = useScale10();
  return (
    <View style={[sp10.stepper, large && sp10.stepperWide]}>
      <Txt role="label" color={g.soft} align="center">{unit}</Txt>
      <View style={k.between}>
        <RoundBtn icon="minus" label={less} disabled={lowest} onPress={onLess} />
        <View style={sp10.stepperValue}><Txt role="title" align="center" live label={`${value} ${unit.toLowerCase()}`}>{value}</Txt></View>
        <RoundBtn icon="plus" label={more} onPress={onMore} />
      </View>
    </View>
  );
}
/** Move it, swap it or take it out. Only the opened move has these, always in the same place. */
function Tools({ workout, item, index, onMove, onSwap }: { workout: Workout; item: PlanItem; index: number; onMove: (delta: -1 | 1) => void; onSwap: () => void }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { name } = EXERCISES[item.exerciseId];
  return (
    <View style={sp10.tools}>
      <RoundBtn icon="chevron-up" label={`Move ${name} earlier`} disabled={index === 0} onPress={() => onMove(-1)} testID="t10-earlier" />
      <RoundBtn icon="chevron-down" label={`Move ${name} later`} disabled={index === workout.items.length - 1} onPress={() => onMove(1)} testID="t10-later" />
      <Btn small tone="veil" icon={narrow ? undefined : 'repeat'} label="Swap" a11y={`Swap ${name} for another move`} style={sp10.swap} onPress={onSwap} testID="t10-swap" />
      <RoundBtn icon="trash-2" label={`Remove ${name}`} ink={g.ember} disabled={workout.items.length <= 1} onPress={() => act({ type: 'remove', workoutId: workout.id, key: item.key })} testID="t10-remove" />
    </View>
  );
}
function SetEditor({ workout, item }: { workout: Workout; item: PlanItem }) {
  const { act } = useDemo();
  const [picked, setPicked] = useState(0);
  const index = Math.min(picked, item.sets.length - 1);
  const set = item.sets[index];
  const exercise = EXERCISES[item.exerciseId];
  const edit = (field: 'reps' | 'kg', delta: number) => act({ type: 'edit-set', workoutId: workout.id, key: item.key, index, field, delta });
  const seconds = !!exercise.timed;
  const which = `set ${index + 1}`;
  return (
    <View style={sp10.panel}>
      <SetBeads item={item} chosen={index} onChoose={setPicked} />
      <View style={sp10.steppers}>
        <Stepper value={`${set.reps}`} unit={seconds ? 'Seconds' : 'Reps'} lowest={set.reps <= (seconds ? 5 : 1)} less={`Fewer ${seconds ? 'seconds' : 'reps'}, ${which}`} more={`More ${seconds ? 'seconds' : 'reps'}, ${which}`}
          onLess={() => edit('reps', seconds ? -5 : -1)} onMore={() => edit('reps', seconds ? 5 : 1)} />
        {exercise.load === 'none' ? <View style={[sp10.stepper, sp10.noWeight]}><Txt color={g.soft} align="center">Bodyweight</Txt></View>
          : <Stepper value={`${set.kg}`} unit={exercise.load === 'each' ? 'Kg each' : 'Kg'} lowest={set.kg <= 0} less={`Lighter, ${which}`} more={`Heavier, ${which}`} onLess={() => edit('kg', -1)} onMore={() => edit('kg', 1)} />}
      </View>
      <View style={sp10.setActions}>
        <Btn small tone="veil" icon="plus" label="Add a set" disabled={item.sets.length >= 6} onPress={() => { setPicked(item.sets.length); act({ type: 'add-set', workoutId: workout.id, key: item.key }); }} testID="t10-add-set" />
        <Btn small tone="clear" label={`Remove ${which}`} disabled={item.sets.length <= 1} onPress={() => act({ type: 'remove-set', workoutId: workout.id, key: item.key, index })} testID="t10-remove-set" />
      </View>
    </View>
  );
}
/** One move that says what each kind of movement is. */
const AREA_MOVE: Record<Area, string> = { Legs: 'squat', Push: 'overhead-press', Pull: 'bicep-curl', Core: 'forearm-plank' };
/** Every move Form knows, by the kind of movement. */
function Library({ workoutId }: { workoutId: string }) {
  const { state, act } = useDemo();
  const { closeSheet } = useSheet();
  const { large, scale } = useScale10();
  const nameRole = useNameRole();
  const [area, setArea] = useState<Area>('Legs');
  const inIt = new Set(state.workouts[workoutId].items.map((item) => item.exerciseId));
  const list = EXERCISE_LIST.filter((exercise) => exercise.area === area && !inIt.has(exercise.id));
  return (
    <View>
      <View style={sp10.areas} accessibilityRole="tablist">
        {AREAS.map((one) => (
          <Press key={one} role="tab" selected={one === area} label={one} onPress={() => setArea(one)} ring={g.clear} radius={36} style={[sp10.area, { flexBasis: library.areaColumn * scale }]} testID={`t10-area-${one.toLowerCase()}`}>
            <View style={sp10.areaBall}>
              {one === area ? <View style={k.absolute}><Halo size={library.areaHalo} color={areaLight[one]} opacity={0.8} /></View> : null}
              <Bubble exerciseId={AREA_MOVE[one]} sets={0} size={library.area} figure={library.areaFigure} dim={one !== area} />
            </View>
            <Txt role={one === area ? 'strong' : 'body'} color={one === area ? g.ink : g.soft}>{one}</Txt>
          </Press>
        ))}
      </View>
      <View style={sp10.list}>
        {list.map((exercise) => (
          <Press key={exercise.id} label={`Add ${exercise.name}. ${exercise.feel}`} radius={40} testID={`t10-add-${exercise.id}`} style={sp10.listRow}
            onPress={() => { act({ type: 'add', workoutId, exerciseId: exercise.id }); closeSheet(); }}>
            <View style={sp10.mini}><Bubble exerciseId={exercise.id} sets={0} size={library.ball} figure={library.figure} /></View>
            <View style={sp10.words}><Txt role={nameRole}>{exercise.name}</Txt><Txt color={g.soft}>{exercise.feel}</Txt></View>
            {large ? null : <View style={sp10.plus}><Icon name="plus" size={size10.icon} color={g.mint} /></View>}
          </Press>
        ))}
        {list.length ? null : <Txt color={g.soft}>{`Every ${area.toLowerCase()} move is already in this workout.`}</Txt>}
      </View>
    </View>
  );
}

/* ---------------- what comes after ---------------- */

type Coming = (typeof UPCOMING)[number];
function SoonRow({ coming, index, onOpen }: { coming: Coming; index: number; onOpen: () => void }) {
  const { state } = useDemo();
  const { large } = useScale10();
  const { right, inset } = usePlaces()(index);
  const grow = useGrow(1.6);
  const workout = state.workouts[coming.workoutId];
  const align = right && !large ? 'right' : 'left';
  return (
    <Press onPress={onOpen} label={`${coming.when}, ${workout.name}, ${workout.minutes} minutes, ${plural(workout.items.length, 'move')}`} hint="Opens this workout" ring={g.clear} radius={40} testID={`t10-soon-${coming.workoutId}`}
      style={[sp10.soon, large && sp10.soonTall, right && sp10.back, right ? { paddingRight: size10.gutter + inset } : { paddingLeft: size10.gutter + inset }]}>
      <View style={[sp10.soonLight, { height: soon.ball * grow }]}>
        <Lit id={coming.workoutId} size={soon.halo} color={g.violet} />
        <Ball size={soon.ball * grow} color={g.violet} full={false}><Mark size="strong" grow={grow} color={g.ink}>{coming.date}</Mark></Ball>
      </View>
      <View style={sp10.words}>
        <Txt role="label" color={g.violet} align={align}>{coming.when}</Txt>
        <Txt role="heading" align={align}>{workout.name}</Txt>
        <Txt color={g.soft} align={align}>{whole(`${workout.minutes} min · ${plural(workout.items.length, 'move')}`)}</Txt>
      </View>
    </Press>
  );
}
/** A workout further off than this week, shown in a sheet. */
function Glimpse({ workoutId }: { workoutId: string }) {
  const { state } = useDemo();
  const workout = state.workouts[workoutId];
  return (
    <View style={sp10.list}>
      <Txt color={g.soft}>{`${workout.note} ${workout.minutes} min, ${plural(workoutSets(workout), 'set')}.`}</Txt>
      {workout.items.map((item) => (
        <View key={item.key} style={sp10.listRow}>
          <View style={sp10.mini}><Bubble exerciseId={item.exerciseId} sets={item.sets.length} size={library.ball} figure={library.figure} /></View>
          <View style={sp10.words}><Txt role="heading">{EXERCISES[item.exerciseId].name}</Txt><Txt color={g.soft}>{whole(itemText(item))}</Txt></View>
        </View>
      ))}
    </View>
  );
}
/** The thread keeps to one side here, so the words have the other to themselves. */
function SoonHead({ right }: { right: boolean }) {
  return <View style={[sp10.soonHead, right ? { paddingLeft: size10.gutter + lane.orb + 16 } : { alignItems: 'flex-start' }]}><Txt role="title" heading>Coming up</Txt></View>;
}
function useSoon(day: Day, onDay: () => void, offset: number): LaneRow[] {
  const { state, act } = useDemo();
  const { openSheet } = useSheet();
  const { large } = useScale10();
  const place = usePlaces();
  const ball = soon.ball * useGrow(1.6);
  const list = UPCOMING.filter((coming) => state.workouts[coming.workoutId].dayId > day.id);
  const show = (coming: Coming) => {
    const day = WEEK.find((one) => one.workoutId === coming.workoutId);
    if (day) { act({ type: 'day', id: day.id }); onDay(); } else openSheet({ title: `${coming.when}, October ${coming.date}`, body: <Glimpse workoutId={coming.workoutId} /> });
  };
  if (!list.length) return [];
  return [
    { id: 'soon-head', ...(offset ? { x: place(offset - 1).x, y: soon.leave } : {}), node: <SoonHead right={offset === 0 || offset % 2 === 1} /> },
    ...list.map((coming, i): LaneRow => ({ id: coming.workoutId, x: place(offset + i).x, y: large ? soon.pad + ball / 2 : soon.row / 2, reach: ball / 2, early: i === 0, node: <SoonRow coming={coming} index={offset + i} onOpen={() => show(coming)} /> })),
  ];
}

/* ---------------- the kinds of day ---------------- */

type ScrollTo = (y: number, animated?: boolean) => void;
type DayProps = { day: Day; scrollTo: ScrollTo };
type EditProps = { editing: boolean; onEditing: (on: boolean) => void; /** Keeps the screen still under the finger while rows change places. */ onHold: (by: number) => void; onRelease: () => void };

function PlannedDay({ day, workout, scrollTo, editing, onEditing, onHold, onRelease }: DayProps & EditProps & { workout: Workout }) {
  const { state, act } = useDemo();
  const { openSheet } = useSheet();
  const { narrow, compact } = useStage();
  const { large } = useScale10();
  const place = usePlaces(editing);
  const swap = useSwapSheet(workout);
  const [opened, setOpened] = useState<string | null>(null);
  const [headHeight, setHeadHeight] = useState(0);
  // Room above an opened move: the one before it while editing, or the note that says what was swapped in.
  const above = compact ? 0 : lane.row;
  const latest = useRef({ head: 0, above: 0, editing });
  latest.current = { head: headHeight, above, editing };
  const underWay = state.session?.workoutId === workout.id ? state.session : null;
  const today = day.kind === 'today';
  const counts = underWay ? sessionCounts(underWay) : null;
  const toLane = useRef((y: number, arriving: boolean) => { const now = latest.current; scrollTo(Math.max(0, now.head + y - (now.editing ? now.above : arriving ? lane.noteRoom : 0))); });
  const soonRows = useSoon(day, () => scrollTo(0), workout.items.length);
  const toggle = (key: string) => { onRelease(); setOpened(key === opened ? null : key); };
  const pressed = useRef<HTMLElement | null>(null);
  const move = (key: string, delta: -1 | 1) => { pressed.current = focused(); act({ type: 'move', workoutId: workout.id, key, delta }); };
  const order = workout.items.map((item) => item.key).join(' ');
  useLayoutEffect(() => {
    // The other arrow takes the focus when this one has reached the end of its way.
    const button = pressed.current;
    pressed.current = null;
    for (const one of button ? [button, button.previousElementSibling, button.nextElementSibling] : []) {
      (one as HTMLElement | null)?.focus({ preventScroll: true });
      if (one && focused() === one) return;
    }
  }, [order]);
  const rows: LaneRow[] = workout.items.map((item, i): LaneRow => {
    const { x, right } = place(i);
    const on = opened === item.key;
    return {
      id: item.key, x, y: lane.top, round: on ? (right ? 'right' : 'left') : undefined,
      node: (
        <MoveRow id={item.key} item={item} index={i} opened={on} editing={editing} onToggle={() => toggle(item.key)} hint={editing ? 'Opens it to change, move, swap or remove' : 'Opens how to do it and every set'}
          label={editing && on ? `Move ${i + 1} of ${workout.items.length}` : undefined}>
          {editing ? <><Tools workout={workout} item={item} index={i} onMove={(delta) => move(item.key, delta)} onSwap={() => swap(item)} /><SetEditor workout={workout} item={item} /></>
            : <Detail item={item} right={right} onSwap={underWay ? undefined : () => swap(item)} />}
        </MoveRow>
      ),
    };
  });
  const last = workout.items.length;
  if (editing) {
    rows.unshift({ id: 'hint', node: <View style={sp10.editHint}><Txt color={g.soft}>Tap a move to change its sets, swap it or move it.</Txt></View> });
    rows.push({ id: 'add', x: place(last).x, y: lane.top, node: <AddRow index={last} onPress={() => openSheet({ title: 'Add a move', body: <Library workoutId={workout.id} /> })} /> });
    rows.push({ id: 'end', node: <View style={[k.gutter, k.center]}><Btn small tone="veil" icon="check" label="Done" onPress={() => onEditing(false)} testID="t10-done-end" /></View> });
  } else rows.push(...soonRows);
  const current = underWay ? underWay.items[underWay.ex].key : undefined;
  const litTo = current && workout.items.some((item) => item.key === current) ? current : editing ? 'add' : workout.items[last - 1]?.key;
  return (
    <View>
      <View onLayout={(event) => setHeadHeight(event.nativeEvent.layout.height)}>
        {editing ? null : (
          <View style={sp10.head}>
            <Txt role="label" color={today ? g.mint : g.violet}>{today ? (large ? 'Today' : `Today, ${day.long}`) : day.long}</Txt>
            <Txt role={narrow ? 'title' : 'hero'} heading>{workout.name}</Txt>
            <Txt color={g.soft}>{whole(counts ? `${counts.done} of ${counts.total} sets done` : `${workout.minutes} min · ${plural(workout.items.length, 'move')} · ${plural(workoutSets(workout), 'set')}`)}</Txt>
            <View style={sp10.actions}>
              {underWay ? <Btn small icon="play" label="Keep going" onPress={() => act({ type: 'tab', to: 'workout' })} />
                : <Btn small tone={today ? 'mint' : 'veil'} icon={today ? 'play' : undefined} label={today ? 'Start' : 'Do it today'} a11y={today ? `Start ${workout.name}. You will see what is in it first.` : `Do ${workout.name} today. You will see what is in it first.`} onPress={() => act({ type: 'choose', workoutId: workout.id })} testID="t10-plan-start" />}
              {underWay ? null : <Btn small tone={today ? 'veil' : 'clear'} icon="pencil" label={narrow ? 'Edit' : 'Edit workout'} a11y="Edit workout" onPress={() => { setOpened(null); onEditing(true); }} testID="t10-edit" />}
            </View>
          </View>
        )}
      </View>
      <Lane rows={rows} litTo={litTo} from={editing ? -lane.gap : size10.gutter + lane.orb / 2} color={underWay ? g.mint : g.violet} focus={opened} inside={workout.items.find((item) => item.key === opened)?.exerciseId}
        onFocus={toLane.current} busy={editing} onHold={onHold} />
    </View>
  );
}
function AddRow({ index, onPress }: { index: number; onPress: () => void }) {
  const { inset } = usePlaces(true)(index);
  const { large } = useScale10();
  return (
    <Press onPress={onPress} label="Add a move" hint="Opens every move Form knows" ring={g.clear} radius={50} testID="t10-add-move" style={[sp10.row, large && sp10.rowTall, { paddingLeft: size10.gutter + inset }]}>
      <View style={sp10.orb}><Lit id="add" size={lane.halo} color={g.mint} /><Ball size={soon.add} color={g.mint}><Icon name="plus" size={size10.icon + 4} color={g.dark} /></Ball></View>
      <View style={sp10.words}><Txt role="heading" color={g.mint}>Add a move</Txt></View>
    </Press>
  );
}
/** A finished day. Its moves open in place, just as they do on a day still to come, and show what was really done. */
function DoneDay({ day, record, scrollTo }: DayProps & { record: HistoryRecord }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const place = usePlaces();
  const [opened, setOpened] = useState<string | null>(null);
  const [headHeight, setHeadHeight] = useState(0);
  const head = useRef(0);
  head.current = headHeight;
  const toLane = useRef((y: number) => scrollTo(head.current + y));
  const kg = recordKg(record);
  const soonRows = useSoon(day, () => scrollTo(0), record.items.length);
  const rows: LaneRow[] = record.items.map((entry, i): LaneRow => {
    const item: PlanItem = { key: `done-${i}`, ...entry };
    const { x, right } = place(i);
    const on = opened === item.key;
    return {
      id: item.key, x, y: lane.top, round: on ? (right ? 'right' : 'left') : undefined,
      node: <MoveRow id={item.key} item={item} index={i} tick opened={on} hint="Opens how to do it and every set you did" onToggle={() => setOpened(on ? null : item.key)}><Detail item={item} right={right} /></MoveRow>,
    };
  });
  return (
    <View>
      <View onLayout={(event) => setHeadHeight(event.nativeEvent.layout.height)} style={sp10.head}>
        <View style={sp10.doneRow}><Icon name="check" size={size10.iconSmall} color={g.mint} /><Txt role="label" color={g.mint}>{`Done, ${day.long}`}</Txt></View>
        <Txt role={narrow ? 'title' : 'hero'} heading>{record.title}</Txt>
        <Txt color={g.soft}>{whole(`${record.minutes} min · ${plural(recordSets(record), 'set')}${kg ? ` · ${kg.toLocaleString('en-US')} kg lifted` : ' · bodyweight'}`)}</Txt>
        <View style={sp10.actions}><Btn small tone="veil" iconEnd="arrow-right" label="See it in your history" style={sp10.fits} onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} testID="t10-record" /></View>
      </View>
      <Lane rows={[...rows, ...soonRows]} litTo={rows[rows.length - 1]?.id} from={size10.gutter + lane.orb / 2} color={g.mint} focus={opened} onFocus={toLane.current} />
    </View>
  );
}
/** A rest day: the moon over still water. */
function RestDay({ day, scrollTo }: DayProps) {
  const { width } = useStage();
  const soonRows = useSoon(day, () => scrollTo(0), 0);
  return (
    <View>
      <View style={sp10.head}>
        <Txt role="label" color={g.violet}>{day.long}</Txt>
        <Txt role="hero" heading>A day to rest</Txt>
        <Txt color={g.soft}>This is when your body turns the work into strength. Sleep well, drink some water, maybe take a slow walk.</Txt>
      </View>
      <StillWater width={width} />
      <Snacks title="Something short?" />
      <Lane rows={soonRows} from={-lane.gap} color={g.violet} litTo={soonRows[1]?.id} focus={null} onFocus={scrollTo} />
    </View>
  );
}
function StillWater({ width }: { width: number }) {
  const breath = useBreath(true, 7000);
  const glow = useAnimatedStyle(() => ({ opacity: 0.7 + breath.value * 0.3, transform: [{ scale: 0.94 + breath.value * 0.08 }] }));
  const cx = width / 2;
  const id = useSvgId();
  return (
    <Hidden>
      <View style={sp10.quiet}>
        <Reanimated.View style={[k.absolute, { top: quiet.moon + 18 - quiet.halo / 2, left: cx - quiet.halo / 2 }, glow]}><Halo size={quiet.halo} color={g.violet} opacity={0.6} /></Reanimated.View>
        <Svg width={width} height={quiet.height} style={k.absolute}>
          <Defs><RadialGradient id={id} cx={cx - 14} cy={quiet.moon} r={quiet.moon * 1.2} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.white} /><Stop offset="0.7" stopColor="#DAD5FF" /><Stop offset="1" stopColor={g.violet} /></RadialGradient></Defs>
          {quiet.stars.map(([x, y, r]) => <Circle key={x} cx={x * width} cy={y * quiet.height} r={r} fill={g.white} opacity={0.8} />)}
          <Circle cx={cx} cy={quiet.moon + 18} r={quiet.moon * 0.86} fill={`url(#${id})`} />
          {[0, 1, 2, 3].map((i) => <Ripple key={i} index={i} cx={cx} breath={breath} />)}
        </Svg>
      </View>
    </Hidden>
  );
}
function Ripple({ index, cx, breath }: { index: number; cx: number; breath: SharedValue<number> }) {
  const wide = [38, 66, 92, 124][index];
  const props = useAnimatedProps(() => ({ rx: wide * (0.9 + breath.value * (0.1 + index * 0.05)), opacity: (0.72 - index * 0.15) * (0.75 + breath.value * 0.25) }));
  return <AEllipse cx={cx} cy={quiet.water + index * 17} ry={3.4 - index * 0.3} fill={g.violet} animatedProps={props} />;
}

/* ---------------- the screen ---------------- */

/**
 * Keeps the opened move, and the finger on its button, where they are while rows change places: the page scrolls by as much
 * as the move travelled. At the very top or bottom, where it cannot scroll, spare room is lent and taken back later.
 */
function useHold(scroller: { current: ScrollView | null }) {
  const [spare, setSpare] = useState({ above: 0, below: 0 });
  const now = useRef(spare);
  const sizes = useRef({ y: 0, view: 0, content: 0 }).current;
  const goal = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (goal.current === null) return;
    scroller.current?.scrollTo({ y: goal.current, animated: false });
    goal.current = null;
  }, [spare, scroller]);
  const [hold] = useState(() => {
    const lend = (above: number, below: number, y: number) => {
      sizes.content += above - now.current.above + below - now.current.below;
      sizes.y = y;
      goal.current = y;
      now.current = { above, below };
      setSpare(now.current);
    };
    return {
      onHold: (by: number) => {
        const { above, below } = now.current;
        const most = sizes.content - sizes.view;
        const y = sizes.y + by;
        const over = y < 0 ? -y : -Math.min(above, y);
        const under = y > most ? y - most : -Math.min(below, most - y);
        lend(above + over, below + under, y + over);
      },
      onRelease: () => { if (now.current.above || now.current.below) lend(0, 0, Math.max(0, sizes.y - now.current.above)); },
    };
  });
  return { spare, sizes, ...hold };
}
export function PlanScreen() {
  const { state, act } = useDemo();
  const { top, bottom, narrow, reduce } = useStage();
  const { large } = useScale10();
  const [editing, setEditing] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const [above, setAbove] = useState(0);
  const base = useRef(0);
  const day = WEEK.find((one) => one.id === state.dayId) ?? WEEK[2];
  const finished = useDoneToday();
  const record = day.kind === 'done' ? state.history.find((one) => one.id === day.recordId) : day.kind === 'today' ? finished : undefined;
  const workout = day.workoutId ? state.workouts[day.workoutId] : undefined;
  // Lane positions are counted from the end of the week; 0 always means the very top.
  const scrollTo = useRef((y: number, animated = true) => scroller.current?.scrollTo({ y: y === 0 ? 0 : base.current + y + 12, animated: animated && !reduce }));
  const pick = (id: string) => { setEditing(false); act({ type: 'day', id }); };
  const showEditing = editing && !!workout && !record;
  base.current = showEditing ? 0 : above;
  const { spare, sizes, onHold, onRelease } = useHold(scroller);
  const change = (on: boolean) => { onRelease(); setEditing(on); scrollTo.current(0, false); };
  return (
    <View style={k.fill}>
      {showEditing ? (
        <View style={[sp10.bar, { marginTop: top }]}>
          <View style={k.fill}><Txt role={narrow ? 'heading' : 'title'} heading live>Edit workout</Txt>{large ? null : <Txt role="label" color={g.soft}>{workout.name}</Txt>}</View>
          <Btn small icon="check" label="Done" onPress={() => change(false)} testID="t10-done" />
        </View>
      ) : null}
      <ScrollView ref={scroller} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={(event) => { sizes.y = event.nativeEvent.contentOffset.y; }}
        onLayout={(event) => { sizes.view = event.nativeEvent.layout.height; }} onContentSizeChange={(_, height) => { sizes.content = height; }} style={[k.fill, sp10.steady, showEditing && dissolve(bar.fade, 0)]}
        contentContainerStyle={{ paddingTop: (showEditing ? bar.fade : top) + spare.above, paddingBottom: size10.dock + bottom + size10.dockGap + 32 + spare.below }}>
        {showEditing ? null : (
          <View onLayout={(event) => setAbove(event.nativeEvent.layout.height)}>
            <View style={sp10.top}><Txt role="title" heading>Plan</Txt><Txt role="label" color={g.soft}>October 5 to 11</Txt></View>
            <WeekArc compact chosen={day.id} onPick={pick} />
          </View>
        )}
        {record ? <DoneDay key={day.id} day={day} record={record} scrollTo={scrollTo.current} />
          : workout ? <PlannedDay key={day.id} day={day} workout={workout} scrollTo={scrollTo.current} editing={showEditing} onEditing={change} onHold={onHold} onRelease={onRelease} />
            : <RestDay key={day.id} day={day} scrollTo={scrollTo.current} />}
      </ScrollView>
    </View>
  );
}
