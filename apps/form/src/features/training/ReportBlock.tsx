import { View } from 'react-native';
import type { Exercise, History, Preferences, StatsSeries, Trends } from '../../api/domain';
import type { SettingsFor } from '../../api/uiCustomization';
import { PeriodBars } from '../progress/charts';
import { bars, civilDateIn, periodStart } from '../progress/model';
import { Notice, PlainAction, Section, Spinner, Txt, useUiCustomization } from '../shared/ui';
import { t } from '../shared/tokens';
import { loadLabel, plural, type Remote } from './model';

export type ReportData = {
  months: Remote<Trends>; history: Remote<History>; loadUnit: Preferences['loadUnit']; exercises: Record<string, Exercise>;
  onLoadMore(): void; onRetry(): void;
};
type Report = SettingsFor<'report'>;
type ReportType = Report['reportTypes'][number];
const titles = { weekly: 'This week', monthly: 'This month', '90d': 'Last 90 days' };
const metrics = {
  workouts_completed: 'Workouts finished', confirmed_sets: 'Confirmed sets', repetitions: 'Repetitions',
  volume: 'Volume', estimated_strength: 'Estimated strength', personal_records: 'Personal records',
  movement_balance: 'Movement balance', streak: 'Current streak',
};

/** Three 30-day buckets. Count completion and set dates separately, as Trends does. */
function rollingSeries(trends: Trends, history: History): StatsSeries['items'] {
  const starts = [89, 59, 29].map(days => {
    const start = new Date(`${trends.today}T12:00:00Z`);
    start.setUTCDate(start.getUTCDate() - days);
    return start.toISOString().slice(0, 10);
  });
  const groups = starts.map(start => ({ start, completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0 }));
  const newestFirst = [...groups].reverse(), day = civilDateIn(trends.zone);
  const bucket = (iso: string) => {
    const date = day(new Date(iso));
    return date <= trends.today ? newestFirst.find(item => item.start <= date) : undefined;
  };
  for (const session of history.items) {
    const finished = session.completedAt && bucket(session.completedAt);
    if (finished) finished.completedSessions++;
    for (const set of session.sets) {
      if (set.status !== 'confirmed') continue;
      const group = bucket(set.performedAt ?? set.createdAt);
      if (group) {
        group.confirmedSets++;
        group.repetitions += set.reps;
        group.volumeKg += set.reps * set.weightKg;
      }
    }
  }
  return groups;
}

export function ReportBlock({ settings, weeks, data }: {
  settings: Report; weeks?: Remote<Trends>; data: ReportData;
}) {
  const { range, reportTypes, maxReports, viewMode } = settings;
  const { theme } = useUiCustomization();
  const remote = range === 'monthly' ? data.months : weeks;
  const { history, loadUnit } = data;
  const rolling = range === '90d';
  const unit = range === 'monthly' ? 'month' : 'week';
  const changingRange = remote?.status === 'ready' && remote.value.series.bucket !== unit;
  const title = <Txt role="sectionTitle" accessibilityRole="header">{titles[range]}</Txt>;
  if (!remote || remote.status === 'error' || (changingRange && remote.refreshError) || (rolling && history.status === 'error')) {
    return <Section>{title}<Notice kind="info" text="Report unavailable." action={{ label: 'Retry', onPress: data.onRetry }} /></Section>;
  }
  if (remote.status !== 'ready' || changingRange || (rolling && history.status !== 'ready')) return <Section>{title}<Spinner label="Loading report" /></Section>;
  if (rolling && history.status === 'ready' && history.value.nextBefore) {
    return <Section>{title}<PlainAction label="Load older workouts for this report" onPress={data.onLoadMore} /></Section>;
  }
  const { series, today, records, groups, exercise } = remote.value;
  const items = rolling && history.status === 'ready' ? rollingSeries(remote.value, history.value) : series.items;
  const start = rolling ? items[0]!.start : periodStart(unit, today);
  const periods = rolling ? items : items.filter(item => item.start === start);
  const total = (key: 'completedSessions' | 'confirmedSets' | 'repetitions' | 'volumeKg') =>
    !periods.length || periods.some(x => x[key] === null) ? null : periods.reduce((n, x) => n + (x[key] ?? 0), 0);
  const volume = total('volumeKg');
  const best = exercise?.items.flatMap(x => x.e1rm && x.e1rm.date >= start && x.e1rm.date <= today ? [x.e1rm.e1rmKg] : []) ?? [];
  const recordCount = records.items.filter(x => x.date >= start && x.date <= today).length;
  const values: Record<ReportType, string | number | null> = {
    workouts_completed: total('completedSessions'), confirmed_sets: total('confirmedSets'), repetitions: total('repetitions'),
    volume: volume === null ? null : loadLabel(volume, loadUnit),
    estimated_strength: best.length ? loadLabel(Math.max(...best), loadUnit) : null,
    personal_records: records.newer ? 'Update the app to see the total'
      : records.hasMore && recordCount === records.items.length ? `${recordCount}+` : recordCount,
    movement_balance: `${groups.items.filter(g => g.status === 'within').length} of ${groups.items.length} groups in range`,
    streak: plural(series.streak.weeks, 'week', 'weeks'),
  };
  return <Section tight={viewMode === 'compact'}>
    {title}
    {remote.refreshError || (rolling && history.status === 'ready' && history.refreshError)
      ? <Notice kind="info" text="These figures may be out of date." action={{ label: 'Retry', onPress: data.onRetry }} /> : null}
    {reportTypes.slice(0, maxReports).map(type => {
      const metric = type === 'workouts_completed' ? 'workouts' : type === 'confirmed_sets' ? 'sets' : type === 'volume' ? 'volume' : null;
      return <View key={type} style={viewMode === 'cards' && theme ? {
        backgroundColor: theme.surface, borderRadius: theme.radius.card, padding: t.space.s16 * theme.spacing,
      } : undefined}>
        <Txt role={viewMode === 'compact' ? 'body' : 'bodyStrong'}>{`${metrics[type]} · ${values[type] ?? 'Unavailable'}`}</Txt>
        {type === 'estimated_strength' && exercise ? <Txt role="meta" tone="secondary">
          {`${data.exercises[exercise.exerciseId]?.name ?? 'Movement name unavailable'} · Up to 12 most recent sessions`}
        </Txt> : null}
        {viewMode === 'chart' && metric ? <PeriodBars summary={metrics[type]}
          bars={bars({ ...series, items, bucket: rolling ? 'week' : series.bucket }, metric, loadUnit)} /> : null}
      </View>;
    })}
  </Section>;
}
