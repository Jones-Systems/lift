// Design 1, Stacks: vertical bars built from stones on a mat. In a week every stone is one set; over longer stretches
// every stone is one muscle group's share. A column's height is always its true total: only widths and tilts are loose.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { motionDuration } from '../shared/motion';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { chartOpacity, chartSize } from './charttokens';
import {
  AREAS, bucketsFor, didText, EVERYTHING, filterLabel, measureMark, measureOf, measureText, offsetOf, plural, RANGE_LABEL, RANGES, recordedExercises, sameFilter,
  sessionsText, timeText, totalsOf, weightText, type Area, type Bucket, type CountedSession, type Filter, type Grain, type Measure, type Period, type Totals, type Unit,
} from './model';
import { BigFigure, AxisText, bodyNote, Chip, Key, labelEvery, Arrive, NewAccount, nothingHere, Pager, TextLink, TopRow, useChartTheme, useRoomy, useSlice, useWidth, type ProgressProps } from './parts';
import { matPath } from './paths';

const size = chartSize.stacks;
const LANDING = motionDuration.ceiling;
type Stone = { key: string; value: number; color: string };
type Column = { bucket: Bucket; sessions: CountedSession[]; totals: Totals; value: number; stones: Stone[] };

/** Weeks show days, months show weeks, years show months. A short lifetime shows months until it has years to show. */
function grainFor(period: Period): Grain {
  if (period.range !== 'lifetime') return ({ week: 'day', month: 'week', year: 'month' } as const)[period.range];
  return bucketsFor(period, 'year').length > 2 ? 'year' : 'month';
}

export function StacksProgress({ log, unit, onUnit, range, onRange, onHistory, onStart }: ProgressProps) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const [filter, setFilter] = useState<Filter>(EVERYTHING);
  const [wanted, setWanted] = useState<'weight' | 'minutes'>('weight');
  const [picked, setPicked] = useState<string | null>(null);
  const slice = useSlice(log, range, filter);
  const { period, totals } = slice;
  const measure: Measure = wanted === 'minutes' ? 'minutes' : slice.noWeight ? 'reps' : 'weight';
  const grain = grainFor(period);
  const columns = useMemo<Column[]>(() => bucketsFor(period, grain).map((bucket) => {
    const sessions = slice.sessions.filter(({ session }) => session.day >= bucket.start && session.day <= bucket.end);
    const own = totalsOf(sessions);
    return { bucket, sessions, totals: own, value: measureOf(own, measure), stones: stonesFor(sessions, measure, grain, theme.area, theme.kind) };
  }), [period, grain, slice.sessions, measure, theme]);
  // The chart opens on the latest column with something in it.
  const latest = [...columns].reverse().find((column) => column.value > 0);
  const chosen = columns.find((column) => String(column.bucket.start) === picked) ?? latest;
  const area = filter.kind === 'area' ? filter.area : filter.kind === 'exercise' ? log.exercises.find(({ id }) => id === filter.id)?.area : null;
  const exercises = recordedExercises(log);
  const show = (next: Filter) => { setFilter(next); };
  const change = (next: typeof range) => { slice.setOffset(0); setPicked(null); onRange(next); };
  const step = (by: number) => { slice.setOffset(slice.offset + by); setPicked(null); };
  const top = <TopRow unit={unit} onUnit={onUnit} onHistory={() => onHistory(null)} />;
  if (!log.sessions.length) return <>{top}<NewAccount onStart={onStart} line="Every set you log becomes a stone on this mat, stacked by day." /></>;

  const name = filter.kind === 'all' ? null : filterLabel(log, filter);
  const empty = totals.sets === 0 ? nothingHere(period, name) : null;
  return (
    <>
      {top}
      <View accessibilityRole="radiogroup" accessibilityLabel="Time range" style={s.ranges}>
        {RANGES.map((value) => (
          <Pressable key={value} testID={`pc-range-${value}`} accessibilityRole="radio" accessibilityState={{ checked: value === range }}
            onPress={() => { selectionHaptic(); change(value); }} style={s.range}>
            <Txt role={value === range ? 'sectionTitle' : 'body'} tone={value === range ? 'ink' : 'secondary'}>{RANGE_LABEL[value]}</Txt>
          </Pressable>
        ))}
      </View>
      <View style={s.gutter}>
        {empty ? (
          <View testID="pc-empty" style={s.headline}><Txt role="pageTitle">{empty.title}</Txt><Txt tone="secondary">{empty.body}</Txt></View>
        ) : (
          <View style={s.headline}>
            <BigFigure>{measureText(measureOf(totals, measure), measure, unit)}</BigFigure>
            <Txt>{`${measure === 'weight' ? 'lifted' : measure === 'minutes' ? 'spent moving' : 'done with your own body weight'}${range === 'lifetime' ? ' so far' : slice.offset > 1 ? '' : ` ${period.name}`}${name ? `, ${name.toLowerCase()}` : ''}`}</Txt>
            <Txt role="meta" tone="secondary" testID="pc-counts">
              {[didText(totals), measure === 'minutes' ? (slice.noWeight ? '' : weightText(totals.pounds, unit)) : timeText(totals.minutes)].filter(Boolean).join(', ')}
            </Txt>
          </View>
        )}
      </View>
      <View style={[s.controls, roomy && s.controlsRoomy]}>
        <Pager title={period.title} back={slice.back} forward={slice.forward} onBack={() => step(1)} onForward={() => step(-1)} style={s.pager} />
        <View accessibilityRole="radiogroup" accessibilityLabel="What the stacks show" style={s.measures}>
          <Chip quiet testID="pc-measure-weight" label={slice.noWeight ? 'Reps' : 'Weight'} on={wanted === 'weight'} onPress={() => setWanted('weight')} />
          <Chip quiet testID="pc-measure-minutes" label="Minutes" on={wanted === 'minutes'} onPress={() => setWanted('minutes')} />
        </View>
      </View>
      <Chart key={`${period.start}:${measure}:${JSON.stringify(filter)}`} columns={columns} period={period} grain={grain} measure={measure} unit={unit}
        chosen={chosen} onPick={(column) => setPicked(String(column.bucket.start))} />
      {measure === 'minutes' ? (
        <View style={[s.gutter, s.keyRow]}><Key items={[{ label: 'Workouts', color: theme.kind.workout }, { label: 'Snacks', color: theme.kind.snack }]} /></View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={s.chipRow}>
        <Chip testID="pc-filter-all" label="All" on={filter.kind === 'all'} onPress={() => show(EVERYTHING)} />
        {AREAS.filter(({ id }) => exercises.some((exercise) => exercise.area === id)).map(({ id, label }) => (
          <Chip key={id} testID={`pc-filter-${id}`} label={label} dot={theme.area[id]} on={area === id} onPress={() => show({ kind: 'area', area: id })} />
        ))}
      </ScrollView>
      {area ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          <Chip quiet testID="pc-exercise-all" label={`All ${filterLabel(log, { kind: 'area', area }).toLowerCase()}`} on={filter.kind === 'area'} onPress={() => show({ kind: 'area', area })} />
          {exercises.filter((exercise) => exercise.area === area).map(({ id, name: label }) => {
            const one: Filter = { kind: 'exercise', id };
            return <Chip quiet key={id} testID={`pc-exercise-${id}`} label={label} on={sameFilter(filter, one)} onPress={() => show(one)} />;
          })}
        </ScrollView>
      ) : null}
      <View style={[s.gutter, s.reading]}>
        {chosen && chosen.totals.sets ? <Reading column={chosen} grain={grain} unit={unit} noWeight={slice.noWeight} onHistory={onHistory}
          onOpen={range === 'week' ? undefined : () => openInside(chosen.bucket, range)} /> : null}
        {measure === 'weight' && totals.bodySets ? <Txt role="meta" tone="secondary">{grain === 'day' ? 'Each stone is a set. Bubbles are body weight sets: they count, just not as weight.' : bodyNote(totals)}</Txt> : null}
        {measure === 'weight' && !totals.bodySets && grain === 'day' && totals.sets ? <Txt role="meta" tone="secondary">Each stone is a set.</Txt> : null}
        {measure === 'reps' ? <Txt role="meta" tone="secondary" testID="pc-no-weight">Body weight moves have no lifted weight to add up, so these stacks count reps.</Txt> : null}
        {measure === 'minutes' && name ? <Txt role="meta" tone="secondary">Minutes are for whole sessions that included {name.toLowerCase()}.</Txt> : null}
      </View>
    </>
  );

  /** Tapping into a stack: a year opens one of its months, a month one of its weeks. */
  function openInside(bucket: Bucket, from: typeof range) {
    const inner = from === 'lifetime' && grain === 'year' ? 'year' : from === 'month' ? 'week' : 'month';
    const offset = offsetOf(log, inner, bucket.start);
    setPicked(null);
    onRange(inner);
    slice.setOffset(offset);
  }
}

function stonesFor(sessions: readonly CountedSession[], measure: Measure, grain: Grain, area: Record<Area, string>, kind: { workout: string; snack: string }): Stone[] {
  if (measure === 'minutes') {
    if (grain === 'day') return sessions.map(({ session }) => ({ key: session.id, value: session.minutes, color: kind[session.kind] }));
    const totals = totalsOf(sessions);
    return [{ key: 'workout', value: totals.minutes - totals.snackMinutes, color: kind.workout }, { key: 'snack', value: totals.snackMinutes, color: kind.snack }].filter(({ value }) => value > 0);
  }
  const worth = (pounds: number, reps: number) => (measure === 'reps' ? reps : pounds);
  const sets = sessions.flatMap(({ session, sets: own }) => own.map((counted, index) => ({ ...counted, key: `${session.id}:${index}` })));
  const ordered = AREAS.flatMap(({ id }) => sets.filter(({ exercise }) => exercise.area === id));
  if (grain === 'day') return ordered.map(({ key, pounds, set, exercise }) => ({ key, value: worth(pounds, set.reps), color: area[exercise.area] })).filter(({ value }) => value > 0);
  return AREAS.map(({ id }) => ({
    key: id, color: area[id], value: ordered.reduce((sum, { exercise, pounds, set }) => sum + (exercise.area === id ? worth(pounds, set.reps) : 0), 0),
  })).filter(({ value }) => value > 0);
}

/** A fixed, small wobble per stone, so stacks look placed by hand and never change between renders. */
const wobble = (column: number, stone: number, spread: number) => Math.sin(column * 12.9 + stone * 78.2) * spread;

function Chart({ columns, period, grain, measure, unit, chosen, onPick }: {
  columns: readonly Column[]; period: Period; grain: Grain; measure: Measure; unit: Unit; chosen: Column | undefined; onPick: (column: Column) => void;
}) {
  const theme = useChartTheme();
  const roomy = useRoomy();
  const [width, onLayout] = useWidth(L.viewport.width);
  const inner = width - 2 * t.space.s16;
  const slot = inner / Math.max(columns.length, 1);
  const kind = period.range === 'lifetime' && grain === 'month' ? 'year' : period.range;
  const stoneWidth = Math.min(slot * 0.8, size.maxWidth[kind]);
  const most = Math.max(...columns.map(({ value }) => value), 0);
  const every = labelEvery(columns.length, inner, grain === 'day' ? (roomy ? 50 : 38) : grain === 'week' ? (roomy ? 72 : 52) : grain === 'year' ? 48 : period.range === 'year' ? 20 : roomy ? 48 : 34);
  return (
    <View style={s.chart} onLayout={onLayout}>
      <View style={s.mat} pointerEvents="none">
        <Svg width={width - 2 * t.space.s8} height={size.mat + size.tip} viewBox={`0 ${-size.tip} ${width - 2 * t.space.s8} ${size.mat + size.tip}`}>
          <Path d={matPath(width - 2 * t.space.s8, size.mat, size.tip)} fill={theme.mat} />
        </Svg>
      </View>
      <View style={s.columns}>
        {columns.map((column, position) => {
          const on = column === chosen;
          const bubbles = measure === 'weight' && grain === 'day' ? column.totals.bodySets : 0;
          // Stones land from the bottom up, a column at a time, and the whole mat is settled in under a second.
          const landed = (stone: number) => position * (motionDuration.stagger / 2) + (stone + 1) * Math.min(motionDuration.stagger, LANDING / column.stones.length);
          const label = `${column.bucket.name}: ${column.totals.sets ? `${measureText(column.value, measure, unit)}, ${sessionsText(column.totals)}, ${plural(column.totals.sets, 'set')}` : 'nothing logged'}`;
          const marked = (columns.length - 1 - position) % every === 0;
          return (
            <Pressable key={column.bucket.start} testID={`pc-column-${position}`} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }}
              disabled={!column.totals.sets} onPress={() => { selectionHaptic(); onPick(column); }} style={s.column}>
              <View style={s.stack}>
                {column.value && (on || slot >= size.valueSlot) ? (
                  <Arrive kind="fade" delay={landed(column.stones.length - 1)} style={s.value}><AxisText strong={on}>{measureMark(column.value, measure, unit)}</AxisText></Arrive>
                ) : null}
                {bubbles ? <View style={s.bubbles}>{Array.from({ length: bubbles }, (_, index) => <View key={index} style={[s.bubble, { borderColor: theme.area.core, backgroundColor: theme.bubble }]} />)}</View> : null}
                <View style={s.pile}>
                  <View style={[s.pileInner, !on && chosen && s.resting]}>
                    {[...column.stones].reverse().map((stone, index) => {
                      const height = most ? (stone.value / most) * size.height : 0;
                      const gap = Math.min(size.gap, height / 3);
                      const loose = stoneWidth * 0.09;
                      return (
                        <Arrive key={stone.key} kind="drop" duration={motionDuration.base} delay={landed(column.stones.length - 1 - index)} style={{ height, paddingTop: gap, alignItems: 'center' }}>
                          <View style={{
                            flex: 1, width: stoneWidth + wobble(position, index, loose), minHeight: Math.min(size.minStone, height), backgroundColor: stone.color,
                            borderRadius: Math.min(size.radius, (height - gap) / 2), transform: [{ translateX: wobble(index, position, loose / 2) }],
                          }} />
                        </Arrive>
                      );
                    })}
                  </View>
                </View>
              </View>
              <View style={s.label}>{marked ? <AxisText strong={on} style={s.labelText}>{labelFor(column.bucket, grain, period)}</AxisText> : null}</View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const labelFor = (bucket: Bucket, grain: Grain, period: Period) =>
  (grain === 'month' && period.range === 'year' ? bucket.label.slice(0, 1) : bucket.label);

/** What the picked stack says, in words, with the way to the entries behind it. */
function Reading({ column, grain, unit, noWeight, onHistory, onOpen }: {
  column: Column; grain: Grain; unit: Unit; noWeight: boolean; onHistory: ProgressProps['onHistory']; onOpen?: () => void;
}) {
  const { bucket, totals } = column;
  const names = [...new Set(column.sessions.map(({ session }) => session.name))];
  return (
    <View testID="pc-reading" accessibilityLiveRegion="polite">
      <Txt role="sectionTitle">{bucket.name}</Txt>
      <Txt>{noWeight ? `${plural(totals.reps, 'rep')} in ${timeText(totals.minutes)}` : `${weightText(totals.pounds, unit)} in ${timeText(totals.minutes)}`}</Txt>
      <Txt tone="secondary">{`${grain === 'day' ? names.join(', ') : sessionsText(totals)} · ${plural(totals.sets, 'set')}`}</Txt>
      <View style={s.links}>
        {onOpen ? <TextLink testID="pc-open" label={grain === 'week' ? 'Open this week' : grain === 'month' ? 'Open this month' : 'Open this year'} onPress={onOpen} /> : null}
        <TextLink testID="pc-see" label={grain === 'day' ? 'See the sets' : 'See it in History'} onPress={() => onHistory({ start: bucket.start, end: bucket.end, title: bucket.name })} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  gutter: { paddingHorizontal: L.frame.gutter },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s20, paddingHorizontal: L.frame.gutter },
  range: { minHeight: chartSize.target, justifyContent: 'center' },
  headline: { paddingTop: t.space.s8, gap: t.space.s2 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: L.frame.gutter - t.space.s12, paddingRight: t.space.s16, paddingTop: t.space.s8 },
  controlsRoomy: { flexDirection: 'column', alignItems: 'flex-start' },
  pager: { flexShrink: 1 },
  measures: { flexDirection: 'row' },
  chart: { marginTop: t.space.s4 },
  mat: { position: 'absolute', left: t.space.s8, right: t.space.s8, bottom: 0 },
  columns: { flexDirection: 'row', paddingHorizontal: t.space.s16 },
  column: { flex: 1, alignItems: 'center' },
  stack: { height: size.height + size.valueRoom, width: '100%', justifyContent: 'flex-end' },
  value: { alignSelf: 'center', alignItems: 'center', marginHorizontal: -t.space.s16 },
  bubbles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: size.bubbleGap, marginBottom: size.bubbleGap, marginHorizontal: t.space.s4 },
  bubble: { width: size.bubble, height: size.bubble, borderRadius: size.bubble, borderWidth: t.stroke.icon },
  pile: { alignSelf: 'stretch' },
  pileInner: { alignSelf: 'stretch' },
  resting: { opacity: chartOpacity.resting },
  label: { height: size.mat, justifyContent: 'center', alignSelf: 'stretch', alignItems: 'center' },
  labelText: { marginHorizontal: -t.space.s20 },
  keyRow: { paddingTop: t.space.s8 },
  chipRow: { marginTop: t.space.s12, flexGrow: 0 },
  chips: { paddingHorizontal: L.frame.gutter, gap: t.space.s8 },
  reading: { paddingTop: t.space.s20, gap: t.space.s12 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s24 },
});
