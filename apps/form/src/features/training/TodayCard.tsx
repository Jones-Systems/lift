// The Today card: the session of today from the schedule, in the state the week is in. One focal object; the card is
// the ContinuitySource the workout title block grows from when the session starts. A change of state on the same day
// (rest → scheduled after Do it today, scheduled → done, a skip restored) settles in with a short rise and fade; a new
// day from the strip is the tab transition's to play. Reduce Motion: a crossfade only.
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { Plan, ScheduleDay, WorkoutSession } from '../../api/domain';
import { LoadingSkeleton } from '../../variants/a/components';
import { formatDay, formatTime } from '../schedule/dates';
import { LandingNote } from '../schedule/LandingNote';
import { useScheduleLanding } from '../schedule/landing';
import type { TodayCard as TodayCardState } from '../schedule/today';
import { movementWord } from '../shared/copy';
import { Icon, semanticIcon, type IconName } from '../shared/icons';
import { fadeTiming, motionDistance, motionDuration, motionScale, springConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t, variantTheme } from '../shared/tokens';
import { Entrance } from '../shared/motionPrimitives';
import { ContinuitySource, InlineStatus, MetaLine, Notice, Panel, PlainAction, PrimaryAction, Txt } from '../shared/ui';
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

/* ---------------- hierarchy ---------------- */

type HeadTone = 'action' | 'success' | 'secondary';
const TONE_COLOR: Record<HeadTone, string> = { action: t.color.action, success: t.color.success, secondary: t.color.secondary };

/**
 * Status line (icon + eyebrow), title and meta. `focal` states (a session to start or resume) carry the larger title;
 * settled states (done, skipped, rest, another day) keep the quieter one so the day reads at a glance.
 */
function CardHead({ icon, tone, status, title, meta, focal, color }: {
  icon: IconName; tone: HeadTone; status: string; title: string; meta: readonly string[]; focal?: boolean; color?: string;
}) {
  const ink = color ? { color } : undefined;
  return (
    <View style={s.head}>
      <View style={s.status}>
        <Icon name={icon} size={L.icon.inline} color={color ?? TONE_COLOR[tone]} />
        <Txt role="meta" tone={tone} style={ink}>{status}</Txt>
      </View>
      <Txt role={focal ? 'exerciseTitle' : 'sectionTitle'} accessibilityRole="header" style={ink}>{title}</Txt>
      {meta.length ? <MetaLine items={meta} color={color} /> : null}
    </View>
  );
}

/* ---------------- state transitions ---------------- */

/** Identity of what the card says: a change re-plays the settle; the same state re-rendered does not. */
function stateKey(card: TodayCardState): string {
  switch (card.kind) {
    case 'active': return `active:${card.session.id}`;
    case 'scheduled': return `scheduled:${card.day.date}:${card.day.planId}:${card.plan ? 'plan' : 'none'}`;
    case 'done': case 'skipped': return `${card.kind}:${card.day.date}:${card.day.planId}`;
    case 'rest': return `rest:${card.templateEmpty ? 'empty' : card.next?.date ?? 'none'}`;
    case 'fallback': return `fallback:${card.plan.id}`;
    case 'preview': return `preview:${card.date}:${card.day ? `${card.day.planId}:${card.day.status}` : 'rest'}`;
    default: return card.kind;
  }
}
const dateKey = (card: TodayCardState): string => (card.kind === 'preview' ? card.date : 'today');

function CardSwap({ card, children }: { card: TodayCardState; children: ReactNode }) {
  const reduce = useReduceMotion();
  const opacity = useSharedValue<number>(t.opacity.visible);
  const rise = useSharedValue(0);
  const scale = useSharedValue(1);
  const key = stateKey(card), day = dateKey(card);
  const previous = useRef({ key, day });
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { key, day };
    // Same state: nothing to play. Another day: the strip's tab transition plays it. First plan: its own entrance.
    if (before.key === key || before.day !== day || card.kind === 'firstPlan') return;
    opacity.value = t.opacity.hidden;
    if (reduce) {
      rise.value = 0; scale.value = 1;
      opacity.value = withTiming(t.opacity.visible, fadeTiming(reduce));
      return;
    }
    rise.value = motionDistance.entrance;
    scale.value = motionScale.enterCard;
    opacity.value = withTiming(t.opacity.visible, fadeTiming(reduce, motionDuration.base));
    rise.value = withSpring(0, springConfig('smooth', reduce));
    scale.value = withSpring(1, springConfig('smooth', reduce));
  }, [key, day]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: rise.value }, { scale: scale.value }] }));
  return <Reanimated.View testID="a-today-swap" style={style}>{children}</Reanimated.View>;
}

/* ---------------- the card ---------------- */

export function TodayCard(props: TodayCardProps) {
  return <CardSwap card={props.card}><CardBody {...props} /></CardSwap>;
}

function CardBody(props: TodayCardProps) {
  const { card } = props;
  const rescheduleRef = useRef<View>(null);
  const landing = useScheduleLanding();
  switch (card.kind) {
    case 'loading':
      return <Panel testID="a-today-loading" style={s.card}><LoadingSkeleton /></Panel>;
    case 'active': {
      const session = card.session;
      const sets = session.sets.filter(set => set.status === 'confirmed').length;
      return (
        <ContinuitySource id={`today-workout:${session.planId}`}>
          <Panel testID="a-today-card" style={s.card}>
            <CardHead icon={semanticIcon.timer} tone="action" status={HC.inProgress(startedTime(session.startedAt))}
              title={session.planSnapshot.name} meta={[plural(sets, 'set logged', 'sets logged')]} focal />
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
          <CardHead icon="calendar-clock" tone="action" status={eyebrowFor(day)} title={day.planName} meta={meta} focal color={hero?.ink} />
          <LandingNote date={day.date} testID="a-today-landing" color={hero?.ink} />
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
          <CardHead icon={semanticIcon.success} tone="success" status={HC.doneToday} title={card.day.planName} meta={[nextLine(card.next)]} />
          <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered" onPress={props.onOpenWeek} />
        </Panel>
      );
    case 'skipped':
      return (
        <Panel testID="a-today-card" style={s.card}>
          <CardHead icon="skip-forward" tone="secondary" status={HC.skippedToday} title={card.day.planName} meta={[nextLine(card.next)]} />
          <LandingNote date={card.day.date} testID="a-today-landing" />
          {card.restorable ? <PlainAction label={HC.restore} captureId="a-today-restore" chevron={null} placement="centered"
            onPress={() => props.onRestore(card.day)} /> : null}
          <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered" onPress={props.onOpenWeek} />
        </Panel>
      );
    case 'rest': {
      const { next, templateEmpty } = card;
      // Do it today is being sent: the button holds its place as busy and the card says what is landing.
      const moving = !!next && !!landing && landing.fromDate === next.date && landing.toDate === landing.today;
      return (
        <Panel testID="a-today-card" style={s.card}>
          {templateEmpty
            ? <CardHead icon="calendar-plus" tone="secondary" status={HC.restDay} title={HC.noTrainingDays} meta={[HC.pickDays]} />
            : <CardHead icon="sunrise" tone="secondary" status={HC.restDay} title={HC.nothingScheduled} meta={[nextLine(next)]} />}
          <LandingNote date={landing?.today ?? null} testID="a-today-landing" />
          {templateEmpty
            ? (props.onOpenWeekly ? <PrimaryAction label={HC.setYourWeek} captureId="a-today-primary" onPress={props.onOpenWeekly} /> : null)
            : next ? <PrimaryAction label={HC.doItToday} captureId="a-today-primary" loading={moving} onPress={() => props.onDoToday(next)} /> : null}
          {templateEmpty ? null : <PlainAction label={HC.seeThisWeek} captureId="a-today-week" chevron={null} placement="centered"
            onPress={props.onOpenWeek} />}
        </Panel>
      );
    }
    case 'noPlan':
      return (
        <Panel testID="a-today-card" style={s.card}>
          <CardHead icon="calendar-plus" tone="action" status={HC.noPlanStatus} title={HC.noPlanTitle} meta={[HC.noPlanBody]} />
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
              <CardHead icon="circle-play" tone="action" status={HC.yourPlan} title={card.plan.name} meta={planMeta(card.plan)} focal color={hero?.ink} />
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
      const icon: IconName = !day ? 'sunrise' : day.status === 'done' ? semanticIcon.success : day.status === 'skipped' ? 'skip-forward' : 'calendar';
      const tone: HeadTone = day?.status === 'done' ? 'success' : day && !isPast && day.status === 'planned' ? 'action' : 'secondary';
      return (
        <Panel testID="a-today-card" style={s.card}>
          <CardHead icon={icon} tone={tone} status={eyebrow} title={day ? day.planName : HC.rest} meta={meta} />
          {day && isPast && day.status === 'planned' ? <Txt role="meta" tone="secondary">{HC.notLogged}</Txt> : null}
          <LandingNote date={date} testID="a-today-landing" />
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
  head: { gap: t.space.s4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  hero: { backgroundColor: hero?.fill, borderBottomRightRadius: hero?.bottomRightRadius },
  gap: { gap: t.space.s12 },
});
