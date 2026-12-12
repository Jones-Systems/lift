// The three ways onboarding ends. Ready shows only a plan that was read back from the server; Unavailable says
// the answers are saved and offers a retry when one is possible; Existing says the account was left alone.
import type { Ref } from 'react';
import { View, type Text } from 'react-native';
import Reanimated, { FadeOut } from 'react-native-reanimated';
import { useLiveDesign } from '../../../../coreLab/live/context';
import { ScreenHead } from '../../../../coreLab/live/onboarding/Head';
import { motionDuration } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { Entrance } from '../../../shared/motionPrimitives';
import { InlineStatus, PlainAction } from '../../../shared/ui';
import { STARTER_NOTICE } from '../../firstPlanRecovery';
import { COPY } from '../copy';
import { ScreenBody } from '../controls';
import { startStatus, type StartState } from '../firstWorkout';
import { ReadyCard } from '../ReadyCard';
import type { ReadySummary } from '../readyModel';

export type ExitView =
  | { kind: 'ready'; summary: ReadySummary; starter?: boolean; unfold: boolean; start?: StartState }
  | { kind: 'unavailable'; canRetry: boolean }
  | { kind: 'existing' };

export function ReadyScreen({ view, name, titleRef, onToday }: {
  view: ExitView; name: string; titleRef?: Ref<Text>;
  /** The third action, shown in the body when the footer's pill is something else (Unavailable with a retry). */
  onToday?: () => void;
}) {
  const design = useLiveDesign();
  const unnamed = !!design && !name;
  if (view.kind === 'ready') {
    const title = design ? `${name ? `${name}, your` : 'Your'} first plan is ready!` : COPY.ready.title(name);
    return (
      <View testID="a-ready">
        <ScreenHead display title={title} sub={view.starter ? STARTER_NOTICE : undefined} titleRef={titleRef} titleTestID="a-ready-title" />
        <ScreenBody>
          <ReadyCard summary={view.summary} unfold={view.unfold} />
          {view.start ? <StartStatus start={view.start} /> : null}
        </ScreenBody>
      </View>
    );
  }
  if (view.kind === 'existing') {
    return (
      <View testID="a-ready-existing">
        <ScreenHead display title={unnamed ? 'You already have a plan.' : COPY.existing.title(name)}
          sub={COPY.existing.body} titleRef={titleRef} titleTestID="a-ready-title" />
      </View>
    );
  }
  return (
    <View testID="a-ready-unavailable">
      <ScreenHead display title={unnamed ? 'Your answers are saved.' : COPY.unavailable.title(name)}
        sub={COPY.unavailable.body} titleRef={titleRef} titleTestID="a-ready-title" />
      {onToday ? <ScreenBody><PlainAction label={COPY.unavailable.today} captureId="a-go-today" chevron={null} placement="centered" onPress={onToday} /></ScreenBody> : null}
    </View>
  );
}

/**
 * The start's own status under the card (D5 §3.1). It enters with the 8 pt `smooth` rise (a 120 ms fade under
 * Reduce Motion) and leaves with a `quick` fade when a retry starts. The pill is the one retry control, so the status
 * carries no retry of its own. It never sets `numberOfLines`: large text wraps.
 */
function StartStatus({ start }: { start: StartState }) {
  const reduce = useReduceMotion();
  const status = startStatus(start);
  // A retry goes through pending, which unmounts this block (it fades out) and mounts a fresh one (it rises in).
  if (!status) return null;
  return (
    <Reanimated.View exiting={FadeOut.duration(reduce ? motionDuration.reduced : motionDuration.quick)}>
      <Entrance from="up">
        <InlineStatus tone={status.tone} message={status.message} testID="a-start-status" />
      </Entrance>
    </Reanimated.View>
  );
}
