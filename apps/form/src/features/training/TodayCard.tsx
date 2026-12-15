// The Today card: the session of today from the schedule, in the state the week is in. One focal object; the card is
// the ContinuitySource the workout title block grows from when the session starts.
import { useRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Plan, ScheduleDay, WorkoutSession } from '../../api/domain';
import { LoadingSkeleton, SessionSummary } from '../../variants/a/components';
import { formatDay, formatTime } from '../schedule/dates';
import type { TodayCard as TodayCardState } from '../schedule/today';
import { movementWord } from '../shared/copy';
import { t, variantTheme } from '../shared/tokens';
import { Entrance } from '../shared/motionPrimitives';
import { ContinuitySource, InlineStatus, Notice, Panel, PlainAction, PrimaryAction, Txt } from '../shared/ui';
import { SC } from '../schedule/copy';
import { TC, trainingErrorCopy } from './copy';
import { HC } from './hubCopy';
import { plural, startedTime } from './model';
import { ResumeFeedback, isResuming, type ResumeState } from './ResumeFeedback';
import type { TrainingStartCommand } from './TrainingSlot';

export type TodayCardProps = {
  card: TodayCardState;
  start: TrainingStartCommand | null;
  resume: ResumeState;
  canReschedule: boolean;
  onStart(plan: Plan): void;
  onRetryStart(): void;
  onResume(session: WorkoutSession): void;
  onGoToWorkout(): void;
  /** `opener` is the control that was pressed; focus returns to it after the sheet dismisses. */
  onReschedule(day: ScheduleDay, opener?: RefObject<View | null>): void;
  onDoToday(next: ScheduleDay): void;
  onRestore(day: ScheduleDay): void;
  onOpenWeek(): void;
  onOpenWeekly?: () => void;
  onChoosePlan(): void;
  onCreatePlan(): void;
  /** Today's first-plan card: Build my plan. */
  onBuildFirstPlan?(): void;
  onRetrySchedule(): void;
};

const hero = variantTheme?.native.hero;
const forestAction = variantTheme?.native.forestAction ?? undefined;

const planMeta = (plan: Plan): string[] => [`${plan.minutes} min`, movementWord(plan.items.length)];
const nextLine = (next: ScheduleDay | null): string =>
  next ? HC.next(formatDay(next.date, 'short'), next.planName) : HC.nothingElse;
const eyebrowFor = (day: ScheduleDay): string => {
  const time = formatTime(day.time);
  return time ? `${HC.today} · ${time}` : HC.today;
};

export function TodayCard(props: TodayCardProps) {
  const { card } = props;
  const rescheduleRef = useRef<View>(null);
  switch (card.kind) {
    case 'loading':
      return <Panel testID="a-today-loading" style={s.card}><LoadingSkeleton /></Panel>;
    case 'active': {
      const session = card.session;
      const sets = session.sets.filter(set => set.status === 'confirmed').length;
      return (
        <ContinuitySource id={`today-workout:${session.planId}`}>
          <Panel testID="a-today-card" style={s.card}>
            <SessionSummary eyebrow={HC.inProgress(startedTime(session.startedAt))} title={session.planSnapshot.name}
              meta={[plural(sets, 'set logged', 'sets logged')]} />
            <PrimaryAction label={HC.resumeWorkout} captureId="a-today-primary" loading={isResuming(props.resume, session.id)} colors={forestAction}
              onPress={() => props.onResume(session)} />
            <ResumeFeedback resume={props.resume} sessionId={session.id} onRetry={() => props.onResume(session)}
              onGoToWorkout={props.onGoToWorkout} />
          </Panel>
        </ContinuitySource>
      );
    }
    case 'scheduled': {
      const { day, plan } = card;
      const meta = [...(plan ? planMeta(plan) : [HC.cannotStartHere]), ...(day.movedFrom ? [HC.movedFrom(formatDay(day.movedFrom, 'short'))] : [])];
      const body = (
        <Panel testID="a-today-card" style={hero ? [s.card, s.hero] : s.card}>
          <SessionSummary eyebrow={eyebrowFor(day)} title={day.planName} meta={meta} color={hero?.ink} />
          {plan ? <StartControls {...props} plan={plan} /> : <PlainAction label={HC.choosePlan} captureId="a-today-choose-plan"
            chevron={null} placement="centered" onDark={hero?.ink} onPress={props.onChoosePlan} />}
          {props.canReschedule ? (
            <View ref={rescheduleRef} collapsable={false}>
              <PlainAction label={HC.reschedule} captureId="a-today-reschedule" chevron={null} placement="centered"
                onDark={hero?.ink} onPress={() => props.onReschedule(day, rescheduleRef)} />
            </View>
          ) : null}
        </Panel>
      );
      return plan ? <ContinuitySource id={`today-workout:${plan.id}`}>{body}</ContinuitySource> : body;
    }
    case 'done':
      return (
        <Panel testID="a-today-card" style={s.card}>
          <SessionSummary eyebrow={HC.doneToday} title={card.day.planName} meta={[nextLine(card.next)]} />
          <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered" onPress={props.onOpenWeek} />
        </Panel>
      );
    case 'skipped':
      return (
        <Panel testID="a-today-card" style={s.card}>
          <SessionSummary eyebrow={HC.skippedToday} title={card.day.planName} meta={[nextLine(card.next)]} />
          {card.restorable ? <PlainAction label={HC.restore} captureId="a-today-restore" chevron={null} placement="centered"
            onPress={() => props.onRestore(card.day)} /> : null}
          <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered" onPress={props.onOpenWeek} />
        </Panel>
      );
    case 'rest': {
      const { next, templateEmpty } = card;
      return (
        <Panel testID="a-today-card" style={s.card}>
          {templateEmpty
            ? <SessionSummary eyebrow={HC.restDay} title={HC.noTrainingDays} meta={[HC.pickDays]} />
            : <SessionSummary eyebrow={HC.restDay} title={HC.nothingScheduled} meta={[nextLine(next)]} />}
          {templateEmpty
            ? (props.onOpenWeekly ? <PrimaryAction label={HC.setYourWeek} captureId="a-today-primary" onPress={props.onOpenWeekly} /> : null)
            : next ? <PrimaryAction label={HC.doItToday} captureId="a-today-primary" onPress={() => props.onDoToday(next)} /> : null}
          {templateEmpty ? null : <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered"
            onPress={props.onOpenWeek} />}
        </Panel>
      );
    }
    case 'noPlan':
      return (
        <Panel testID="a-today-card" style={s.card}>
          <PrimaryAction label={HC.createPlan} icon="plus" captureId="a-today-primary" onPress={props.onCreatePlan} />
        </Panel>
      );
    case 'firstPlan':
      // The Open Mat art above is the one illustration. The card rises in like any other block (a fade under Reduce Motion).
      return (
        <Entrance from="up" testID="a-today-first-plan">
          <Panel testID="a-today-card" style={s.card}>
            <Txt role="sectionTitle" accessibilityRole="header" testID="a-first-plan-title">{TC.firstPlan.title}</Txt>
            <Txt role="body" tone="secondary" testID="a-first-plan-body">{TC.firstPlan.body}</Txt>
            <PrimaryAction label={TC.firstPlan.build} captureId="a-build-first-plan" onPress={() => props.onBuildFirstPlan?.()} />
            <PlainAction label={TC.firstPlan.make} captureId="a-first-plan-make" chevron={null} placement="centered" onPress={props.onCreatePlan} />
          </Panel>
        </Entrance>
      );
    case 'fallback':
      return (
        <View style={s.gap}>
          {card.error ? <InlineStatus tone="error" message={SC.loadFailed} testID="a-today-schedule-error"
            onRetry={props.onRetrySchedule} retryLabel={HC.retry} /> : null}
          <ContinuitySource id={`today-workout:${card.plan.id}`}>
            <Panel testID="a-today-card" style={hero ? [s.card, s.hero] : s.card}>
              <SessionSummary eyebrow={HC.yourPlan} title={card.plan.name} meta={planMeta(card.plan)} color={hero?.ink} />
              <StartControls {...props} plan={card.plan} />
            </Panel>
          </ContinuitySource>
        </View>
      );
    case 'preview': {
      const { date, day, plan, isPast, reschedulable } = card;
      const time = day ? formatTime(day.time) : null;
      const eyebrow = [formatDay(date, 'short'), ...(time ? [time] : [])].join(' · ');
      const meta = day
        ? isPast ? [day.status === 'done' ? HC.done : day.status === 'skipped' ? HC.skipped : HC.notLogged]
          : plan ? planMeta(plan) : []
        : [];
      return (
        <Panel testID="a-today-card" style={s.card}>
          <SessionSummary eyebrow={eyebrow} title={day ? day.planName : HC.rest} meta={meta} />
          {day && isPast && day.status === 'planned' ? <Txt role="meta" tone="secondary">{HC.notLogged}</Txt> : null}
          {reschedulable && day && props.canReschedule ? (
            <View ref={rescheduleRef} collapsable={false}>
              <PlainAction label={HC.reschedule} captureId="a-today-reschedule" chevron={null} placement="centered"
                onPress={() => props.onReschedule(day, rescheduleRef)} />
            </View>
          ) : null}
        </Panel>
      );
    }
  }
}

/** Start workout and the notices of its command: pending → loading, unknown → Try again (same key), failed → inline error. */
function StartControls({ plan, start, onStart, onRetryStart }: TodayCardProps & { plan: Plan }) {
  const state = start?.state;
  return (
    <>
      {state?.status === 'unknown' ? <Notice kind="warning" text={TC.writeUnknown} announce captureId="a-today-start-unknown"
        action={{ label: TC.tryAgain, onPress: onRetryStart }} /> : null}
      {state?.status === 'failed' || state?.status === 'conflict' ? <Notice kind="error" announce captureId="a-today-start-error"
        text={trainingErrorCopy(state.error, true)} /> : null}
      <PrimaryAction label={HC.startWorkout} captureId="a-today-primary" colors={hero?.action} loading={state?.status === 'pending'}
        disabled={state?.status === 'unknown'} onPress={() => onStart(plan)} />
    </>
  );
}

const s = StyleSheet.create({
  card: { gap: t.space.s12 },
  hero: { backgroundColor: hero?.fill, borderBottomRightRadius: hero?.bottomRightRadius },
  gap: { gap: t.space.s12 },
});
