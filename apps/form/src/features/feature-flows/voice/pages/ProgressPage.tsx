// Progress page. One large total says how much has been lifted, one sentence says how that compares, and one chart
// shows it: bars by week or month, a line for everything since the start. The coach and the words on the page change
// the same chart. Under it, minutes: workouts and walks with short exercise snacks on top. Recent workouts live on
// History, one tap away.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { fadeTiming, haptic, timingConfig } from '../../../shared/motion';
import { AnimatedNumber } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import type { TypeRole } from '../../../../variants/a/theme';
import { GradientFill, useFlowEnv, useTextPoints } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { targets, type LiftId, type RangeId } from '../model';
import { Turn } from '../turn';
import { ChangeLine, faceOf, hidden, MainAction, Say, useCapped, useGround } from '../ui';
import { lettering, progress as p, t, voice } from './progress.tokens';
import { Choice, ProgressHistory } from './ProgressHistory';
import {
  amount, bucketsOf, grouped, headlineOf, hideHistory, hoursWords, LIFTS, MONTH_STARTS, showHistory, stretchesOf, useHistoryOpen, valueOf, type Bucket, type Stretch, type Stretches,
} from './progressModel';

export function ProgressPage(props: PageProps) {
  const open = useHistoryOpen();
  const { looking } = useStage();
  // Leaving the page puts History away. The coach works on the chart, so it comes back when the coach looks at it.
  useEffect(() => hideHistory, []);
  const wanted = looking.includes(targets.chart);
  useEffect(() => { if (wanted) hideHistory(); }, [wanted]);
  return open ? <ProgressHistory {...props} /> : <Charts {...props} />;
}

export function ProgressSeat(_props: PageProps) {
  const open = useHistoryOpen();
  const { stacked } = useFlowEnv();
  const label = open ? 'Back to charts' : 'See history';
  return <MainAction testID="progress-seat" quiet icon={open ? 'trending-up' : 'calendar-days'} label={stacked ? (open ? 'Charts' : 'History') : label} full={label} onPress={open ? hideHistory : showHistory} />;
}

/* ---------------- the page ---------------- */

const RANGES: readonly { id: RangeId; label: string; name: string }[] = [
  { id: 'week', label: 'Week', name: 'By week' }, { id: 'month', label: 'Month', name: 'By month' }, { id: 'lifetime', label: 'Lifetime', name: 'Lifetime total' },
];

function Charts({ app, update }: PageProps) {
  const { height, large } = useFlowEnv();
  const { range, lift } = app.progress;
  const buckets = useMemo(() => bucketsOf(app, range), [app, range]);
  const last = buckets.length - 1;
  // A tapped bar stays chosen while the movement changes, and is let go when the range does.
  const [pick, setPick] = useState<{ range: RangeId; index: number } | null>(null);
  if (pick && pick.range !== range) setPick(null);
  const picked = pick?.range === range ? pick.index : null;
  const focus = picked ?? last;
  const choose = (index: number | null) => setPick(index === null || index === picked || index === last ? null : { range, index });
  const setRange = (next: RangeId) => update((now) => ({ ...now, progress: { ...now.progress, range: next } }));
  const setLift = (next: LiftId) => update((now) => ({ ...now, progress: { ...now.progress, lift: next } }));
  // On a short phone the coach's sheet takes half the page, so the coach works on the chart alone.
  const short = height < p.chart.short;
  // At large text some of the sentence goes under the chart, so the chart itself stays on the first screen.
  const { fact, more, ...words } = headlineOf(app, buckets, range, lift, focus);
  const under = !large ? '' : short ? `${fact} ${more}`.trim() : more;
  const headline = <Headline {...words} fact={large && short ? '' : fact} more={large ? '' : more} face={`${range}-${lift}-${focus}`} of={`${range}-${words.unit}`} />;
  const chart = range === 'lifetime' ? <LineChart buckets={buckets} lift={lift} picked={focus} onPick={choose} /> : <BarChart buckets={buckets} range={range} lift={lift} picked={picked} onPick={choose} />;
  return (
    <View style={s.page} testID="progress-page">
      <Choice big items={RANGES} value={range} onChange={setRange} label="Show progress by" testID="progress-range" />
      {short ? headline : null}
      <Target id={targets.chart} style={s.frame}>
        {short ? null : headline}
        {chart}
      </Target>
      {under ? <Turn face={under}><Say role="body">{under}</Say></Turn> : null}
      <ChangeLine about={(id) => id === targets.chart} style={s.note} />
      <Lifts value={lift} onChange={setLift} bucket={buckets[focus]} />
      {/* By month both charts show the same months, so choosing one chooses it in both. */}
      <Minutes key={range} {...stretchesOf(app, range)} shared={range === 'month' ? { picked, choose } : undefined} />
    </View>
  );
}

/** A number that counts to its new value in place. */
function Count({ value, format = grouped, role, strong, style, testID }: {
  value: number; format?: (n: number) => string; role: TypeRole; strong?: boolean; style?: StyleProp<TextStyle>; testID?: string;
}) {
  const ground = useGround();
  const points = useTextPoints(role);
  return <AnimatedNumber value={value} format={format} role={role} durationMs={p.motion.number} testID={testID} style={[faceOf(role), points, strong && lettering.strong, { color: ground.ink }, style]} />;
}

function Headline({ title, value, unit, fact, more, face, of }: { title: string; value: number; unit: string; fact: string; more: string; face: string; of: string }) {
  const { compact, large } = useFlowEnv();
  const { fontSize, lineHeight } = useCapped('pageTitle');
  const total = large ? { fontSize, lineHeight } : compact ? s.totalCompact : s.total;
  return (
    <View style={s.headline}>
      <Turn face={title}><Say role="bodyStrong" accessibilityRole="header">{title}</Say></Turn>
      {/* It counts to a new amount within one range. Another range or unit is another thing, so that one takes its place. */}
      <Turn face={of}>
        <View style={s.number}>
          <Count key={of} value={value} role="stat" testID="progress-total" style={[s.figures, total]} />
          <Say role={large ? 'bodyStrong' : 'sectionTitle'} tone="soft">{unit}</Say>
        </View>
      </Turn>
      {/* Two lines are kept for the words, so the chart stays where it is from one range to the next. */}
      {fact ? <Turn face={face} style={large ? null : s.fact}><Say role="body"><Say role="bodyStrong">{fact}</Say>{more ? ` ${more}` : ''}</Say></Turn> : null}
    </View>
  );
}

/** The movements, each with what it added up to in the period on show, so the filter also says how the total is made. */
function Lifts({ value, onChange, bucket }: { value: LiftId; onChange: (lift: LiftId) => void; bucket: Bucket }) {
  const { stacked } = useFlowEnv();
  const ground = useGround();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which movements" style={[s.lifts, stacked && s.liftsWrap]}>
      {LIFTS.map((item) => {
        const on = item.id === value;
        const kg = valueOf(bucket.sum, item.id);
        return (
          <Pressable key={item.id} testID={`progress-lift-${item.id}`} accessibilityRole="radio" accessibilityLabel={`${item.name}, ${amount(kg, item.id)}`} accessibilityState={{ checked: on }}
            onPress={() => { haptic('selection'); onChange(item.id); }}
            style={({ pressed }) => [s.lift, stacked && s.liftHalf, { backgroundColor: on ? voice.color.chalk : pressed ? ground.pressed : ground.raised }]}>
            <Say role="bodyStrong" style={on ? s.onChalk : null}>{item.label}</Say>
            <Turn face={kg}><Say role="meta" tone="soft" style={on ? s.onChalkSoft : null}>{amount(kg, item.id)}</Say></Turn>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- bars ---------------- */

function usePlot() {
  const { width, height, gutter, large } = useFlowEnv();
  const plot = large ? (height < p.chart.short ? p.chart.plotLargeShort : p.chart.plotLarge) : Math.min(p.chart.plotMax, Math.max(p.chart.plotMin, height - p.chart.chrome));
  return { plot, across: width - 2 * gutter, head: large ? p.chart.numberLarge : p.chart.number, foot: large ? p.chart.labelLarge : p.chart.label };
}

function BarChart({ buckets, range, lift, picked, onPick }: { buckets: readonly Bucket[]; range: RangeId; lift: LiftId; picked: number | null; onPick: (index: number) => void }) {
  const { stacked } = useFlowEnv();
  const { plot, across, head, foot } = usePlot();
  const planned = buckets.map((bucket) => (bucket.planned ? valueOf(bucket.planned, lift) : 0));
  const most = Math.max(1, ...buckets.map((bucket, index) => valueOf(bucket.sum, lift) + planned[index]));
  const column = across / buckets.length;
  const about = range === 'month' ? `${buckets[buckets.length - 1].words.split(' ')[0]} is still going.` : planned.some(Boolean) ? 'The paler part is still planned.' : 'Weeks start on Monday.';
  const words = lift === 'push' ? 'Push-ups have no weight, so these are reps.' : stacked ? about : `Tap any ${range}. ${about}`;
  return (
    <View>
      <View style={{ height: head + plot + foot }}>
        <View {...hidden} style={[s.base, { bottom: foot }]} />
        {buckets.map((bucket, index) => (
          <Bar key={index} bucket={bucket} index={index} last={index === buckets.length - 1} left={index * column} width={column} plot={plot} foot={foot} lift={lift}
            share={valueOf(bucket.sum, lift) / most} plan={planned[index] / most} chosen={index === picked} quiet={picked !== null} onPress={() => onPick(index)} />
        ))}
      </View>
      <Turn face={words} style={s.under}><Say role="meta" tone="soft">{words}</Say></Turn>
    </View>
  );
}

function Bar({ bucket, index, last, left, width, plot, foot, lift, share, plan, chosen, quiet, onPress }: {
  bucket: Bucket; index: number; last: boolean; left: number; width: number; plot: number; foot: number; lift: LiftId; share: number; plan: number; chosen: boolean; quiet: boolean; onPress: () => void;
}) {
  const { large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const wide = Math.min(p.chart.barMax, width * p.chart.barShare);
  const value = valueOf(bucket.sum, lift);
  const part = reduce ? 1 : p.motion.from;
  const tall = useSharedValue(share * part);
  const ghost = useSharedValue(reduce ? share + plan : 0);
  const lit = useSharedValue(chosen ? 1 : 0);
  const started = useRef(false);
  useEffect(() => {
    const wait = started.current ? index * p.motion.morphStagger : p.motion.start + index * p.motion.stagger;
    started.current = true;
    const go = (to: number, later = 0) => (reduce ? withTiming(to, timingConfig(0, true)) : withDelay(wait + later, withSpring(to, p.motion.rise)));
    tall.value = go(share);
    ghost.value = go(share + plan, p.motion.snackAfter);
  }, [share, plan, reduce, index, tall, ghost]);
  useEffect(() => { lit.value = withTiming(chosen ? 1 : 0, fadeTiming(reduce)); }, [chosen, reduce, lit]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: plot * (1 - Math.min(1, tall.value)) }] }));
  const ahead = useAnimatedStyle(() => ({ transform: [{ translateY: plot * (1 - Math.min(1, ghost.value)) }] }));
  const over = useAnimatedStyle(() => ({ opacity: lit.value }));
  const gap = p.chart.numberGap;
  const riding = useAnimatedStyle(() => ({ transform: [{ translateY: -plot * tall.value - gap }] }));
  const focus = chosen || (last && !quiet);
  // Fewer words, never smaller ones: large text names the ends and the one that is chosen.
  const named = large ? focus || index === 0 : true;
  return (
    <Pressable testID={`progress-stack-${index}`} accessibilityRole="button" accessibilityState={{ selected: focus }} accessibilityLabel={`${bucket.words}, ${amount(value, lift)}`}
      accessibilityHint={chosen ? 'Goes back to the latest' : 'Shows this one above the chart'} onPress={() => { haptic('selection'); onPress(); }} style={[s.column, { left, width }]}>
      <View {...hidden} style={[s.clip, { bottom: foot, left: (width - wide) / 2, width: wide, height: plot }]}>
        {bucket.planned ? <Animated.View style={[s.bar, s.barPlanned, ahead]} /> : null}
        <Animated.View style={[s.bar, rising]}>
          <GradientFill stops={last ? p.color.barNow : p.color.bar} />
          <Animated.View style={[StyleSheet.absoluteFill, over]}><GradientFill stops={p.color.barChosen} /></Animated.View>
        </Animated.View>
      </View>
      {!large || focus ? (
        <Animated.View {...hidden} style={[s.rider, { bottom: foot }, riding]}>
          {/* The true number from the first frame: it only rides up on its bar. At large text it keeps clear of the bar beside it. */}
          <Say role={compact || large ? 'caption' : 'meta'} tone={focus ? 'ink' : 'soft'} style={[lettering.strong, s.oneLine]}>{grouped(value)}</Say>
        </Animated.View>
      ) : null}
      {named ? (
        <View {...hidden} style={[s.foot, { height: foot }, large && (last ? s.footLast : index === 0 && s.footFirst)]}>
          <Turn face={bucket.label} style={large ? null : { width }}><Say role={compact ? 'caption' : 'meta'} tone={last ? 'accent' : chosen ? 'ink' : 'soft'} numberOfLines={1} ellipsizeMode="clip" style={[s.oneLine, focus && lettering.strong]}>{bucket.label}</Say></Turn>
        </View>
      ) : null}
    </Pressable>
  );
}

/* ---------------- the lifetime line ---------------- */

/** Values that move together to their new places. The line is one shape, so its points travel on one clock. */
function useTogether(values: readonly number[]) {
  const reduce = useReduceMotion();
  const [shown, setShown] = useState<readonly number[]>(() => values.map((value) => value * (reduce ? 1 : p.motion.from)));
  const now = useRef(shown);
  const key = values.join();
  useEffect(() => {
    const from = now.current;
    const put = (next: readonly number[]) => { now.current = next; setShown(next); };
    if (reduce) { put(values); return undefined; }
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const at = Math.min(1, (Date.now() - start) / p.motion.line);
      const eased = 1 - (1 - at) ** 4;
      put(values.map((value, index) => from[index] + (value - from[index]) * eased));
      if (at < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The key stands for the values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce]);
  return shown;
}

type Point = Readonly<{ x: number; y: number }>;
/** A smooth line that never rises above or dips below the points it joins. */
function curve(points: readonly Point[], from = 0): string {
  const slope = points.slice(1).map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  const lean = points.map((_point, index) => {
    const [a, b] = [slope[index - 1], slope[index]];
    if (a === undefined || b === undefined) return a ?? b ?? 0;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const parts = [`M${points[from].x} ${points[from].y}`];
  for (let index = from; index < points.length - 1; index += 1) {
    const [a, b] = [points[index], points[index + 1]];
    const third = (b.x - a.x) / 3;
    parts.push(`C${a.x + third} ${a.y + lean[index] * third} ${b.x - third} ${b.y - lean[index + 1] * third} ${b.x} ${b.y}`);
  }
  return parts.join(' ');
}

/** Clean numbers for the lines behind the chart: 5,000, 10,000, 15,000. */
function ticksFor(most: number): number[] {
  const rough = most / p.chart.ticks;
  const ten = 10 ** Math.floor(Math.log10(Math.max(1, rough)));
  const step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough) ?? ten * 10;
  return Array.from({ length: Math.floor(most / step) }, (_unused, index) => (index + 1) * step);
}

/**
 * One wide target over a chart whose points stand close together: a tap or a sideways slide picks the nearest. Moving
 * up or down still scrolls the page and picks nothing.
 */
function Slide({ testID, count, from = 0, at, chosen, onPick, label, value }: {
  testID: string; count: number; from?: number; at: (x: number) => number; chosen: number | null; onPick: (index: number | null) => void; label: string; value: string;
}) {
  const current = useRef(-1);
  const start = useRef({ x: 0, y: 0, slid: false, moved: false });
  const pick = (index: number, again = false) => {
    const next = Math.min(count - 1, Math.max(from, index));
    if (next === current.current) return;
    current.current = next;
    haptic('selection');
    // Tapping the chosen one a second time lets it go.
    onPick(again && next === chosen ? null : next);
  };
  const step = (by: number) => {
    const next = (chosen ?? count - 1) + by;
    if (next < from || next >= count) return;
    current.current = -1;
    pick(next);
  };
  // On web the left and right arrow keys step from one to the next.
  const keys = Platform.OS !== 'web' ? null : {
    tabIndex: 0 as const,
    onKeyDown: (event: { key?: string; preventDefault?: () => void }) => {
      const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (by) { event.preventDefault?.(); step(by); }
    },
  };
  return (
    <View testID={testID} {...keys} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => !start.current.slid}
      onResponderGrant={({ nativeEvent }) => { current.current = -1; start.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, slid: false, moved: false }; }}
      onResponderMove={({ nativeEvent }) => {
        const [x, y] = [Math.abs(nativeEvent.pageX - start.current.x), Math.abs(nativeEvent.pageY - start.current.y)];
        if (Math.max(x, y) > p.chart.slide) start.current.moved = true;
        if (x > p.chart.slide && x > y) start.current.slid = true;
        if (start.current.slid) pick(at(nativeEvent.locationX));
      }}
      onResponderRelease={({ nativeEvent }) => { if (!start.current.moved) pick(at(nativeEvent.locationX), true); }} style={StyleSheet.absoluteFill} />
  );
}

function LineChart({ buckets, lift, picked, onPick }: { buckets: readonly Bucket[]; lift: LiftId; picked: number; onPick: (index: number | null) => void }) {
  const { large } = useFlowEnv();
  const { plot, across, head: top, foot } = usePlot();
  const values = buckets.map((bucket) => valueOf(bucket.sum, lift));
  const last = values.length - 1;
  const most = Math.max(1, values[last]);
  // Shares of the height, not amounts: kilograms and repetitions are too far apart to travel between.
  const shown = useTogether(values.map((value) => value / most));
  // The dates are to scale, so a month that is still going is as short as it is.
  const along = (day: number) => (day / buckets[last].day) * (across - p.chart.side);
  const spots = buckets.map((bucket) => along(bucket.day));
  const nearest = (at: number) => spots.reduce((best, spot, index) => (Math.abs(spot - at) < Math.abs(spots[best] - at) ? index : best), 0);
  const high = (value: number) => top + plot * (1 - value / most);
  const points = shown.map((share, index) => ({ x: spots[index], y: high(share * most) }));
  const line = curve(points);
  const { x, y } = points[picked];
  const marks = ticksFor(most);
  return (
    <View>
      <View style={{ height: top + plot + foot }}>
        <Svg width={across} height={top + plot + p.chart.dot} {...hidden}>
          <Defs><LinearGradient id="progress-area" x1="0" y1="0" x2="0" y2="1">{p.color.area.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}</LinearGradient></Defs>
          {marks.map((mark) => <Line key={mark} x1={0} x2={across} y1={high(mark)} y2={high(mark)} stroke={p.color.grid} strokeWidth={p.chart.grid} />)}
          <Path d={`${line} L${points[last].x} ${top + plot} L0 ${top + plot} Z`} fill="url(#progress-area)" />
          <Line x1={0} x2={across} y1={top + plot} y2={top + plot} stroke={p.color.base} strokeWidth={p.chart.base} />
          <Path d={line} fill="none" stroke={p.color.line} strokeWidth={p.chart.line} strokeLinecap="round" />
          <Path d={curve(points, last - 1)} fill="none" stroke={p.color.now} strokeWidth={p.chart.line} strokeLinecap="round" />
          {picked === last ? null : <Line x1={x} x2={x} y1={y} y2={top + plot} stroke={p.color.guide} strokeWidth={p.chart.guide} />}
          <Circle cx={points[last].x} cy={points[last].y} r={p.chart.dot} fill={p.color.now} stroke={p.color.page} strokeWidth={p.chart.ring} />
          {picked === last ? null : <Circle cx={x} cy={y} r={p.chart.dot + p.chart.guide} fill={p.color.chosen} stroke={p.color.page} strokeWidth={p.chart.ring} />}
        </Svg>
        {marks.map((mark, index) => (large && index !== marks.length - 1 ? null : (
          <View key={index} {...hidden} style={[s.mark, { top: high(mark) }]}><Turn face={amount(mark, lift)}><Say role="caption" tone="soft">{amount(mark, lift)}</Say></Turn></View>
        )))}
        {MONTH_STARTS.map((month, index) => (index === MONTH_STARTS.length - 1 || (large && index % 2) ? null : (
          <View key={month.label} {...hidden} style={[s.tick, { top: top + plot, height: foot, left: along(month.day) }]}><Say role="meta" tone="soft">{month.label}</Say></View>
        )))}
        <View {...hidden} style={[s.tick, s.tickLast, { top: top + plot, height: foot }]}><Say role="meta" tone="accent" style={lettering.strong}>{buckets[last].label}</Say></View>
        <Slide testID="progress-slide" count={buckets.length} from={1} at={nearest} chosen={picked} onPick={onPick} label="Total since the start" value={`${buckets[picked].words}, ${amount(values[picked], lift)}`} />
      </View>
      <Say role="meta" tone="soft" style={s.under}>Tap or slide to see any date.</Say>
    </View>
  );
}

/* ---------------- minutes ---------------- */

/** True once the block has come on screen. Checks only until then, and works the same on every platform. */
function useSeen() {
  const node = useRef<View | null>(null);
  const [seen, setSeen] = useState(false);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const edge = height - insets.bottom - voice.bar.height - voice.seat.height;
  useEffect(() => {
    if (seen) return undefined;
    const id = setInterval(() => node.current?.measureInWindow((_x, y, _width, tall) => { if (tall > 0 && y + tall * p.minutes.seenShare < edge) setSeen(true); }), p.motion.seenEvery);
    return () => clearInterval(id);
  }, [seen, edge]);
  return { node, seen };
}

function Minutes({ total, hint, items, shared }: Stretches & { shared?: { picked: number | null; choose: (index: number | null) => void } }) {
  const { width, gutter, large } = useFlowEnv();
  const { node, seen } = useSeen();
  const [own, setOwn] = useState<number | null>(null);
  const picked = shared ? shared.picked : own;
  const setPicked = shared ? shared.choose : setOwn;
  const one = picked !== null ? items[picked] : total === null ? items[items.length - 1] : null;
  const over = one?.head ?? total ?? '';
  const parts = one ? [one] : items;
  const add = (of: (item: Stretch) => number) => parts.reduce((sum, item) => sum + of(item), 0);
  const [long, snack] = [add((item) => item.long), add((item) => item.snack)];
  const most = Math.max(...items.map((item) => item.long + item.snack));
  const column = (width - 2 * gutter) / items.length;
  const [head, foot] = large ? [p.minutes.numberLarge, p.minutes.labelLarge] : [p.minutes.number, p.minutes.label];
  const plot = large ? p.minutes.plotLarge : p.minutes.plot;
  const choose = (index: number) => setPicked(index === picked ? null : index);
  // More than a week of columns is too narrow to tap one by one, so a tap or a slide picks the nearest.
  const crowded = items.length > p.minutes.most;
  const list = one?.list.length ? `${one.list.join('. ')}.` : one && !long && !snack ? 'A rest day.' : hint;
  // Two lines are kept for what was done, so nothing moves when a day is tapped.
  const line = useTextPoints('body')?.lineHeight ?? t.type.body.lineHeight;
  return (
    <View ref={node} collapsable={false} style={s.minutes}>
      <View style={s.minutesHead}>
        <Count value={long + snack} format={hoursWords} role="exerciseTitle" style={lettering.display} testID="progress-minutes" />
        <Turn face={over} style={s.shrink}><Say role="body" tone="soft">{over}</Say></Turn>
      </View>
      <View style={s.keys}>
        <Key color={p.color.long} words="Workouts and walks" minutes={long} />
        <Key color={p.color.snack} words="Exercise snacks" minutes={snack} />
      </View>
      <View style={[s.stems, { height: head + plot + foot }]}>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          const focus = index === picked || (last && picked === null);
          const named = large ? index === 0 || focus || (last && picked !== items.length - 2) : !crowded || (items.length - 1 - index) % 2 === 0;
          return (
            <Stem key={index} item={item} index={index} width={column} plot={plot} foot={foot} most={most} seen={seen} still={crowded} named={named} numbered={!large ? !crowded || focus : focus}
              chosen={index === picked} quiet={picked !== null && index !== picked} onPress={() => choose(index)} />
          );
        })}
        {crowded ? <Slide testID="progress-minutes-slide" count={items.length} at={(at) => Math.floor(at / column)} chosen={picked} onPick={setPicked} label="Minutes, month by month" value={`${hoursWords(long + snack)} ${over}`} /> : null}
      </View>
      <Turn face={list} style={[s.under, { minHeight: 2 * Number(line) }]}><Say role={list === hint ? 'meta' : 'body'} tone={list === hint ? 'soft' : 'ink'}>{list}</Say></Turn>
    </View>
  );
}

/** What a colour stands for, in words, with its minutes. */
function Key({ color, words, minutes }: { color: string; words: string; minutes: number }) {
  return (
    <View style={s.key}>
      <View {...hidden} style={[s.keyMark, { backgroundColor: color }]} />
      <View style={s.keyWords}>
        <Say role="body" tone="soft">{words}</Say>
        <Count value={minutes} format={hoursWords} role="body" strong />
      </View>
    </View>
  );
}

/** One slim column: workouts and walks below, snacks as their own piece on top. A rest day is a small mark on the line. */
function Stem({ item, index, width, plot, foot, most, seen, still, named, numbered, chosen, quiet, onPress }: {
  item: Stretch; index: number; width: number; plot: number; foot: number; most: number; seen: boolean; still: boolean; named: boolean; numbered: boolean; chosen: boolean; quiet: boolean; onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const total = item.long + item.snack;
  const m = p.minutes;
  const room = plot - m.gap;
  const long = item.long ? Math.max(m.least, (item.long / most) * room) : 0;
  const snack = item.snack ? Math.max(m.least, (item.snack / most) * room) : 0;
  const base = useSharedValue(reduce ? 1 : 0);
  const cap = useSharedValue(reduce ? 1 : 0);
  const dim = useSharedValue(1);
  useEffect(() => {
    if (!seen || reduce) return;
    const wait = index * p.motion.stemStagger;
    base.value = withDelay(wait, withSpring(1, p.motion.rise));
    cap.value = withDelay(wait + p.motion.snackAfter, withSpring(1, p.motion.rise));
  }, [seen, reduce, index, base, cap]);
  useEffect(() => { dim.value = withTiming(quiet ? p.opacity.quiet : 1, fadeTiming(reduce)); }, [quiet, reduce, dim]);
  const lift = long ? long + m.gap : 0;
  const low = useAnimatedStyle(() => ({ height: Math.max(0, long * base.value) }));
  const high = useAnimatedStyle(() => ({ height: Math.max(0, snack * cap.value), transform: [{ translateY: -lift * base.value }] }));
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: -(lift * base.value + snack * cap.value) - p.chart.numberGap }] }));
  const body = useAnimatedStyle(() => ({ opacity: dim.value }));
  const left = (width - m.stem) / 2;
  const inside = (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, body]}>
        {total ? null : <View style={[s.rest, { bottom: foot, left: (width - m.rest) / 2 }]} />}
        <Animated.View style={[s.stem, s.stemLong, { bottom: foot, left }, low]} />
        <Animated.View style={[s.stem, s.stemSnack, { bottom: foot, left }, high]} />
      </Animated.View>
      {total && numbered ? <Animated.View style={[s.rider, { bottom: foot }, ride]}><Say role="meta" tone={quiet ? 'soft' : 'ink'} style={s.oneLine}>{total}</Say></Animated.View> : null}
      {named ? <View style={[s.foot, { height: foot }]}><Say role="meta" tone={item.now ? 'accent' : chosen ? 'ink' : 'soft'} style={[s.oneLine, (chosen || item.now) && lettering.strong]}>{item.label}</Say></View> : null}
    </>
  );
  if (still) return <View {...hidden} style={{ width }}>{inside}</View>;
  return (
    <Pressable testID={`progress-day-${index}`} accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => { haptic('selection'); onPress(); }}
      accessibilityLabel={`${item.words}, ${total ? `${item.long} minutes of workouts and walks, ${item.snack} minutes of snacks` : 'rest day'}`} style={{ width }}>
      <View {...hidden} style={StyleSheet.absoluteFill}>{inside}</View>
    </Pressable>
  );
}

/* ---------------- styles ---------------- */

const s = StyleSheet.create({
  page: { gap: p.gap },
  shrink: { flexShrink: 1, minWidth: 0 },
  oneLine: { textAlign: 'center', flexShrink: 0 },

  frame: { marginHorizontal: -p.frame.out, paddingHorizontal: p.frame.out, paddingVertical: p.frame.paddingY, gap: p.small },
  note: { marginTop: -p.tight },
  headline: { gap: p.hair },
  fact: { minHeight: 2 * t.type.body.lineHeight },
  number: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: p.total.unitGap },
  figures: { letterSpacing: p.total.spacing, fontVariant: ['proportional-nums'] },
  total: { fontSize: p.total.size, lineHeight: p.total.line },
  totalCompact: { fontSize: p.total.compactSize, lineHeight: p.total.compactLine },

  lifts: { flexDirection: 'row', gap: p.lift.gap },
  liftsWrap: { flexWrap: 'wrap' },
  lift: {
    flexGrow: 1, minHeight: p.lift.minHeight, borderRadius: p.lift.radius, borderCurve: 'continuous', paddingHorizontal: p.lift.paddingX, paddingVertical: p.lift.paddingY,
    alignItems: 'center', justifyContent: 'center',
  },
  liftHalf: { flexBasis: p.minutes.half },
  onChalk: { color: voice.color.pine },
  onChalkSoft: { color: p.color.pineSoft },

  under: { marginTop: p.small },
  base: { position: 'absolute', left: 0, right: 0, height: p.chart.base, backgroundColor: p.color.base },
  column: { position: 'absolute', top: 0, bottom: 0 },
  clip: { position: 'absolute', overflow: 'hidden' },
  bar: { ...StyleSheet.absoluteFill, borderTopLeftRadius: p.chart.barRadius, borderTopRightRadius: p.chart.barRadius, borderCurve: 'continuous', overflow: 'hidden' },
  barPlanned: { backgroundColor: p.color.now, opacity: p.opacity.planned },
  rider: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end' },

  footFirst: { right: 'auto', width: p.chart.tagWidth, alignItems: 'flex-start' },
  footLast: { left: 'auto', width: p.chart.tagWidth, alignItems: 'flex-end' },

  mark: { position: 'absolute', left: 0, width: p.chart.markWidth },
  tick: { position: 'absolute', width: p.chart.tagWidth, alignItems: 'flex-start', justifyContent: 'flex-end' },
  tickLast: { right: 0, alignItems: 'flex-end' },

  minutes: { gap: p.small, marginTop: p.wide },
  minutesHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.small },
  keys: { gap: p.hair },
  key: { flexDirection: 'row', alignItems: 'baseline', gap: p.small },
  keyWords: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.small },
  keyMark: { width: p.minutes.keyW, height: p.minutes.keyH, borderRadius: p.minutes.keyRadius },
  stems: { flexDirection: 'row', alignItems: 'stretch' },
  stem: { position: 'absolute', width: p.minutes.stem, borderRadius: p.minutes.radius },
  stemLong: { backgroundColor: p.color.long },
  stemSnack: { backgroundColor: p.color.snack },
  rest: { position: 'absolute', width: p.minutes.rest, height: p.minutes.rest, borderRadius: p.minutes.rest, backgroundColor: p.color.guide },
});
