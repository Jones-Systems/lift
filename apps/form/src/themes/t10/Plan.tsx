// T10 Plan. The chosen day is one winding thread of light with its moves as lights either side. A move opens in place: its
// light spreads, the figure steps out of it, and the thread bends round it. The same thread runs on, fainter, into the
// next nights. Editing keeps you on the thread and changes the workout itself.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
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
import { Ball, Mark, Snacks, useDoneToday, useGrow, WeekArc, whole } from './Today';

const AEllipse = Reanimated.createAnimatedComponent(Ellipse);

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
    const bend = (y1 - y0) * 0.52;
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
  node: ReactNode;
};
const LaneContext = createContext<{ lit: SharedValue<number> | null; shares: Record<string, number> }>({ lit: null, shares: {} });

/** Stacks the rows, measures them and draws one thread through every light. Light runs to `litTo`; the rest stays faint. */
function Lane({ rows, litTo, from, focus, onFocus, busy = false }: { rows: readonly LaneRow[]; litTo?: string; from: number; focus: string | null; onFocus: (y: number) => void; busy?: boolean }) {
  const { width, reduce } = useStage();
  // Tall rows (large text, or buttons while editing) fill the gap the thread likes to sweep through. It then keeps
  // straight until the row is over and crosses in the space between.
  const crisp = useScale10().large || busy;
  const [heights, setHeights] = useState<Record<string, number>>({});
  const tops: Record<string, number> = {};
  let total = 0;
  for (const row of rows) { tops[row.id] = total; total += heights[row.id] ?? lane.row; }
  const shape = `${crisp}:${total}|` + rows.map((row) => `${row.id}:${row.x}:${row.y}:${row.round}:${tops[row.id]}`).join('|');
  const { curve, shares } = useMemo(() => {
    const points: Point[] = [[from, 9 - lane.gap]];
    const index: Record<string, number> = {};
    for (const row of rows) {
      if (row.x === undefined || row.y === undefined) continue;
      const top = tops[row.id];
      const bottom = top + (heights[row.id] ?? lane.row);
      if (crisp && points.length > 1) points.push([row.x, top + row.y - (row.reach ?? lane.orb * 0.42)]);
      index[row.id] = points.length;
      points.push([row.x, top + row.y]);
      if (!row.round) {
        if (crisp && bottom - lane.leaveCrisp > top + row.y) points.push([row.x, bottom - lane.leaveCrisp]);
        continue;
      }
      const edge = (n: number) => { const x = lane.margin + (n % 2) * lane.sway; return row.round === 'left' ? x : width - x; };
      const first = top + row.y + lane.orb * 0.8;
      const last = bottom - (crisp ? lane.leaveCrisp : lane.leave);
      const count = Math.max(1, Math.round((last - first) / lane.stride));
      for (let n = 0; n <= count; n += 1) points.push([edge(n), first + ((last - first) * n) / count]);
    }
    const wound = wind(points);
    return { curve: wound.curve, shares: Object.fromEntries(Object.entries(index).map(([id, at]) => [id, wound.shares[at]])) as Record<string, number> };
    // `shape` holds everything the path is made from.
  }, [shape, from, width]);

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
  useEffect(() => {
    if (!focus) return undefined;
    // Rows report their new size a frame later.
    const timer = setTimeout(() => onFocus(latest.current.tops[focus] ?? 0), 90);
    return () => clearTimeout(timer);
  }, [focus, onFocus]);
  const value = useMemo(() => ({ lit, shares }), [lit, shares]);
  return (
    <LaneContext.Provider value={value}>
      <View style={sp10.lane}>
        <Svg width={width} height={total + lane.gap} viewBox={`0 ${-lane.gap} ${width} ${total + lane.gap}`} style={[k.absolute, { top: -lane.gap }]} pointerEvents="none">
          <Thread curve={curve} lit={lit} width={lane.thread} />
        </Svg>
        {rows.map((row) => (
          <View key={row.id} onLayout={(event) => { const { height } = event.nativeEvent.layout; setHeights((old) => (old[row.id] === height ? old : { ...old, [row.id]: height })); }}>{row.node}</View>
        ))}
      </View>
    </LaneContext.Provider>
  );
}
type Place = { right: boolean; inset: number; x: number };
/** Which side each light sits on and how far in, so the path wanders. Large text needs the width, so there it hugs the edge. */
function usePlaces(): (index: number) => Place {
  const { width, narrow } = useStage();
  const { large } = useScale10();
  const drift = narrow ? lane.driftNarrow : lane.drift;
  return (index) => {
    const right = index % 2 === 1;
    const inset = large ? 0 : drift[index % drift.length];
    const edge = size10.gutter + inset + lane.orb / 2;
    return { right, inset, x: right ? width - edge : edge };
  };
}
/** The biggest text sets long names a size down, so a word never breaks in two. */
const useNameRole = () => (useScale10().scale > 2 ? 'strong' : 'heading');

/* ---------------- lights on the thread ---------------- */

const Hidden = ({ children }: { children: ReactNode }) => <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>;

/** A bubble of light with the move held still inside it, and one bead on its rim for every set. */
function Bubble({ exerciseId, sets, size = lane.orb, figure = lane.figure, empty, tick }: { exerciseId: string; sets: number; size?: number; figure?: number; empty?: boolean; tick?: boolean }) {
  const id = useSvgId();
  const color = areaLight[EXERCISES[exerciseId].area];
  return (
    <View style={[k.center, { width: size, height: size }]}>
      <Svg width={size + 12} height={size + 12} viewBox="-52 -52 104 104" style={k.absolute}>
        <Defs><RadialGradient id={id} cx="0" cy="-6" r="50" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={g.haze} /><Stop offset="0.68" stopColor={g.dusk} /><Stop offset="0.92" stopColor={color} stopOpacity={0.42} /><Stop offset="1" stopColor={color} stopOpacity={0.75} /></RadialGradient></Defs>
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

function MoveRow({ workout, item, index, opened, editing, locked, onToggle }: { workout: Workout; item: PlanItem; index: number; opened: boolean; editing: boolean; locked: boolean; onToggle: () => void }) {
  const { act } = useDemo();
  const { right, inset } = usePlaces()(index);
  const { large } = useScale10();
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const toward = right ? { paddingRight: size10.gutter + inset } : { paddingLeft: size10.gutter + inset };
  const align = right && !large ? 'right' : 'left';
  const nameRole = useNameRole();
  return (
    <View>
      {opened ? <Spread right={right} color={color} /> : null}
      <Press onPress={onToggle} expanded={opened} label={`${index + 1}. ${exercise.name}. ${itemText(item)}`} hint={editing ? 'Opens its sets to change' : 'Opens how to do it and every set'} ring={g.clear} radius={50}
        testID={`t10-move-${index}`} style={[sp10.row, large && sp10.rowTall, right && sp10.back, toward]}>
        <View style={sp10.orb}>
          <Lit id={item.key} size={lane.halo} color={color} />
          <Bubble exerciseId={exercise.id} sets={item.sets.length} empty={opened && !editing} />
        </View>
        <View style={sp10.words}>
          <Txt role={nameRole} align={align}>{exercise.name}</Txt>
          <Txt color={g.soft} align={align}>{whole(itemText(item))}</Txt>
        </View>
      </Press>
      {editing ? (
        <View style={[sp10.tools, right ? { paddingLeft: size10.gutter, justifyContent: 'flex-start' } : { justifyContent: 'flex-end' }]}>
          <RoundBtn icon="chevron-up" label={`Move ${exercise.name} earlier`} disabled={index === 0} onPress={() => act({ type: 'move', workoutId: workout.id, key: item.key, delta: -1 })} />
          <RoundBtn icon="chevron-down" label={`Move ${exercise.name} later`} disabled={index === workout.items.length - 1} onPress={() => act({ type: 'move', workoutId: workout.id, key: item.key, delta: 1 })} testID={`t10-later-${index}`} />
          <RoundBtn icon="trash-2" label={`Remove ${exercise.name}`} ink={g.ember} disabled={workout.items.length <= 1} onPress={() => act({ type: 'remove', workoutId: workout.id, key: item.key })} testID={`t10-remove-${index}`} />
        </View>
      ) : null}
      {opened ? <View style={right ? { paddingLeft: size10.gutter, paddingRight: lane.pad } : { paddingLeft: lane.pad, paddingRight: size10.gutter }}>
        {editing ? <SetEditor workout={workout} item={item} right={right} /> : <Detail workout={workout} item={item} right={right} locked={locked} />}
      </View> : null}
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
function Detail({ workout, item, right, locked }: { workout: Workout; item: PlanItem; right: boolean; locked: boolean }) {
  const { openSheet } = useSheet();
  const { width } = useStage();
  const exercise = EXERCISES[item.exerciseId];
  const color = areaLight[exercise.area];
  const size = Math.min(open.figureMost, width * open.figure);
  const near = useLight(true, 620);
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
      {locked ? null : (
        <View style={right ? k.row : [k.row, { justifyContent: 'flex-end' }]}>
          <Btn small tone="veil" icon="repeat" label="Swap this move" style={sp10.fits} testID="t10-swap" onPress={() => openSheet({ title: 'Swap this move', body: <SwapSheet workoutId={workout.id} itemKey={item.key} exerciseId={exercise.id} /> })} />
        </View>
      )}
    </View>
  );
}
function SwapSheet({ workoutId, itemKey, exerciseId }: { workoutId: string; itemKey: string; exerciseId: string }) {
  const { act } = useDemo();
  const { closeSheet } = useSheet();
  return <SwapList exerciseId={exerciseId} onPick={(id) => { act({ type: 'swap', workoutId, key: itemKey, exerciseId: id }); closeSheet(); }} />;
}

/* ---------------- editing a move ---------------- */

function Stepper({ value, unit, less, more, onLess, onMore, lowest }: { value: string; unit: string; less: string; more: string; onLess: () => void; onMore: () => void; lowest: boolean }) {
  const { large } = useScale10();
  return (
    <View style={[sp10.stepper, large && sp10.stepperWide]}>
      <RoundBtn icon="minus" label={less} disabled={lowest} onPress={onLess} />
      <View style={sp10.stepperValue}><Txt role="title" align="center" live label={`${value} ${unit}`}>{value}</Txt><Txt role="label" color={g.soft} align="center">{unit}</Txt></View>
      <RoundBtn icon="plus" label={more} onPress={onMore} />
    </View>
  );
}
function SetEditor({ workout, item, right }: { workout: Workout; item: PlanItem; right: boolean }) {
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
        <Stepper value={`${set.reps}`} unit={seconds ? 'seconds' : 'reps'} lowest={set.reps <= (seconds ? 5 : 1)} less={`Fewer ${seconds ? 'seconds' : 'reps'}, ${which}`} more={`More ${seconds ? 'seconds' : 'reps'}, ${which}`}
          onLess={() => edit('reps', seconds ? -5 : -1)} onMore={() => edit('reps', seconds ? 5 : 1)} />
        {exercise.load === 'none' ? <View style={[sp10.stepper, k.center]}><Txt color={g.soft} align="center">Bodyweight</Txt></View>
          : <Stepper value={`${set.kg}`} unit="kg" lowest={set.kg <= 0} less={`Lighter, ${which}`} more={`Heavier, ${which}`} onLess={() => edit('kg', -1)} onMore={() => edit('kg', 1)} />}
      </View>
      <View style={[sp10.setActions, right ? null : { justifyContent: 'flex-end' }]}>
        <Btn small tone="veil" icon="plus" label="Add a set" disabled={item.sets.length >= 6} onPress={() => { setPicked(item.sets.length); act({ type: 'add-set', workoutId: workout.id, key: item.key }); }} testID="t10-add-set" />
        <Btn small tone="clear" label={`Remove ${which}`} disabled={item.sets.length <= 1} onPress={() => act({ type: 'remove-set', workoutId: workout.id, key: item.key, index })} testID="t10-remove-set" />
      </View>
    </View>
  );
}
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
              <Ball size={one === area ? library.area : library.area * 0.6} color={areaLight[one]} />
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

/* ---------------- the next nights ---------------- */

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
function useSoon(skip: string | undefined, onDay: () => void, offset: number): LaneRow[] {
  const { act } = useDemo();
  const { openSheet } = useSheet();
  const { large } = useScale10();
  const place = usePlaces();
  const ball = soon.ball * useGrow(1.6);
  const list = UPCOMING.filter((coming) => coming.workoutId !== skip);
  const show = (coming: Coming) => {
    const day = WEEK.find((one) => one.workoutId === coming.workoutId);
    if (day) { act({ type: 'day', id: day.id }); onDay(); } else openSheet({ title: `${coming.when}, October ${coming.date}`, body: <Glimpse workoutId={coming.workoutId} /> });
  };
  return [
    { id: 'soon-head', ...(offset ? { x: place(offset - 1).x, y: soon.head / 2 } : {}), node: <SoonHead right={offset === 0 || offset % 2 === 1} /> },
    ...list.map((coming, i): LaneRow => ({ id: coming.workoutId, x: place(offset + i).x, y: large ? soon.pad + ball / 2 : soon.row / 2, reach: ball / 2, node: <SoonRow coming={coming} index={offset + i} onOpen={() => show(coming)} /> })),
  ];
}

/* ---------------- the kinds of day ---------------- */

type DayProps = { day: Day; scrollTo: (y: number, animated?: boolean) => void; onEditing: (on: boolean) => void; editing: boolean };

function PlannedDay({ day, workout, scrollTo, editing, onEditing }: DayProps & { workout: Workout }) {
  const { state, act } = useDemo();
  const { openSheet } = useSheet();
  const { narrow } = useStage();
  const { large } = useScale10();
  const place = usePlaces();
  const [opened, setOpened] = useState<string | null>(null);
  const [headHeight, setHeadHeight] = useState(0);
  const head = useRef(0);
  head.current = headHeight;
  const underWay = state.session?.workoutId === workout.id ? state.session : null;
  const today = day.kind === 'today';
  const counts = underWay ? sessionCounts(underWay) : null;
  const toLane = useRef((y: number) => scrollTo(head.current + y));
  const soonRows = useSoon(workout.id, () => scrollTo(0), workout.items.length);
  const toggle = (key: string) => setOpened(key === opened ? null : key);
  const finish = () => { setOpened(null); onEditing(false); scrollTo(0); };
  const rows: LaneRow[] = workout.items.map((item, i): LaneRow => ({
    id: item.key, x: place(i).x, y: lane.top, round: opened === item.key ? (i % 2 ? 'right' : 'left') : undefined,
    node: <MoveRow workout={workout} item={item} index={i} opened={opened === item.key} editing={editing} locked={!!underWay} onToggle={() => toggle(item.key)} />,
  }));
  const last = workout.items.length;
  if (editing) {
    rows.push({ id: 'add', x: place(last).x, y: lane.top, node: <AddRow index={last} onPress={() => openSheet({ title: 'Add a move', body: <Library workoutId={workout.id} /> })} /> });
  } else rows.push(...soonRows);
  const current = underWay ? underWay.items[underWay.ex].key : undefined;
  const litTo = current && workout.items.some((item) => item.key === current) ? current : editing ? 'add' : workout.items[last - 1]?.key;
  return (
    <View>
      <View onLayout={(event) => setHeadHeight(event.nativeEvent.layout.height)}>
        {editing ? (
          <View style={sp10.head}><Txt color={g.soft}>Tap a move to change its sets.</Txt></View>
        ) : (
          <View style={sp10.head}>
            <Txt role="label" color={today ? g.mint : g.violet}>{today ? (large ? 'Today' : `Today, ${day.long}`) : day.long}</Txt>
            <Txt role={narrow ? 'title' : 'hero'} heading>{workout.name}</Txt>
            <Txt color={g.soft}>{whole(counts ? `${counts.done} of ${counts.total} sets done` : `${workout.minutes} min · ${plural(workout.items.length, 'move')} · ${plural(workoutSets(workout), 'set')}`)}</Txt>
            <View style={sp10.actions}>
              {underWay ? <Btn small icon="play" label="Keep going" onPress={() => act({ type: 'tab', to: 'workout' })} />
                : <Btn small tone={today ? 'mint' : 'veil'} icon={today ? 'play' : undefined} label={today ? 'Start' : 'Do it today'} a11y={today ? `Start ${workout.name}. You will see what is in it first.` : `Do ${workout.name} today. You will see what is in it first.`} onPress={() => act({ type: 'choose', workoutId: workout.id })} testID="t10-plan-start" />}
              {underWay ? null : <Btn small tone={today ? 'veil' : 'clear'} icon="pencil" label={narrow ? 'Edit' : 'Edit workout'} a11y="Edit workout" onPress={() => { setOpened(null); onEditing(true); scrollTo(0, false); }} testID="t10-edit" />}
            </View>
          </View>
        )}
      </View>
      <Lane rows={rows} litTo={litTo} from={editing ? -lane.gap : size10.gutter + lane.orb / 2} focus={opened} onFocus={toLane.current} busy={editing} />
      {editing ? <View style={[sp10.head, k.center]}><Btn icon="check" label="Done" onPress={finish} /></View> : null}
    </View>
  );
}
function AddRow({ index, onPress }: { index: number; onPress: () => void }) {
  const { right, inset } = usePlaces()(index);
  const { large } = useScale10();
  const align = right && !large ? 'right' : 'left';
  return (
    <Press onPress={onPress} label="Add a move" hint="Opens every move Form knows" ring={g.clear} radius={50} testID="t10-add-move" style={[sp10.row, large && sp10.rowTall, right && sp10.back, right ? { paddingRight: size10.gutter + inset } : { paddingLeft: size10.gutter + inset }]}>
      <View style={sp10.orb}><Lit id="add" size={lane.halo} color={g.mint} /><Ball size={soon.add} color={g.mint}><Icon name="plus" size={size10.icon + 4} color={g.dark} /></Ball></View>
      <View style={sp10.words}><Txt role="heading" color={g.mint} align={align}>Add a move</Txt></View>
    </Press>
  );
}
function DoneDay({ day, record, scrollTo }: { day: Day; record: HistoryRecord; scrollTo: DayProps['scrollTo'] }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { large } = useScale10();
  const place = usePlaces();
  const kg = recordKg(record);
  const soonRows = useSoon(undefined, () => scrollTo(0), record.items.length);
  const rows: LaneRow[] = record.items.map((entry, i): LaneRow => ({ id: `done-${i}`, x: place(i).x, y: lane.top, node: <DoneRow index={i} exerciseId={entry.exerciseId} text={itemText({ key: `${i}`, ...entry })} sets={entry.sets.length} large={large} /> }));
  return (
    <View>
      <View style={sp10.head}>
        <View style={sp10.doneRow}><Icon name="check" size={size10.iconSmall} color={g.mint} /><Txt role="label" color={g.mint}>{`Done, ${day.long}`}</Txt></View>
        <Txt role={narrow ? 'title' : 'hero'} heading>{record.title}</Txt>
        <Txt color={g.soft}>{whole(`${record.minutes} min · ${plural(recordSets(record), 'set')}${kg ? ` · ${kg.toLocaleString('en-US')} kg lifted` : ' · bodyweight'}`)}</Txt>
        <View style={sp10.actions}><Btn small tone="veil" iconEnd="arrow-right" label="See it in your history" style={sp10.fits} onPress={() => act({ type: 'page', page: 'record', recordId: record.id })} testID="t10-record" /></View>
      </View>
      <Lane rows={[...rows, ...soonRows]} litTo={rows[rows.length - 1]?.id} from={size10.gutter + lane.orb / 2} focus={null} onFocus={scrollTo} />
    </View>
  );
}
function DoneRow({ index, exerciseId, text, sets, large }: { index: number; exerciseId: string; text: string; sets: number; large: boolean }) {
  const { right, inset } = usePlaces()(index);
  const exercise = EXERCISES[exerciseId];
  const align = right && !large ? 'right' : 'left';
  const nameRole = useNameRole();
  return (
    <View style={[sp10.row, large && sp10.rowTall, right && sp10.back, right ? { paddingRight: size10.gutter + inset } : { paddingLeft: size10.gutter + inset }]}>
      <View style={sp10.orb}><Lit id={`done-${index}`} size={lane.halo} color={areaLight[exercise.area]} /><Bubble exerciseId={exerciseId} sets={sets} tick /></View>
      <View style={sp10.words}><Txt role={nameRole} align={align}>{exercise.name}</Txt><Txt color={g.soft} align={align}>{whole(text)}</Txt></View>
    </View>
  );
}
/** A rest day: the moon over still water. */
function RestDay({ day, scrollTo }: { day: Day; scrollTo: DayProps['scrollTo'] }) {
  const { width } = useStage();
  const soonRows = useSoon(undefined, () => scrollTo(0), 0);
  return (
    <View>
      <View style={sp10.head}>
        <Txt role="label" color={g.violet}>{day.long}</Txt>
        <Txt role="hero" heading>A night off</Txt>
        <Txt color={g.soft}>Rest day. This is when your body turns the work into strength. Sleep well, drink some water, maybe take a slow walk.</Txt>
      </View>
      <StillWater width={width} />
      <Snacks title="Feel like a little?" />
      <Lane rows={soonRows} litTo={soonRows[1]?.id} from={-lane.gap} focus={null} onFocus={scrollTo} />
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
          <Circle cx={cx + 17} cy={quiet.moon + 2} r={11} fill={g.violet} opacity={0.35} /><Circle cx={cx - 20} cy={quiet.moon + 36} r={7} fill={g.violet} opacity={0.3} /><Circle cx={cx + 8} cy={quiet.moon + 44} r={5} fill={g.violet} opacity={0.3} />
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
  return (
    <View style={k.fill}>
      {showEditing ? (
        <View style={[sp10.bar, { marginTop: top }]}>
          <View style={k.fill}><Txt role={narrow ? 'heading' : 'title'} heading live>Edit workout</Txt>{large ? null : <Txt role="label" color={g.soft}>{workout.name}</Txt>}</View>
          <Btn small icon="check" label="Done" onPress={() => { setEditing(false); scrollTo.current(0, false); }} testID="t10-done" />
        </View>
      ) : null}
      <ScrollView ref={scroller} showsVerticalScrollIndicator={false} style={[k.fill, showEditing && dissolve(bar.fade, 0)]}
        contentContainerStyle={{ paddingTop: showEditing ? bar.fade : top, paddingBottom: size10.dock + bottom + size10.dockGap + 32 }}>
        {showEditing ? null : (
          <View onLayout={(event) => setAbove(event.nativeEvent.layout.height)}>
            <View style={sp10.top}><Txt role="title" heading>Plan</Txt><Txt role="label" color={g.soft}>October 5 to 11</Txt></View>
            <WeekArc compact chosen={day.id} onPick={pick} />
          </View>
        )}
        {record ? <DoneDay key={day.id} day={day} record={record} scrollTo={scrollTo.current} />
          : workout ? <PlannedDay key={day.id} day={day} workout={workout} scrollTo={scrollTo.current} editing={showEditing} onEditing={setEditing} />
            : <RestDay key={day.id} day={day} scrollTo={scrollTo.current} />}
      </ScrollView>
    </View>
  );
}
