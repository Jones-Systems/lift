// Turn-based voice coaching panel for StandardCoachingComponentProps ({ consumer }). It renders the consumer's
// snapshot and sends only the consumer's own intents: start, finishAndSend, stop('user_stop') and useManual. It never
// disposes the consumer (the producer's owner does, and FormRuntime stops scoped voice on exit, background and
// account change), never replays a turn on its own, and shows a cleanup that was not proved as not released.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import type { StandardCoachingComponentProps, StandardVoiceSnapshot } from '../standard/contracts';
import { PillAction } from './controls';
import { standardVoice, VOICE_COPY, type RecoveryAction, type StandardPrimary } from './presentation';
import { StreamingTurnIndicator } from './StreamingTurnIndicator';
import { TranscriptReview } from './TranscriptReview';
import { VoiceLevelRing } from './VoiceLevelRing';
import { VoiceRecoveryBanner } from './VoiceRecoveryBanner';

const PRIMARY: Record<Exclude<StandardPrimary, null>, { label: string; icon: 'mic' | 'check' | 'circle-stop' | 'rotate-cw' }> = {
  start: { label: VOICE_COPY.start, icon: 'mic' },
  done: { label: VOICE_COPY.done, icon: 'check' },
  stop: { label: VOICE_COPY.stop, icon: 'circle-stop' },
  retry: { label: VOICE_COPY.tryAgain, icon: 'rotate-cw' },
};

export function StandardCoachingPanel({ consumer, onClose, level = null, testID = 'voice-standard' }: StandardCoachingComponentProps & {
  /** Leaves the panel after an unrecoverable state (session change, unreleased microphone). */
  onClose?: () => void;
  /** A real input level (0–1) when a meter exists; omitted, the ring marks the phase only. */
  level?: number | null;
  testID?: string;
}) {
  const [snapshot, setSnapshot] = useState<StandardVoiceSnapshot>(() => consumer.snapshot());
  const [pending, setPending] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    setSnapshot(consumer.snapshot());
    const subscription = consumer.subscribe(next => { if (mounted.current) setSnapshot(next); });
    return () => { mounted.current = false; subscription.remove(); };
  }, [consumer]);

  const view = standardVoice(snapshot);
  const review = snapshot.reviewAvailable ? consumer.review() : null;
  const settle = (task: () => Promise<unknown>) => {
    let started: Promise<unknown>;
    try {
      started = task();
    } catch (error) {
      started = Promise.reject(error);
    }
    // A refused intent (busy, not ready) leaves the consumer's published state as the truth.
    return started.then(() => undefined, () => { if (mounted.current) setSnapshot(consumer.snapshot()); });
  };
  // Start and Done publish their own phases (acquiring, processing, playing), and Stop must stay available
  // while a reply plays, so only teardown intents hold the panel busy until their receipt arrives.
  const teardown = (task: () => Promise<unknown>) => {
    if (pending) return Promise.resolve();
    setPending(true);
    return settle(task).finally(() => { if (mounted.current) setPending(false); });
  };
  const primary = (action: Exclude<StandardPrimary, null>) => {
    switch (action) {
      case 'start':
      case 'retry': return settle(() => consumer.start());
      case 'done': return settle(() => consumer.finishAndSend());
      case 'stop': return teardown(() => consumer.stop('user_stop'));
    }
  };
  const action = view.recovery ? null : view.primary;
  const onRecovery = (choice: RecoveryAction) => {
    if (choice === 'retry') return primary('start');
    if (choice === 'manual') return teardown(() => consumer.useManual());
    onClose?.();
    return undefined;
  };

  return (
    <View testID={testID} style={s.panel}>
      <View style={s.stage}>
        <VoiceLevelRing phase={view.ring} level={level} testID={`${testID}-ring`} />
        <View style={s.status} accessible accessibilityLiveRegion="polite" accessibilityState={{ busy: view.busy }} accessibilityLabel={[view.title, view.detail].filter(Boolean).join('. ')}>
          <Txt role="sectionTitle" testID={`${testID}-title`}>{view.title}</Txt>
          {view.detail ? <Txt role="meta" tone="secondary" testID={`${testID}-detail`}>{view.detail}</Txt> : null}
        </View>
        {view.turn ? <StreamingTurnIndicator turn={view.turn} testID={`${testID}-turn`} /> : null}
      </View>
      {view.recovery ? <VoiceRecoveryBanner recovery={view.recovery} onAction={onRecovery} testID={`${testID}-recovery`} /> : null}
      {review ? <TranscriptReview mode="readOnly" text={review.transcript} reply={review.reply ?? null} testID={`${testID}-review`} /> : null}
      <View style={s.actions}>
        {action ? (
          <PillAction label={PRIMARY[action].label} icon={PRIMARY[action].icon} kind="primary"
            haptic={action === 'done' ? 'medium' : 'light'} busy={pending && action === 'stop'}
            disabled={pending && action !== 'stop'}
            onPress={() => { void primary(action); }} testID={`${testID}-${action}`} />
        ) : null}
        {view.manual && !view.recovery ? (
          <PillAction label={VOICE_COPY.typeInstead} icon="type" kind="plain" haptic="selection" disabled={pending}
            onPress={() => { void teardown(() => consumer.useManual()); }} testID={`${testID}-manual`} />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: t.space.s20 },
  stage: { alignItems: 'center', gap: t.space.s12 },
  status: { alignItems: 'center', gap: t.space.s4 },
  actions: { gap: t.space.s8, alignItems: 'stretch' },
});
