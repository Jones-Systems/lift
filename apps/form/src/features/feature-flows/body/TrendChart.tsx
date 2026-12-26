// The trend: one thread from the first saved value to the last, drawn like a pen against an upright piece of tape that
// is the scale. There is no target, no fill and no colour for direction. Values stand above their points; the bead
// marks the chosen one and runs along the thread when you tap or slide a finger across. Straight after a save the
// number itself travels in and the thread grows to meet it.
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { typeStyles } from '../../../variants/a/theme';
import { T, useFlowEnv } from '../kit';
import { chartScale, formatDay, formatValue, fromCm, scaleLabel, unitName, type ChartScale, type LengthUnit, type SavedEntry } from './measureModel';
import { measure } from './measure.tokens';
import { Thread, threadLength, threadPath, usePen, type Pt } from './motion';
import { body } from './tokens';

const G = measure.chart;
const C = measure.color;
const n = (value: number) => Math.round(value * 100) / 100;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const web = { touch: { touchAction: 'pan-y' } as ViewStyle };

/** Where the saved number was on the last screen, in window points, so that it can travel from there. */
export type Arrival = Readonly<{ id: string; from: { x: number; y: number; width: number; height: number } | null }>;

type Plot = Readonly<{
  points: readonly Pt[];
  /** The thread: straight through every point, with a soft bend between them that never goes past either value. */
  thread: readonly Pt[];
  /** Index in `thread` of each point. */
  stops: readonly number[];
  scale: ChartScale; y: (value: number) => number;
}>;

/** Words on the chart grow with the text size up to a cap, in the gallery's size preview as on a phone, so the room kept for them is the room they take. */
function useChartWords() {
  const { fontScale, emulated } = useFlowEnv();
  const grow = Math.min(fontScale, G.labelMaxScale);
  return useMemo(() => {
    const size = (role: 'caption' | 'bodyStrong') => (typeStyles[role].fontSize ?? 0) * grow;
    const type = (role: 'caption' | 'bodyStrong') => (emulated ? { fontSize: size(role), lineHeight: (typeStyles[role].lineHeight ?? 0) * grow } : null);
    return { grow, big: grow > G.labelRoomy, caption: type('caption'), strong: type('bodyStrong'), wide: (text: string, on: boolean) => text.length * size(on ? 'bodyStrong' : 'caption') * G.labelEm };
  }, [emulated, grow]);
}

/** The side of a point that the thread leaves free, so that a value never sits on the line. */
function labelSpot(points: readonly Pt[], index: number, big: boolean): { under: boolean; aside: -1 | 0 | 1 } {
  const y = points[index][1];
  const before = points[index - 1]?.[1];
  const after = points[index + 1]?.[1];
  if (before === undefined) return { under: after !== undefined && after < y, aside: 0 };
  // Coming down to the last point, the space above it is the thread's own: the value steps out to the right of it.
  // Large text has no room out there, so it goes underneath.
  if (after === undefined) return big && before < y ? { under: true, aside: 0 } : { under: false, aside: before < y ? 1 : -1 };
  if (before < y && after < y) return { under: true, aside: 0 };
  if (before >= y && after >= y) return { under: false, aside: 0 };
  return { under: false, aside: before < y ? 1 : -1 };
}

/** Points spaced by their dates, at least a little apart. */
function across(entries: readonly SavedEntry[], left: number, right: number): number[] {
  const days = entries.map((entry) => { const [y, m, d] = entry.day.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86_400_000; });
  if (entries.length === 1) return [left + (right - left) * 0.5];
  const least = Math.min(0.6, 0.6 / (entries.length - 1));
  const span = Math.max(1, days[days.length - 1] - days[0]);
  const at: number[] = [0];
  for (let i = 1; i < days.length; i += 1) at.push(at[i - 1] + Math.max(least / 2, (days[i] - days[i - 1]) / span));
  return at.map((value) => left + (value / at[at.length - 1]) * (right - left));
}

function plot(entries: readonly SavedEntry[], unit: LengthUnit, width: number, height: number, compact: boolean): Plot {
  const values = entries.map((entry) => fromCm(entry.cm, unit));
  const scale = chartScale(values, unit);
  const y = (value: number) => G.padTop + ((scale.high - value) / (scale.high - scale.low)) * (height - G.padTop - G.padBottom);
  const xs = across(entries, compact ? G.leftCompact : G.left, width - (compact ? G.rightCompact : G.right));
  const points: Pt[] = values.map((value, index) => [xs[index], y(value)]);
  // Monotone slopes: flat at every turn, so the bend adds no high or low that was not saved.
  const rise = points.slice(1).map(([x, py], index) => (py - points[index][1]) / (x - points[index][0]));
  const slope = points.map((_, index) => {
    if (index === 0) return rise[0] ?? 0;
    if (index === points.length - 1) return rise[index - 1];
    const [a, b] = [rise[index - 1], rise[index]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const thread: Pt[] = points.length ? [points[0]] : [];
  const stops = [0];
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const w = x1 - x0;
    for (let k = 1; k <= G.curve; k += 1) {
      const u = k / G.curve;
      const u2 = u * u;
      const u3 = u2 * u;
      thread.push([x0 + w * u, (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * w * slope[i - 1] + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * w * slope[i]]);
    }
    stops.push(thread.length - 1);
  }
  return { points, thread, stops, scale, y };
}

export function TrendChart({ entries, unit, selectedId, onSelect, width, height, compact, arrival, onArrived, testID }: {
  entries: readonly SavedEntry[]; unit: LengthUnit; selectedId: string | null; onSelect: (id: string) => void;
  width: number; height: number; compact: boolean; arrival?: Arrival | null; onArrived?: () => void; testID: string;
}) {
  const reduce = useReduceMotion();
  const box = useRef<View>(null);
  const { points, thread, stops, scale, y } = useMemo(() => plot(entries, unit, width, height, compact), [entries, unit, width, height, compact]);
  const arriving = !!arrival && !reduce && entries.length > 0 && entries[entries.length - 1].id === arrival.id;
  const key = entries.map((entry) => entry.id).join('·');

  // The thread: drawn whole from the first point, or, after a save, only the last stretch out to the new one.
  const settled = arriving && points.length > 1 ? stops[points.length - 2] : 0;
  const main = settled ? thread.slice(0, settled + 1) : thread;
  const drawn = usePen({ playKey: key, play: !arriving, durationMs: body.motion.penMs + 60 * points.length });
  const grown = usePen({ playKey: arrival?.id ?? 'none', play: arriving, durationMs: body.motion.penShortMs, delayMs: G.flightMs - body.motion.penShortMs * 0.7 });
  const mainLength = threadLength(main);
  const fractions = useMemo(() => {
    const total = threadLength(thread) || 1;
    return stops.map((stop) => threadLength(thread.slice(0, stop + 1)) / total);
  }, [thread, stops]);

  /* Choosing a point */
  const live = useRef({ entries, points, selectedId, onSelect });
  live.current = { entries, points, selectedId, onSelect };
  const responder = useMemo(() => {
    let origin = 0;
    const choose = (x: number) => {
      const now = live.current;
      let best = 0;
      now.points.forEach(([px], index) => { if (Math.abs(px - x) < Math.abs(now.points[best][0] - x)) best = index; });
      const id = now.entries[best]?.id;
      if (id && id !== now.selectedId) { haptic('selection'); now.onSelect(id); }
    };
    return PanResponder.create({
      // A tap belongs to the point under it; a sideways slide takes over and runs along the thread.
      onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 6 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderGrant: (_event, gesture) => { origin = gesture.x0; box.current?.measureInWindow((left) => { origin = left; choose(gesture.moveX - left); }); },
      onPanResponderMove: (_event, gesture) => choose(gesture.moveX - origin),
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  const selected = entries.findIndex((entry) => entry.id === selectedId);
  const words = useChartWords();
  const labels = useMemo(() => {
    // Always the chosen and the last value and, unless it would touch one of them, the first. At ordinary text sizes the
    // others join in where there is room.
    const kept: { index: number; on: boolean; text: string; box: number; line: number; top: number; left: number | null; centre: number; wide: number }[] = [];
    const add = (index: number) => {
      if (index < 0 || kept.some((other) => other.index === index)) return;
      const on = index === selected;
      const text = formatValue(fromCm(entries[index].cm, unit));
      const spot = labelSpot(points, index, words.big);
      const box = G.labelBox * words.grow;
      const line = (on ? G.labelLineOn : G.labelLine) * words.grow;
      const gap = on ? G.labelGapOn : G.labelGap;
      const wide = words.wide(text, on);
      const [x, py] = points[index];
      const middle = Math.max(G.tapeWidth + G.labelEdge + wide / 2, x + spot.aside * G.labelAside * words.grow);
      // Near the screen's edge a value is set from the right, so that a wider typeface grows inwards.
      const edge = middle + box / 2 > width - G.labelEdge;
      const centre = edge ? width - G.labelEdge - wide / 2 : middle;
      let top = spot.under ? py + gap : py - gap - line;
      // No room for it between the last point and the dates: it goes over the thread instead, clear of its highest bit there.
      if (index === entries.length - 1 && index > 0 && spot.under && top + line > height - G.padBottom + G.labelApart) {
        const over = thread.filter(([tx]) => tx >= centre - wide / 2 - G.labelApart).map(([, ty]) => ty);
        top = Math.min(...over) - G.labelGap - line;
      }
      // Two values touch only if they meet both ways: one above the thread and one below it can share a column.
      const touches = (other: (typeof kept)[number]) => Math.abs(other.centre - centre) < (other.wide + wide) / 2 + G.labelApart
        && Math.abs(other.top + other.line / 2 - top - line / 2) < (other.line + line) / 2;
      if (kept.some(touches)) return;
      kept.push({ index, on, text, box, line, top, left: edge ? null : middle - box / 2, centre, wide });
    };
    for (const index of [selected, entries.length - 1, 0]) add(index);
    if (!words.big) points.forEach((_, index) => add(index));
    return kept;
  }, [entries, height, points, selected, thread, unit, width, words]);

  const summary = `Trend of ${entries.length} saved ${entries.length === 1 ? 'value' : 'values'} in ${unitName(unit)}, from ${formatValue(fromCm(entries[0].cm, unit))} on ${formatDay(entries[0].day)} `
    + `to ${formatValue(fromCm(entries[entries.length - 1].cm, unit))} on ${formatDay(entries[entries.length - 1].day)}. The scale runs from ${scaleLabel(scale.low)} to ${scaleLabel(scale.high)}.`;
  // Everything that stays put while a finger runs along the chart, so that choosing a point redraws only the
  // bead's side of it. The threads change only with the entries, which `key` names.
  const sheet = useMemo(() => (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={s.fill}>
      <Svg width={width} height={height}>
        <Grid scale={scale} y={y} width={width} />
        {thread.length > 1 ? <Path d={threadPath(thread)} fill="none" stroke={C.threadQuiet} strokeWidth={G.quiet} strokeDasharray={G.quietDash} strokeLinecap="round" /> : null}
        {main.length > 1 ? <Thread key={`${key}-${n(mainLength)}`} drawn={settled ? FULL : drawn} length={mainLength} d={threadPath(main)} stroke={C.thread} strokeWidth={G.line} /> : null}
        {settled ? <Thread drawn={grown} length={threadLength(thread.slice(settled))} d={threadPath(thread.slice(settled))} stroke={C.thread} strokeWidth={G.line} /> : null}
      </Svg>
    </View>
  ), [summary, width, height, scale, y, thread, key, settled, drawn, grown]);
  const floor = height - G.padBottom;
  const columns = points.map(([x], index) => {
    const start = index === 0 ? Math.min(x - 22, (compact ? G.leftCompact : G.left) - 22) : (points[index - 1][0] + x) / 2;
    const end = index === points.length - 1 ? width : (points[index + 1][0] + x) / 2;
    return { start, end };
  });

  return (
    <View ref={box} testID={testID} style={[s.chart, web.touch, { width, height }]} {...responder.panHandlers}>
      {sheet}
      <ScaleTape scale={scale} y={y} unit={unit} height={height} playKey={arriving ? 'still' : 'open'} />
      {points.map(([x, py], index) => (
        <Dot key={entries[index].id} x={x} y={py} drawn={arriving ? (index === points.length - 1 ? grown : FULL) : drawn} at={arriving && index === points.length - 1 ? 0.92 : fractions[index]} />
      ))}
      <Bead points={thread} stops={stops} index={selected} floor={floor} still={arriving && selected === points.length - 1 ? G.flightMs : 0} guided={!words.big} plotKey={`${key}-${width}-${unit}`} />
      {labels.map((label) => (
        <Value key={entries[label.index].id} waits={arriving && label.index === points.length - 1 ? grown : null}
          style={[s.label, { width: label.box, top: label.top }, label.left === null ? s.labelRight : { left: label.left }]}>
          <T role={label.on ? 'bodyStrong' : 'caption'} tone={label.on ? 'ink' : 'secondary'} maxFontSizeMultiplier={G.labelMaxScale} numberOfLines={1}
            style={[s.tabular, label.on ? words.strong : words.caption]}>{label.text}</T>
        </Value>
      ))}
      <Dates entries={entries} points={points} selected={selected} width={width} height={height} />
      {points.map((_, index) => (
        <Pressable key={entries[index].id} testID={`${testID}-point-${entries[index].id}`} accessibilityRole="button" accessibilityState={{ selected: index === selected }}
          accessibilityLabel={`${formatDay(entries[index].day)}, ${formatValue(fromCm(entries[index].cm, unit))} ${unitName(unit)}`}
          onPress={() => { haptic('selection'); onSelect(entries[index].id); }}
          style={[s.column, { left: columns[index].start, width: columns[index].end - columns[index].start, height }]} />
      ))}
      {arriving && arrival ? <Flight arrival={arrival} to={points[points.length - 1]} text={formatValue(fromCm(entries[entries.length - 1].cm, unit))} box={box} onDone={onArrived} /> : null}
    </View>
  );
}

/** A thread that is already complete. A plain object with the shape `Thread` and `Dot` read. */
const FULL = { value: 1 } as SharedValue<number>;

const majors = (scale: ChartScale) => {
  const list: number[] = [];
  for (let value = scale.low; value <= scale.high + 0.001; value += scale.major) list.push(Math.round(value * 10) / 10);
  return list;
};

function Grid({ scale, y, width }: { scale: ChartScale; y: (value: number) => number; width: number }) {
  return majors(scale).map((value) => (
    <Line key={value} x1={G.tapeWidth + 8} x2={width} y1={y(value)} y2={y(value)} stroke={C.threadQuiet} strokeWidth={G.grid} strokeDasharray={G.gridDash} strokeLinecap="round" />
  ));
}

/** The scale is a length of the same tape hung at the edge of the screen, down to its metal tip. */
const ScaleTape = memo(function ScaleTape({ scale, y, unit, height, playKey }: { scale: ChartScale; y: (value: number) => number; unit: LengthUnit; height: number; playKey: string }) {
  const reduce = useReduceMotion();
  const top = y(scale.high) - G.tapeOver;
  const foot = y(scale.low) + G.tapeOver;
  const span = foot - top;
  const open = useSharedValue(reduce || playKey === 'still' ? 1 : 0.2);
  useEffect(() => {
    if (reduce) { open.value = 1; return undefined; }
    open.value = withTiming(1, { duration: G.landMs, easing: Easing.bezier(0.2, 0.8, 0.2, 1) });
    return () => cancelAnimation(open);
  }, [open, reduce]);
  const unroll = useAnimatedStyle(() => ({ height: span * open.value }));
  const end = useAnimatedStyle(() => ({ transform: [{ translateY: span * open.value }] }));
  const ticks = useMemo(() => {
    // Half units have longer numbers, so their ticks stay short beside them.
    const step = (scale.high - scale.low) * 10;
    const gap = (y(scale.low) - y(scale.high)) / step;
    const every = gap >= G.minTick ? 1 : gap * 5 >= G.minTick ? 5 : 10;
    let d = '';
    for (let k = 0; k <= step; k += every) {
      const value = Math.round(scale.low * 10) + k;
      const whole = value % Math.round(scale.major * 10) === 0;
      const at = y(value / 10) - top;
      d += `M ${G.tapeWidth} ${n(at)} H ${G.tapeWidth - (whole ? (scale.major < 1 ? G.tickMinor : G.tickMajor) : value % 5 === 0 ? G.tickHalf : G.tickMinor)} `;
    }
    return d;
  }, [scale, y, top]);
  return (
    <View style={[s.scale, { top, height: height - top }]} {...hidden}>
      <Reanimated.View style={[s.scaleStrip, unroll]}>
        <Svg width={G.tapeWidth} height={span}>
          <Rect x={0} y={0} width={G.tapeWidth} height={span} fill={C.tape} />
          <Path d={ticks} stroke={C.tapeInk} strokeWidth={measure.tape.tickWidth} fill="none" />
        </Svg>
        {majors(scale).map((value) => (
          <View key={value} style={[s.scaleNumber, { top: y(value) - top - G.scaleLine / 2 }]}>
            <T role="caption" fixed style={s.scaleText}>{scaleLabel(value)}</T>
          </View>
        ))}
      </Reanimated.View>
      <Reanimated.View style={[s.tip, end]} />
      <View style={[s.scaleUnit, { top: G.tapeOver - G.scaleLine }]}><T role="caption" tone="secondary" fixed>{unit}</T></View>
    </View>
  );
});

/** A value above its point. After a save it is set down when the thread reaches it; the big reading has it all along. */
function Value({ waits, style, children }: { waits: SharedValue<number> | null; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const here = useAnimatedStyle(() => ({ opacity: waits === null || waits.value > 0.9 ? 1 : 0 }));
  return <Reanimated.View {...hidden} style={[style, here]}>{children}</Reanimated.View>;
}

/** A saved value on the thread. It grows to full size as the pen reaches it. */
const Dot = memo(function Dot({ x, y, drawn, at }: { x: number; y: number; drawn: SharedValue<number>; at: number }) {
  const size = G.dot + G.dotEdge;
  const land = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (drawn.value - at + 0.02) / 0.1));
    return { transform: [{ scale: G.dotFrom + (1 - G.dotFrom) * u }] };
  });
  return (
    <Reanimated.View {...hidden} style={[s.dot, { left: x - size, top: y - size }, land]}>
      <Svg width={size * 2} height={size * 2}><Circle cx={size} cy={size} r={G.dot} fill={C.beadEdge} stroke={C.thread} strokeWidth={G.dotEdge} /></Svg>
    </Reanimated.View>
  );
});

/** The bead threaded on the line. It runs along the thread to the chosen point and settles there. */
function Bead({ points, stops, index, floor, still, guided, plotKey }: {
  points: readonly Pt[]; stops: readonly number[]; index: number; floor: number; still: number; guided: boolean; plotKey: string;
}) {
  const reduce = useReduceMotion();
  const goal = index < 0 ? 0 : stops[index];
  const at = useSharedValue(goal);
  const size = useSharedValue(still ? 0 : 1);
  const lastPlot = useRef(plotKey);
  useEffect(() => {
    const jumped = lastPlot.current !== plotKey;
    lastPlot.current = plotKey;
    if (reduce || jumped) { cancelAnimation(at); at.value = goal; return; }
    at.value = withSpring(goal, measure.settle);
  }, [goal, plotKey, reduce, at]);
  useEffect(() => {
    if (!still) { size.value = 1; return; }
    size.value = withDelay(still, withSpring(1, measure.settle));
  }, [still, size]);
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const radius = G.bead + G.beadEdge;
  const last = xs.length - 1;
  const ride = useAnimatedStyle(() => {
    const v = Math.min(last, Math.max(0, at.value));
    const i = Math.min(last, Math.floor(v));
    const j = Math.min(last, i + 1);
    const u = v - i;
    return { transform: [{ translateX: xs[i] + (xs[j] - xs[i]) * u - radius }, { translateY: ys[i] + (ys[j] - ys[i]) * u - radius }, { scale: size.value }] };
  }, [plotKey, last]);
  const drop = useAnimatedStyle(() => {
    const v = Math.min(last, Math.max(0, at.value));
    const i = Math.min(last, Math.floor(v));
    const j = Math.min(last, i + 1);
    const u = v - i;
    const y = ys[i] + (ys[j] - ys[i]) * u;
    return { height: Math.max(0, floor - y) * size.value, transform: [{ translateX: xs[i] + (xs[j] - xs[i]) * u - G.guide / 2 }, { translateY: y }] };
  }, [plotKey, last, floor]);
  if (index < 0) return null;
  return (
    <>
      {guided ? <Reanimated.View {...hidden} style={[s.guide, drop]} /> : null}
      <Reanimated.View {...hidden} style={[s.bead, ride]}>
        <Svg width={radius * 2} height={radius * 2}>
          <Circle cx={radius} cy={radius} r={G.bead} fill={C.bead} stroke={C.beadEdge} strokeWidth={G.beadEdge} />
          <Circle cx={radius} cy={radius} r={G.beadCore} fill={C.tape} />
        </Svg>
      </Reanimated.View>
    </>
  );
}

/** The chosen day under its point, with the first and last days where they do not collide with it. */
function Dates({ entries, points, selected, width, height }: { entries: readonly SavedEntry[]; points: readonly Pt[]; selected: number; width: number; height: number }) {
  const words = useChartWords();
  const wide = G.dateBox * words.grow;
  const shown: { index: number; left: number; on: boolean }[] = [];
  const add = (index: number, on: boolean) => {
    if (index < 0) return;
    const left = Math.min(width - wide - 2, Math.max(G.tapeWidth + 4, points[index][0] - wide / 2));
    if (shown.some((other) => Math.abs(other.left - left) < wide * 0.78)) return;
    shown.push({ index, left, on });
  };
  add(selected, true);
  add(0, false);
  add(entries.length - 1, false);
  return shown.map(({ index, left, on }) => (
    <View key={index} {...hidden} style={[s.date, { left, width: wide, top: height - G.padBottom + 6 }]}>
      <T role="caption" tone={on ? 'ink' : 'secondary'} maxFontSizeMultiplier={G.labelMaxScale} numberOfLines={1} style={words.caption}>{formatDay(entries[index].day)}</T>
    </View>
  ));
}

const FLY = Easing.bezier(0.5, 0, 0.18, 1);

/** The number you just saved, on its way from the tape to its place on the thread. */
function Flight({ arrival, to, text, box, onDone }: { arrival: Arrival; to: Pt; text: string; box: { current: View | null }; onDone?: () => void }) {
  const [from, setFrom] = useState<Pt | null>(null);
  const [done, setDone] = useState(false);
  const go = useSharedValue(0);
  const ring = useSharedValue(0);
  const finish = useRef(onDone);
  finish.current = onDone;
  // Measured once the chart has its own place on the screen (a parent's ref is not there yet in a layout effect).
  useEffect(() => {
    const start = arrival.from;
    if (!start || !box.current) return undefined;
    let active = true;
    box.current.measureInWindow((left, top) => {
      if (active && Number.isFinite(left)) setFrom([start.x + start.width / 2 - left, start.y + start.height / 2 - top]);
    });
    return () => { active = false; };
  }, [arrival, box]);
  useEffect(() => {
    go.value = withTiming(1, { duration: G.flightMs, easing: FLY });
    ring.value = withDelay(G.flightMs - 60, withTiming(1, { duration: G.landMs, easing: Easing.out(Easing.cubic) }));
    const timer = setTimeout(() => { setDone(true); finish.current?.(); }, G.flightMs + G.landMs + 80);
    return () => clearTimeout(timer);
  }, [go, ring]);
  const start = from ?? to;
  const end: Pt = [to[0] + G.labelAside, to[1] - G.labelGapOn - G.labelLineOn / 2];
  // One shallow bow on the way, then it is set down.
  const bend: Pt = [start[0] + (end[0] - start[0]) * 0.35, (start[1] + end[1]) / 2 + Math.abs(end[1] - start[1]) * 0.3 + G.flightBow];
  const [x0, y0, xb, yb, x1, y1] = [start[0], start[1], bend[0], bend[1], end[0], end[1]];
  const fly = useAnimatedStyle(() => {
    const u = go.value;
    const v = 1 - u;
    return {
      opacity: u > 0.985 ? 0 : 1,
      transform: [
        { translateX: v * v * x0 + 2 * v * u * xb + u * u * x1 - FLIGHT_BOX / 2 },
        { translateY: v * v * y0 + 2 * v * u * yb + u * u * y1 - measure.number.line / 2 },
        { scale: 1 + (G.flightEnd - 1) * u },
      ],
    };
  });
  const ripple = useAnimatedStyle(() => ({ opacity: ring.value <= 0 ? 0 : (1 - ring.value) * G.rippleOpacity, transform: [{ scale: 0.25 + ring.value * 0.75 }] }));
  const path = useMemo(() => {
    const points: Pt[] = [];
    for (let i = 0; i <= 24; i += 1) {
      const u = i / 24;
      const v = 1 - u;
      points.push([v * v * x0 + 2 * v * u * xb + u * u * x1, v * v * y0 + 2 * v * u * yb + u * u * y1]);
    }
    return points;
  }, [x0, y0, xb, yb, x1, y1]);
  if (done) return null;
  const pad = 60;
  const left = Math.min(...path.map((p) => p[0])) - pad;
  const top = Math.min(...path.map((p) => p[1])) - pad;
  const w = Math.max(...path.map((p) => p[0])) + pad - left;
  const h = Math.max(...path.map((p) => p[1])) + pad - top;
  return (
    <>
      <Reanimated.View {...hidden} style={[s.ripple, { left: to[0] - G.ripple, top: to[1] - G.ripple }, ripple]} />
      {from ? (
        <>
          <View {...hidden} style={[s.flightThread, { left, top }]}>
            <Svg width={w} height={h}>
              <Trail go={go} length={threadLength(path)} d={threadPath(path.map(([x, y]) => [x - left, y - top] as Pt))} />
            </Svg>
          </View>
          <Reanimated.View {...hidden} style={[s.flight, fly]}><View style={s.snip}><T role="stat" fixed numberOfLines={1} style={s.flightText}>{text}</T></View></Reanimated.View>
        </>
      ) : null}
    </>
  );
}
const FLIGHT_BOX = 240;

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
/** The thread the number pulls behind it: it runs out with the number and is gone when the number lands. */
function Trail({ go, length, d }: { go: SharedValue<number>; length: number; d: string }) {
  const tail = length * G.trail;
  const run = useAnimatedProps(() => ({ strokeDashoffset: tail - go.value * (length + tail + G.trailWidth * 2) }));
  return <AnimatedPath d={d} fill="none" stroke={C.thread} strokeWidth={G.trailWidth} strokeLinecap="round" strokeDasharray={[tail, length * 3]} animatedProps={run} />;
}

const s = StyleSheet.create({
  chart: { userSelect: 'none', cursor: 'pointer' },
  fill: { position: 'absolute', left: 0, top: 0 },
  column: { position: 'absolute', top: 0 },
  labelRight: { right: G.labelEdge, alignItems: 'flex-end' },
  label: { position: 'absolute', alignItems: 'center', pointerEvents: 'none' },
  tabular: { fontVariant: ['tabular-nums'] },
  date: { position: 'absolute', alignItems: 'center', pointerEvents: 'none' },
  dot: { position: 'absolute', pointerEvents: 'none' },
  bead: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  guide: { position: 'absolute', left: 0, top: 0, width: G.guide, backgroundColor: C.bead, opacity: G.guideOpacity, pointerEvents: 'none' },
  scale: { position: 'absolute', left: 0, width: G.tapeWidth * 2, pointerEvents: 'none' },
  scaleStrip: { width: G.tapeWidth, overflow: 'hidden', borderTopRightRadius: G.tapeRadius },
  scaleNumber: { position: 'absolute', left: G.scaleInset, height: G.scaleLine, justifyContent: 'center' },
  scaleText: { color: C.tapeInk, fontVariant: ['tabular-nums'] },
  scaleUnit: { position: 'absolute', left: G.tapeWidth + G.unitInset },
  tip: { position: 'absolute', left: 0, top: 0, width: G.tapeWidth, height: G.tip, backgroundColor: C.metal, borderBottomRightRadius: G.tapeRadius },
  ripple: { position: 'absolute', width: G.ripple * 2, height: G.ripple * 2, borderRadius: G.ripple, borderWidth: G.rippleWidth, borderColor: C.tape, pointerEvents: 'none' },
  flight: { position: 'absolute', left: 0, top: 0, width: FLIGHT_BOX, alignItems: 'center', pointerEvents: 'none' },
  flightText: { fontSize: measure.number.size, lineHeight: measure.number.line, fontVariant: ['tabular-nums'] },
  /** The number travels on a cutting of the tape it was read from. */
  snip: { backgroundColor: C.tape, borderRadius: G.snipRadius, paddingHorizontal: G.snipPad, boxShadow: measure.shadow.knob },
  flightThread: { position: 'absolute', pointerEvents: 'none' },
});
