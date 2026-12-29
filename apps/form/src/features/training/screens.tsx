// Today, workout-start, stats (Progress tab root), history and session detail
// (settings-training v2 DESIGN #training, flow.md, contracts.md#mode-matrix). Server data only; no sample numbers.
import { Fragment, type ReactNode, memo, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, History, PerformedSet, Plan, Preferences, Stats, Trends, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { CustomScreen, UiBlock, SettingsFor } from '../../api/uiCustomization';
import { defaultUiConfig } from '../shared/customization/defaults';
import { ReportBlock, type ReportData } from './ReportBlock';
import { short as shortDay, YW, type WeekTarget } from '../schedule/yourWeek';
import { WorkoutSchedule } from './Schedule';
import type { PlansUnread } from '../contract';
import { EmptyBlock, LoadingSkeleton, SessionSummary, SummaryRow } from '../../variants/a/components';
import { FormCheckEntry, SessionCheckNotice } from '../movement/FormCheckEntry';
import { MovementCapabilitiesSection } from '../movement/MovementCapabilitiesSection';
import { mapExerciseKind } from '../movement/exerciseMapping';
import type { MovementPorts } from '../movement/ports';
import { useSessionAssessments } from '../movement/useSessionAssessments';
import { useAnnounce } from '../shared/announce';
import { L, t } from '../shared/tokens';
import {
  AccountRow, Art, ChoiceRow, Choices, Gutter, MetaLine, Nav, Notice, OutlineAction, Panel, PlainAction, PrimaryAction, Screen, Section, Spinner, StatusLine,
  Subtitle, Title, Txt, Wordmark, useUiCustomization,
} from '../shared/ui';
import { PC, trendsErrorCopy } from '../progress/copy';
import { TC, trainingErrorCopy } from './copy';
import type { Waiting } from './leaving';
import type { ShortSession } from './shortSession';
import { useFirstWorkoutScan, type ScanCandidate, type ScanOffer } from './firstWorkoutScan';
import {
  loadLabel, orderedOccurrences, plural, repsRange, sessionDate, sessionMinutes, sessionTotals,
  setsOf, startedTime, type PendingCommand, type Remote, type ResumeFailure, type ServerError,
} from './model';
import { EditSetSheet } from './WorkoutScreen';
import { undoRemovalSeconds, type CorrectSet } from './useFinishedSet';
import { ExerciseStatRow, rowStatus, SessionRow, SetLogRow, TargetTable, WeekBars } from './parts';

type LoadUnit = Preferences['loadUnit'];

function ErrorNotice({ remote, onRetry, pageTitle }: { remote: Remote<unknown>; onRetry: () => void; pageTitle?: boolean }) {
  if (remote.status !== 'error') return null;
  return <Notice kind="error" text={trainingErrorCopy(remote.error, false)} announce pageTitle={pageTitle} action={{ label: TC.tryAgain, onPress: onRetry }} />;
}

function HistoryNotice({ history, retry }: { history: Remote<History>; retry(): void }) {
  if (history.status === 'ready' && history.refreshError) {
    return <Notice kind="info" text="We couldn’t update your workout history." announce action={{ label: TC.tryAgain, onPress: retry }} />;
  }
  return <ErrorNotice remote={history} onRetry={retry} />;
}

/** In place of the offer to create a plan, while nobody knows yet whether there is one. */
function UnreadPlans({ error, retry }: PlansUnread) {
  return error === null ? <LoadingSkeleton /> : <Notice kind="error" text={error} announce action={{ label: TC.tryAgain, onPress: retry }} />;
}

/** The movements a shortened workout will start, and the way back to the whole plan. */
function ShortMovements({ short, exercises, onRestore, captureId }: {
  short: ShortSession; exercises: Record<string, Exercise>; onRestore: (() => void) | null; captureId: string;
}) {
  return (
    <View style={s.targets} testID={`${captureId}-movements`}>
      {short.items.map((item) => (
        <Txt key={item.id} role="body">{`${exercises[item.exerciseId]?.name ?? 'Movement'} · ${plural(item.setTarget, 'set', 'sets')}`}</Txt>
      ))}
      {onRestore ? <PlainAction label={TC.shortRestore} captureId={captureId} chevron={null} lead="undo-2" onPress={onRestore} /> : null}
    </View>
  );
}

/** Draws the screen again when the app returns to the front, and every minute: by then it can be another day, or another time zone. */
function useClock() {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => { if (state === 'active') redraw(); });
    const timer = setInterval(redraw, 60_000);
    return () => { app.remove(); clearInterval(timer); };
  }, []);
}

/** Resume, and why it did not open. */
function ResumeAction({ session, label, captureId, failed, onResume }: { session: WorkoutSession; label: string; captureId: string;
  failed: ResumeFailure | null; onResume: (session: WorkoutSession) => void }) {
  return (
    <>
      <PrimaryAction label={label} captureId={captureId} onPress={() => onResume(session)} />
      {failed?.id === session.id ? <Notice kind="error" text={trainingErrorCopy(failed.error, false)} announce
        action={{ label: 'Retry', onPress: () => onResume(session) }} /> : null}
    </>
  );
}

type OtherWaiting = Waiting & { id: string; name: string };
function waitingLines(waiting: Waiting | null): string[] {
  return [...(waiting?.sets ? [TC.setsWaiting(waiting.sets)] : []), ...(waiting?.finish ? [TC.finishWaiting] : []), ...(waiting?.refused ? [TC.notSaved(waiting.refused)] : [])];
}

/** What was said about the workout in progress while it was out of sight, and what waits in any other workout. */
function WaitingNotices({ waiting, others, onCheck }: { waiting: Waiting | null; others: readonly OtherWaiting[]; onCheck?: (id: string) => void }) {
  return (
    <>
      {waiting?.text ? <Notice kind="info" text={waiting.text} announce /> : null}
      {others.map((other) => (
        <Notice key={other.id} kind="info" text={`${other.name}: ${[...waitingLines(other).map((line) => `${line}.`), other.text].filter(Boolean).join(' ')}`}
          action={other.refused && onCheck ? { label: TC.checkSaved, onPress: () => onCheck(other.id) } : null} />
      ))}
    </>
  );
}

/* ---------------- Today ---------------- */

/** This week, or the last weeks, from the server; the answer may still be for the range chosen in Trends. */
const weeksOf = (trends: Remote<Trends> | undefined) => trends?.status === 'ready' && trends.value.series.bucket === 'week' ? trends.value.series.items : null;

type RecentProps = {
  appMode: AppMode; history: Remote<History>; loadUnit: LoadUnit; count: number;
  onRefresh(): void; onOpenSession(id: string): void; onOpenHistory(): void;
};
function RecentWorkouts({ appMode, history, loadUnit, count, onRefresh, onOpenSession, onOpenHistory }: RecentProps) {
  if (history.status === 'ready' && !history.value.items.length && !history.refreshError) return null;
  return <Section>
    <Txt role="sectionTitle" accessibilityRole="header">Recent workouts</Txt>
    <HistoryNotice history={history} retry={onRefresh} />
    {history.status === 'loading' ? <Spinner label="Loading recent workouts" /> : null}
    {history.status === 'ready' ? history.value.items.slice(0, count).map((x, i, list) => (
      <SessionRow key={x.id} session={x} meta={historyMeta(x, appMode, loadUnit)} onPress={() => onOpenSession(x.id)} last={i === list.length - 1} />
    )) : null}
    {history.status === 'ready' && history.value.items.length > 0 ? <PlainAction label="See all workouts" captureId="a-history-all" onPress={onOpenHistory} /> : null}
  </Section>;
}

function ordered(blocks: UiBlock[], render: (block: UiBlock) => ReactNode) {
  return blocks.filter(b => !b.hidden).map(block => <Fragment key={block.id}>{render(block)}</Fragment>);
}

type Entry = { label: string; onPress: () => void; testID: string; shortcut?: string };

function FirstWorkoutScan({ start, dismiss }: ScanOffer) {
  return <Section tight>
    <Panel testID="a-first-workout-scan">
      <Txt role="sectionTitle" accessibilityRole="header">Before your first workout</Txt>
      <Txt>Take a Body Scan to estimate your arm span and leg length. It takes about a minute, and your photos are never saved.</Txt>
      <OutlineAction testID="a-start-body-scan" label="Start Body Scan" onPress={start} wrapLabel />
      <PlainAction captureId="a-skip-body-scan" label="Not now" chevron={null} placement="centered" onPress={dismiss} />
    </Panel>
  </Section>;
}

export function TodayScreen({ week, custom, sourceTraining, stats, onOpenTrends, name, appMode, activePlan, plansUnread, active, waiting = null, othersWaiting = [], onCheck, resumeFailed = null, trends, onRetryTrends, onSettings, onStart, onResume, onCreatePlan,
  entries, scan, activeCheck, exercises, short, onShorten, onRestore, newerPlans = 0, resources, reportData, onOpenSession, onOpenHistory, onCoach, onWorkout, onCalendar, onExercises }: {
  week?: { status: 'loading' | 'failed' | 'empty' | 'missing' | 'ready'; upcoming?: string; target?: WeekTarget;
    retry(): void; open(target?: WeekTarget): void };
  custom?: CustomScreen; sourceTraining?: boolean; stats?: Remote<Stats>; onOpenTrends?(): void;
  activeCheck?: 'checking' | { retry: () => void };
  scan?: ScanCandidate;
  newerPlans?: number;
  resources?: FormResources; reportData?: ReportData; onOpenSession?(id: string): void; onOpenHistory?(): void;
  onCoach?(): void; onWorkout?(): void; onCalendar?(): void; onExercises?(): void;
  name: string; appMode: AppMode; activePlan: Plan | null; plansUnread?: PlansUnread; active: WorkoutSession | null; resumeFailed?: ResumeFailure | null;
  /** What the workout in progress still has to save, and any workout that is not offered here. */
  waiting?: Waiting | null; othersWaiting?: readonly OtherWaiting[];
  /** Opens the page of a workout that is not offered here, where the person decides about what was refused. */
  onCheck?: (id: string) => void;
  /** The server's figures, as Trends shows them. */
  trends: Remote<Trends>; onRetryTrends: () => void;
  onSettings: () => void; onStart: () => void; onResume: (session: WorkoutSession) => void; onCreatePlan: () => void;
  entries: Entry[];
  exercises: Record<string, Exercise>; short: ShortSession | null; onShorten: (() => void) | null; onRestore: (() => void) | null;
}) {
  useClock();
  const { offer: scanOffer, onTouchStart } = useFirstWorkoutScan(scan);
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const thisWeek = weeksOf(trends)?.at(-1);
  const { config, theme } = useUiCustomization();
  const blocks = custom?.blocks ?? (config ?? defaultUiConfig(appMode)).home.blocks;
  const firstCard = blocks.find(b => !b.hidden && b.type === 'workout' && b.settings.viewMode === 'today_card');
  const resumeBar = active && !firstCard
    ? <ResumeAction session={active} label="Workout in progress · Resume" captureId="a-today-resume" failed={resumeFailed} onResume={onResume} />
    : null;
  function shortcuts(items: SettingsFor<'shortcuts'>['items']) {
    const available = [...entries,
      { shortcut: 'plans', label: 'Plans', testID: 'a-entry-plans', onPress: onCreatePlan },
      ...(onExercises ? [{ shortcut: 'exercises', label: 'Exercises', testID: 'a-entry-exercises', onPress: onExercises }] : []),
      ...(onCalendar ? [{ shortcut: 'calendar', label: 'Calendar', testID: 'a-entry-calendar', onPress: onCalendar }] : []),
    ];
    const rows = config ? [
      ...entries.filter(e => !e.shortcut),
      ...items.flatMap(key => available.filter(e => e.shortcut === key)),
    ] : entries;
    return rows.length ? <Section tight>
      {rows.map((e, i) => <AccountRow key={e.testID} label={e.label} testID={e.testID} onPress={e.onPress} last={i === rows.length - 1} />)}
    </Section> : null;
  }
  function render(block: UiBlock) {
    switch (block.type) {
      case 'greeting': return <>
        <Gutter>
          <Title display text={`Hello, ${name}.`} testID="a-today-title" />
          <Subtitle text="Let’s make room to move." />
        </Gutter>
        {block.settings.showIllustration ? <Gutter style={s.gap32}><Art /></Gutter> : null}
      </>;
      case 'workout': {
        if (block.settings.viewMode !== 'today_card') return resources
          ? <WorkoutSchedule resources={resources} settings={block.settings} onPlans={onCreatePlan} onWeek={week && (() => week.open())} /> : null;
        // A legacy plan card would omit the source prescription. Open the full workout instead.
        if (sourceTraining && onWorkout) return <Section><PlainAction label="View workout" onPress={onWorkout} /></Section>;
        const primaryId = block === firstCard ? 'a-today-primary' : 'a-today-secondary';
        return (
          <Section>
            {!active && week?.status === 'failed'
              ? <Notice kind="info" text={YW.loadFailed} action={{ label: YW.tryAgain, onPress: week.retry }} /> : null}
            {active ? (
              <>
                <SessionSummary eyebrow={`In progress · started ${startedAt(active.startedAt)}`} title={active.planSnapshot.name}
                  meta={[plural(active.sets.filter((x) => x.status === 'confirmed').length, 'set logged', 'sets logged'), ...waitingLines(waiting)]} />
                <ResumeAction session={active} label="Resume workout" captureId={primaryId} failed={resumeFailed} onResume={onResume} />
              </>
            ) : activePlan && activeCheck ? (
              block !== firstCard ? null : activeCheck === 'checking' ? <LoadingSkeleton /> :
                <Notice kind="error" announce text="We couldn’t check for a workout in progress."
                  action={{ label: TC.tryAgain, captureId: 'a-today-retry-active', onPress: activeCheck.retry }} />
            ) : activePlan ? (
              <>
                <SessionSummary eyebrow={week?.status === 'failed' ? 'Available workout' : week?.upcoming ? `Next · ${shortDay(week.upcoming)}` : undefined}
                  title={activePlan.name} meta={short
                  ? [TC.shortMinutes(short.minutes), TC.shortCount(short.items.length, activePlan.items.length)]
                  : [`${activePlan.minutes} minutes`, plural(activePlan.items.length, 'movement', 'movements')]} />
                {newerPlans ? <Txt role="meta" tone="secondary">{TC.newerPlans(newerPlans)}</Txt> : null}
                {week?.upcoming || week?.status === 'failed' ? <PrimaryAction label="View workout" captureId={primaryId} onPress={onStart} />
                  : block === firstCard
                    ? <PrimaryAction label="Start" captureId="a-today-primary" onPress={onStart} />
                    : <PrimaryAction label="Start" captureId="a-today-secondary" onPress={onStart} />}
                {short ? <ShortMovements short={short} exercises={exercises} onRestore={onRestore} captureId="a-today-restore" />
                  : onShorten ? <PlainAction label={TC.shortOffer} captureId="a-today-short" chevron={null} placement="centered" onPress={onShorten} /> : null}
              </>
            ) : plansUnread ? <UnreadPlans {...plansUnread} />
              : week?.status === 'loading' ? <Spinner label="Loading schedule" />
              : week ? <>
                {week.status !== 'failed' ? <Txt tone="secondary">
                  {week.status === 'empty' ? 'No upcoming workouts scheduled.' : 'The scheduled plan is unavailable.'}
                </Txt> : null}
                {onWorkout ? <PrimaryAction label="Choose a workout" captureId={primaryId} onPress={onWorkout} /> : null}
              </> : (
              block === firstCard
                ? <PrimaryAction label="Create a plan" icon="plus" captureId="a-today-primary" onPress={onCreatePlan} />
                : <PrimaryAction label="Create a plan" icon="plus" captureId="a-today-secondary" onPress={onCreatePlan} />
            )}
            {week && block === firstCard && week.status !== 'loading' ? week.target && activePlan
              ? <PlainAction label={`Move ${activePlan.name} from ${shortDay(week.target.date)}`} captureId="a-today-move" onPress={() => week.open(week.target)} />
              : <PlainAction label={YW.title} captureId="a-today-week" onPress={() => week.open()} /> : null}
            {block === firstCard ? <WaitingNotices waiting={waiting} others={othersWaiting} onCheck={onCheck} /> : null}
          </Section>
        );
      }
      case 'report':
        if (config && reportData) return <ReportBlock settings={block.settings} weeks={trends} data={reportData} />;
        return appMode === 'advanced' && (thisWeek || trends.status === 'error') ? (
          <Section tight>
            <Txt role="meta" tone="secondary">This week</Txt>
            {thisWeek ? <MetaLine items={[plural(thisWeek.completedSessions, 'workout finished', 'workouts finished'),
              plural(thisWeek.confirmedSets, 'confirmed set', 'confirmed sets')]} /> : null}
            {trends.status === 'error' ? <Notice kind="info" text={trendsErrorCopy(trends.error)}
              {...(trends.error.status === 404 ? {} : { announce: true, action: { label: 'Retry', onPress: onRetryTrends } })} /> : null}
            {trends.status === 'ready' && trends.refreshError
              ? <Notice kind="info" announce text={TC.statsStale} action={{ label: 'Retry', onPress: onRetryTrends }} /> : null}
          </Section>
        ) : null;
      case 'totals': case 'by_movement': case 'trends_link':
        return stats && reportData && onWorkout ? progressBlock(block, { appMode, stats, active, exercises,
          loadUnit: reportData.loadUnit, onRefresh: reportData.onRetry, onStartWorkout: onWorkout, onOpenTrends }) : null;
      case 'shortcuts': return shortcuts(block.settings.items);
      case 'plan_summary': return sourceTraining ? <Section><PlainAction label="View plans" onPress={onCreatePlan} /></Section> : <Section>
        {activePlan ? <>
          <Txt role="sectionTitle">{activePlan.name}</Txt>
          {block.settings.showMovements ? activePlan.items.map(item => <Txt key={item.id}>{exercises[item.exerciseId]?.name ?? 'Movement'}</Txt>) : null}
        </> : null}
        {plansUnread ? <UnreadPlans {...plansUnread} /> : <PlainAction label={activePlan ? 'View plans' : 'Create a plan'} onPress={onCreatePlan} />}
      </Section>;
      case 'coach_prompt': return onCoach ? <Section tight={block.settings.style === 'compact'}>
        {block.settings.style === 'banner' ? <PrimaryAction label="Ask Coach" onPress={onCoach} /> : <PlainAction label="Ask Coach" onPress={onCoach} />}
      </Section> : null;
      case 'recent_workouts': return reportData && onOpenSession && onOpenHistory ? <RecentWorkouts appMode={appMode}
        history={reportData.history} loadUnit={reportData.loadUnit} count={block.settings.count} onRefresh={reportData.onRetry}
        onOpenSession={onOpenSession} onOpenHistory={onOpenHistory} /> : null;
    }
  }
  return (
    <Screen testID={custom ? "screen-custom" : "screen-today"} onTouchStart={onTouchStart} footer={resumeBar} nav={(
      <Nav leading={<Wordmark />} trailing={(
        <View style={s.navTrail}>
          <Txt role="meta" tone="secondary" style={s.navDate}>{today}</Txt>
          {/* DGR-001 (v2): the avatar opens Settings directly. */}
          <Pressable testID="a-account-entry" accessibilityRole="button" accessibilityLabel={`Settings, ${name}`} onPress={onSettings} style={[s.avatar, theme && { backgroundColor: theme.selection }]}>
            <Txt role="bodyStrong" maxFontSizeMultiplier={L.account.avatar / t.type.bodyStrong.lineHeight}>{(name.trim()[0] ?? '·').toUpperCase()}</Txt>
          </Pressable>
        </View>
      )} />
    )}>
      {custom ? <Gutter><Title text={custom.title} testID="a-custom-title" /></Gutter> : null}
      {!firstCard && (waiting || othersWaiting.length) ? <Section tight>
        {waiting ? <MetaLine items={waitingLines(waiting)} /> : null}
        <WaitingNotices waiting={waiting} others={othersWaiting} onCheck={onCheck} />
      </Section> : null}
      {!firstCard && scanOffer ? <FirstWorkoutScan {...scanOffer} /> : null}
      {ordered(blocks, block => block === firstCard && scanOffer
        ? <><FirstWorkoutScan {...scanOffer} />{render(block)}</> : render(block))}
      {config && !firstCard && !active && onWorkout && !config.navigation.items.some(x => x.destination === 'workouts')
        ? <Section><PlainAction label="Open workout" onPress={onWorkout} /></Section> : null}
    </Screen>
  );
}

/* ---------------- Workout start (tab root) ---------------- */

export function WorkoutStartScreen({ appMode, plans, plansUnread, exercises, active, waiting = null, othersWaiting = [], onCheck, resumeFailed = null, found = null, choosing = false, selectedId, start, onSelect, onStart, onRetryStart, onResume,
  onOpenPlans, onRetryLoad, short, shortExpired, onRestore, newerPlans = 0 }: {
  newerPlans?: number;
  appMode: AppMode; plans: Plan[]; plansUnread?: PlansUnread; exercises: Record<string, Exercise>; active: Remote<WorkoutSession | null>; selectedId: string | null;
  resumeFailed?: ResumeFailure | null;
  /** As on Today. */
  waiting?: Waiting | null; othersWaiting?: readonly OtherWaiting[];
  /** Opens the page of a workout that is not offered here, where the person decides about what was refused. */
  onCheck?: (id: string) => void;
  /** The workout the server answered a start with instead of creating one. */
  found?: string | null;
  choosing?: boolean;
  start: PendingCommand<{ planId: string; expectedPlanRevision: number; itemIds?: readonly string[] }> | null;
  short: ShortSession | null; shortExpired: boolean; onRestore: (() => void) | null;
  onSelect: (planId: string) => void; onStart: (plan: Plan, itemIds?: readonly string[]) => void; onRetryStart: () => void;
  onResume: (session: WorkoutSession) => void; onOpenPlans: () => void; onRetryLoad: () => void;
}) {
  useClock();
  const advanced = appMode === 'advanced';
  const selected = selectedId === null ? plans[0] : plans.find((p) => p.id === selectedId);
  const shortened = short && short.planId === selected?.id ? short : null;
  const checking = active.status === 'loading' || (active.status === 'ready' && active.refreshing);
  const failedCheck = active.status === 'error' || (active.status === 'ready' && !!active.refreshError);
  const blocked = checking || failedCheck || choosing || start?.state.status === 'unknown';
  // Start sends exactly the movements listed here.
  const begin = () => { if (selected && !blocked) onStart(selected, shortened?.items.map((item) => item.id)); };
  const resume = active.status === 'ready' ? active.value : null;
  const startState = start?.state;
  const meta = (p: Plan) => p.id === short?.planId ? [TC.shortMinutes(short.minutes), TC.shortCount(short.items.length, p.items.length)] : [`${p.minutes} min`,
    ...(advanced ? [plural(p.items.length, 'movement', 'movements'), plural(p.items.reduce((n, i) => n + i.setTarget, 0), 'set', 'sets')] : [])];
  return (
    <Screen testID="screen-workout-start" nav={<Nav leading={<Txt role="bodyStrong">Workout</Txt>} />}>
      <Gutter><Title text="Workout" testID="a-workout-start-title" /></Gutter>
      <Section>
        {failedCheck ? <Notice kind="error" announce text="We couldn’t check for a workout in progress."
          action={{ label: TC.tryAgain, captureId: 'a-workout-retry-active', onPress: onRetryLoad }} />
          : checking ? <LoadingSkeleton /> : null}
        {resume ? (
          <>
            <SessionSummary eyebrow={`In progress · started ${startedAt(resume.startedAt)}`} title={resume.planSnapshot.name}
              meta={[plural(resume.sets.filter((x) => x.status === 'confirmed').length, 'set logged', 'sets logged'), ...waitingLines(waiting)]} />
            {found === resume.id ? <Notice kind="info" text={TC.alreadyStarted} announce /> : null}
            <ResumeAction session={resume} label={`Resume ${resume.planSnapshot.name}`} captureId="a-resume" failed={resumeFailed} onResume={onResume} />
          </>
        ) : null}
        <WaitingNotices waiting={waiting} others={othersWaiting} onCheck={onCheck} />
      </Section>
      {plans.length === 0 && plansUnread ? (
        // Until the workout in progress is known, the notice or placeholder above stands for both.
        active.status === 'ready' ? <Section><UnreadPlans {...plansUnread} /></Section> : null
      ) : plans.length === 0 ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header">{TC.plansEmpty}</Txt>
          <PrimaryAction label="Create a plan" icon="plus" captureId="a-create-plan" onPress={onOpenPlans} />
        </Section>
      ) : (
        <Section>
          {newerPlans ? <Txt role="meta" tone="secondary">{TC.newerPlans(newerPlans)}</Txt> : null}
          {!selected ? <Notice kind="info" text={TC.choosePlan} announce /> : null}
          <Choices>
            {plans.map((p) => (
              <ChoiceRow key={p.id} title={p.name} detail={meta(p).join(' · ')} selected={selected?.id === p.id}
                testID={`a-start-plan-${p.id}`} onPress={() => onSelect(p.id)} />
            ))}
          </Choices>
          {shortened ? <ShortMovements short={shortened} exercises={exercises} onRestore={onRestore} captureId="a-start-restore" /> : null}
          {advanced && selected && !shortened ? (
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
          {selected && selected.id === start?.payload.planId && (startState?.status === 'failed' || startState?.status === 'conflict') ? (
            <Notice kind="error" text={start?.payload.itemIds && startState.error.code === 'invalid_request' ? TC.shortRefused : trainingErrorCopy(startState.error, true)} announce />
          ) : null}
          {shortExpired ? <Notice kind="info" text={TC.shortExpired} announce /> : null}
          {selected ? (resume
            ? <PlainAction label={`Start ${selected.name}`} captureId="a-start" disabled={blocked || startState?.status === 'pending'} onPress={begin} />
            : <PrimaryAction label="Start" captureId="a-start" loading={startState?.status === 'pending'}
              disabled={blocked} onPress={begin} />) : null}
          {resume ? <Txt role="meta" tone="secondary">{TC.resumeFootnote}</Txt> : null}
        </Section>
      )}
    </Screen>
  );
}

function progressBlock(block: UiBlock, { appMode, stats, exercises, active, loadUnit, onRefresh, onStartWorkout, onOpenTrends }: {
  appMode: AppMode; stats: Remote<Stats>; active: WorkoutSession | null; exercises: Record<string, Exercise>; loadUnit: LoadUnit;
  onRefresh(): void; onStartWorkout(): void; onOpenTrends?(): void;
}) {
  if (block.type === 'trends_link') return onOpenTrends ? (
    <Section tight><AccountRow label={PC.entry} detail={PC.entryDetail} testID="a-progress-trends" onPress={onOpenTrends} last /></Section>
  ) : null;
  if (stats.status === 'loading') return <Section><LoadingSkeleton /></Section>;
  if (stats.status === 'error') return <Section><ErrorNotice remote={stats} onRetry={onRefresh} /></Section>;
  const value = stats.value, advanced = appMode === 'advanced';
  const empty = value.completedSessions === 0 && value.confirmedSets === 0;
  switch (block.type) {
    case 'totals': return empty ? (
      <Section>
        <EmptyBlock title={TC.statsEmptyTitle} body={TC.statsEmptyBody} action={TC.statsEmptyAction} onAction={onStartWorkout}
          captureId="a-progress-empty" actionId="a-progress-primary" />
      </Section>
    ) : (
      <Section>
        <View accessible accessibilityLabel={`${plural(value.completedSessions, 'workout', 'workouts')} finished`} style={s.stat} testID="a-progress-stat">
          <Txt role="stat">{String(value.completedSessions)}</Txt>
          <Txt role="body">{value.completedSessions === 1 ? 'workout finished' : 'workouts finished'}</Txt>
        </View>
        <SummaryRow value={value.confirmedSets} text={value.confirmedSets === 1 ? ' confirmed set' : ' confirmed sets'} />
        <SummaryRow value={value.repetitions} text={value.repetitions === 1 ? ' rep' : ' total reps'} />
        {advanced && value.volumeKg > 0 ? <Txt role="body">{`${loadLabel(value.volumeKg, loadUnit)} total volume`}</Txt> : null}
      </Section>
    );
    case 'by_movement': return !empty && value.byExercise.length ? (
      <Section>
        <Txt role="sectionTitle" accessibilityRole="header">By movement</Txt>
        {value.byExercise.map((b, i) => (
          <ExerciseStatRow key={b.exerciseId} name={exercises[b.exerciseId]?.name ?? 'Movement'} sets={b.confirmedSets} reps={b.repetitions}
            volumeKg={b.volumeKg} bestKg={b.maxWeightKg} unit={loadUnit} last={i === value.byExercise.length - 1} />
        ))}
        {value.includesActiveConfirmedSets && active ? <Txt role="meta" tone="secondary">{TC.statsActiveIncluded}</Txt> : null}
      </Section>
    ) : null;
  }
}

/* ---------------- Stats (Progress tab root) ---------------- */

export function StatsScreen({ appMode, stats, trends, history, active, exercises, loadUnit, onRefresh, onOpenTrends, onOpenHistory, onOpenSession,
  onStartWorkout, movement = null, reportData }: {
  reportData?: ReportData;
  appMode: AppMode; stats: Remote<Stats>; trends?: Remote<Trends>; history: Remote<History>; active: WorkoutSession | null;
  exercises: Record<string, Exercise>; loadUnit: LoadUnit;
  onRefresh: () => void; onOpenTrends?: () => void; onOpenHistory: () => void; onOpenSession: (id: string) => void; onStartWorkout: () => void;
  /** Form Check seams; absent means no Movement capabilities section. */
  movement?: MovementPorts | null;
}) {
  const advanced = appMode === 'advanced';
  const { config } = useUiCustomization();
  const blocks = (config ?? defaultUiConfig(appMode)).reports.blocks;
  const nav = <Nav leading={<Txt role="bodyStrong">Progress</Txt>} />;
  if (stats.status === 'loading') return <Screen testID="screen-stats" nav={nav}><Section><LoadingSkeleton /></Section></Screen>;
  if (stats.status === 'error') return <Screen testID="screen-stats" page="error" nav={nav}><Section><ErrorNotice pageTitle remote={stats} onRetry={onRefresh} /></Section></Screen>;
  const { value, refreshing, refreshError } = stats;
  const empty = value.completedSessions === 0 && value.confirmedSets === 0;
  const weeks = advanced ? weeksOf(trends)?.slice(-4).map(item => ({ start: new Date(`${item.start}T12:00:00`), count: item.completedSessions })) : null;
  function render(block: UiBlock) {
    switch (block.type) {
      case 'totals': case 'by_movement': case 'trends_link':
        if (block.type === 'totals' && empty) {
          if (refreshError) return null;
          if (refreshing) return <Section><LoadingSkeleton /></Section>;
        }
        return progressBlock(block, { appMode, stats, active, exercises, loadUnit, onRefresh, onStartWorkout, onOpenTrends });
      case 'report':
        if (config && reportData) return <ReportBlock settings={block.settings} weeks={trends} data={reportData} />;
        return !empty && weeks ? (
          <Section>
            <Txt role="sectionTitle" accessibilityRole="header">Last 4 weeks</Txt>
            <WeekBars weeks={weeks} />
          </Section>
        ) : null;
      case 'form_checks': return movement ? <Section><MovementCapabilitiesSection ports={movement} /></Section> : null;
      case 'recent_workouts': return <RecentWorkouts appMode={appMode} history={history} loadUnit={loadUnit}
        count={block.settings.count} onRefresh={onRefresh} onOpenSession={onOpenSession} onOpenHistory={onOpenHistory} />;
    }
  }
  return (
    <Screen testID="screen-stats" nav={nav}>
      <Gutter><Title text="Look what adds up." testID="a-progress-heading" /></Gutter>
      {refreshError ? (
        <Section tight><Notice kind="info" announce text={empty ? 'We couldn’t update your progress.' : TC.statsStale} action={{ label: 'Retry', onPress: onRefresh }} /></Section>
      ) : null}
      {ordered(blocks, render)}
    </Screen>
  );
}

/** The time alone reads as today, so an unfinished workout from another day also says which day. */
function startedAt(iso: string): string {
  const day = sessionDate(iso), time = startedTime(iso);
  return day === sessionDate(new Date().toISOString()) ? time : `${day}, ${time}`;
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

/** "Show more" adds rows above itself in silence, so say how many arrived. */
function useAnnounceMore(count: number, loading: boolean) {
  const before = useRef<number | null>(null);
  useEffect(() => {
    if (loading) { before.current ??= count; return; }
    const added = before.current === null ? 0 : count - before.current;
    before.current = null;
    if (added > 0) AccessibilityInfo.announceForAccessibility(`${plural(added, 'more workout', 'more workouts')} loaded`);
  }, [count, loading]);
}

/** Stays as drawn until its own workout changes, so a long history does not draw every row again for each page added to it. */
const HistoryRow = memo(function HistoryRow({ session, appMode, loadUnit, last, onOpen }: {
  session: WorkoutSession; appMode: AppMode; loadUnit: LoadUnit; last: boolean; onOpen: (id: string) => void;
}) {
  return <SessionRow session={session} meta={historyMeta(session, appMode, loadUnit)} onPress={() => onOpen(session.id)} last={last} />;
});

export function HistoryScreen({ appMode, pages, more, loadUnit, onBack, onOpen, onLoadMore, onRefresh, onStartWorkout }: {
  appMode: AppMode; pages: Remote<History>; more: { state: 'idle' | 'loading'; error: ServerError | null };
  loadUnit: LoadUnit; onBack: () => void; onOpen: (id: string) => void; onLoadMore: () => void; onRefresh: () => void; onStartWorkout: () => void;
}) {
  const nav = <Nav back="Progress" onBack={onBack} />;
  useAnnounce(more.error ? TC.getUnavailable : null);
  useAnnounceMore(pages.status === 'ready' ? pages.value.items.length : 0, more.state === 'loading');
  const open = useRef(onOpen);
  open.current = onOpen;
  const openRow = useCallback((id: string) => open.current(id), []);
  return (
    <Screen testID="screen-history" nav={nav}>
      <Gutter><Title text="History" testID="a-history-title" /></Gutter>
      <Section>
        <HistoryNotice history={pages} retry={onRefresh} />
        {pages.status === 'loading' || (pages.status === 'ready' && pages.refreshing && !pages.value.items.length) ? <LoadingSkeleton /> : null}
        {pages.status === 'ready' && !pages.refreshing && !pages.refreshError && pages.value.items.length === 0 ? (
          <EmptyBlock title={TC.statsEmptyTitle} body={TC.statsEmptyBody} action={TC.statsEmptyAction} onAction={onStartWorkout} />
        ) : null}
        {pages.status === 'ready' ? pages.value.items.map((x, i, list) => (
          <HistoryRow key={x.id} session={x} appMode={appMode} loadUnit={loadUnit} last={i === list.length - 1} onOpen={openRow} />
        )) : null}
        {pages.status === 'ready' && pages.value.items.length ? (
          pages.value.nextBefore === null ? !pages.refreshError && <Txt role="meta" tone="secondary" testID="a-history-end">{TC.historyEnd}</Txt>
            : more.state === 'loading' ? <Spinner label="Loading more workouts" />
              : more.error ? <Notice kind="error" text={TC.getUnavailable} action={{ label: TC.tryAgain, onPress: onLoadMore }} />
                : <PlainAction label="Show more" captureId="a-history-more" chevron="chevron-down" onPress={onLoadMore} />
        ) : null}
      </Section>
    </Screen>
  );
}

/* ---------------- Session detail ---------------- */

export function SessionDetailScreen({ correct, appMode, session, exercises, loadUnit, backLabel, resumeFailed = null, onBack, onResume, onRetry, movement = null }: {
  correct?: CorrectSet;
  appMode: AppMode; session: Remote<WorkoutSession>; exercises: Record<string, Exercise>; loadUnit: LoadUnit; backLabel: string;
  resumeFailed?: ResumeFailure | null; onBack: () => void; onResume: (session: WorkoutSession) => void; onRetry: () => void;
  /** Form Check seams; absent means no Check form entries are shown. */
  movement?: MovementPorts | null;
}) {
  const [editing, setEditing] = useState<PerformedSet | null>(null);
  const nav = <Nav back={backLabel} onBack={onBack} />;
  const formChecks = useSessionAssessments(movement?.assessments ?? null,
    movement && session.status === 'ready' ? session.value.id : null);
  if (session.status !== 'ready') {
    return (
      <Screen testID="screen-session" page={session.status === 'error' ? 'error' : undefined} nav={nav}>
        <Section>{session.status === 'loading' ? <LoadingSkeleton /> : <ErrorNotice pageTitle remote={session} onRetry={onRetry} />}</Section>
      </Screen>
    );
  }
  const x = session.value;
  const edit = x.status === 'completed' && correct ? setEditing : undefined;
  const minutes = sessionMinutes(x);
  const totals = sessionTotals(x);
  return (
    <>
    <Screen testID="screen-session" nav={nav}>
      <Gutter>
        <Title text={x.planSnapshot.name} testID="a-session-title" />
        {movement ? <SessionCheckNotice session={x} assessments={formChecks} /> : null}
        <MetaLine items={[sessionDate(x.startedAt), ...(minutes ? [`${minutes} min`] : []), x.status === 'completed' ? 'Completed' : TC.notFinished]} />
      </Gutter>
      {edit && totals.confirmedSets ? <Section tight><Txt role="meta" tone="secondary">Tap a logged set to edit or remove it.</Txt></Section> : null}
      {x.status === 'active' ? (
        <Section tight><ResumeAction session={x} label="Resume workout" captureId="a-session-resume" failed={resumeFailed} onResume={onResume} /></Section>
      ) : null}
      <Section>
        {orderedOccurrences(x).map((o, i, list) => {
          const sets = setsOf(x, o.id);
          const confirmed = sets.filter((y) => y.status === 'confirmed').length;
          const name = exercises[o.exerciseId]?.name ?? 'Movement';
          const confirmedSets = sets.filter((y) => y.status === 'confirmed');
          const lastSet = confirmedSets.at(-1);
          const formCheck = movement ? (
            <FormCheckEntry ports={movement} assessments={formChecks} testID={`a-session-form-check-${o.id}`}
              sets={confirmedSets.map((y) => ({ id: y.id, setNumber: y.setNumber }))}
              target={{ exerciseKind: mapExerciseKind(exercises[o.exerciseId]?.name, o.exerciseId), exerciseLabel: name,
                workoutSessionId: x.id, exerciseOccurrenceId: o.id, setId: lastSet?.id, setRevision: lastSet?.revision }} />
          ) : null;
          if (appMode !== 'advanced') {
            return (
              <View key={o.id}>
                <AccountRow label={name} value={plural(confirmed, 'set logged', 'sets logged')} last={i === list.length - 1} />
                {x.status === 'completed' ? confirmedSets.map(set => (
                  <SetLogRow key={set.id} n={set.setNumber} reps={set.reps} weightKg={set.weightKg} unit={loadUnit}
                    status="saved" onPress={edit ? () => edit(set) : undefined} />
                )) : null}
                {formCheck}
              </View>
            );
          }
          return (
            <View key={o.id} style={s.movement}>
              <Txt role="bodyStrong">{name}</Txt>
              <TargetTable target={o.target} unit={loadUnit} loadLabel={exercises[o.exerciseId]?.loadLabel}
                onPress={edit ? row => edit(row.set) : undefined}
                rows={sets.map((set) => ({ n: set.setNumber, set, status: rowStatus(set, null, false), current: false, readOnly: set.status !== 'confirmed' }))} />
              {formCheck}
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
    {correct && editing ? <EditSetSheet set={editing} unit={loadUnit} voidAvailable onClose={() => setEditing(null)}
      removalMessage={`Remove set ${editing.setNumber} from your totals? You’ll have ${undoRemovalSeconds} seconds to undo.`}
      onSave={(set, changes) => correct(x, set, changes)} onRemove={set => correct(x, set, null)} /> : null}
    </>
  );
}

/* ---------------- Coach tab ---------------- */

/** The fifth Open Mat tab has no backing feature yet; it says so instead of drawing a fake chat. */
export function CoachUnavailable() {
  return (
    <Screen testID="screen-coach" nav={<Nav leading={<Txt role="bodyStrong">Coach</Txt>} />}>
      <Gutter><Title text="Coach" /></Gutter>
      <Section><StatusLine text="Coach chat isn’t available yet." testID="a-coach-status" /></Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  gap32: { marginTop: t.space.s32 },
  // Large text wraps the date; it never pushes the account button off the screen.
  navTrail: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, flexShrink: 1 },
  navDate: { flexShrink: 1 },
  avatar: {
    width: L.account.avatar, height: L.account.avatar, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
  targets: { gap: t.space.s4 },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  movement: { gap: t.space.s8, paddingVertical: t.space.s12 },
});
