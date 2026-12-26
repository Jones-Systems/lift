// Design 2, The Climb: one line of everything lifted so far, drawn as a hill you are walking up, with the period before
// as the hill behind it. The time ranges sit in the hill itself. Minutes stand underneath as slim bars on the same days.
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import type { FigureMovement } from '../shared/illustration';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { AXIS_MAX_SCALE, chartLine, chartOpacity, chartSize } from './charttokens';
import {
  bucketsFor, climb, didText, filterLabel, longDate, measureMark, measureText, plural, RANGE_LABEL, RANGES, sameStretchBefore, sessionsIn,
  shortDate, timeSpoken, timeText, totalsOf, dateOf, weightText, type Bucket, type ClimbPoint, type CountedSession, type Exercise, type Period, type Totals, type Unit,
} from './model';
import { BigFigure, AxisText, bodyNote, Chip, Key, labelEvery, movementFor, Mover, NewAccount, nothingHere, onASlope, openPoint, Arrive, Pager, PointTag, Scrubber, TopRow, TotalHead, useChartTheme, useRoomy, useSeen, useSlice, useWidth, type ProgressProps } from './parts';
import { smoothPath, under, type Point } from './paths';
import { Sections } from './sections';


const size = chartSize.climb;

export function ClimbProgress(props: ProgressProps & { onLift: (exercise: Exercise) => void }) {
  const { log, unit, onUnit, range, onRange, onHistory, onStart, filter, onChoose, favorites } = props;
  const roomy = useRoomy();
  const slice = useSlice(log, range, filter);
  const { period, totals, sessions, noWeight } = slice;
  const [at, setAt] = useState<number | null>(null);
  const points = useMemo(() => climb(sessions), [sessions]);
  const before = useMemo(() => {
    const stretch = sameStretchBefore(log, period);
    if (!stretch) return null;
    const all = sessionsIn(log, stretch.whole.start, stretch.whole.end, filter);
    return { period: stretch.whole, points: climb(all), then: totalsOf(all.filter(({ session }) => session.day <= stretch.end)) };
  }, [log, period, filter]);
  const top = <TopRow unit={unit} onUnit={onUnit} onHistory={() => onHistory(null)} />;
  if (!log.sessions.length) return <>{top}<NewAccount onStart={onStart} line="Each workout adds to the one before it, and you’ll see the climb here." /></>;

  const read = (point: ClimbPoint) => (noWeight ? point.reps : point.pounds);
  const shown = noWeight ? totals.reps : totals.pounds;
  const name = filter.kind === 'all' ? null : filterLabel(log, filter);
  const empty = totals.sets === 0 ? nothingHere(period, name) : null;
  const move = (offset: number) => { slice.setOffset(offset); setAt(null); };
  const beforeNow = before ? (noWeight ? before.then.reps : before.then.pounds) : 0;
  const gap = shown - beforeNow;
  const measure = noWeight ? 'reps' as const : 'weight' as const;
  return (
    <>
      {top}
      <View style={s.heading}>
        <TotalHead title={`${noWeight ? 'Body weight reps' : 'Lifted'} ${range === 'lifetime' ? 'since you started' : slice.offset > 1 ? `in ${period.name}` : period.name}`} log={log} filter={filter} onChoose={onChoose} />
        {empty ? (
          <View testID="pc-empty" style={s.words}><Txt role="pageTitle">{empty.title}</Txt><Txt tone="secondary">{empty.body}</Txt></View>
        ) : <View style={s.words}><BigFigure>{measureText(shown, measure, unit)}</BigFigure></View>}
      </View>
      <Hills key={`${period.start}:${JSON.stringify(filter)}`} period={period} today={log.today} points={points} before={before} read={read} unit={unit} noWeight={noWeight}
        movement={onASlope(movementFor(log, filter, favorites))} at={at === null ? null : Math.min(at, points.length - 1)} onAt={setAt}
        onOpen={(day) => openPoint(sessions.filter(({ session }) => session.day === day), { start: day, end: day, title: longDate(day) }, props)} label={filterLabel(log, filter)} roomy={roomy}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Time range" style={s.ranges}>
          {RANGES.map((value) => <RangeStone key={value} label={RANGE_LABEL[value]} testID={`pc-range-${value}`} on={value === range} onPress={() => { move(0); onRange(value); }} />)}
        </View>
      </Hills>
      <Pager title={period.title} back={slice.back} forward={slice.forward} onBack={() => move(slice.offset + 1)} onForward={() => move(slice.offset - 1)} style={s.pager} />
      <View style={s.below}>
        {!empty && before && beforeNow > 0 ? (
          <Txt testID="pc-compare">
            {Math.abs(gap) < beforeNow * 0.01 ? 'Level with ' : <><Txt role="bodyStrong">{`${measureText(Math.abs(gap), measure, unit)} ${gap > 0 ? 'ahead of' : 'behind'}`}</Txt>{' '}</>}
            {`${slice.offset ? before.period.title : before.period.name}${log.today < period.end ? ' at this point' : ''}. That’s the pale hill.`}
          </Txt>
        ) : null}
        {noWeight ? <Txt role="meta" tone="secondary" testID="pc-no-weight">Body weight moves have no lifted weight to add up, so this climb counts reps.</Txt> : null}
        {!noWeight && totals.bodySets ? <Txt role="meta" tone="secondary">{bodyNote(totals)}</Txt> : null}
      </View>
      {empty ? null : <Effort period={period} sessions={sessions} name={name} />}
      <Sections {...props} />
    </>
  );
}

function RangeStone({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  const theme = useChartTheme();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => { selectionHaptic(); onPress(); }} style={s.rangeTarget}>
      <View style={[s.range, on && { backgroundColor: theme.onHill }]}><Txt role="bodyStrong" style={{ color: on ? t.color.ink : theme.onHill }}>{label}</Txt></View>
    </Pressable>
  );
}

function Hills({ period, today, points, before, read, unit, noWeight, at, onAt, onOpen, movement, label, roomy, children }: {
  period: Period; today: number; points: readonly ClimbPoint[]; before: { period: Period; points: readonly ClimbPoint[] } | null; read: (point: ClimbPoint) => number;
  unit: Unit; noWeight: boolean; at: number | null; onAt: (index: number) => void; onOpen: (day: number) => void; movement: FigureMovement; label: string; roomy: boolean; children: ReactNode;
}) {
  const theme = useChartTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, onLayout] = useWidth(L.viewport.width);
  const height = roomy ? size.bigTextHeight : size.height;
  const skyRoom = roomy ? size.bigTextSky : size.sky;
  const floor = height - (roomy ? size.bigTextGround : size.ground);
  // The climb stops at today, so it always reaches the edge, and the hill behind is cut at the same point.
  const now = Math.min(today, period.end);
  const days = now - period.start + 1;
  const behind = (before?.points ?? []).filter((point) => point.day - (before?.period.start ?? 0) < days || now === period.end);
  const most = Math.max(...points.map(read), ...behind.map(read), 1);
  const y = (value: number) => floor - (value / most) * (floor - skyRoom);
  // A day's lifting is done by the end of that day, so a point sits at the day's right-hand edge.
  const x = (day: number, start: number, span: number) => ((day - start + 1) / span) * width;
  const own = walk(points.map((point) => ({ x: x(point.day, period.start, days), y: y(read(point)) })), y(0), width / days);
  const last = own[own.length - 1];
  const edge = x(now, period.start, days);
  if (points.length && edge > last.x + 1) own.push({ x: edge, y: last.y });
  // The hill before is laid over the same calendar positions; a longer month runs off the edge rather than being squeezed.
  const back: Point[] = before && behind.length ? walk(behind.map((point) => ({ x: x(point.day, before.period.start, days), y: y(read(point)) })), y(0), width / days) : [];
  if (back.length) back.push({ x: Math.max(width, back[back.length - 1].x + 1), y: back[back.length - 1].y });
  const point = points[at ?? points.length - 1];
  const mark = point ? { x: x(point.day, period.start, days), y: y(read(point)) } : own[0];
  // The figure stands on the hill a little before the top, with its feet on the line.
  const stand = width - size.figureFromEdge;
  const next = Math.max(1, own.findIndex((step) => step.x >= stand));
  const [left, right] = [own[next - 1], own[next] ?? own[next - 1]];
  const underfoot = left.y + (right.y - left.y) * (right.x > left.x ? Math.min(1, (stand - left.x) / (right.x - left.x)) : 0);
  const ticks = axisFor(period).filter(({ day, label: text }) => day <= now && width - ((day - period.start) / days) * width > text.length * t.space.s8 * (roomy ? AXIS_MAX_SCALE : 1));
  return (
    <View onLayout={onLayout} style={[{ height }, !roomy && s.overlap]}>
      <Scrubber testID="pc-climb" xs={points.map(({ day }) => x(day, period.start, days))} index={at ?? -1} onIndex={onAt} style={StyleSheet.absoluteFill}
        label={`${label}, running total, ${period.title}`} value={point ? `${longDate(point.day)}: ${noWeight ? plural(point.reps, 'rep') : weightText(point.pounds, unit)}` : 'Nothing logged'}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={theme.hillTop} /><Stop offset="1" stopColor={theme.hill} /></LinearGradient>
            <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={theme.hillBefore} /><Stop offset="1" stopColor={theme.sky} /></LinearGradient>
            <RadialGradient id={`${id}s`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0.3" stopColor={theme.sunGlow} stopOpacity={chartOpacity.glow} /><Stop offset="1" stopColor={theme.sunGlow} stopOpacity={0} /></RadialGradient>
          </Defs>
          <Circle cx={width - size.sun * 1.7} cy={Math.max(skyRoom - size.sun * 0.7, size.sun)} r={size.sun * 2.2} fill={`url(#${id}s)`} />
          <Circle cx={width - size.sun * 1.7} cy={Math.max(skyRoom - size.sun * 0.7, size.sun)} r={size.sun} fill={theme.sun} />
          {back.length ? <Path d={under(back, floor)} fill={`url(#${id}b)`} /> : null}
        </Svg>
        {/* Behind the hill, so the ground covers the soles of its feet. */}
        {own.length > 1 && !roomy && at === null ? <Mover movement={movement} size={chartSize.figure.hill} style={[s.walker, { left: stand - chartSize.figure.hill / 2, top: underfoot - chartSize.figure.hill * size.feet }]} /> : null}
        <Arrive style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            <Path d={`M0 ${floor} H${width} V${height - size.sway} C${width * 0.72} ${height + size.sway * 0.5} ${width * 0.34} ${height - size.sway * 2} 0 ${height - size.sway * 0.4} Z`} fill={theme.hill} />
            {own.length > 1 ? (
              <G>
                <Path d={under(own, floor + chartLine.hair)} fill={`url(#${id}h)`} />
                <Path d={smoothPath(own)} stroke={theme.hill} strokeWidth={chartLine.trail} fill="none" strokeLinecap="round" />
                {back.length ? <Path d={smoothPath(back)} stroke={theme.hillBefore} strokeWidth={size.back} fill="none" opacity={chartOpacity.glow} /> : null}
                <Path d={`M${mark.x} ${mark.y} V${floor}`} stroke={theme.onHillSoft} strokeWidth={chartLine.hair} opacity={chartOpacity.glow} />
              </G>
            ) : null}
          </Svg>
        </Arrive>
        {own.length > 1 ? (
          <Arrive kind="fade" delay={motionDuration.base} style={[s.marker, { left: Math.min(mark.x, width - size.marker - 2) - size.marker, top: mark.y - size.marker, backgroundColor: theme.sun, borderColor: theme.hillControl }]} />
        ) : null}
        <View style={[s.ticks, { top: floor }]}>
          {ticks.map(({ day, label: text }) => {
            const left = ((day - period.start) / days) * width;
            return <View key={day} style={[s.tick, { left: Math.max(left, t.space.s8) }]}><AxisText color={theme.onHillSoft}>{text}</AxisText></View>;
          })}
        </View>
      </Scrubber>
      {at !== null && point ? <PointTag x={mark.x} top={Math.max(0, mark.y - size.marker - chartSize.tag.height - chartSize.tag.gap)} width={width} hint="Open the workout"
        label={`${longDate(point.day)} · ${measureMark(read(point) - (at ? read(points[at - 1]) : 0), noWeight ? 'reps' : 'weight', unit)}`} onPress={() => onOpen(point.day)} /> : null}
      <View style={s.inHill} pointerEvents="box-none">{children}</View>
    </View>
  );
}

/** The path from nothing through each day's total. A rest is level ground, so the hill never climbs on days nothing was lifted. */
function walk(steps: readonly Point[], ground: number, dayWidth: number): Point[] {
  const path: Point[] = [{ x: 0, y: ground }];
  const rise = Math.max(dayWidth, size.step);
  for (const step of steps) {
    const from = path[path.length - 1];
    if (step.x - rise > from.x + 1) path.push({ x: step.x - rise, y: from.y });
    path.push(step);
  }
  return path;
}

/** A few dates along the foot of the hill, placed where those days are. */
function axisFor(period: Period): { day: number; label: string }[] {
  const span = period.end - period.start + 1;
  if (period.range === 'week') return bucketsFor(period, 'day').map(({ start, label }) => ({ day: start, label }));
  if (period.range === 'month') return [0, 7, 14, 21].map((step) => ({ day: period.start + step, label: shortDate(period.start + step) }));
  if (period.range === 'year') return bucketsFor(period, 'month').filter((_, index) => index % 3 === 0).map(({ start, label }) => ({ day: start, label }));
  const years = bucketsFor(period, 'year');
  if (years.length > 2) return years.filter(({ start, end }) => (end - start) / span > 0.12).map(({ start, label }) => ({ day: start, label }));
  const months = bucketsFor(period, 'month');
  return months.length > 1 ? months.filter((_, index) => index % Math.ceil(months.length / 5) === 0).map(({ start, label }) => ({ day: start, label })) : [{ day: period.start, label: shortDate(period.start) }];
}

/** Minutes, workouts and snacks: the time behind the climb. */
function Effort({ period, sessions, name }: { period: Period; sessions: readonly CountedSession[]; name: string | null }) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const [width, onLayout] = useWidth(L.frame.contentWidth);
  const [ref, seen] = useSeen();
  const grain = period.range === 'week' || period.range === 'month' ? 'day' : 'month';
  const bars = useMemo(() => bucketsFor(period, grain).map((bucket) => ({ bucket, totals: totalsOf(sessions.filter(({ session }) => session.day >= bucket.start && session.day <= bucket.end)) })), [period, grain, sessions]);
  const totals = useMemo(() => totalsOf(sessions), [sessions]);
  const [counted, setCounted] = useState<'minutes' | 'sessions'>('minutes');
  const all = (own: Totals) => own[counted];
  const small = (own: Totals) => (counted === 'minutes' ? own.snackMinutes : own.snacks);
  const most = Math.max(...bars.map((bar) => all(bar.totals)), 1);
  const best = bars.reduce((top, bar) => (all(bar.totals) > all(top.totals) ? bar : top), bars[0]);
  const slot = width / bars.length;
  const bar = Math.max(2, Math.min(chartSize.effort.maxBar, slot * 0.66));
  // Bars follow one another in, and the last has started within a third of a second however many there are.
  const step = Math.min(motionDuration.stagger, motionDuration.page / bars.length);
  const every = labelEvery(bars.length, width, roomy ? 58 : period.range === 'week' ? 38 : 44);
  const scale = (value: number) => (value / most) * chartSize.effort.height;
  const text = (bucket: Bucket) => (period.range === 'lifetime' ? `${bucket.label} ${String(dateOf(bucket.start).year).slice(2)}` : bucket.label);
  return (
    <View testID="pc-effort" style={s.effort}>
      <Txt role="sectionTitle" accessibilityRole="header" testID="pc-minutes">{counted === 'minutes' ? `${timeText(totals.minutes)} of moving` : plural(totals.sessions, 'session')}</Txt>
      <Txt tone="secondary" testID="pc-counts">{`${didText(totals)}.`}</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel="What the bars show" style={s.counted}>
        <Chip quiet testID="pc-measure-minutes" label="Minutes" on={counted === 'minutes'} onPress={() => setCounted('minutes')} />
        <Chip quiet testID="pc-measure-sessions" label="Sessions" on={counted === 'sessions'} onPress={() => setCounted('sessions')} />
      </View>
      <View ref={ref} accessible accessibilityRole="image" onLayout={onLayout} style={s.bars}
        key={counted} accessibilityLabel={counted === 'sessions' ? `Sessions ${grain === 'day' ? 'each day' : 'each month'}. ${didText(totals)}.` : `Minutes ${grain === 'day' ? 'each day' : 'each month'}. Workouts ${timeSpoken(totals.minutes - totals.snackMinutes)}, snacks ${timeSpoken(totals.snackMinutes)}.`}>
        {bars.map(({ bucket, totals: own }, index) => (
          <View key={bucket.start} style={s.slot}>
            {(bars.length <= 12 && own.minutes) || own === best.totals ? <Arrive kind="fade" play={seen} delay={index * step + motionDuration.base} style={[s.barValue, { bottom: scale(all(own)) + t.space.s24 + t.space.s4 }]}><AxisText strong={own === best.totals}>{measureMark(all(own), counted, 'lb')}</AxisText></Arrive> : null}
            <Arrive play={seen} delay={index * step} style={s.barColumn}>
              {small(own) ? <View style={[s.bar, { width: bar, height: Math.max(scale(small(own)), 3), backgroundColor: theme.kind.snack }]} /> : null}
              {all(own) - small(own) ? <View style={[s.bar, { width: bar, height: scale(all(own) - small(own)), backgroundColor: theme.kind.workout }]} /> : null}
            </Arrive>
            <View style={s.barLabel}>{index % every === 0 && index + every / 2 <= bars.length ? <View style={s.barLabelText}><AxisText>{text(bucket)}</AxisText></View> : null}</View>
          </View>
        ))}
      </View>
      <Key items={[{ label: `Workouts, ${timeText(totals.minutes - totals.snackMinutes)}`, color: theme.kind.workout }, ...(totals.snacks ? [{ label: `Snacks, ${timeText(totals.snackMinutes)}`, color: theme.kind.snack }] : [])]} />
      {name ? <Txt role="meta" tone="secondary">Minutes are for whole sessions that included {name.toLowerCase()}.</Txt> : null}
    </View>
  );
}

const s = StyleSheet.create({
  heading: { paddingHorizontal: L.frame.gutter, zIndex: 1, pointerEvents: 'box-none' },
  words: { pointerEvents: 'none' },
  walker: { position: 'absolute' },
  overlap: { marginTop: -t.space.s48 },
  marker: { position: 'absolute', width: size.marker * 2, height: size.marker * 2, borderRadius: size.marker, borderWidth: chartLine.trail },
  ticks: { position: 'absolute', left: 0, right: 0, height: t.space.s32 },
  tick: { position: 'absolute', top: t.space.s8 },
  inHill: { position: 'absolute', left: 0, right: 0, bottom: t.space.s16 },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', paddingHorizontal: t.space.s12 },
  rangeTarget: { minHeight: chartSize.target, justifyContent: 'center' },
  range: { minHeight: chartSize.unit.height, justifyContent: 'center', paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule },
  pager: { alignSelf: 'center', marginVertical: t.space.s4 },
  below: { paddingHorizontal: L.frame.gutter, gap: t.space.s8 },
  effort: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s32, paddingBottom: t.space.s8, gap: t.space.s8 },
  counted: { flexDirection: 'row', marginLeft: -t.space.s12 },
  bars: { flexDirection: 'row', marginTop: t.space.s8, paddingTop: t.space.s24 },
  barValue: { position: 'absolute', width: t.space.s64, alignItems: 'center' },
  slot: { flex: 1, alignItems: 'center' },
  barColumn: { height: chartSize.effort.height, justifyContent: 'flex-end', gap: chartSize.effort.gap },
  bar: { borderRadius: chartSize.effort.radius },
  barLabel: { height: t.space.s24, alignSelf: 'stretch' },
  barLabelText: { position: 'absolute', left: 0, top: t.space.s4, width: t.space.s64, alignItems: 'flex-start' },
});
