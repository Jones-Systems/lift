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
  AREAS, bucketsFor, didText, EVERYTHING, filterLabel, measureMark, measureOf, measureText, plural, RANGE_LABEL, RANGES, recordedExercises,
  sessionsText, timeText, totalsOf, weightText, type Area, type Bucket, type CountedSession, type Exercise, type Grain, type Measure, type Period, type Totals, type Unit,
} from './model';
import { BigFigure, AxisText, bodyNote, Chip, Key, labelEvery, Arrive, movementFor, NewAccount, nothingHere, openPoint, Pager, PointTag, TopRow, TotalHead, useChartTheme, useRoomy, useSlice, useWidth, type ProgressProps } from './parts';
import { matPath } from './paths';
import { Sections } from './sections';

const size = chartSize.stacks;
const LANDING = motionDuration.ceiling;
type Stone = { key: string; value: number; color: string };
type Column = { bucket: Bucket; sessions: CountedSession[]; totals: Totals; value: number; stones: Stone[] };

/** Weeks show days, months show weeks, years show months. A short lifetime shows months until it has years to show. */
function grainFor(period: Period): Grain {
  if (period.range !== 'lifetime') return ({ week: 'day', month: 'week', year: 'month' } as const)[period.range];
  return bucketsFor(period, 'year').length > 2 ? 'year' : 'month';
}

type Wanted = 'weight' | 'minutes' | 'sessions';

export function StacksProgress(props: ProgressProps & { onLift: (exercise: Exercise) => void }) {
  const { log, unit, onUnit, range, onRange, filter, onFilter, onChoose, favorites, onHistory, onStart } = props;
  const theme = useChartTheme();
  const [wanted, setWanted] = useState<Wanted>('weight');
  const [picked, setPicked] = useState<number | null>(null);
  const slice = useSlice(log, range, filter);
  const { period, totals } = slice;
  const measure: Measure = wanted === 'weight' && slice.noWeight ? 'reps' : wanted;
  const grain = grainFor(period);
  const columns = useMemo<Column[]>(() => bucketsFor(period, grain).map((bucket) => {
    const sessions = slice.sessions.filter(({ session }) => session.day >= bucket.start && session.day <= bucket.end);
    const own = totalsOf(sessions);
    return { bucket, sessions, totals: own, value: measureOf(own, measure), stones: stonesFor(sessions, measure, grain, theme.area, theme.kind) };
  }), [period, grain, slice.sessions, measure, theme]);
  const chosen = columns.find((column) => column.bucket.start === picked && column.totals.sets > 0);
  const area = filter.kind === 'area' ? filter.area : filter.kind === 'exercise' ? log.exercises.find(({ id }) => id === filter.id)?.area : null;
  const recorded = recordedExercises(log);
  const step = (by: number) => { slice.setOffset(slice.offset + by); setPicked(null); };
  if (!log.sessions.length) return <><TopRow unit={unit} onUnit={onUnit} onHistory={() => onHistory(null)} /><NewAccount onStart={onStart} line="Every set you log becomes a stone on this mat, stacked by day." /></>;

  const name = filter.kind === 'all' ? null : filterLabel(log, filter);
  const empty = totals.sets === 0 ? nothingHere(period, name) : null;
  const did = measure === 'weight' ? 'Lifted' : measure === 'minutes' ? 'Time moving' : measure === 'sessions' ? 'Sessions' : 'Body weight reps';
  return (
    <>
      <TopRow unit={unit} onUnit={onUnit} onHistory={() => onHistory(null)} movement={movementFor(log, filter, favorites)} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Time range" style={s.ranges}>
        {RANGES.map((value) => (
          <Pressable key={value} testID={`pc-range-${value}`} accessibilityRole="radio" accessibilityState={{ checked: value === range }}
            onPress={() => { selectionHaptic(); slice.setOffset(0); setPicked(null); onRange(value); }} style={s.range}>
            <Txt role={value === range ? 'sectionTitle' : 'body'} tone={value === range ? 'ink' : 'secondary'}>{RANGE_LABEL[value]}</Txt>
          </Pressable>
        ))}
      </View>
      <View style={s.gutter}>
        <TotalHead title={range === 'lifetime' ? `${did} so far` : slice.offset > 1 ? did : `${did} ${period.name}`} log={log} filter={filter} onChoose={onChoose} />
        {empty ? (
          <View testID="pc-empty"><Txt role="pageTitle">{empty.title}</Txt><Txt tone="secondary">{empty.body}</Txt></View>
        ) : (
          <>
            <BigFigure>{measureText(measureOf(totals, measure), measure, unit)}</BigFigure>
            <Txt role="meta" tone="secondary" testID="pc-counts">
              {[didText(totals), measure === 'minutes' ? (slice.noWeight ? '' : weightText(totals.pounds, unit)) : timeText(totals.minutes)].filter(Boolean).join(', ')}
            </Txt>
          </>
        )}
      </View>
      <Chart key={`${period.start}:${measure}:${JSON.stringify(filter)}`} columns={columns} period={period} grain={grain} measure={measure} unit={unit}
        chosen={chosen} onPick={(column) => setPicked(column === chosen ? null : column.bucket.start)}
        onOpen={(column) => openPoint(column.sessions, { start: column.bucket.start, end: column.bucket.end, title: column.bucket.name }, props)} />
      <Pager title={period.title} back={slice.back} forward={slice.forward} onBack={() => step(1)} onForward={() => step(-1)} style={s.pager} />
      <View accessibilityRole="radiogroup" accessibilityLabel="What the stacks show" style={s.measures}>
        <Chip quiet testID="pc-measure-weight" label={slice.noWeight ? 'Reps' : 'Weight'} on={wanted === 'weight'} onPress={() => setWanted('weight')} />
        <Chip quiet testID="pc-measure-minutes" label="Minutes" on={wanted === 'minutes'} onPress={() => setWanted('minutes')} />
        <Chip quiet testID="pc-measure-sessions" label="Sessions" on={wanted === 'sessions'} onPress={() => setWanted('sessions')} />
      </View>
      {wanted === 'weight' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={s.chipRow}>
          <Chip testID="pc-filter-all" label="All" on={filter.kind === 'all'} onPress={() => onFilter(EVERYTHING)} />
          {AREAS.filter(({ id }) => recorded.some((exercise) => exercise.area === id)).map(({ id, label }) => (
            <Chip key={id} testID={`pc-filter-${id}`} label={label} dot={theme.area[id]} on={area === id} onPress={() => onFilter({ kind: 'area', area: id })} />
          ))}
        </ScrollView>
      ) : <View style={[s.gutter, s.keyRow]}><Key items={[{ label: 'Workouts', color: theme.kind.workout }, { label: 'Snacks', color: theme.kind.snack }]} /></View>}
      <View style={[s.gutter, s.reading]}>
        {measure === 'weight' && totals.bodySets ? <Txt role="meta" tone="secondary">{grain === 'day' ? 'Each stone is a set. Bubbles are body weight sets: they count, just not as weight.' : bodyNote(totals)}</Txt> : null}
        {measure === 'weight' && !totals.bodySets && grain === 'day' && totals.sets ? <Txt role="meta" tone="secondary">Each stone is a set.</Txt> : null}
        {measure === 'reps' ? <Txt role="meta" tone="secondary" testID="pc-no-weight">Body weight moves have no lifted weight to add up, so these stacks count reps.</Txt> : null}
        {measure === 'minutes' && name ? <Txt role="meta" tone="secondary">Minutes are for whole sessions that included {name.toLowerCase()}.</Txt> : null}
      </View>
      <Sections {...props} />
    </>
  );
}

function stonesFor(sessions: readonly CountedSession[], measure: Measure, grain: Grain, area: Record<Area, string>, kind: { workout: string; snack: string }): Stone[] {
  if (measure === 'sessions') {
    if (grain === 'day' || grain === 'week') return [...sessions].sort((a, b) => Number(a.session.kind === 'snack') - Number(b.session.kind === 'snack')).map(({ session }) => ({ key: session.id, value: 1, color: kind[session.kind] }));
    const { sessions: count, snacks } = totalsOf(sessions);
    return [{ key: 'workout', value: count - snacks, color: kind.workout }, { key: 'snack', value: snacks, color: kind.snack }].filter(({ value }) => value > 0);
  }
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

function Chart({ columns, period, grain, measure, unit, chosen, onPick, onOpen }: {
  columns: readonly Column[]; period: Period; grain: Grain; measure: Measure; unit: Unit; chosen: Column | undefined; onPick: (column: Column) => void; onOpen: (column: Column) => void;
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
  // With nothing chosen, narrow columns still name one number: the latest.
  const latest = [...columns].reverse().find((column) => column.value > 0);
  const at = chosen ? columns.indexOf(chosen) : -1;
  const stackHeight = chosen && most ? (chosen.value / most) * size.height + (measure === 'weight' && grain === 'day' && chosen.totals.bodySets ? 2 * (size.bubble + size.bubbleGap) : 0) : 0;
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
                {column.value && !on && (slot >= size.valueSlot || (!chosen && column === latest)) ? (
                  <Arrive kind="fade" delay={landed(column.stones.length - 1)} style={s.value}><AxisText strong={!chosen && column === latest}>{measureMark(column.value, measure, unit)}</AxisText></Arrive>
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
      {chosen ? <PointTag x={t.space.s16 + slot * (at + 0.5)} top={Math.max(0, size.height + size.valueRoom - stackHeight - chartSize.tag.height - chartSize.tag.gap)} width={width}
        label={`${chosen.bucket.name}${chosen.value ? ` · ${measureMark(chosen.value, measure, unit)}` : ''}`} hint={chosen.sessions.length === 1 ? 'Open the workout' : 'See the workouts'} onPress={() => onOpen(chosen)} /> : null}
    </View>
  );
}
const labelFor = (bucket: Bucket, grain: Grain, period: Period) =>
  (grain === 'month' && period.range === 'year' ? bucket.label.slice(0, 1) : bucket.label);

const s = StyleSheet.create({
  gutter: { paddingHorizontal: L.frame.gutter },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s20, paddingHorizontal: L.frame.gutter },
  range: { minHeight: chartSize.target, justifyContent: 'center' },
  pager: { alignSelf: 'center' },
  measures: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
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
  reading: { paddingTop: t.space.s12 },
});
