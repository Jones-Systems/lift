// One movement's progress: its heaviest set, the best (or reps) of each workout, and the workouts it appeared in. It is a
// page of the Progress stack (the shell's stack already animates it), reachable in Basic and Advanced; Basic shows sets and
// reps only, never a weight. Everything is derived from the server's totals (All time) or from loaded history pages that
// provably cover the chosen range (progressModel.ts); nothing is invented while pages are still loading.
import { StyleSheet, View } from 'react-native';
import type { AppMode, History, Preferences, Stats, WorkoutSession } from '../../api/domain';
import { useLiveDesign } from '../../coreLab/live/context';
import { Icon } from '../shared/icons';
import { InlineStatus } from '../shared/inline';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { AccountRow, Gutter, MetaLine, Nav, PlainAction, Screen, Section, Spinner, Title, Txt } from '../shared/ui';
import { LoadingSkeleton } from '../../variants/a/components';
import { useTextScale } from '../../variants/a/theme';
import { TC } from './copy';
import { HC } from './hubCopy';
import { loadLabel, plural, sessionDate, type Remote, type ServerError } from './model';
import {
  movementFocal, movementSeries, movementSessions, movementSummaries, rangeHeading, rangeLoad, rangeSince, statsMovementSummaries,
  trendMetric, type Focal, type MovementSummary, type RangeId, type SeriesPoint,
} from './progressModel';
import { CoverageLine, ProgressNumber, RangeBar, RangeStatus, SessionTrend, useRangeLayout } from './ProgressParts';

type LoadUnit = Preferences['loadUnit'];

export function MovementProgressScreen({
  appMode, exerciseId, exerciseName, backLabel, range, rangePages, onRange, stats, history, more, loadUnit, now,
  onBack, onOpenSession, onLoadMore, onRetryStats, onRetryHistory, onShowAllTime, onOpenDetail,
}: {
  appMode: AppMode; exerciseId: string; exerciseName: string; backLabel: string;
  range: RangeId;
  /** Distinct older pages requested since this range was chosen (the screen stops at the cap and says so). */
  rangePages: number;
  onRange: (range: RangeId) => void;
  stats: Remote<Stats>; history: Remote<History>;
  more: { state: 'idle' | 'loading'; error: ServerError | null };
  loadUnit: LoadUnit;
  /** Defaults to the present moment. Tests fix it. */
  now?: Date;
  onBack: () => void; onOpenSession: (id: string) => void; onLoadMore: () => void;
  onRetryStats: () => void; onRetryHistory: () => void; onShowAllTime: () => void;
  /** Absent: the Demo and cues row is hidden. */
  onOpenDetail?: () => void;
}) {
  const { large } = useTextScale();
  const { stacked } = useRangeLayout();
  const design = useLiveDesign();
  const headingStyle = design ? { color: design.theme.ink, fontFamily: design.theme.display } : undefined;
  const clock = now ?? new Date();
  const advanced = appMode === 'advanced';
  const all = range === 'all';
  const since = rangeSince(range, clock);
  const heading = rangeHeading(range);

  // The loaded workouts this page may use: for a range, only when they provably cover it; for All time, whatever is loaded.
  const ranged = all ? null : rangeLoad(history, range, clock, more, rangePages);
  const loaded: WorkoutSession[] = all ? (history.status === 'ready' ? history.value.items : []) : ranged?.sessions ?? [];
  const status = all ? (history.status === 'ready' ? 'ready' : history.status) : ranged?.state ?? 'ready';
  const sessions = status === 'ready' ? movementSessions(loaded, exerciseId, null) : [];
  const points = status === 'ready' ? movementSeries(loaded, exerciseId, null) : [];
  const pointOf = new Map(movementSeries(loaded, exerciseId, null, Math.max(1, sessions.length)).map((point) => [point.sessionId, point]));
  const summary: MovementSummary | null = all
    ? (stats.status === 'ready' ? statsMovementSummaries(stats.value).find((x) => x.exerciseId === exerciseId) ?? null : null)
    : movementSummaries(loaded, null).find((x) => x.exerciseId === exerciseId) ?? null;

  const bar = <RangeBar value={range} onChange={onRange} testID="a-progress-range" />;
  const moreHistory = all && history.status === 'ready' && history.value.nextBefore !== null;
  const metric = trendMetric(points, appMode);

  let body;
  if (all && stats.status !== 'ready') {
    body = stats.status === 'loading' ? <LoadingSkeleton />
      : <InlineStatus tone="error" message={HC.totalsFailed} onRetry={onRetryStats} retryLabel={HC.retry} testID="a-movement-stats-error" />;
  } else if (!all && ranged && ranged.state !== 'ready') {
    body = <RangeStatus range={range} state={ranged.state} onRetry={ranged.state === 'error' ? onRetryHistory : onLoadMore} onShowAllTime={onShowAllTime} />;
  } else if (!summary) {
    body = (
      <View style={s.stack}>
        <Txt role="body" tone="secondary" testID="a-movement-empty">{all ? TC.movementEmptyAll(exerciseName) : TC.movementEmpty(exerciseName, heading)}</Txt>
        {!all ? <PlainAction label={TC.showAllTime} captureId="a-progress-show-all" chevron={null} onPress={onShowAllTime} /> : null}
      </View>
    );
  } else {
    body = <Focal summary={summary} focal={movementFocal(summary, appMode)} mode={appMode} unit={loadUnit} />;
  }

  const sessionCount = sessions.length;
  const coverage = status !== 'ready' ? null
    : all && moreHistory ? TC.movementCoveragePartial(plural(sessionCount, 'most recent workout', 'most recent workouts'))
      : TC.movementCoverage(plural(sessionCount, 'workout', 'workouts'), heading);

  return (
    <Screen testID="screen-movement-progress" nav={<Nav back={backLabel} onBack={onBack} />}
      sticky={stacked ? undefined : <Gutter style={[s.sticky, design && { backgroundColor: design.theme.paper }]}>{bar}</Gutter>}>
      <Gutter>{design
        ? <Txt role="pageTitle" accessibilityRole="header" testID="a-movement-title" style={headingStyle}>{exerciseName}</Txt>
        : <Title text={exerciseName} testID="a-movement-title" />}</Gutter>
      {stacked ? <Section tight>{bar}</Section> : null}
      <Section>
        {coverage && summary ? <CoverageLine text={coverage} testID="a-movement-coverage" /> : null}
        {body}
      </Section>
      {status === 'ready' && summary ? (
        <>
          {points.length >= 2 && !large ? (
            <Section>
              <Txt role="sectionTitle" style={headingStyle} accessibilityRole="header">{metric === 'bestKg' ? TC.trendHeaviest : TC.trendReps}</Txt>
              {design && sessions.length > points.length ? (
                <CoverageLine text={`Showing the latest ${plural(points.length, 'workout', 'workouts')} with this movement.`} />
              ) : null}
              <SessionTrend points={points} metric={metric} unit={loadUnit} title={metric === 'bestKg' ? TC.trendHeaviest : TC.trendReps} />
            </Section>
          ) : null}
          {sessions.length ? (
            <Section>
              <Txt role="sectionTitle" accessibilityRole="header">{TC.movementSessions}</Txt>
              {sessions.map((session, i) => (
                <MovementSessionRow key={session.id} session={session} point={pointOf.get(session.id) ?? null} mode={appMode} unit={loadUnit}
                  onPress={() => onOpenSession(session.id)} last={i === sessions.length - 1} />
              ))}
            </Section>
          ) : null}
          {moreHistory ? (
            <Section tight>
              {more.state === 'loading' ? <Spinner />
                : more.error ? <InlineStatus tone="error" message={TC.getUnavailable} onRetry={onLoadMore} retryLabel={TC.tryAgain} testID="a-movement-older-error" />
                  : <PlainAction label={TC.loadOlder} captureId="a-movement-older" chevron="chevron-down" onPress={onLoadMore} />}
            </Section>
          ) : null}
        </>
      ) : null}
      {all && history.status === 'loading' && stats.status === 'ready' ? <Section tight><LoadingSkeleton /></Section> : null}
      {all && history.status === 'error' ? (
        <Section tight>
          <InlineStatus tone="error" message={HC.historyFailed} onRetry={onRetryHistory} retryLabel={HC.retry} testID="a-movement-history-error" />
        </Section>
      ) : null}
      {design && history.status === 'ready' && history.refreshError ? (
        <Section tight>
          <InlineStatus tone="info" message={TC.getUnavailable} onRetry={onRetryHistory} retryLabel={HC.retry} testID="a-movement-history-stale" />
        </Section>
      ) : null}
      {onOpenDetail ? (
        <Section tight>
          <AccountRow label={TC.demoAndCues} testID="a-movement-demo" onPress={onOpenDetail} last />
        </Section>
      ) : null}
    </Screen>
  );
}

/** The one figure the page leads with, and its label. A load comes from the heaviest set; reps and sets are the fallbacks. */
function Focal({ summary, focal, mode, unit }: { summary: MovementSummary; focal: Focal; mode: AppMode; unit: LoadUnit }) {
  const meta = [plural(summary.confirmedSets, 'set', 'sets'), plural(summary.repetitions, 'rep', 'reps')];
  if (mode === 'advanced' && summary.volumeKg > 0) meta.push(`${loadLabel(summary.volumeKg, unit)} volume`);
  const dated = (label: string, at: string | null) => (at ? `${label} · ${sessionDate(at)}` : label);
  let figure; let label: string; let spoken: string;
  if (focal.kind === 'load') {
    label = dated(TC.heaviestSet, focal.at);
    spoken = `${loadLabel(focal.kg, unit)}${focal.reps === null ? '' : ` times ${focal.reps}`}, ${label}`;
    figure = (
      <>
        <ProgressNumber role="stat" value={focal.kg} format={(n) => loadLabel(n, unit)} accessibilityLabel={loadLabel(focal.kg, unit)} />
        {focal.reps === null ? null : <Txt role="stat" style={s.times}>{`× ${focal.reps}`}</Txt>}
      </>
    );
  } else if (focal.kind === 'reps') {
    label = dated(TC.mostReps, focal.at);
    spoken = `${plural(focal.reps, 'rep', 'reps')}, ${label}`;
    figure = <ProgressNumber role="stat" value={focal.reps} />;
  } else {
    label = TC.setsConfirmed;
    spoken = `${plural(focal.sets, 'set', 'sets')} confirmed`;
    figure = <ProgressNumber role="stat" value={focal.sets} />;
  }
  return (
    <View style={s.stack}>
      <View accessible accessibilityLabel={spoken} testID="a-movement-focal" style={s.focal}>
        <View style={s.figure}>{figure}</View>
        <Txt role="body" tone="secondary">{label}</Txt>
      </View>
      <MetaLine items={meta} />
    </View>
  );
}

function MovementSessionRow({ session, point, mode, unit, onPress, last }: {
  session: WorkoutSession; point: SeriesPoint | null; mode: AppMode; unit: LoadUnit; onPress: () => void; last?: boolean;
}) {
  const theme = useLiveDesign()?.theme;
  const meta = point ? [plural(point.sets, 'set', 'sets')] : [];
  if (point && mode === 'advanced' && point.bestKg > 0) meta.push(`best ${loadLabel(point.bestKg, unit)}`);
  else if (point) meta.push(plural(point.reps, 'rep', 'reps'));
  const title = `${sessionDate(session.startedAt)} · ${session.planSnapshot.name}`;
  return (
    <PressFeedback kind="row" testID={`a-movement-session-${session.id}`} onPress={onPress}
      accessibilityLabel={`${title}, ${meta.join(', ')}`} style={[s.row, theme && { borderBottomColor: theme.line }, last && s.last]}>
      <View style={s.rowText}>
        <Txt role="bodyStrong" style={theme && { color: theme.ink }}>{title}</Txt>
        {meta.length ? <MetaLine items={meta} color={theme?.muted} /> : null}
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={theme?.muted ?? t.color.secondary} /></View>
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  sticky: { backgroundColor: t.color.canvas, paddingVertical: t.space.s8 },
  focal: { gap: t.space.s4 },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  times: { fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  last: { borderBottomWidth: 0 },
  rowText: { flex: 1, gap: L.historyRow.titleDetailGap },
  chevron: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
});
