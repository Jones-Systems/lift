// Trends: totals by week, month, year and all time, the weekly streak, records, one lift over time and sets per movement
// group. Training figures share one answer from `/v1/stats/trends`. Private measurements load only on request.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, StatsSeries } from '../../api/domain';
import { EmptyBlock, LoadingSkeleton, SummaryRow } from '../../variants/a/components';
import { loadLabel, plural } from '../training/model';
import { useAnnounce } from '../shared/announce';
import { L, t } from '../shared/tokens';
import { newerItemsCopy } from '../shared/copy';
import { ChipChoice, ChipSet, Gutter, Nav, Notice, PlainAction, Screen, Section, Segmented, Spinner, Title, Txt } from '../shared/ui';
import { BodyWeight, type WeightContext } from './BodyWeight';
import { LiftLine, PeriodBars, RangeBar } from './charts';
import { TC } from '../training/copy';
import { GROUP_NAMES, PC, trendsErrorCopy } from './copy';
import {
  bars, dayLabel, groupScale, groupStatus, isEmpty, LIFT_METRIC_NAMES, liftMetrics, liftPoints, recordRows, totalsFor,
  type Best, type LiftMetric, type LoadUnit, type PeriodMetric, type TrendRange,
} from './model';
import { MAX_RECORDS, type TrendsView } from './useTrends';

const RANGES: readonly { value: TrendRange; label: string }[] = [
  { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'all', label: 'All' },
];
const PERIOD_TITLES: Record<TrendRange, string> = { week: 'This week', month: 'This month', year: 'This year', all: 'All time' };
const METRICS: readonly { value: PeriodMetric; label: string }[] = [
  { value: 'workouts', label: 'Workouts' }, { value: 'sets', label: 'Sets' }, { value: 'volume', label: 'Volume' },
];

const TOP_LIFTS = 6;
const metricLabel = (metric: LiftMetric) => metric === 'e1rm' ? 'Est. 1RM' : LIFT_METRIC_NAMES[metric];

const totalsText = (value: StatsSeries, range: TrendRange) =>
  `${PERIOD_TITLES[range]}: ${plural(totalsFor(value, range).completedSessions, 'workout', 'workouts')} finished`;

function Heading({ text }: { text: string }) { return <Txt role="sectionTitle" accessibilityRole="header">{text}</Txt>; }

export function TrendsScreen({ view, appMode, exercises, loadUnit, onBack, onOpenSession, onStartWorkout, measurements }: {
  measurements?: WeightContext;
  view: TrendsView; appMode: AppMode; exercises: Record<string, Exercise>; loadUnit: LoadUnit;
  onBack: () => void; onOpenSession: (id: string) => void; onStartWorkout: () => void;
}) {
  const [weight, showWeight] = useState(false);
  const [weightRange, selectWeightRange] = useState<TrendRange>('month');
  const [metric, setMetric] = useState<PeriodMetric>('workouts');
  const [liftMetric, setLiftMetric] = useState<LiftMetric>('e1rm');
  const [allLifts, setAllLifts] = useState(false);
  const [asked, setAsked] = useState<'range' | 'records' | 'lift' | null>(null);
  const { trends, range, bucket, refresh } = view;
  const advanced = appMode === 'advanced';
  const nameOf = (id: string) => exercises[id]?.name ?? 'Movement';
  // A choice changes the page further down in silence, so say what it brought. Notices speak for themselves.
  const answer = trends.status === 'ready' ? trends.value : null;
  useAnnounce(weight || !answer ? null
    : asked === 'range' && answer.series.bucket === bucket ? totalsText(answer.series, range)
    : asked === 'records' && (!answer.records.hasMore || answer.records.items.length + (answer.records.newer ?? 0) >= view.recordLimit) ? PC.recordsShown(recordRows(answer.records.items, loadUnit).length)
    : asked === 'lift' && answer.exercise?.exerciseId === view.exercise ? PC.liftShown(nameOf(answer.exercise!.exerciseId)) : null);
  const closeWeight = () => showWeight(false);
  const frame = (children: ReactNode) => (
    <Screen key={weight ? 'weight' : 'trends'} testID="screen-trends" nav={<Nav back={weight ? 'Trends' : 'Progress'} onBack={weight ? closeWeight : onBack} />}>
      <Gutter><Title text={weight ? 'Body weight' : PC.title} testID="a-trends-title" /></Gutter>
      {weight && measurements ? <>
        <Section><Segmented items={RANGES} label="Body weight period" selected={weightRange} onSelect={selectWeightRange} testID="a-weight-range" fill /></Section>
        <BodyWeight context={measurements} range={weightRange} unit={loadUnit} onClose={closeWeight} />
      </> : <>
        {measurements ? <Section tight><PlainAction label="Body weight" captureId="a-trends-body-weight" onPress={() => showWeight(true)} /></Section> : null}
        {children}
      </>}
    </Screen>
  );
  if (weight) return frame(null);
  const picker = <Section><Segmented items={RANGES} label="Period" selected={range} onSelect={value => { setAsked('range'); view.selectRange(value); }} testID="a-trends-range" fill /></Section>;
  if (trends.status === 'loading') return frame(<>{picker}<Section><LoadingSkeleton /></Section></>);
  if (trends.status === 'error') {
    return frame(<>{picker}<Section><Notice kind="error" text={trendsErrorCopy(trends.error)} announce action={{ label: TC.tryAgain, onPress: refresh }} /></Section></>);
  }
  const { series, records: page, groups: week, exercise: lift } = trends.value, lifts = trends.value.exercises.map(x => x.exerciseId);
  const stale = trends.refreshError ? <Section tight><Notice kind="info" announce text={TC.statsStale} action={{ label: 'Retry', onPress: refresh }} /></Section> : null;
  if (isEmpty(series)) {
    return frame(<>{stale}<Section><EmptyBlock title={TC.statsEmptyTitle} body={PC.empty} action={TC.statsEmptyAction} onAction={onStartWorkout}
      captureId="a-trends-empty" actionId="a-trends-empty-action" /></Section></>);
  }
  // What was just chosen shows as chosen while it loads; when that failed, the notice above offers Retry.
  const waiting = (missing: boolean, what: string) => !missing ? null : trends.refreshing ? <Spinner label={`Loading ${what}`} /> : <Txt role="body" tone="secondary">{PC.notLoaded}</Txt>;
  const liftId = view.exercise !== undefined && lifts.includes(view.exercise) ? view.exercise : lift?.exerciseId;
  // Most-logged movements first; the chosen one always stays in view.
  const shownLifts = allLifts ? lifts : lifts.filter((id, i) => i < TOP_LIFTS || id === liftId);
  const metrics = lift ? liftMetrics(lift) : [], chosen = metrics.includes(liftMetric) ? liftMetric : metrics[0];
  const rows = recordRows(page.items, loadUnit), newerRecords = page.newer ?? 0;
  const scale = groupScale(week), { min, max } = week.typicalRange, anyGroup = !!week.moreGroups || week.items.some(item => item.confirmedSets > 0);

  return frame(
    <>
      {picker}
      {stale}
      {series.bucket !== bucket ? <Section><Heading text={PERIOD_TITLES[range]} />{waiting(true, 'totals')}</Section>
        : <Totals value={series} range={range} advanced={advanced} metric={metric} onMetric={setMetric} loadUnit={loadUnit} />}
      <Section>
        <Heading text="Records" />
        {!rows.length && !newerRecords ? <Txt role="body" tone="secondary">{PC.recordsEmpty}</Txt> : (
          <>
            <View>
              {rows.map((row, i) => {
                const lines = [
                  ...(row.weight ? [`${row.weight.label} × ${row.reps}${was(row.weight)}`] : []),
                  ...(row.e1rm ? [`Estimated 1-rep max ${row.e1rm.label}${was(row.e1rm)}`] : []),
                ];
                const when = `${dayLabel(row.date)}${[row.weight, row.e1rm].every(best => !best || best.previous === null) ? ` · ${PC.first}` : ''}`;
                return (
                  <Pressable key={row.key} testID={`a-record-${row.key}`} accessibilityRole="button" accessibilityLabel={[nameOf(row.exerciseId), ...lines, when].join(', ')}
                    onPress={() => onOpenSession(row.sessionId)} style={({ pressed }) => [s.row, i === rows.length - 1 && s.last, pressed && s.pressed]}>
                    <Txt role="bodyStrong">{nameOf(row.exerciseId)}</Txt>
                    {lines.map(line => <Txt key={line} role="body">{line}</Txt>)}
                    <Txt role="meta" tone="secondary">{when}</Txt>
                  </Pressable>
                );
              })}
            </View>
            {newerRecords ? <Txt role="body" tone="secondary" testID="a-records-newer">{newerItemsCopy(newerRecords)}</Txt> : null}
            {!page.hasMore ? null : page.items.length + newerRecords < view.recordLimit ? waiting(true, 'more records')
              : view.recordLimit >= MAX_RECORDS ? <Txt role="meta" tone="secondary">{PC.recordsLimit(rows.length)}</Txt>
                : <PlainAction label="Show more" captureId="a-records-more" chevron="chevron-down" onPress={() => { setAsked('records'); view.showMoreRecords(); }} />}
            <Txt role="meta" tone="secondary">{PC.estimated(page.e1rm.maxReps)}</Txt>
            {page.coverage ? <Txt role="meta" tone="secondary">{PC.recordsUnknown}</Txt> : null}
          </>
        )}
      </Section>
      {advanced && lift && liftId ? (
        <Section>
          <Heading text="One movement" />
          <ChipSet label="Movement">{shownLifts.map(id => <ChipChoice key={id} label={nameOf(id)} selected={liftId === id} testID={`a-trends-lift-${id}`}
            onPress={() => { setAsked('lift'); view.selectLift(id); }} />)}</ChipSet>
          {shownLifts.length < lifts.length ? <PlainAction label={`Show all ${lifts.length} movements`} captureId="a-trends-lifts-all" chevron="chevron-down" onPress={() => setAllLifts(true)} /> : null}
          {waiting(lift.exerciseId !== liftId, 'this movement') ?? (!chosen ? <Txt role="body" tone="secondary">{PC.liftEmpty}</Txt> : (
            <>
              {/* Four choices do not fit on one line of a small phone, so they wrap. */}
              {metrics.length > 3 ? <ChipSet label="Measure">{metrics.map(item => <ChipChoice key={item} label={metricLabel(item)} selected={chosen === item}
                testID={`a-trends-lift-metric-${item}`} onPress={() => setLiftMetric(item)} />)}</ChipSet>
                : metrics.length > 1 ? <Segmented label="Measure" items={metrics.map(item => ({ value: item, label: metricLabel(item) }))}
                  selected={chosen} onSelect={setLiftMetric} testID="a-trends-lift-metric" fill /> : null}
              <Txt role="meta" tone="secondary">{LIFT_METRIC_NAMES[chosen]}</Txt>
              <LiftLine points={liftPoints(lift, chosen, loadUnit)} name={`${nameOf(lift.exerciseId)}, ${LIFT_METRIC_NAMES[chosen]}`} testID="a-trends-lift-chart" />
            </>
          ))}
        </Section>
      ) : null}
      <Section>
        <Heading text="Sets by muscle group this week" />
        {!anyGroup && !week.unmapped.length ? <Txt role="body" tone="secondary">{PC.groupsEmpty}</Txt> : null}
        {anyGroup ? week.items.map(item => {
          const status = groupStatus(item, week.typicalRange), sets = plural(item.confirmedSets, 'set', 'sets');
          return (
            <View key={item.group} testID={`a-group-${item.group}`} accessible accessibilityLabel={`${GROUP_NAMES[item.group]}, ${sets}, ${status}`} style={s.group}>
              <View style={s.groupText}>
                <Txt role="bodyStrong" style={s.shrink}>{GROUP_NAMES[item.group]}</Txt>
                <Txt role="meta" tone="secondary">{`${sets} · ${status}`}</Txt>
              </View>
              <RangeBar value={item.confirmedSets} min={min} max={max} scale={scale} />
            </View>
          );
        }) : null}
        {week.unmapped.length ? <Txt role="meta" tone="secondary">{`Not in a group: ${week.unmapped.map(item => `${nameOf(item.exerciseId)}, ${plural(item.confirmedSets, 'set', 'sets')}`).join('; ')}.`}</Txt> : null}
        {anyGroup ? <Txt role="meta" tone="secondary">{PC.groupsBasis(min, max)}</Txt> : null}
      </Section>
    </>,
  );
}

/** Everything the totals answer covers: the period, its chart and the streak. */
function Totals({ value, range, advanced, metric, onMetric, loadUnit }: {
  value: StatsSeries; range: TrendRange; advanced: boolean; metric: PeriodMetric; onMetric: (metric: PeriodMetric) => void; loadUnit: LoadUnit;
}) {
  const totals = totalsFor(value, range), { streak } = value;
  const shown = advanced ? metric : 'workouts';
  const columns = bars(value, shown, loadUnit);
  const span = value.bucket === 'week' ? 'weeks' : value.bucket === 'month' ? 'months' : 'years';
  const chartTitle = `Last ${columns.length} ${span}`;
  const chartWord = shown === 'workouts' ? 'Workouts finished' : shown === 'sets' ? 'Confirmed sets' : `Volume in ${loadUnit}`;
  return (
    <>
      <Section>
        <Heading text={PERIOD_TITLES[range]} />
        <View testID="a-trends-totals" accessible accessibilityLabel={totalsText(value, range)} style={s.stat}>
          <Txt role="stat">{String(totals.completedSessions)}</Txt>
          <Txt role="body" style={s.shrink}>{totals.completedSessions === 1 ? 'workout finished' : 'workouts finished'}</Txt>
        </View>
        <SummaryRow value={totals.confirmedSets} text={totals.confirmedSets === 1 ? ' confirmed set' : ' confirmed sets'} />
        {totals.repetitions === null ? null : <SummaryRow value={totals.repetitions} text={totals.repetitions === 1 ? ' rep' : ' total reps'} />}
        {totals.volumeKg ? <Txt role="body" testID="a-trends-volume">{`${loadLabel(totals.volumeKg, loadUnit)} total volume`}</Txt> : null}
        {totals.repetitions === null || totals.volumeKg === null ? <Txt role="meta" tone="secondary">{PC.partial}</Txt> : null}
      </Section>
      {range === 'all' ? null : (
        <Section>
          <Heading text={chartTitle} />
          {advanced ? (
            <Segmented label="Chart" items={METRICS} selected={metric} onSelect={onMetric} testID="a-trends-metric" fill />
          ) : null}
          <Txt role="meta" tone="secondary">{chartWord}</Txt>
          <PeriodBars bars={columns} summary={`${chartWord}, ${chartTitle.toLowerCase()}.`} testID="a-trends-chart" />
        </Section>
      )}
      <Section>
        <Heading text="Streak" />
        <View accessible testID="a-trends-streak" accessibilityLabel={`${plural(streak.weeks, 'week', 'weeks')} in a row`} style={s.stat}>
          <Txt role="stat">{String(streak.weeks)}</Txt>
          <Txt role="body" style={s.shrink}>{streak.weeks === 1 ? 'week in a row' : 'weeks in a row'}</Txt>
        </View>
        <Txt role="meta" tone="secondary">{streak.activeThisWeek ? PC.streakActive : streak.weeks ? PC.streakOpen : PC.streakNone}</Txt>
      </Section>
    </>
  );
}

/** Null is a first entry; an empty string is a gain too small to show in this unit. */
const was = (best: Best) => best.previous ? ` (was ${best.previous})` : '';

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  row: { gap: t.space.s4, paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  last: { borderBottomWidth: 0 },
  pressed: { backgroundColor: t.color.selection },
  group: { gap: t.space.s4 },
  groupText: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
});
