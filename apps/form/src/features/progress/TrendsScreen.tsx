// Trends: totals by week, month, year and all time, the weekly streak, records, one lift over time and sets per movement
// group. Everything shown comes from `/v1/stats/*`; a section that fails says so and leaves the others in place.
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, StatsSeries } from '../../api/domain';
import { EmptyBlock, LoadingSkeleton, SummaryRow } from '../../variants/a/components';
import { loadLabel, plural, type Remote } from '../training/model';
import { L, t } from '../shared/tokens';
import { ChipChoice, ChipSet, Gutter, Nav, Notice, PlainAction, Screen, Section, Segmented, Spinner, Title, Txt } from '../shared/ui';
import { LiftLine, PeriodBars, RangeBar } from './charts';
import { GROUP_NAMES, PC, TC, trendsErrorCopy } from './copy';
import {
  bars, dayLabel, groupScale, groupStatus, isEmpty, LIFT_METRIC_NAMES, liftMetrics, liftPoints, recordRows, totalsFor,
  type Best, type LiftMetric, type LoadUnit, type PeriodMetric, type TrendRange,
} from './model';
import type { Trends } from './useTrends';

const RANGES: readonly { value: TrendRange; label: string }[] = [
  { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'all', label: 'All' },
];
const PERIOD_TITLES: Record<TrendRange, string> = { week: 'This week', month: 'This month', year: 'This year', all: 'All time' };
const METRICS: readonly { value: PeriodMetric; label: string }[] = [
  { value: 'workouts', label: 'Workouts' }, { value: 'sets', label: 'Sets' }, { value: 'volume', label: 'Volume' },
];

const TOP_LIFTS = 6;
const metricLabel = (metric: LiftMetric) => metric === 'e1rm' ? 'Est. 1RM' : LIFT_METRIC_NAMES[metric];

function Heading({ text }: { text: string }) { return <Txt role="sectionTitle" accessibilityRole="header">{text}</Txt>; }

/** One section's own loading and failure. Data already loaded stays visible while it refreshes. */
function Loaded<T>({ remote, onRetry, children }: { remote: Remote<T>; onRetry: () => void; children: (value: T) => ReactNode }) {
  if (remote.status === 'loading') return <Spinner />;
  if (remote.status === 'error') return <Notice kind="error" text={trendsErrorCopy(remote.error)} announce action={{ label: TC.tryAgain, onPress: onRetry }} />;
  return <>{children(remote.value)}</>;
}

export function TrendsScreen({ trends, appMode, exercises, lifts, loadUnit, onBack, onOpenSession, onStartWorkout }: {
  trends: Trends; appMode: AppMode; exercises: Record<string, Exercise>; lifts: readonly string[]; loadUnit: LoadUnit;
  onBack: () => void; onOpenSession: (id: string) => void; onStartWorkout: () => void;
}) {
  const [metric, setMetric] = useState<PeriodMetric>('workouts');
  const [liftMetric, setLiftMetric] = useState<LiftMetric>('e1rm');
  const { range, series, records, groups, lift, liftId, more } = trends;
  const [allLifts, setAllLifts] = useState(false);
  // Most-logged movements first; the chosen one always stays in view.
  const shownLifts = allLifts ? lifts : lifts.filter((id, i) => i < TOP_LIFTS || id === liftId);
  const advanced = appMode === 'advanced';
  const nameOf = (id: string) => exercises[id]?.name ?? 'Movement';
  const frame = (children: ReactNode) => (
    <Screen testID="screen-trends" nav={<Nav back="Progress" onBack={onBack} />}>
      <Gutter><Title text={PC.title} testID="a-trends-title" /></Gutter>
      {children}
    </Screen>
  );
  const sections: readonly Remote<unknown>[] = [series, records, groups, ...(advanced && liftId !== null ? [lift] : [])];
  const stale = sections.some(remote => remote.status === 'ready' && remote.refreshError)
    ? <Section tight><Notice kind="info" text={TC.statsStale} action={{ label: 'Retry', onPress: trends.refresh }} /></Section> : null;
  // Only a fresh answer that the other sections do not contradict can say there is nothing here.
  const seemsEmpty = series.status === 'ready' && isEmpty(series.value) && !series.refreshError
    && !(records.status === 'ready' && records.value.items.length) && !(groups.status === 'ready' && (groups.value.unmapped.length || groups.value.items.some(item => item.confirmedSets > 0)))
    && !(lift.status === 'ready' && lift.value.items.length);
  if (seemsEmpty && series.refreshing) return frame(<Section><LoadingSkeleton /></Section>);
  if (seemsEmpty) {
    return frame(<>{stale}<Section><EmptyBlock title={TC.statsEmptyTitle} body={PC.empty} action={TC.statsEmptyAction} onAction={onStartWorkout}
      captureId="a-trends-empty" actionId="a-trends-empty-action" /></Section></>);
  }
  const picker = <Section><Segmented items={RANGES} selected={range} onSelect={trends.selectRange} testID="a-trends-range" fill /></Section>;
  if (sections.every(remote => remote.status === 'loading')) return frame(<>{picker}<Section><LoadingSkeleton /></Section></>);
  // When nothing at all loaded, one message covers the page. Otherwise each section speaks for itself.
  if (series.status === 'error' && sections.every(remote => remote.status === 'error')) {
    return frame(<>{picker}<Section><Notice kind="error" text={trendsErrorCopy(series.error)} announce
      action={{ label: TC.tryAgain, onPress: trends.refresh }} /></Section></>);
  }

  return frame(
    <>
      {picker}
      {stale}
      {series.status === 'ready' ? <Totals value={series.value} range={range} advanced={advanced} metric={metric} onMetric={setMetric} loadUnit={loadUnit} />
        : <Section><Heading text={PERIOD_TITLES[range]} /><Loaded remote={series} onRetry={trends.retrySeries}>{() => null}</Loaded></Section>}
      <Section>
        <Heading text="Records" />
        <Loaded remote={records} onRetry={trends.retryRecords}>{page => {
          const rows = recordRows(page.items, loadUnit);
          if (!rows.length) return <Txt role="body" tone="secondary">{PC.recordsEmpty}</Txt>;
          return (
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
              {page.nextBefore === null ? null : more.state === 'loading' ? <Spinner />
                : more.error ? <Notice kind="error" text={trendsErrorCopy(more.error)} action={{ label: TC.tryAgain, onPress: trends.loadMoreRecords }} />
                  : <PlainAction label="Show more" captureId="a-records-more" chevron="chevron-down" onPress={trends.loadMoreRecords} />}
              <Txt role="meta" tone="secondary">{PC.estimated(page.e1rm.maxReps)}</Txt>
              {page.coverage ? <Txt role="meta" tone="secondary">{PC.recordsUnknown}</Txt> : null}
            </>
          );
        }}</Loaded>
      </Section>
      {advanced && liftId !== null ? (
        <Section>
          <Heading text="One movement" />
          <ChipSet>{shownLifts.map(id => <ChipChoice key={id} label={nameOf(id)} selected={liftId === id} testID={`a-trends-lift-${id}`}
            onPress={() => trends.selectLift(id)} />)}</ChipSet>
          {shownLifts.length < lifts.length ? <PlainAction label={`Show all ${lifts.length} movements`} captureId="a-trends-lifts-all" chevron="chevron-down" onPress={() => setAllLifts(true)} /> : null}
          <Loaded remote={lift} onRetry={trends.retryLift}>{data => {
            const metrics = liftMetrics(data), chosen = metrics.includes(liftMetric) ? liftMetric : metrics[0];
            if (!chosen) return <Txt role="body" tone="secondary">{PC.liftEmpty}</Txt>;
            return (
              <>
                {/* Four choices do not fit on one line of a small phone, so they wrap. */}
                {metrics.length > 3 ? <ChipSet>{metrics.map(item => <ChipChoice key={item} label={metricLabel(item)} selected={chosen === item}
                  testID={`a-trends-lift-metric-${item}`} onPress={() => setLiftMetric(item)} />)}</ChipSet>
                  : metrics.length > 1 ? <Segmented items={metrics.map(item => ({ value: item, label: metricLabel(item) }))}
                    selected={chosen} onSelect={setLiftMetric} testID="a-trends-lift-metric" fill /> : null}
                <Txt role="meta" tone="secondary">{LIFT_METRIC_NAMES[chosen]}</Txt>
                <LiftLine points={liftPoints(data, chosen, loadUnit)} name={`${nameOf(data.exerciseId)}, ${LIFT_METRIC_NAMES[chosen]}`} testID="a-trends-lift-chart" />
              </>
            );
          }}</Loaded>
        </Section>
      ) : null}
      <Section>
        <Heading text="Sets by muscle group this week" />
        <Loaded remote={groups} onRetry={trends.retryGroups}>{week => {
          const scale = groupScale(week), { min, max } = week.typicalRange;
          const any = week.items.some(item => item.confirmedSets > 0);
          if (!any && !week.unmapped.length) return <Txt role="body" tone="secondary">{PC.groupsEmpty}</Txt>;
          return (
            <>
              {any ? week.items.map(item => {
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
              {any ? <Txt role="meta" tone="secondary">{PC.groupsBasis(min, max)}</Txt> : null}
            </>
          );
        }}</Loaded>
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
        <View testID="a-trends-totals" accessible accessibilityLabel={`${PERIOD_TITLES[range]}: ${plural(totals.completedSessions, 'workout', 'workouts')} finished`} style={s.stat}>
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
            <Segmented items={METRICS} selected={metric} onSelect={onMetric} testID="a-trends-metric" fill />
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
