// The trend: one line from the first saved number shown to the last, on a plainly labelled scale. It draws itself in once,
// each number standing up as the line reaches it. A tap or a finger run along the chart picks a point, and the mark rides
// the line to it. When an entry goes or the range changes, the line moves over to its new shape.
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { chartScale, formatDay, formatValue, fromCm, scaleLabel, unitName, type ChartScale, type LengthUnit, type SavedEntry } from './measureModel';
import { measure } from './measure.tokens';
import { tone } from './tone.tokens';
import { Num } from './MeasureNumber';
import { W } from './ui';

const G = measure.chart, C = measure.color, M = measure.motion;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
const touch = Platform.OS === 'web' ? { touchAction: 'pan-y', cursor: 'pointer', userSelect: 'none' } as unknown as ViewStyle : null;
const AnimatedPath = Reanimated.createAnimatedComponent(Path);

type Shape = Readonly<{ xs: number[]; ys: number[]; ms: number[] }>;
/** Slopes that are level at every turn, so the bend between two numbers never shows a high or a low that was not saved. */
function slopes(xs: number[], ys: number[]): number[] {
  'worklet';
  const n = xs.length, rise: number[] = [], out: number[] = [];
  for (let i = 1; i < n; i += 1) rise.push((ys[i] - ys[i - 1]) / Math.max(0.001, xs[i] - xs[i - 1]));
  for (let i = 0; i < n; i += 1) {
    if (n < 2) out.push(0);
    else if (i === 0) out.push(rise[0]);
    else if (i === n - 1) out.push(rise[n - 2]);
    else { const a = rise[i - 1], b = rise[i]; out.push(a * b <= 0 ? 0 : (2 * a * b) / (a + b)); }
  }
  return out;
}
function pathOf({ xs, ys, ms }: Shape): string {
  'worklet';
  if (!xs.length) return 'M 0 0';
  let d = `M ${xs[0]} ${ys[0]}`;
  for (let i = 1; i < xs.length; i += 1) { const w = (xs[i] - xs[i - 1]) / 3; d += ` C ${xs[i - 1] + w} ${ys[i - 1] + ms[i - 1] * w} ${xs[i] - w} ${ys[i] - ms[i] * w} ${xs[i]} ${ys[i]}`; }
  return d;
}
/** A place on the line: whole numbers are the saved points. */
function along({ xs, ys, ms }: Shape, at: number): readonly [number, number] {
  'worklet';
  const last = xs.length - 1; if (last < 0) return [0, 0];
  const v = Math.min(last, Math.max(0, at)), i = Math.min(last, Math.floor(v)), j = Math.min(last, i + 1), u = v - i, w = xs[j] - xs[i], u2 = u * u, u3 = u2 * u;
  return [xs[i] + w * u, (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * w * ms[i] + (3 * u2 - 2 * u3) * ys[j] + (u3 - u2) * w * ms[j]];
}

const dayNumber = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; };
/** Points spaced by their dates, at least a little apart. */
function across(entries: readonly SavedEntry[], left: number, right: number): number[] {
  if (entries.length === 1) return [(left + right) / 2];
  const days = entries.map((entry) => dayNumber(entry.day)), span = Math.max(1, days[days.length - 1] - days[0]), least = 0.3 / (entries.length - 1), at = [0];
  for (let i = 1; i < days.length; i += 1) at.push(at[i - 1] + Math.max(least, (days[i] - days[i - 1]) / span));
  return at.map((value) => left + (value / at[at.length - 1]) * (right - left));
}

type Spot = { index: number; x: number; y: number; wide: number; /** The number stands under its point. */ under: boolean };

export const TrendChart = memo(function TrendChart({ entries, unit, selectedId, onSelect, width, height, testID }: {
  entries: readonly SavedEntry[]; unit: LengthUnit; selectedId: string | null; onSelect: (id: string) => void; width: number; height: number; testID: string;
}) {
  const reduce = useReduceMotion(), { fontScale, gutter } = useFlowEnv(), grown = Math.min(fontScale, G.labelCap), box = useRef<View>(null);
  const range = useMemo(() => chartScale(entries.map((entry) => fromCm(entry.cm, unit)), unit), [entries, unit]);
  // Half steps have longer labels, and the line starts after them.
  const left = gutter + (Number.isInteger(range.major) ? G.left : G.leftLong) * grown, floor = height - G.padBottom * grown;
  const { xs, ys, y } = useMemo(() => {
    const values = entries.map((entry) => fromCm(entry.cm, unit)), top = G.padTop * grown;
    const place = (value: number) => top + ((range.high - value) / (range.high - range.low)) * (floor - top);
    return { xs: across(entries, left + G.reach, width - gutter - G.reach * 0.5), ys: values.map(place), y: place };
  }, [entries, unit, range, width, floor, gutter, left, grown]);

  // Where every point was, so that the line can move from its old shape to its new one. `turn` counts the shapes.
  const key = `${entries.map((entry) => entry.id).join(' ')}|${unit}|${width}|${height}`, ids = entries.map((entry) => entry.id);
  const past = useRef<{ key: string; turn: number; places: Map<string, readonly [number, number]>; from: Shape | null }>({ key: '', turn: 0, places: new Map(), from: null });
  if (past.current.key !== key) {
    const was = past.current.places, known = ids.filter((id) => was.has(id)).length > 0;
    const fx = ids.map((id, i) => was.get(id)?.[0] ?? xs[i]), fy = ids.map((id, i) => was.get(id)?.[1] ?? ys[i]);
    // The order along the line is kept even while a new point steps in between two that are still moving.
    for (let i = 1; i < fx.length; i += 1) if (fx[i] <= fx[i - 1]) fx[i] = fx[i - 1] + 1;
    past.current = { key, turn: past.current.turn + 1, places: new Map(ids.map((id, i) => [id, [xs[i], ys[i]]])), from: known ? { xs: fx, ys: fy, ms: [] } : null };
  }
  const { turn, from } = past.current;
  const moved = useSharedValue(turn);
  useEffect(() => { if (reduce) moved.value = turn; else moved.value = withTiming(turn, { duration: M.morphMs, easing: Easing.inOut(Easing.cubic) }); }, [moved, reduce, turn]);
  const shape = useDerivedValue<Shape>(() => {
    const u = from ? Math.min(1, Math.max(0, moved.value - (turn - 1))) : 1, nx: number[] = [], ny: number[] = [];
    for (let i = 0; i < xs.length; i += 1) { nx.push(from ? from.xs[i] + (xs[i] - from.xs[i]) * u : xs[i]); ny.push(from ? from.ys[i] + (ys[i] - from.ys[i]) * u : ys[i]); }
    return { xs: nx, ys: ny, ms: slopes(nx, ny) };
  }, [xs, ys, from, turn]);

  // The line draws in once, when the chart opens.
  const front = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (reduce) { front.value = 1; return undefined; } front.value = withDelay(120, withTiming(1, { duration: M.drawMs, easing: Easing.inOut(Easing.quad) })); return () => cancelAnimation(front); }, [front, reduce]);
  const reveal = useAnimatedStyle(() => ({ width: left + (width - left) * front.value }));
  const line = useAnimatedProps(() => ({ d: pathOf(shape.value) }));

  const selected = Math.max(0, entries.findIndex((entry) => entry.id === selectedId));
  const live = useRef({ entries, xs, selectedId, onSelect }); live.current = { entries, xs, selectedId, onSelect };
  const responder = useMemo(() => {
    let origin = 0;
    const choose = (x: number) => {
      const now = live.current; let best = 0;
      now.xs.forEach((px, index) => { if (Math.abs(px - x) < Math.abs(now.xs[best] - x)) best = index; });
      const id = now.entries[best]?.id; if (id && id !== now.selectedId) { haptic('selection'); now.onSelect(id); }
    };
    return PanResponder.create({
      // A tap belongs to the point under it; a sideways slide takes over and runs along the line.
      onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: (_event, gesture) => { box.current?.measureInWindow((at) => { origin = at; choose(gesture.moveX - at); }); },
      onPanResponderMove: (_event, gesture) => choose(gesture.moveX - origin), onPanResponderTerminationRequest: () => false,
    });
  }, []);

  const spots = useMemo(() => labelSpots(entries, xs, ys, unit, selected, width, grown), [entries, xs, ys, unit, selected, width, grown]);
  const dates = useMemo(() => dateSpots(entries, xs, selected, left, width, grown), [entries, xs, selected, left, width, grown]);
  const summary = `Chart of ${entries.length} saved ${entries.length === 1 ? 'number' : 'numbers'} in ${unitName(unit)}, from ${formatValue(fromCm(entries[0].cm, unit))} on ${formatDay(entries[0].day)} `
    + `to ${formatValue(fromCm(entries[entries.length - 1].cm, unit))} on ${formatDay(entries[entries.length - 1].day)}. The scale runs from ${scaleLabel(range.low)} to ${scaleLabel(range.high)}.`;
  return (
    <View ref={box} testID={testID} style={[s.chart, touch, { width, height }]} {...responder.panHandlers}>
      <View accessible accessibilityRole="image" accessibilityLabel={summary} style={StyleSheet.absoluteFill}>
        <Scale scale={range} y={y} left={left} right={width - gutter} width={width} height={height} labels={spots} tall={G.labelLine * grown} />
        <Reanimated.View style={[s.reveal, { height }, reveal]}>
          <Svg width={width} height={height}><AnimatedPath animatedProps={line} fill="none" stroke={C.cream} strokeWidth={G.line} strokeLinecap="round" strokeLinejoin="round" /></Svg>
        </Reanimated.View>
      </View>
      <Drop turn={turn} shape={shape} index={selected} floor={floor} front={front} span={(xs[selected] - left) / (width - left)} skip={spots.some((spot) => spot.index === selected && spot.under) ? G.labelGap + G.bead - G.dot + G.labelLine * grown + measure.space.s2 : 0} />
      {entries.map((entry, index) => <Dot key={entry.id} shape={shape} index={index} front={front} at={(xs[index] - left) / (width - left)} />)}
      <Bead turn={turn} shape={shape} index={selected} front={front} at={(xs[selected] - left) / (width - left)} />
      {spots.map((spot) => (
        <Value key={entries[spot.index].id} shape={shape} index={spot.index} dx={spot.x - xs[spot.index]} dy={spot.y - ys[spot.index]} on={spot.index === selected} text={formatValue(fromCm(entries[spot.index].cm, unit))} front={front} at={(xs[spot.index] - left) / (width - left)} />
      ))}
      {dates.map((date) => (
        <View key={date.index} style={[s.date, { left: date.x - G.dateBox / 2, top: floor + G.dateGap }]} {...hidden}>
          <W kind="label" ink={date.index === selected ? 'cream' : 'soft'} cap={G.labelCap} center numberOfLines={1}>{formatDay(entries[date.index].day)}</W>
        </View>
      ))}
      {xs.map((x, index) => {
        const start = index === 0 ? Math.max(0, x - G.reach * 1.5) : (xs[index - 1] + x) / 2, end = index === xs.length - 1 ? Math.min(width, x + G.reach * 1.5) : (xs[index + 1] + x) / 2;
        return (
          <Pressable key={entries[index].id} testID={`${testID}-point-${entries[index].id}`} accessibilityRole="button" accessibilityState={{ selected: index === selected }}
            accessibilityLabel={`${formatDay(entries[index].day)}, ${formatValue(fromCm(entries[index].cm, unit))} ${unitName(unit)}`}
            onPress={() => { haptic('selection'); onSelect(entries[index].id); }} style={[s.column, { left: start, width: end - start, height }]} />
        );
      })}
    </View>
  );
});

/** A number stands above its point, or on the side the line leaves free. The chosen, last and first come before the others. */
function labelSpots(entries: readonly SavedEntry[], xs: readonly number[], ys: readonly number[], unit: LengthUnit, selected: number, width: number, grown: number): Spot[] {
  const kept: (Spot & { top: number })[] = [], line = G.labelLine * grown;
  for (const index of [selected, entries.length - 1, 0, ...entries.keys()]) {
    if (kept.some((other) => other.index === index)) continue;
    const y = ys[index], before = ys[index - 1] ?? y, after = ys[index + 1] ?? y, wide = formatValue(fromCm(entries[index].cm, unit)).length * tone.type.label.size * 0.56 * grown;
    // Under the point where the line comes down to it from every side it has; otherwise above, or beside where the line leaves room.
    const falls = before < y - 1, climbs = after < y - 1, under = (falls && climbs) || (falls && index === ys.length - 1) || (climbs && index === 0), aside = under ? 0 : falls ? 1 : climbs ? -1 : 0, gap = G.labelGap + (index === selected ? G.bead - G.dot : 0);
    const x = Math.min(width - G.right * 0.5 - wide / 2, xs[index] + aside * G.labelAside * grown), top = under ? y + gap : y - gap - line;
    if (kept.some((other) => Math.abs(other.x - x) < (other.wide + wide) / 2 + G.apart && Math.abs(other.top - top) < line)) continue;
    kept.push({ index, x, y: top, top, wide, under });
  }
  return kept;
}
/** The first, the last and the chosen date, never on top of each other. */
function dateSpots(entries: readonly SavedEntry[], xs: readonly number[], selected: number, left: number, width: number, grown: number) {
  const kept: { index: number; x: number }[] = [], wide = 46 * grown;
  for (const index of [selected, entries.length - 1, 0]) {
    const x = Math.max(left + wide / 2, Math.min(width - G.right * 0.5 - wide / 2, xs[index]));
    if (!kept.some((other) => other.index === index || Math.abs(other.x - x) < wide + G.apart)) kept.push({ index, x });
  }
  return kept;
}

/** A level line, left open where a number stands on it, so that no number is ever struck through. */
function openLine(at: number, left: number, right: number, labels: readonly Spot[], tall: number): string {
  let d = '', x = left;
  const inTheWay = labels.filter((spot) => at > spot.y + G.labelTrim && at < spot.y + tall - G.labelTrim).sort((a, b) => a.x - b.x);
  for (const spot of inTheWay) { const start = spot.x - spot.wide / 2 - G.apart; if (start > x) d += `M ${x} ${at} H ${start} `; x = Math.max(x, spot.x + spot.wide / 2 + G.apart); }
  return x < right ? `${d}M ${x} ${at} H ${right}` : d || `M ${left} ${at}`;
}
function Scale({ scale, y, left, right, width, height, labels, tall }: { scale: ChartScale; y: (value: number) => number; left: number; right: number; width: number; height: number; labels: readonly Spot[]; tall: number }) {
  const steps: number[] = [];
  for (let value = scale.low; value <= scale.high + 0.001; value += scale.major) steps.push(Math.round(value * 10) / 10);
  return (
    <>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>{steps.map((value) => <Path key={value} d={openLine(y(value), left, right, labels, tall)} stroke={C.grid} strokeWidth={G.grid} strokeLinecap="round" />)}</Svg>
      {steps.map((value) => <View key={value} style={[s.scale, { width: left - measure.space.s8, top: y(value) - G.labelLine }]}><View style={s.scaleText}><Num kind="label" ink="soft" cap={G.labelCap} value={scaleLabel(value)} /></View></View>)}
    </>
  );
}

type Moving = { shape: SharedValue<Shape>; index: number; front: SharedValue<number>; at: number };
/** A saved number on the line. It comes up to size as the line reaches it. */
const Dot = memo(function Dot({ shape, index, front, at }: Moving) {
  const r = G.dot + G.ring;
  const land = useAnimatedStyle(() => ({ transform: [{ translateX: (shape.value.xs[index] ?? 0) - r }, { translateY: (shape.value.ys[index] ?? 0) - r }, { scale: Math.min(1, Math.max(0, (front.value - at + 0.02) / 0.06)) }] }));
  return <Reanimated.View {...hidden} style={[s.dot, land]} />;
});
/** The chosen point rides the line to the next choice. When the line itself changes (`turn`) it is simply at its point. */
function useRide(index: number, turn: number) {
  const reduce = useReduceMotion(), ride = useSharedValue(index), last = useRef(turn);
  useLayoutEffect(() => { const jumped = last.current !== turn; last.current = turn; ride.value = reduce || jumped ? index : withSpring(index, measure.spring.settle); }, [index, reduce, ride, turn]);
  return ride;
}
const Bead = memo(function Bead({ shape, index, front, at, turn }: Moving & { turn: number }) {
  const ride = useRide(index, turn), r = G.bead + G.beadRing;
  const land = useAnimatedStyle(() => { const [x, y] = along(shape.value, ride.value); return { transform: [{ translateX: x - r }, { translateY: y - r }, { scale: Math.min(1, Math.max(0, (front.value - at + 0.02) / 0.08)) }] }; });
  return <Reanimated.View {...hidden} style={[s.bead, land]} />;
});
/** A thin line from the chosen point down to its date. Where the point's number stands under it, the line starts below the number. */
const Drop = memo(function Drop({ shape, index, floor, front, span, turn, skip }: Omit<Moving, 'at'> & { floor: number; span: number; turn: number; skip: number }) {
  const reduce = useReduceMotion(), ride = useRide(index, turn), below = useSharedValue(skip);
  // Out of the way of the number at once, and back up only when the number has gone.
  useEffect(() => { below.value = reduce || skip > below.value ? skip : withTiming(skip, { duration: tone.motion.quickMs }); }, [below, reduce, skip]);
  const fall = useAnimatedStyle(() => { const [x, y] = along(shape.value, ride.value); return { height: Math.max(0, floor - y - below.value), opacity: front.value >= span ? 1 : 0, transform: [{ translateX: x - G.guide / 2 }, { translateY: y + below.value }] }; });
  return <Reanimated.View {...hidden} style={[s.drop, fall]} />;
});
/** The number of a point. It stands up as the line reaches it and stays beside its point when the line moves. */
const Value = memo(function Value({ shape, index, dx, dy, on, text, front, at }: Moving & { dx: number; dy: number; on: boolean; text: string }) {
  const rise = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (front.value - at + 0.02) / 0.1));
    return { opacity: u, transform: [{ translateX: (shape.value.xs[index] ?? 0) + dx - G.labelBox / 2 }, { translateY: (shape.value.ys[index] ?? 0) + dy + (1 - u) * 8 }] };
  });
  return <Reanimated.View {...hidden} style={[s.value, rise]}><Num kind="label" ink={on ? 'brass' : 'cream'} cap={G.labelCap} center value={text} style={s.lifted} /></Reanimated.View>;
});

const s = StyleSheet.create({
  chart: { overflow: 'hidden' }, reveal: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  scale: { position: 'absolute', left: 0, alignItems: 'flex-end' }, scaleText: { transform: [{ translateY: G.labelLine / 2 }] },
  dot: { position: 'absolute', left: 0, top: 0, width: (G.dot + G.ring) * 2, height: (G.dot + G.ring) * 2, borderRadius: G.dot + G.ring, borderWidth: G.ring, borderColor: C.mid, backgroundColor: C.cream },
  bead: { position: 'absolute', left: 0, top: 0, width: (G.bead + G.beadRing) * 2, height: (G.bead + G.beadRing) * 2, borderRadius: G.bead + G.beadRing, borderWidth: G.beadRing, borderColor: C.mid, backgroundColor: C.brass },
  drop: { position: 'absolute', left: 0, top: 0, width: G.guide, backgroundColor: C.brass },
  /** Keeps a number readable where a line of the scale runs behind it. */ lifted: { textShadowColor: C.mid, textShadowRadius: G.halo, textShadowOffset: { width: 0, height: 0 } },
  value: { position: 'absolute', left: 0, top: 0, width: G.labelBox }, date: { position: 'absolute', width: G.dateBox }, column: { position: 'absolute', top: 0 },
});
