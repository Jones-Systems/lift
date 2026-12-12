import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Plan, ScheduleDay } from '../../../api/domain';
import { SC } from '../../../features/schedule/copy';
import { Icon } from '../../../features/shared/icons';
import { Entrance } from '../../../features/shared/motionPrimitives';
import { BusyIndicator, ContinuitySource, InlineStatus, Notice, Panel, PlainAction } from '../../../features/shared/ui';
import { TC, trainingErrorCopy } from '../../../features/training/copy';
import { HC } from '../../../features/training/hubCopy';
import { isResuming, ResumeFeedback } from '../../../features/training/ResumeFeedback';
import { useCapture } from '../../../variants/a/capture';
import { LoadingSkeleton } from '../../../variants/a/components';
import { useEssentialOutline } from '../../../variants/a/theme';
import type { Direction, Theme } from '../../contract';
import { Type } from '../../kit';
import { Hero } from './Hero';
import { summarize, type LiveTodayProps } from './summary';

export type { LiveTodayProps } from './summary';

function Primary({ theme, label, onPress, loading = false, disabled = false, testID = 'a-today-primary', create }: {
  theme: Theme; label: string; onPress(): void; loading?: boolean; disabled?: boolean; testID?: string; create?: boolean;
}) {
  const capture = useCapture(testID);
  const outline = useEssentialOutline();
  const [focused, focus] = useState(false);
  const inactive = disabled || loading;
  const pace = theme.id === 'pace';
  const ink = inactive ? theme.muted : theme.onAction;
  const radius = pace ? theme.radius : 36;
  return (
    <Pressable ref={capture} testID={testID} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ busy: loading, disabled: inactive }} accessibilityHint={disabled ? TC.writeUnknown : undefined}
      disabled={inactive} onPress={inactive ? undefined : onPress} onFocus={() => focus(true)} onBlur={() => focus(false)}
      style={({ pressed }) => [s.primary, pace && s.pace, {
        borderRadius: radius, backgroundColor: inactive ? theme.soft : theme.action, opacity: pressed ? 0.75 : 1,
      }, inactive && outline]}>
      {loading ? <BusyIndicator decorative color={ink} /> : create && !pace ? <Icon name="plus" color={ink} /> : null}
      <Type role="strong" theme={theme} color={ink} style={[s.label, pace && s.paceLabel]}>{label}</Type>
      {pace && !inactive && <Icon name={create ? 'plus' : 'arrow-right'} color={ink} size={25} />}
      {focused && <View pointerEvents="none" style={[s.focus, { borderColor: theme.ink, borderRadius: radius + 4 }]} />}
    </Pressable>
  );
}

function Start({ plan, design, start, onStart, onRetryStart }: LiveTodayProps & { plan: Plan }) {
  const state = start?.state;
  return (
    <>
      {state?.status === 'unknown' && <Notice kind="warning" announce captureId="a-today-start-unknown" text={TC.writeUnknown}
        action={{ label: TC.tryAgain, onPress: onRetryStart }} />}
      {(state?.status === 'failed' || state?.status === 'conflict') &&
        <Notice kind="error" announce captureId="a-today-start-error" text={trainingErrorCopy(state.error, true)} />}
      <Primary theme={design.theme} label={HC.startWorkout} loading={state?.status === 'pending'}
        disabled={state?.status === 'unknown'} onPress={() => onStart(plan)} />
    </>
  );
}

function Controls(props: LiveTodayProps) {
  const { card, design: { theme }, resume, onOpenWeekly, onBuildFirstPlan } = props;
  const opener = useRef<View>(null);
  const link = (label: string, id: string, onPress: () => void) => (
    <PlainAction label={label} captureId={id} chevron={null} placement="centered"
      onDark={theme.id === 'pace' ? theme.ink : theme.action} onPress={onPress} />
  );
  const reschedule = (day: ScheduleDay) => props.canReschedule && (
    <View ref={opener} collapsable={false}>
      {link(HC.reschedule, 'a-today-reschedule', () => props.onReschedule(day, opener))}
    </View>
  );
  const week = link(HC.seeThisWeek, 'a-today-week', props.onOpenWeek);
  switch (card.kind) {
    case 'active': {
      const { session } = card;
      const open = () => props.onResume(session);
      return (
        <>
          <Primary theme={theme} label={HC.resumeWorkout} loading={isResuming(resume, session.id)} onPress={open} />
          <ResumeFeedback resume={resume} sessionId={session.id} onRetry={open} onGoToWorkout={props.onGoToWorkout} />
        </>
      );
    }
    case 'scheduled':
      return (
        <>
          {card.plan ? <Start {...props} plan={card.plan} /> : (
            <>
              <Type theme={theme} color={theme.muted}>{HC.cannotStartHere}</Type>
              {link(HC.choosePlan, 'a-today-choose-plan', props.onChoosePlan)}
            </>
          )}
          {reschedule(card.day)}
        </>
      );
    case 'fallback':
      return <Start {...props} plan={card.plan} />;
    case 'done':
      return week;
    case 'skipped':
      return <>{card.restorable && link(HC.restore, 'a-today-restore', () => props.onRestore(card.day))}{week}</>;
    case 'rest': {
      const { next } = card;
      if (card.templateEmpty) return onOpenWeekly ? <Primary theme={theme} label={HC.setYourWeek} onPress={onOpenWeekly} /> : null;
      return <>{next && <Primary theme={theme} label={HC.doItToday} onPress={() => props.onDoToday(next)} />}{week}</>;
    }
    case 'noPlan':
      return <Primary theme={theme} label={HC.createPlan} create onPress={props.onCreatePlan} />;
    case 'firstPlan':
      return (
        <>
          {onBuildFirstPlan && <Primary theme={theme} testID="a-build-first-plan" label={TC.firstPlan.build} onPress={onBuildFirstPlan} />}
          {link(TC.firstPlan.make, 'a-first-plan-make', props.onCreatePlan)}
        </>
      );
    case 'preview':
      return card.reschedulable && card.day ? reschedule(card.day) : null;
    case 'loading':
      return null;
  }
}

export function LiveToday(props: LiveTodayProps) {
  const { card, design } = props;
  if (card.kind === 'loading') return <Panel testID="a-today-loading"><LoadingSkeleton /></Panel>;

  const plan = card.kind === 'scheduled' || card.kind === 'fallback' ? card.plan : null;
  const planId = card.kind === 'active' ? card.session.planId : plan?.id;
  const identity = card.kind === 'active' ? card.session.id : card.kind === 'preview' ? card.date : plan?.id;
  const body = (
    <View testID="a-today-card" style={[s.card, { backgroundColor: design.theme.paper, borderRadius: design.theme.radius }]}>
      <Hero key={`${card.kind}:${identity}`} design={design} summary={summarize(props)} />
      <View style={s.controls}><Controls {...props} /></View>
    </View>
  );
  if (card.kind === 'firstPlan') return <Entrance from="up" testID="a-today-first-plan">{body}</Entrance>;
  const content = planId ? <ContinuitySource id={`today-workout:${planId}`}>{body}</ContinuitySource> : body;
  if (card.kind !== 'fallback' || !card.error) return content;
  return (
    <View style={s.gap}>
      <InlineStatus tone="error" message={SC.loadFailed} testID="a-today-schedule-error"
        onRetry={props.onRetrySchedule} retryLabel={HC.retry} />
      {content}
    </View>
  );
}

export function GroupsEntry({ design: { Scene, theme }, onPress }: { design: Direction; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" testID="a-entry-community" onPress={onPress}
      accessibilityLabel="Groups" accessibilityHint="Explore groups and choose what you share."
      style={({ pressed }) => [s.groups, { backgroundColor: theme.soft, borderRadius: theme.radius, opacity: pressed ? 0.75 : 1 }]}>
      <View style={s.groupArt} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Scene kind="community" height={55} reduced />
      </View>
      <View style={{ flex: 1 }}>
        <Type role="strong" theme={theme}>Groups</Type>
        <Type role="caption" theme={theme}>Find people to move with.</Type>
      </View>
      <Icon name="chevron-right" size={20} color={theme.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  groups: { minHeight: v3.size.pt72, flexDirection: 'row', alignItems: 'center', gap: v3.space.s10, paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s12 },
  groupArt: { width: v3.size.pt74, height: v3.size.pt55, overflow: 'hidden' },
  card: { paddingVertical: v3.space.s16, gap: v3.space.s16, borderCurve: 'continuous' },
  gap: { gap: v3.space.s12 },
  controls: { paddingHorizontal: v3.space.s16, gap: v3.space.s8 },
  primary: { minHeight: v3.size.pt55, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s11, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: v3.space.s12, borderCurve: 'continuous' },
  label: { flexShrink: 1, textAlign: 'center' },
  pace: { minHeight: v3.size.pt60, paddingVertical: v3.space.s14, paddingHorizontal: v3.space.s22, justifyContent: 'space-between' },
  paceLabel: { fontSize: v3.typeSize.pt20, lineHeight: v3.leading.pt26, textAlign: 'left' },
  focus: { position: 'absolute', left: -v3.offset.pt4, right: -v3.offset.pt4, top: -v3.offset.pt4, bottom: -v3.offset.pt4, borderWidth: v3.stroke.focus },
});
