// One movement's progress: its heaviest set, the best (or reps) of each workout, and the workouts it appeared in. It is a
// page of the Progress stack (the shell's stack already animates it), reachable in Basic and Advanced; Basic shows sets and
// reps only, never a weight. Everything is derived from the server's totals (All time) or from loaded history pages that
// provably cover the chosen range (progressModel.ts); nothing is invented while pages are still loading. While a newly
// chosen range loads, the last settled one stays on screen, faded and named, so the page never blanks; once the new range
// is ready its trend bars move from the held heights to the new ones.
import { StyleSheet, View } from 'react-native';
import type { AppMode, History, Preferences, Stats, WorkoutSession } from '../../api/domain';
import { Icon } from '../shared/icons';
import { InlineStatus } from '../shared/inline';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { AccountRow, Gutter, MetaLine, Nav, PlainAction, Screen, Section, Spinner, Title, Txt } from '../shared/ui';
import { LoadingSkeleton } from '../../variants/a/components';
import { tabular, useTextScale } from '../../variants/a/theme';
import { TC } from './copy';
import { HC } from './hubCopy';
import { loadLabel, plural, sessionDate, type Remote, type ServerError } from './model';
import {
  movementFocal, movementSeries, movementSessions, movementSummaries, rangeHeading, rangeLoad, rangePending, setAtLoad,
  statsMovementSummaries, trendMetric, type BestSet, type Focal, type MovementSummary, type RangeId, type SeriesPoint,
} from './progressModel';
import {
  CoverageLine, HeldRegion, PendingLine, ProgressNumber, RangeBar, RangeStatus, SessionTrend, useHeldWhilePending,
} from './ProgressParts';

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
  const clock = now ?? new Date();
  const all = range === 'all';
  const heading = rangeHeading(range);

  // The loaded workouts this page may use: for a range, only when they provably cover it; for All time, whatever is loaded.
  const ranged = all ? null : rangeLoad(history, range, clock, more, rangePages);
  const loaded: WorkoutSession[] = all ? (history.status === 'ready' ? history.value.items : []) : ranged?.sessions ?? [];
  const status = all ? (history.status === 'ready' ? 'ready' : history.status) : ranged?.state ?? 'ready';
  const summary: MovementSummary | null = all
    ? (stats.status === 'ready' ? statsMovementSummaries(stats.value).find((x) => x.exerciseId === exerciseId) ?? null : null)
    : movementSummaries(loaded, null).find((x) => x.exerciseId === exerciseId) ?? null;
  const moreHistory = all && history.status === 'ready' && history.value.nextBefore !== null;

  // The settled view of the chosen range. While another range loads, the last one stays on screen (faded, named, inert)
  // so the page never blanks, and its trend bars move from there to the new heights once the range is ready.
  const settled: MovementView | null = summary && (all ? stats.status === 'ready' : ranged?.state === 'ready')
    ? movementView(range, summary, loaded, exerciseId, appMode, status === 'ready', moreHistory) : null;
  const pending = all ? stats.status === 'loading' : !!ranged && rangePending(ranged.state);
  const { shown, held } = useHeldWhilePending(settled, pending);
  const waiting = !held ? null : all ? (stats.status === 'loading' ? 'loading' : null)
    : ranged && rangePending(ranged.state) ? ranged.state : null;

  const bar = <RangeBar value={range} onChange={onRange} testID="a-progress-range" />;

  let body;
  if (shown) {
    body = <Focal view={shown} held={held} mode={appMode} unit={loadUnit} />;
  } else if (all && stats.status !== 'ready') {
    body = stats.status === 'loading' ? <LoadingSkeleton />
      : <InlineStatus tone="error" message={HC.totalsFailed} onRetry={onRetryStats} retryLabel={HC.retry} testID="a-movement-stats-error" />;
  } else if (!all && ranged && ranged.state !== 'ready') {
    body = <RangeStatus range={range} state={ranged.state} onRetry={ranged.state === 'error' ? onRetryHistory : onLoadMore} onShowAllTime={onShowAllTime} />;
  } else {
    body = (
      <View style={s.stack}>
        <Txt role="body" tone="secondary" testID="a-movement-empty">{all ? TC.movementEmptyAll(exerciseName) : TC.movementEmpty(exerciseName, heading)}</Txt>
        {!all ? <PlainAction label={TC.showAllTime} captureId="a-progress-show-all" chevron={null} onPress={onShowAllTime} /> : null}
      </View>
    );
  }
  const trendTitle = shown?.metric === 'bestKg' ? TC.trendHeaviest : TC.trendReps;

  return (
    <Screen testID="screen-movement-progress" nav={<Nav back={backLabel} onBack={onBack} />}
      sticky={large ? undefined : <Gutter style={s.sticky}>{bar}</Gutter>}>
      <Gutter><Title text={exerciseName} testID="a-movement-title" /></Gutter>
      {large ? <Section tight>{bar}</Section> : null}
      <Section>
        {waiting && shown ? <PendingLine state={waiting} shown={shown.range} /> : null}
        {shown && !held && shown.coverage ? <CoverageLine text={shown.coverage} testID="a-movement-coverage" /> : null}
        {body}
      </Section>
      {shown && shown.detail ? (
        <HeldRegion held={held} testID="a-movement-details">
          {shown.points.length >= 2 && !large ? (
            <Section>
              <Txt role="sectionTitle" accessibilityRole="header">{trendTitle}</Txt>
              <SessionTrend points={shown.points} metric={shown.metric} unit={loadUnit} title={trendTitle} />
            </Section>
          ) : null}
          {shown.sessions.length ? (
            <Section>
              <Txt role="sectionTitle" accessibilityRole="header">{TC.movementSessions}</Txt>
              <View>
                {shown.sessions.map((session, i) => (
                  <MovementSessionRow key={session.id} session={session} point={shown.pointOf.get(session.id) ?? null} mode={appMode} unit={loadUnit}
                    onPress={() => onOpenSession(session.id)} last={i === shown.sessions.length - 1} />
                ))}
              </View>
            </Section>
          ) : null}
        </HeldRegion>
      ) : null}
      {moreHistory && !held && shown?.detail ? (
        <Section tight>
          {more.state === 'loading' ? <Spinner />
            : more.error ? <InlineStatus tone="error" message={TC.getUnavailable} onRetry={onLoadMore} retryLabel={TC.tryAgain} testID="a-movement-older-error" />
              : <PlainAction label={TC.loadOlder} captureId="a-movement-older" chevron="chevron-down" onPress={onLoadMore} />}
        </Section>
      ) : null}
      {all && history.status === 'loading' && stats.status === 'ready' ? <Section tight><LoadingSkeleton /></Section> : null}
      {all && history.status === 'error' ? (
        <Section tight>
          <InlineStatus tone="error" message={HC.historyFailed} onRetry={onRetryHistory} retryLabel={HC.retry} testID="a-movement-history-error" />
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

/** Everything the page draws for one settled range: its figure, coverage, trend and workouts. */
type MovementView = {
  range: RangeId; summary: MovementSummary; focal: Focal; coverage: string | null;
  /** The loaded workouts are ready, so the trend and the workout list can be drawn. */
  detail: boolean;
  sessions: WorkoutSession[]; points: SeriesPoint[]; pointOf: ReadonlyMap<string, SeriesPoint>; metric: 'bestKg' | 'reps';
  /** All time names the reps behind the server's heaviest load when a loaded workout holds that set. */
  loadSet: BestSet | null;
};

function movementView(range: RangeId, summary: MovementSummary, loaded: readonly WorkoutSession[], exerciseId: string, mode: AppMode,
  detail: boolean, partial: boolean): MovementView {
  const sessions = detail ? movementSessions(loaded, exerciseId, null) : [];
  const points = detail ? movementSeries(loaded, exerciseId, null) : [];
  const pointOf = new Map(movementSeries(loaded, exerciseId, null, Math.max(1, sessions.length)).map((point) => [point.sessionId, point]));
  const coverage = !detail ? null
    : range === 'all' && partial ? TC.movementCoveragePartial(plural(sessions.length, 'most recent workout', 'most recent workouts'))
      : TC.movementCoverage(plural(sessions.length, 'workout', 'workouts'), rangeHeading(range));
  const loadSet = !summary.bestSet && summary.bestKg > 0 && detail ? setAtLoad(loaded, exerciseId, summary.bestKg) : null;
  return { range, summary, focal: movementFocal(summary, mode), coverage, detail, sessions, points, pointOf, metric: trendMetric(points, mode), loadSet };
}

/**
 * The one figure the page leads with, and its label. A load comes from the heaviest set; reps and sets are the fallbacks.
 * Server totals know the heaviest load but not its reps: when a loaded workout holds a set at that load, a line under the
 * figure names it ("5 reps at 40 kg · Sat, Aug 1"). Held, its test IDs end in `-held`.
 */
function Focal({ view, held, mode, unit }: { view: MovementView; held: boolean; mode: AppMode; unit: LoadUnit }) {
  const { summary, focal, loadSet } = view;
  const id = (base: string) => (held ? `${base}-held` : base);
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
        {focal.reps === null ? null : <Txt role="stat" style={tabular}>{`× ${focal.reps}`}</Txt>}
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
  const atLoad = focal.kind === 'load' && focal.reps === null && loadSet ? loadSet : null;
  return (
    <HeldRegion held={held} style={s.stack}>
      {/* Keyed by the hold: a figure leaving it lands on the new range's value with the fade instead of rolling there. */}
      <View key={held ? 'held' : 'live'} accessible accessibilityLabel={spoken} testID={id('a-movement-focal')} style={s.focal}>
        <View style={s.figure}>{figure}</View>
        <Txt role="body" tone="secondary">{label}</Txt>
      </View>
      {atLoad ? (
        <Txt role="meta" tone="secondary" style={tabular} testID={id('a-movement-load-reps')}
          accessibilityLabel={`${plural(atLoad.reps, 'rep', 'reps')} at ${loadLabel(atLoad.weightKg, unit)}, ${sessionDate(atLoad.startedAt)}`}>
          {`${plural(atLoad.reps, 'rep', 'reps')} at ${loadLabel(atLoad.weightKg, unit)} · ${sessionDate(atLoad.startedAt)}`}
        </Txt>
      ) : null}
      <MetaLine items={meta} />
    </HeldRegion>
  );
}

function MovementSessionRow({ session, point, mode, unit, onPress, last }: {
  session: WorkoutSession; point: SeriesPoint | null; mode: AppMode; unit: LoadUnit; onPress: () => void; last?: boolean;
}) {
  const meta = point ? [plural(point.sets, 'set', 'sets')] : [];
  if (point && mode === 'advanced' && point.bestKg > 0) meta.push(`best ${loadLabel(point.bestKg, unit)}`);
  else if (point) meta.push(plural(point.reps, 'rep', 'reps'));
  const title = `${sessionDate(session.startedAt)} · ${session.planSnapshot.name}`;
  return (
    <PressFeedback kind="row" testID={`a-movement-session-${session.id}`} onPress={onPress}
      accessibilityLabel={`${title}, ${meta.join(', ')}`} style={[s.row, last && s.last]}>
      <View style={s.rowText}>
        <Txt role="bodyStrong">{title}</Txt>
        {meta.length ? <MetaLine items={meta} /> : null}
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /></View>
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  sticky: { backgroundColor: t.color.canvas, paddingVertical: t.space.s8 },
  focal: { gap: t.space.s4 },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  last: { borderBottomWidth: 0 },
  rowText: { flex: 1, gap: L.historyRow.titleDetailGap },
  chevron: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
});
