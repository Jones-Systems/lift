// Design 3, Ask: the filters are a sentence. Tap a highlighted word to change it and the answer, the line and the list
// under it follow. The chart can be a line, bars or a plain list of the same numbers.
import { useId, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { chartLine, chartOpacity, chartSize } from './charttokens';
import {
  AREAS, bucketsFor, byExercise, didText, EVERYTHING, filterLabel, measureMark, measureOf, measureText, naturalEnd, plural, recordedExercises, sameFilter, sameStretchBefore, scaleTop, sessionsIn,
  sessionsText, timeText, totalsOf, weightText, type Bucket, type Filter, type Grain, type Measure, type Period, type Range, type Totals, type TrainingLog, type Unit,
} from './model';
import { BigFigure, AxisText, bodyNote, Chip, Key, labelEvery, Arrive, NewAccount, nothingHere, Pager, Scrubber, TextLink, TopRow, useChartTheme, useRoomy, useSeen, useSlice, useWidth, type ProgressProps } from './parts';
import { smoothPath, under } from './paths';

const size = chartSize.ask;
type Slot = 'measure' | 'filter' | 'range';
type Form = 'line' | 'bars' | 'list';
type Asked = 'weight' | 'minutes' | 'sets' | 'sessions';
const ASKED: Record<Asked, string> = { weight: 'the weight I lifted', minutes: 'the time I spent', sets: 'the sets I did', sessions: 'the sessions I did' };
const ASKED_SHORT: Record<Asked, string> = { weight: 'Weight', minutes: 'Minutes', sets: 'Sets', sessions: 'Sessions' };
const WHEN: Record<Range, string> = { week: 'this week', month: 'this month', year: 'this year', lifetime: 'all time' };
type Spot = { bucket: Bucket; totals: Totals; value: number };

/** Fine enough to have a shape, coarse enough to read: days, then months, then quarters. */
function grainFor(period: Period, measure: Measure): Grain {
  if (period.range === 'week') return 'day';
  if (period.range === 'month') return measure === 'sessions' ? 'week' : 'day';
  if (period.range === 'year') return 'month';
  const months = bucketsFor(period, 'month').length;
  return months > 14 ? 'quarter' : months > 3 ? 'month' : 'week';
}

export function AskProgress({ log, unit, onUnit, range, onRange, onHistory, onStart }: ProgressProps) {
  const theme = useChartTheme();
  const [filter, setFilter] = useState<Filter>(EVERYTHING);
  const [asked, setAsked] = useState<Asked>('weight');
  const [open, setOpen] = useState<Slot | null>(null);
  const [chosenForm, setForm] = useState<Form | null>(null);
  // Single days are separate things, so they open as bars; months and quarters open as a line. A choice sticks.
  const form = chosenForm ?? (range === 'week' || range === 'month' ? 'bars' : 'line');
  const [at, setAt] = useState<number | null>(null);
  const [allShares, setAllShares] = useState(false);
  const slice = useSlice(log, range, filter);
  const { period, totals, sessions, noWeight } = slice;
  const measure: Measure = asked === 'weight' && noWeight ? 'reps' : asked;
  const grain = grainFor(period, measure);
  const spots = useMemo<Spot[]>(() => bucketsFor(period, grain).filter(({ start }) => start <= log.today).map((bucket) => {
    const own = totalsOf(sessions.filter(({ session }) => session.day >= bucket.start && session.day <= bucket.end));
    return { bucket, totals: own, value: measureOf(own, measure) };
  }), [period, grain, sessions, measure, log.today]);
  const stretch = useMemo(() => sameStretchBefore(log, period), [log, period]);
  const before = useMemo(() => (stretch ? measureOf(totalsOf(sessionsIn(log, stretch.start, stretch.end, filter)), measure) : 0), [log, stretch, filter, measure]);
  const top = <TopRow unit={unit} onUnit={onUnit} onHistory={() => onHistory(null)} />;
  if (!log.sessions.length) return <>{top}<NewAccount onStart={onStart} line="Log a workout, then ask this page anything about it: weight, minutes, sets or sessions." /></>;

  const total = measureOf(totals, measure);
  const name = filter.kind === 'all' ? null : filterLabel(log, filter);
  const empty = totals.sets === 0 ? nothingHere(period, name) : null;
  const best = spots.reduce<number>((top_, spot, index) => (spot.value > spots[top_].value ? index : top_), 0);
  const index = at === null ? null : Math.min(at, spots.length - 1);
  const spot = index === null ? null : spots[index];
  const settle = () => { setAt(null); setOpen(null); };
  const word = (slot: Slot, text: string) => <Word key={slot} text={text} on={open === slot} testID={`pc-ask-${slot}`} onPress={() => setOpen(open === slot ? null : slot)} />;
  const shares = byExercise(sessions);
  const shareValue = (share: (typeof shares)[number]) => (measure === 'weight' ? share.totals.pounds : measure === 'reps' ? share.totals.reps : measure === 'sets' ? share.totals.sets : share.totals.sessions);
  const ranked = shares.filter((share) => shareValue(share) > 0).sort((a, b) => shareValue(b) - shareValue(a));
  const visible = allShares ? ranked : ranked.slice(0, 5);
  return (
    <>
      {top}
      <View style={s.ask}>
        <View style={s.sentence} accessibilityLabel={`Show me ${ASKED[asked]} for ${name ?? 'everything'}, ${slice.offset ? period.name : WHEN[range]}`}>
          <Plain text="Show me" />{word('measure', ASKED[asked])}<Plain text="on" />{word('filter', name ? name.toLowerCase() : 'everything')}{word('range', slice.offset ? period.name : WHEN[range])}
        </View>
        {open ? (
          <View testID={`pc-choices-${open}`} accessibilityRole="radiogroup" style={s.choices}>
            {open === 'measure' ? (Object.keys(ASKED) as Asked[]).map((value) => <Chip key={value} testID={`pc-measure-${value}`} label={ASKED_SHORT[value]} on={value === asked} onPress={() => { setAsked(value); settle(); }} />) : null}
            {open === 'range' ? (Object.keys(WHEN) as Range[]).map((value) => <Chip key={value} testID={`pc-range-${value}`} label={WHEN[value]} on={value === range && !slice.offset} onPress={() => { slice.setOffset(0); onRange(value); settle(); }} />) : null}
            {open === 'filter' ? <FilterWords log={log} filter={filter} onArea={(next) => { setFilter(next); setAt(null); }} onFilter={(next) => { setFilter(next); settle(); }} /> : null}
          </View>
        ) : null}
      </View>
      <View style={s.answer} accessibilityLiveRegion="polite">
        {empty ? <View testID="pc-empty"><Txt role="pageTitle">{empty.title}</Txt><Txt tone="secondary">{empty.body}</Txt></View> : (
          <>
            <BigFigure>{measureText(spot ? spot.value : total, measure, unit)}</BigFigure>
            <Txt testID="pc-compare">{spot ? `${spot.bucket.name}${spot.totals.sets ? ` · ${sessionsText(spot.totals)} · ${plural(spot.totals.sets, 'set')}` : ''}` : compareLine(total, before, stretch?.whole ?? null, period, log.today)}</Txt>
          </>
        )}
      </View>
      {empty ? null : (
        <>
          <View key={`${period.start}:${measure}:${JSON.stringify(filter)}:${form}`} style={s.chart}>
            {form === 'list' ? <NumberList spots={spots} measure={measure} unit={unit} /> : (
              <Chart form={form} spots={spots} grain={grain} period={period} today={log.today} measure={measure} unit={unit} best={best} at={index} onAt={setAt} />
            )}
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Chart shape" style={s.forms}>
            {(['line', 'bars', 'list'] as const).map((value) => <Chip quiet key={value} testID={`pc-form-${value}`} label={value === 'line' ? 'Line' : value === 'bars' ? 'Bars' : 'List'} on={form === value} onPress={() => { setForm(value); setAt(null); }} />)}
          </View>
        </>
      )}
      {range === 'lifetime' ? null : <Pager title={period.title} back={slice.back} forward={slice.forward} onBack={() => { slice.setOffset(slice.offset + 1); setAt(null); }} onForward={() => { slice.setOffset(slice.offset - 1); setAt(null); }} style={s.pager} />}
      {empty ? null : (
        <View style={s.more}>
          {measure === 'minutes' ? <Key items={[{ label: `Workouts, ${timeText(totals.minutes - totals.snackMinutes)}`, color: theme.kind.workout }, { label: `Snacks, ${timeText(totals.snackMinutes)}`, color: theme.kind.snack }]} /> : null}
          <Txt testID="pc-counts">{`${didText(totals)}, ${measure === 'minutes' && !noWeight ? `${weightText(totals.pounds, unit)} lifted` : timeText(totals.minutes)}.`}</Txt>
          {form === 'line' && grain !== 'day' && spots.length > 1 && naturalEnd(spots[spots.length - 1].bucket, grain) > log.today ? <Txt role="meta" tone="secondary">{`The hollow dot is ${grain === 'quarter' ? 'this quarter' : grain === 'month' ? 'this month' : 'this week'}, still going.`}</Txt> : null}
          {measure === 'reps' ? <Txt role="meta" tone="secondary" testID="pc-no-weight">Body weight moves have no lifted weight to add up, so this counts reps.</Txt> : null}
          {measure === 'weight' && totals.bodySets ? <Txt role="meta" tone="secondary">{bodyNote(totals)}</Txt> : null}
          {name && measure === 'minutes' ? <Txt role="meta" tone="secondary">Minutes are for whole sessions that included {name.toLowerCase()}.</Txt> : null}
          <TextLink testID="pc-see" label="See these in History" onPress={() => onHistory(range === 'lifetime' ? null : { start: period.start, end: period.end, title: period.title })} />
          {ranked.length > 1 && measure !== 'minutes' ? (
            <View testID="pc-shares" style={s.shares}>
              <Txt role="sectionTitle" accessibilityRole="header">{measure === 'weight' ? 'What moved the most' : measure === 'sessions' ? 'What you came back to' : 'What you did most'}</Txt>
              {visible.map((share, order) => (
                <Pressable key={share.exercise.id} testID={`pc-share-${share.exercise.id}`} accessibilityRole="button" onPress={() => { selectionHaptic(); setFilter({ kind: 'exercise', id: share.exercise.id }); setAt(null); }}
                  accessibilityLabel={`${share.exercise.name}, ${measureText(shareValue(share), measure, unit)}. Show only this`} style={({ pressed }) => [s.share, pressed && s.pressed]}>
                  <View style={s.shareWords}><Txt style={s.shrink}>{share.exercise.name}</Txt><Txt role="bodyStrong">{measureText(shareValue(share), measure, unit)}</Txt></View>
                  <ShareBar share={shareValue(share) / shareValue(ranked[0])} order={order} />
                </Pressable>
              ))}
              {ranked.length > 5 ? <TextLink testID="pc-shares-all" label={allShares ? 'Show fewer' : `Show all ${ranked.length}`} icon={allShares ? 'chevron-up' : 'chevron-down'} onPress={() => setAllShares(!allShares)} /> : null}
            </View>
          ) : null}
        </View>
      )}
    </>
  );
}

function compareLine(total: number, before: number, whole: Period | null, period: Period, today: number): string {
  if (!whole) return period.range === 'lifetime' ? period.title : `${period.title}. Nothing earlier to compare with yet.`;
  const then = `${period.offset ? whole.title : whole.name}${today < period.end ? ' at this point' : ''}`;
  if (!before) return `Nothing like this logged in ${whole.title}.`;
  const change = Math.round(((total - before) / before) * 100);
  if (change === 0) return `Level with ${then}.`;
  return `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${then}.`;
}

const Plain = ({ text }: { text: string }) => <Txt role="sectionTitle" style={s.plain}>{text}</Txt>;

/** A changeable word, marked with a swipe of highlighter rather than a box. */
function Word({ text, on, onPress, testID }: { text: string; on: boolean; onPress: () => void; testID: string }) {
  const theme = useChartTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={text} accessibilityHint="Changes what the chart shows" accessibilityState={{ expanded: on }} onPress={onPress} style={s.word}>
      <View>
        <View style={[s.swipe, on && s.swipeOn, { backgroundColor: theme.highlighter }]} />
        <Txt role="sectionTitle">{text}</Txt>
      </View>
    </Pressable>
  );
}

function FilterWords({ log, filter, onArea, onFilter }: { log: TrainingLog; filter: Filter; onArea: (filter: Filter) => void; onFilter: (filter: Filter) => void }) {
  const theme = useChartTheme();
  const exercises = recordedExercises(log);
  const startArea = filter.kind === 'area' ? filter.area : filter.kind === 'exercise' ? exercises.find(({ id }) => id === filter.id)?.area ?? null : null;
  const [area, setArea] = useState(startArea);
  return (
    <>
      <Chip testID="pc-filter-all" label="Everything" on={filter.kind === 'all' && !area} onPress={() => onFilter(EVERYTHING)} />
      {AREAS.filter(({ id }) => exercises.some((exercise) => exercise.area === id)).map(({ id, label }) => (
        <Chip key={id} testID={`pc-filter-${id}`} label={label} dot={theme.area[id]} on={area === id} onPress={() => { setArea(id); onArea({ kind: 'area', area: id }); }} />
      ))}
      {area ? (
        <View style={s.inner}>
          <Chip quiet testID="pc-exercise-all" label={`All ${filterLabel(log, { kind: 'area', area }).toLowerCase()}`} on={sameFilter(filter, { kind: 'area', area })} onPress={() => onFilter({ kind: 'area', area })} />
          {exercises.filter((exercise) => exercise.area === area).map(({ id, name }) => <Chip quiet key={id} testID={`pc-exercise-${id}`} label={name} on={sameFilter(filter, { kind: 'exercise', id })} onPress={() => onFilter({ kind: 'exercise', id })} />)}
        </View>
      ) : null}
    </>
  );
}

function Chart({ form, spots, grain, period, today, measure, unit, best, at, onAt }: {
  form: 'line' | 'bars'; today: number; spots: readonly Spot[]; grain: Grain; period: Period; measure: Measure; unit: Unit; best: number; at: number | null; onAt: (index: number) => void;
}) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [width, onLayout] = useWidth(L.viewport.width);
  // The scale has its own margin on the right, so its numbers never sit on the line.
  const inner = width - size.side - size.scale;
  const floor = size.height - size.bottom;
  const topValue = scaleTop(Math.max(...spots.map(({ value }) => value), 0), measure, unit);
  const slot = inner / spots.length;
  const x = (index: number) => size.side + slot * (index + 0.5);
  const y = (value: number) => floor - (value / topValue) * (floor - size.top);
  // On a daily line a rest day is not a drop to zero: the line joins the days that were trained.
  const kept = spots.map((spot, index) => ({ spot, index })).filter(({ spot }) => grain !== 'day' || spot.totals.sets > 0);
  const line = kept.map(({ spot, index }) => ({ x: x(index), y: y(spot.value) }));
  const every = labelEvery(spots.length, inner, grain === 'day' && period.range === 'week' ? (roomy ? 50 : 38) : grain === 'week' && period.range === 'month' ? 62 : period.range === 'month' ? 58 : grain === 'quarter' ? 62 : roomy ? 44 : 34);
  const barWidth = Math.max(2, Math.min(size.maxBar, slot * 0.7));
  const color = measure === 'minutes' ? theme.kind.workout : theme.mark;
  const mark = at ?? best;
  const flag = Math.max(0, Math.min(x(mark) - t.space.s48, width - 2 * t.space.s48));
  // A month still going is not a drop: the line stops at the last whole one, and this one is a hollow dot on its own.
  const running = form === 'line' && grain !== 'day' && line.length > 1 && naturalEnd(spots[spots.length - 1].bucket, grain) > today;
  const settled = running ? line.slice(0, -1) : line;
  const readable = form === 'line' ? kept : spots.map((spot, index) => ({ spot, index }));
  const position = Math.max(0, readable.findIndex(({ index }) => index === mark));
  const text = (bucket: Bucket) => (grain === 'month' && period.range === 'lifetime' ? `${bucket.label} ’${bucket.name.slice(-2)}` : period.range === 'month' && grain === 'day' ? bucket.name.replace(/^\w+, /, '') : bucket.label);
  return (
    <View onLayout={onLayout}>
      <Scrubber testID="pc-chart" xs={readable.map(({ index }) => x(index))} index={at === null ? -1 : position} onIndex={(next) => onAt(readable[next].index)} style={{ height: size.height }}
        label={`${form === 'line' ? 'Line' : 'Bar'} chart, ${period.title}`} value={`${spots[mark].bucket.name}: ${measureText(spots[mark].value, measure, unit)}`}>
        <Svg width={width} height={size.height} style={StyleSheet.absoluteFill}>
          {[topValue, topValue / 2].map((value) => <Line key={value} x1={size.side} x2={width - size.scale} y1={y(value)} y2={y(value)} stroke={theme.line} strokeWidth={chartLine.hair} />)}
        </Svg>
        <Arrive kind={form === 'line' ? 'draw' : 'rise'} duration={form === 'line' ? motionDuration.value : motionDuration.page} style={s.plot}>
          <Svg width={width} height={size.height}>
            <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={chartOpacity.wash} /><Stop offset="1" stopColor={color} stopOpacity={chartOpacity.washEnd} /></LinearGradient></Defs>
            {form === 'line' ? (
              <>
                <Path d={under(settled, floor)} fill={`url(#${id})`} />
                <Path d={smoothPath(settled)} stroke={color} strokeWidth={size.line} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                {line.length <= 20 ? line.map((point, index) => (running && index === line.length - 1
                  ? <Circle key={point.x} cx={point.x} cy={point.y} r={size.dot} fill={theme.paper} stroke={color} strokeWidth={2} />
                  : <Circle key={point.x} cx={point.x} cy={point.y} r={size.dot} fill={color} stroke={theme.paper} strokeWidth={2} />)) : null}
              </>
            ) : spots.map((spot, index) => <Bar key={spot.bucket.start} spot={spot} x={x(index) - barWidth / 2} width={barWidth} y={y} floor={floor} split={measure === 'minutes'} lit={mark === index} />)}
          </Svg>
        </Arrive>
        {[topValue, topValue / 2].map((value) => <View key={value} style={[s.scale, { top: y(value) }]}><AxisText>{measureMark(value, measure, unit)}</AxisText></View>)}
        {spots[mark].value ? (
          <>
            {form === 'line' ? <View style={[s.picked, { left: x(mark) - size.picked, top: y(spots[mark].value) - size.picked, backgroundColor: color, borderColor: theme.paper }]} /> : null}
            <Arrive kind="fade" delay={motionDuration.page} style={[s.flag, { left: flag, top: y(spots[mark].value) - size.top }]}><View style={[s.flagWords, { backgroundColor: theme.paper }]}><AxisText strong>{at === null ? `Best: ${measureMark(spots[mark].value, measure, unit)}` : measureMark(spots[mark].value, measure, unit)}</AxisText></View></Arrive>
          </>
        ) : null}
      </Scrubber>
      <View style={s.labels}>
        {spots.map(({ bucket }, index) => (index % every === 0 && x(index) + t.space.s24 < width ? <View key={bucket.start} style={[s.label, { left: Math.max(0, x(index) - t.space.s32) }]}><AxisText>{text(bucket)}</AxisText></View> : null))}
      </View>
    </View>
  );
}

function Bar({ spot, x, width, y, floor, split, lit }: { spot: Spot; x: number; width: number; y: (value: number) => number; floor: number; split: boolean; lit: boolean }) {
  const theme = useChartTheme();
  const radius = Math.min(size.barRadius, width / 2);
  const opacity = lit ? 1 : chartOpacity.pressed;
  if (!split) return spot.value ? <Rect x={x} width={width} y={y(spot.value)} height={floor - y(spot.value)} rx={radius} fill={theme.mark} opacity={opacity} /> : null;
  const workouts = spot.totals.minutes - spot.totals.snackMinutes;
  return (
    <>
      {workouts ? <Rect x={x} width={width} y={y(workouts)} height={floor - y(workouts)} rx={radius} fill={theme.kind.workout} opacity={opacity} /> : null}
      {spot.totals.snackMinutes ? <Rect x={x} width={width} y={y(spot.totals.minutes)} height={Math.max(y(workouts) - y(spot.totals.minutes) - 1, 2)} rx={Math.min(radius, 3)} fill={theme.kind.snack} /> : null}
    </>
  );
}

function ShareBar({ share, order }: { share: number; order: number }) {
  const theme = useChartTheme();
  const [ref, seen] = useSeen();
  return (
    <View ref={ref} style={s.shareBar}>
      <Arrive kind="draw" play={seen} delay={order * motionDuration.stagger}><View style={[s.shareBar, { width: `${Math.max(2, share * 100)}%`, backgroundColor: theme.mark }]} /></Arrive>
    </View>
  );
}

/** The same numbers with no drawing at all, newest first. */
function NumberList({ spots, measure, unit }: { spots: readonly Spot[]; measure: Measure; unit: Unit }) {
  return (
    <View testID="pc-list" style={s.list}>
      {[...spots].reverse().filter(({ totals }) => totals.sets > 0).map(({ bucket, value, totals }) => (
        <View key={bucket.start} accessible style={s.listRow}>
          <View style={s.shrink}><Txt>{bucket.name}</Txt><Txt role="meta" tone="secondary">{sessionsText(totals)}</Txt></View>
          <Txt role="bodyStrong">{measureText(value, measure, unit)}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  ask: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s12 },
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s12 },
  plain: { paddingVertical: t.space.s4 },
  word: { minHeight: chartSize.target, justifyContent: 'center' },
  swipe: { position: 'absolute', left: -t.space.s4, right: -t.space.s4, bottom: t.space.s2, height: size.highlighter, borderRadius: t.space.s4, transform: [{ rotate: '-0.8deg' }] },
  swipeOn: { height: '100%' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, paddingTop: t.space.s8, paddingBottom: t.space.s4 },
  inner: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  answer: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s12 },
  chart: { paddingTop: t.space.s8 },
  plot: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%' },
  scale: { position: 'absolute', right: t.space.s8, width: size.scale - t.space.s12, marginTop: -t.space.s8 },
  picked: { position: 'absolute', width: size.picked * 2, height: size.picked * 2, borderRadius: size.picked, borderWidth: chartLine.trail },
  flag: { position: 'absolute', width: 2 * t.space.s48, alignItems: 'center' },
  flagWords: { paddingHorizontal: t.space.s4, borderRadius: t.space.s8 },
  labels: { height: t.space.s24 },
  label: { position: 'absolute', width: t.space.s64, alignItems: 'center' },
  forms: { flexDirection: 'row', justifyContent: 'center', gap: t.space.s4 },
  pager: { alignSelf: 'center' },
  more: { paddingHorizontal: L.frame.gutter, gap: t.space.s8, paddingTop: t.space.s8 },
  shares: { paddingTop: t.space.s20, gap: t.space.s4 },
  share: { minHeight: chartSize.target, justifyContent: 'center', gap: t.space.s4, paddingVertical: t.space.s8 },
  shareWords: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: t.space.s12 },
  shareBar: { height: size.share, borderRadius: size.share },
  shrink: { flexShrink: 1 },
  pressed: { opacity: chartOpacity.pressed },
  list: { paddingHorizontal: L.frame.gutter },
  listRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: t.space.s12, paddingVertical: t.space.s8 },
});
