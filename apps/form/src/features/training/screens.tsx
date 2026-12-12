// Today, workout-start, stats (Progress tab root), history and read-only session detail
// (settings-training v2 DESIGN #training, flow.md, contracts.md#mode-matrix). Server data only; no sample numbers.
import { tokens as v3 } from '../shared/editions.tokens';
import type { RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, History, Plan, Preferences, Schedule, ScheduleDay, Stats, WorkoutSession } from '../../api/domain';
import { useTextScale } from '../../variants/a/theme';
import { EmptyBlock, LoadingSkeleton, SessionSummary } from '../../variants/a/components';
import { deviceCivilToday, formatDay, type CivilDate } from '../schedule/dates';
import { compactWeek, dayPreview, resolveToday, weekProgress, weekStrip, withFirstPlan } from '../schedule/today';
import { L, t, variantTheme } from '../shared/tokens';
import {
  AccountRow, Art, ChoiceRow, Choices, Gutter, InlineStatus, MetaLine, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, Spinner,
  Subtitle, TabTransition, Title, Txt, Wordmark,
} from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { HC } from './hubCopy';
import {
  completedPerWeek, historyCovers, loadLabel, orderedOccurrences, plural, repsRange, sessionDate, sessionMinutes, sessionTotals,
  setsOf, startedTime, type PendingCommand, type Remote, type ServerError,
} from './model';
import { rowStatus, SessionRow, TargetTable, WeekBars } from './parts';
import {
  monthGroups, movementSummaries, rangeHeading, rangeLoad, rangeSince, rangeTotals, statsMovementSummaries, statsTotals,
  weeklyBarCount, type RangeId,
} from './progressModel';
import { MovementStatRow, ProgressHighlight, RangeBar, RangeStatus, RangeSummary, useRangeLayout } from './ProgressParts';
import { ResumeFeedback, isResuming, type ResumeState } from './ResumeFeedback';
import { TodayCard, type TodayCardProps } from './TodayCard';
import type { Theme } from '../../coreLab/contract';
import { useLiveDesign } from '../../coreLab/live/context';
import type { TrainingStartCommand } from './TrainingSlot';
import { WeekStrip } from './WeekStrip';

type LoadUnit = Preferences['loadUnit'];

function ErrorNotice({ remote, onRetry }: { remote: Remote<unknown>; onRetry: () => void }) {
  if (remote.status !== 'error') return null;
  return <Notice kind="error" text={trainingErrorCopy(remote.error, false)} announce action={{ label: TC.tryAgain, onPress: onRetry }} />;
}

function EditionMasthead({ theme, title }: { theme: Theme; title: string }) {
  if (theme.id === 'pace') {
    const { Masthead } = require('../../coreLab/pace/print') as typeof import('../../coreLab/pace/print');
    return <Masthead title={title} />;
  }
  const Mark = theme.id === 'grove'
    ? (require('../../coreLab/grove/elements') as typeof import('../../coreLab/grove/elements')).Sprig
    : (require('../../coreLab/dawn/common') as typeof import('../../coreLab/dawn/common')).Mark;
  return (
    <View style={s.brand}>
      <Mark />
      <Txt role="sectionTitle" style={[s.shrink, { color: theme.ink, fontFamily: theme.display }]}>{title}</Txt>
    </View>
  );
}

function TrainingTitle({ theme, text, testID, display }: { theme?: Theme; text: string; testID: string; display?: boolean }) {
  if (!theme) return <Title display={display} text={text} testID={testID} />;
  return (
    <Txt role={display ? 'display' : 'pageTitle'} accessibilityRole="header" testID={testID}
      style={[s.title, { color: theme.ink, fontFamily: theme.display }, theme.id === 'grove' && s.center]}>
      {text}
    </Txt>
  );
}

/* ---------------- Today ---------------- */

export function TodayScreen({ name, appMode, exercises, loadUnit, schedule, legacyPlans, activePlan, active, history, stats, start, resume, entries, selectedDate,
  canReschedule, onSelectDate, onSettings, onStart, onRetryStart, onResume, onGoToWorkout, onReschedule, onDoToday, onRestore, onOpenWeek,
  onOpenWeekly, onChoosePlan, onCreatePlan, firstPlan, onRetrySchedule, onRetryHistory }: {
  name: string; appMode: AppMode; schedule: Remote<Schedule>; legacyPlans: Plan[]; activePlan: Plan | null; active: WorkoutSession | null;
  history: Remote<History>; stats: Remote<Stats>; start: TrainingStartCommand | null; resume: ResumeState;
  exercises?: Record<string, Exercise>; loadUnit?: Preferences['loadUnit'];
  entries: { label: string; onPress: () => void; testID: string }[];
  /** null is today. */
  selectedDate: CivilDate | null; canReschedule: boolean;
  onSelectDate: (date: CivilDate | null) => void; onSettings: () => void; onStart: (plan: Plan) => void; onRetryStart: () => void;
  onResume: (session: WorkoutSession) => void; onGoToWorkout: () => void;
  onReschedule: (day: ScheduleDay, opener?: RefObject<View | null>) => void;
  onDoToday: (next: ScheduleDay) => void; onRestore: (day: ScheduleDay) => void; onOpenWeek: () => void; onOpenWeekly?: () => void;
  onChoosePlan: () => void; onCreatePlan: () => void; onRetrySchedule: () => void; onRetryHistory: () => void;
  /** v3 only: the account has no plans at all, so Today offers Build my plan (an active workout still wins). */
  firstPlan?: { onBuild(): void };
}) {
  const { large, fontScale } = useTextScale();
  const design = useLiveDesign();
  const theme = design?.theme;
  const live = design ? (require('../../coreLab/live/today') as typeof import('../../coreLab/live/today')) : null;
  const groupEntry = live && entries.find(item => item.testID === 'a-entry-community');
  const otherEntries = groupEntry ? entries.filter(item => item !== groupEntry) : entries;
  const view = schedule.status === 'ready' ? schedule.value : null;
  const todayDate = view?.today ?? deviceCivilToday();
  const away = view !== null && selectedDate !== null && selectedDate !== view.today;
  const resolved = away ? dayPreview(view, selectedDate, legacyPlans) : resolveToday({ view: schedule, legacyPlans, activePlan, active });
  const card = withFirstPlan(resolved, !!firstPlan);
  // Nothing to schedule yet: the first-plan card is the one focal object, so the strip and the week line stay out.
  const firstPlanCard = card.kind === 'firstPlan';
  const cardProps: TodayCardProps = {
    card, start, resume, canReschedule, onStart, onRetryStart, onResume, onGoToWorkout, onReschedule,
    onDoToday, onRestore, onOpenWeek, onOpenWeekly, onChoosePlan, onCreatePlan,
    onBuildFirstPlan: firstPlan?.onBuild, onRetrySchedule,
  };
  const strip = view && !large && !firstPlanCard ? weekStrip(view) : null;
  const compact = view && large && !firstPlanCard ? compactWeek(weekStrip(view)) : null;
  const progress = view && !firstPlanCard ? weekProgress(view) : null;
  const restful = card.kind === 'rest' || card.kind === 'noPlan' || card.kind === 'loading';
  const dateBelow = !!theme && fontScale > 1.2;
  const date = <Txt role="meta" tone="secondary" testID="a-today-date">{formatDay(todayDate, 'short')}</Txt>;
  return (
    <Screen testID="screen-today" sticky={strip ? (
      <WeekStrip cells={strip} selected={selectedDate ?? view?.today ?? todayDate} onSelect={date => onSelectDate(date === view?.today ? null : date)}
        onToday={() => onSelectDate(null)} />
    ) : undefined} nav={(
      <Nav leading={theme
        ? <View testID="a-wordmark" style={s.shrink}><EditionMasthead theme={theme} title="form" /></View>
        : <Wordmark />} trailing={(
        <View style={s.navTrail}>
          {!dateBelow && date}
          {/* DGR-001 (v2): the avatar opens Settings directly. */}
          <Pressable testID="a-account-entry" accessibilityRole="button" accessibilityLabel={`Settings, ${name}`} onPress={onSettings}
            style={[s.avatar, theme && s.liveAvatar, theme && { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
            <Txt role="bodyStrong" style={theme && { color: theme.ink, fontFamily: theme.bold }}>
              {(name.trim()[0] ?? '·').toUpperCase()}
            </Txt>
          </Pressable>
        </View>
      )} />
    )}>
      <Gutter>
        {dateBelow && date}
        <TrainingTitle theme={theme} display text={HC.hello(name)} testID="a-today-title" />
        {restful ? <Subtitle text="Let’s make room to move." /> : null}
      </Gutter>
      {!design && (card.kind === 'rest' || card.kind === 'noPlan' || firstPlanCard) ? <Gutter style={s.gap32}><Art /></Gutter> : null}
      <Section>
        {history.status === 'error' ? <InlineStatus tone="warning" message={HC.historyUnknown} onRetry={onRetryHistory} retryLabel={HC.retry}
          testID="a-today-history-unknown" /> : null}
        <TabTransition activeKey={selectedDate ?? 'today'}>
          {design && live
            ? <live.LiveToday {...cardProps} design={design} exercises={exercises} loadUnit={loadUnit} />
            : <TodayCard {...cardProps} />}
        </TabTransition>
      </Section>
      {design && live && groupEntry ? (
        <Section tight><live.GroupsEntry design={design} onPress={groupEntry.onPress} /></Section>
      ) : null}
      {progress && progress.total > 0 ? (
        <Section tight>
          <Txt role="meta" tone="secondary" testID="a-today-week-progress">{HC.weekProgress(progress.done, progress.total)}</Txt>
          {compact && compact.text ? <Txt role="meta" tone="secondary" testID="a-today-week-compact" accessibilityLabel={compact.label}>{compact.text}</Txt> : null}
        </Section>
      ) : null}
      {otherEntries.length ? (
        <Section tight>
          {otherEntries.map((e, i) => <AccountRow key={e.testID} label={e.label} testID={e.testID} onPress={e.onPress} last={i === otherEntries.length - 1} />)}
        </Section>
      ) : null}
    </Screen>
  );
}

/* ---------------- Workout start (tab root) ---------------- */

export function WorkoutStartScreen({ appMode, plans, exercises, active, selectedId, start, resume, onSelect, onStart, onRetryStart, onResume,
  onGoToWorkout, onOpenPlans, onRetryLoad }: {
  appMode: AppMode; plans: Plan[]; exercises: Record<string, Exercise>; active: Remote<WorkoutSession | null>; selectedId: string | null;
  start: PendingCommand<{ planId: string; expectedPlanRevision: number }> | null; resume: ResumeState;
  onSelect: (planId: string) => void; onStart: (plan: Plan) => void; onRetryStart: () => void;
  onResume: (session: WorkoutSession) => void; onGoToWorkout: () => void; onOpenPlans: () => void; onRetryLoad: () => void;
}) {
  const advanced = appMode === 'advanced';
  const selected = plans.find((p) => p.id === selectedId) ?? plans[0] ?? null;
  const open = active.status === 'ready' ? active.value : null;
  const startState = start?.state;
  const meta = (p: Plan) => [`${p.minutes} min`,
    ...(advanced ? [plural(p.items.length, 'movement', 'movements'), plural(p.items.reduce((n, i) => n + i.setTarget, 0), 'set', 'sets')] : [])];
  return (
    <Screen testID="screen-workout-start" nav={<Nav leading={<Txt role="bodyStrong">Workout</Txt>} />}>
      <Gutter><Title text="Workout" testID="a-workout-start-title" /></Gutter>
      <Section>
        <ErrorNotice remote={active} onRetry={onRetryLoad} />
        {active.status === 'loading' ? <LoadingSkeleton /> : null}
        {open ? (
          <>
            <SessionSummary eyebrow={HC.inProgress(startedTime(open.startedAt))} title={open.planSnapshot.name}
              meta={[plural(open.sets.filter((x) => x.status === 'confirmed').length, 'set logged', 'sets logged')]} />
            <PrimaryAction label={`Resume ${open.planSnapshot.name}`} captureId="a-resume" loading={isResuming(resume, open.id)} colors={variantTheme?.native.forestAction ?? undefined}
              onPress={() => onResume(open)} />
            <ResumeFeedback resume={resume} sessionId={open.id} onRetry={() => onResume(open)} onGoToWorkout={onGoToWorkout} />
          </>
        ) : null}
      </Section>
      {plans.length === 0 ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header">{TC.plansEmpty}</Txt>
          <PrimaryAction label="Create a plan" icon="plus" captureId="a-create-plan" onPress={onOpenPlans} />
        </Section>
      ) : (
        <Section>
          <Choices>
            {plans.map((p) => (
              <ChoiceRow key={p.id} title={p.name} detail={meta(p).join(' · ')} selected={selected?.id === p.id}
                testID={`a-start-plan-${p.id}`} onPress={() => onSelect(p.id)} />
            ))}
          </Choices>
          {advanced && selected ? (
            <View style={s.targets}>
              {selected.items.map((item) => (
                <Txt key={item.id} role="meta" tone="secondary">
                  {`${exercises[item.exerciseId]?.name ?? 'Movement'} · ${plural(item.setTarget, 'set', 'sets')} · ${repsRange(item.repMin, item.repMax)}`}
                </Txt>
              ))}
            </View>
          ) : null}
          {startState?.status === 'unknown' ? (
            <Notice kind="warning" text={TC.writeUnknown} announce action={{ label: TC.tryAgain, onPress: onRetryStart }} />
          ) : null}
          {startState?.status === 'failed' || startState?.status === 'conflict' ? (
            <Notice kind="error" text={trainingErrorCopy(startState.error, true)} announce />
          ) : null}
          {selected ? (open
            ? <PlainAction label={`Start ${selected.name}`} captureId="a-start" disabled={startState?.status === 'pending' || startState?.status === 'unknown'} onPress={() => onStart(selected)} />
            : <PrimaryAction label="Start" captureId="a-start" loading={startState?.status === 'pending'}
              disabled={startState?.status === 'unknown'} onPress={() => onStart(selected)} />) : null}
          {open ? <Txt role="meta" tone="secondary">{TC.resumeFootnote}</Txt> : null}
        </Section>
      )}
    </Screen>
  );
}

/* ---------------- Stats (Progress tab root) ---------------- */

type MoreState = { state: 'idle' | 'loading'; error: ServerError | null };

/** The range bar, pinned under the nav at standard text and in the page at large text, where it is three full rows. */
function useRangeHeader(range: RangeId, onRange: (range: RangeId) => void) {
  const { theme, stacked } = useRangeLayout();
  const bar = <RangeBar value={range} onChange={onRange} />;
  return {
    theme,
    sticky: stacked ? undefined : <Gutter style={[s.sticky, theme && { backgroundColor: theme.paper }]}>{bar}</Gutter>,
    inline: stacked ? <Section tight>{bar}</Section> : null,
  };
}

export function StatsScreen({ appMode, stats, history, active, exercises, loadUnit, range, rangePages, more, now, onRange, onRetryStats, onRetryHistory,
  onLoadMore, onOpenHistory, onOpenSession, onOpenMovement, onStartWorkout }: {
  appMode: AppMode; stats: Remote<Stats>; history: Remote<History>; active: WorkoutSession | null;
  exercises: Record<string, Exercise>; loadUnit: LoadUnit;
  /** The chosen range, and how many distinct older pages have been requested for it (the cap is the model's). */
  range: RangeId; rangePages: number; more: MoreState;
  /** Defaults to the present moment. Tests fix it. */
  now?: Date;
  onRange: (range: RangeId) => void;
  /** Each retries only its own region: one failure never hides or reloads the other. */
  onRetryStats: () => void; onRetryHistory: () => void; onLoadMore: () => void;
  onOpenHistory: () => void; onOpenSession: (id: string) => void; onOpenMovement: (exerciseId: string) => void; onStartWorkout: () => void;
}) {
  const header = useRangeHeader(range, onRange);
  const { theme } = header;
  const headingStyle = theme && { color: theme.ink, fontFamily: theme.display };
  const advanced = appMode === 'advanced';
  const all = range === 'all';
  const clock = now ?? new Date();
  const nav = <Nav leading={theme ? <EditionMasthead theme={theme} title="Progress" /> : <Txt role="bodyStrong">Progress</Txt>} />;
  const statsEmpty = stats.status === 'ready' && stats.value.completedSessions === 0 && stats.value.confirmedSets === 0;
  const historyEmpty = history.status === 'ready' && history.value.items.length === 0;
  const wholeEmpty = statsEmpty && historyEmpty;
  const value = stats.status === 'ready' ? stats.value : null;

  // All time is the server's totals. A range is derived from loaded pages that provably reach its start, or it says why not.
  const ranged = all ? null : rangeLoad(history, range, clock, more, rangePages);
  const rangeReady = !!ranged && ranged.state === 'ready';
  const totals = all ? (value && !statsEmpty ? statsTotals(value) : null) : rangeReady ? rangeTotals(ranged.sessions, null) : null;
  const movements = all ? (value && !statsEmpty ? statsMovementSummaries(value) : [])
    : rangeReady ? movementSummaries(ranged.sessions, null) : [];
  const barWeeks = weeklyBarCount(range);
  const weeksSince = rangeSince(range === '12w' ? '12w' : '4w', clock) as Date;
  const weeks = advanced && history.status === 'ready' && (all ? !!totals : rangeReady) && historyCovers(history.value, weeksSince)
    ? completedPerWeek(history.value.items, clock, barWeeks) : null;
  const since = rangeSince(range, clock);

  return (
    <Screen testID="screen-stats" nav={nav} sticky={wholeEmpty ? undefined : header.sticky}>
      <Gutter><TrainingTitle theme={theme} text="Look what adds up." testID="a-progress-heading" /></Gutter>
      {wholeEmpty ? null : header.inline}
      <ProgressHighlight history={history} ranged={ranged} exercises={exercises} mode={appMode} unit={loadUnit} onOpenSession={onOpenSession} />
      {/* Totals */}
      {all && stats.status === 'loading' ? <Section><LoadingSkeleton /></Section> : null}
      {all && stats.status === 'error' ? (
        <Section tight><InlineStatus tone="error" message={HC.totalsFailed} onRetry={onRetryStats} retryLabel={HC.retry} testID="a-progress-stats-error" /></Section>
      ) : null}
      {all && stats.status === 'ready' && stats.refreshError ? (
        <Section tight><InlineStatus tone="info" message={TC.statsStale} onRetry={onRetryStats} retryLabel={HC.retry} testID="a-progress-stats-stale" /></Section>
      ) : null}
      {wholeEmpty ? (
        <Section>
          <EmptyBlock title={TC.statsEmptyTitle} body={TC.statsEmptyBody} action={TC.statsEmptyAction} onAction={onStartWorkout}
            captureId="a-progress-empty" actionId="a-progress-primary" />
        </Section>
      ) : null}
      {/* One summary for every range, so the same figures roll from one range to the next and a change is announced once. */}
      {!wholeEmpty && (ranged || totals) ? (
        <Section>
          {since && ranged?.state === 'ready' ? <Txt role="meta" tone="secondary" testID="a-progress-since">{TC.rangeSince(sessionDate(since.toISOString()))}</Txt> : null}
          <RangeSummary range={range} totals={totals} mode={appMode} unit={loadUnit} state={ranged ? ranged.state : 'ready'}
            activeIncluded={!!active} onRetry={ranged?.state === 'partial-failed' ? onLoadMore : ranged ? onRetryHistory : onRetryStats}
            onShowAllTime={() => onRange('all')} />
        </Section>
      ) : null}
      {weeks ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header" style={headingStyle}>{TC.weeklyTitle}</Txt>
          <WeekBars weeks={weeks} density={range === '12w' ? 'compact' : 'regular'} />
        </Section>
      ) : null}
      {movements.length ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header" style={headingStyle}>{TC.byMovement}</Txt>
          {movements.map((summary, i) => (
            <MovementStatRow key={summary.exerciseId} name={exercises[summary.exerciseId]?.name ?? 'Movement'} summary={summary} mode={appMode}
              unit={loadUnit} onPress={() => onOpenMovement(summary.exerciseId)} last={i === movements.length - 1} />
          ))}
        </Section>
      ) : null}
      {/* Recent workouts */}
      {!wholeEmpty ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header" style={headingStyle}>Recent workouts</Txt>
          {history.status === 'error' ? (
            <InlineStatus tone="error" message={HC.historyFailed} onRetry={onRetryHistory} retryLabel={HC.retry} testID="a-progress-history-error" />
          ) : null}
          {history.status === 'ready' && history.refreshError ? (
            <InlineStatus tone="info" message={TC.getUnavailable} onRetry={onRetryHistory} retryLabel={HC.retry} testID="a-progress-history-stale" />
          ) : null}
          {history.status === 'loading' ? <LoadingSkeleton /> : null}
          {history.status === 'ready' ? history.value.items.slice(0, 3).map((x, i, list) => (
            <SessionRow key={x.id} session={x} meta={historyMeta(x, appMode, loadUnit)} onPress={() => onOpenSession(x.id)} last={i === list.length - 1} />
          )) : null}
          {history.status === 'ready' && history.value.items.length ? (
            <PlainAction label="See all workouts" captureId="a-history-all" onPress={onOpenHistory} />
          ) : null}
        </Section>
      ) : null}
    </Screen>
  );
}

export function historyMeta(x: WorkoutSession, appMode: AppMode, unit: LoadUnit): string[] {
  const totals = sessionTotals(x);
  const items = [sessionDate(x.startedAt), plural(totals.confirmedSets, 'set logged', 'sets logged')];
  if (x.status === 'active') items.unshift('In progress');
  if (appMode === 'advanced') {
    items.push(plural(x.occurrences.length, 'movement', 'movements'));
    if (totals.volumeKg > 0) items.push(loadLabel(totals.volumeKg, unit)); // never "0 kg" for bodyweight sessions
  }
  return items;
}

/* ---------------- History ---------------- */

export function HistoryScreen({ appMode, pages, more, loadUnit, range, rangePages, now, onRange, onShowAllTime, onBack, onOpen, onLoadMore, onRefresh,
  onStartWorkout }: {
  appMode: AppMode; pages: Remote<History>; more: MoreState; loadUnit: LoadUnit;
  /** The same range the Progress root chose; History narrows to it and says what it is showing. */
  range: RangeId; rangePages: number;
  /** Defaults to the present moment. Tests fix it. */
  now?: Date;
  onRange: (range: RangeId) => void; onShowAllTime: () => void;
  onBack: () => void; onOpen: (id: string) => void; onLoadMore: () => void; onRefresh: () => void; onStartWorkout: () => void;
}) {
  const header = useRangeHeader(range, onRange);
  const { theme } = header;
  const clock = now ?? new Date();
  const all = range === 'all';
  const nav = <Nav back="Progress" onBack={onBack} />;
  const ranged = all ? null : rangeLoad(pages, range, clock, more, rangePages);
  const items = pages.status === 'ready' ? (all ? pages.value.items : ranged?.state === 'ready' ? ranged.sessions : []) : [];
  const groups = monthGroups(items);
  const heading = rangeHeading(range);
  // A range that finds nothing is an honest answer only once its pages are known to reach its start.
  const rangeEmpty = !all && ranged?.state === 'ready' && items.length === 0;
  const blocked = !all && ranged && ranged.state !== 'ready' && ranged.state !== 'loading' && ranged.state !== 'partial-loading' ? ranged.state : null;
  const pending = !all && ranged && (ranged.state === 'loading' || ranged.state === 'partial-loading') ? ranged.state : null;
  return (
    <Screen testID="screen-history" nav={nav} sticky={pages.status === 'ready' && pages.value.items.length === 0 ? undefined : header.sticky}>
      <Gutter><TrainingTitle theme={theme} text="History" testID="a-history-title" /></Gutter>
      {pages.status === 'ready' && pages.value.items.length === 0 ? null : header.inline}
      <Section>
        <ErrorNotice remote={pages} onRetry={onRefresh} />
        {pages.status === 'loading' ? <LoadingSkeleton /> : null}
        {pages.status === 'ready' && pages.value.items.length === 0 ? (
          <EmptyBlock title={TC.statsEmptyTitle} body={TC.statsEmptyBody} action={TC.statsEmptyAction} onAction={onStartWorkout} />
        ) : null}
        {pages.status === 'ready' && pages.value.items.length && ranged?.state === 'ready' ? (
          <Txt role="meta" tone="secondary" testID="a-history-since">{TC.historyRangeCount(plural(items.length, 'workout', 'workouts'), heading)}</Txt>
        ) : null}
        {pending && ranged ? <RangeStatus range={range} state={pending} onRetry={onLoadMore} onShowAllTime={onShowAllTime} testID="a-history-range-status" /> : null}
        {blocked ? (
          <RangeStatus range={range} state={blocked} onRetry={blocked === 'partial-failed' ? onLoadMore : onRefresh} onShowAllTime={onShowAllTime}
            testID="a-history-range-status" />
        ) : null}
        {rangeEmpty ? (
          <View style={s.rangeEmpty}>
            <Txt role="body" tone="secondary" testID="a-history-range-empty">{TC.rangeEmpty(heading)}</Txt>
            <PlainAction label={TC.showAllTime} captureId="a-progress-show-all" chevron={null} onPress={onShowAllTime} />
          </View>
        ) : null}
        {groups.map((group) => (
          <View key={group.key}>
            <Txt role="meta" tone="secondary" accessibilityRole="header" testID={`a-history-month-${group.key}`}
              style={[s.month, theme && { color: theme.muted, fontFamily: theme.bold }]}>{group.label}</Txt>
            {group.items.map((x, i, list) => (
              <SessionRow key={x.id} session={x} meta={historyMeta(x, appMode, loadUnit)} onPress={() => onOpen(x.id)} last={i === list.length - 1} />
            ))}
          </View>
        ))}
        {pages.status === 'ready' && pages.value.items.length && (all || ranged?.state === 'ready') ? (
          // A covered range ends where the loaded pages pass its start; the rest of the account is All time's.
          !all ? <Txt role="meta" tone="secondary" testID="a-history-end">{TC.historyRangeEnd(heading)}</Txt>
            : pages.value.nextBefore === null ? <Txt role="meta" tone="secondary" testID="a-history-end">{TC.historyEnd}</Txt>
              : more.state === 'loading' ? <Spinner />
                : more.error ? <Notice kind="error" text={TC.getUnavailable} action={{ label: TC.tryAgain, onPress: onLoadMore }} />
                  : <PlainAction label="Show more" captureId="a-history-more" chevron="chevron-down" onPress={onLoadMore} />
        ) : null}
      </Section>
    </Screen>
  );
}

/* ---------------- Session detail (read-only) ---------------- */

export function SessionDetailScreen({ appMode, session, exercises, loadUnit, backLabel, resume, onBack, onResume, onGoToWorkout, onRetry, onOpenMovement }: {
  appMode: AppMode; session: Remote<WorkoutSession>; exercises: Record<string, Exercise>; loadUnit: LoadUnit; backLabel: string;
  resume: ResumeState; onBack: () => void; onResume: (session: WorkoutSession) => void; onGoToWorkout: () => void; onRetry: () => void;
  /** Absent (a seeded or source-shaped session): no movement opens a progress page. */
  onOpenMovement?: (exerciseId: string) => void;
}) {
  const theme = useLiveDesign()?.theme;
  const nav = <Nav back={backLabel} onBack={onBack} />;
  if (session.status !== 'ready') {
    return (
      <Screen testID="screen-session" nav={nav}>
        <Section>{session.status === 'loading' ? <LoadingSkeleton /> : <ErrorNotice remote={session} onRetry={onRetry} />}</Section>
      </Screen>
    );
  }
  const x = session.value;
  const minutes = sessionMinutes(x);
  const totals = sessionTotals(x);
  return (
    <Screen testID="screen-session" nav={nav}>
      <Gutter>
        <TrainingTitle theme={theme} text={x.planSnapshot.name} testID="a-session-title" />
        <MetaLine items={[sessionDate(x.startedAt), ...(minutes ? [`${minutes} min`] : []), x.status === 'completed' ? 'Completed' : TC.notFinished]} />
      </Gutter>
      {x.status === 'active' ? (
        <Section tight>
          <PrimaryAction label="Resume workout" captureId="a-session-resume" loading={isResuming(resume, x.id)} colors={variantTheme?.native.forestAction ?? undefined} onPress={() => onResume(x)} />
          <ResumeFeedback resume={resume} sessionId={x.id} onRetry={() => onResume(x)} onGoToWorkout={onGoToWorkout} />
        </Section>
      ) : null}
      <Section>
        {orderedOccurrences(x).map((o, i, list) => {
          const sets = setsOf(x, o.id);
          const confirmed = sets.filter((y) => y.status === 'confirmed').length;
          const name = exercises[o.exerciseId]?.name ?? 'Movement';
          if (appMode !== 'advanced') {
            return (
              <AccountRow key={o.id} label={name} value={plural(confirmed, 'set logged', 'sets logged')} last={i === list.length - 1}
                testID={`a-session-movement-${o.exerciseId}`} {...(onOpenMovement ? { onPress: () => onOpenMovement(o.exerciseId) } : null)} />
            );
          }
          return (
            <View key={o.id} style={s.movement}>
              <View style={[s.movementHead, theme && s.wrap]}>
                <Txt role="bodyStrong" style={[s.shrink, theme && { color: theme.ink, fontFamily: theme.bold }]}>{name}</Txt>
                {onOpenMovement ? (
                  <PlainAction label={TC.progressLink} accessibilityLabel={TC.seeProgressFor(name)} captureId={`a-session-movement-${o.exerciseId}`}
                    chevron={null} onPress={() => onOpenMovement(o.exerciseId)} />
                ) : null}
              </View>
              <TargetTable target={o.target} unit={loadUnit}
                rows={sets.map((set) => ({ n: set.setNumber, set, status: rowStatus(set, null, false), current: false }))} />
            </View>
          );
        })}
      </Section>
      {appMode === 'advanced' ? (
        <Section tight>
          <MetaLine items={[plural(totals.confirmedSets, 'confirmed set', 'confirmed sets'), plural(totals.repetitions, 'rep', 'reps'),
            ...(totals.volumeKg > 0 ? [`${loadLabel(totals.volumeKg, loadUnit)} volume`] : [])]} />
        </Section>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  gap32: { marginTop: t.space.s32 },
  title: { marginTop: L.header.titleGap, letterSpacing: v3.tracking.tight120 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  shrink: { flexShrink: 1 },
  wrap: { flexWrap: 'wrap' },
  center: { textAlign: 'center' },
  navTrail: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  avatar: {
    width: L.account.avatar, height: L.account.avatar, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
  liveAvatar: { minWidth: L.account.avatar, minHeight: L.account.avatar, width: 'auto', height: 'auto', paddingHorizontal: t.space.s4 },
  targets: { gap: t.space.s4 },
  movement: { gap: t.space.s8, paddingVertical: t.space.s12 },
  movementHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12 },
  sticky: { backgroundColor: t.color.canvas, paddingVertical: t.space.s8 },
  month: { paddingTop: t.space.s12, paddingBottom: t.space.s4 },
  rangeEmpty: { gap: t.space.s8, alignItems: 'flex-start' },
});
