import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import type { StandardCoachingSession } from '../../integration/standardCoachingSession';
import type { StandardTurnReview } from '../../voice-coaching/contracts';
import { standardCoachingNotice, type StandardVoiceSnapshot } from '../../voice-coaching/standard';
import { AiPermissions, type PermissionSource } from '../shared/AiPermissions';
import { Gutter, Nav, Notice, OutlineAction, PrimaryAction, Screen, Section, Title, Txt } from '../shared/ui';

export type StandardCoachProps = Readonly<{
  /** Whether this device can record a question now; false until native recording is qualified. */
  canRecord(): Promise<boolean>;
  permissions: PermissionSource;
  /** Reads `/v1/usage`, which exists only while the server has coaching limits turned on. */
  readUsage(): Promise<unknown>;
  create(onManual: () => void): StandardCoachingSession | null;
  /** What the Coach tab shows while spoken coaching is hidden; null when another Coach screen is already open. */
  fallback: ReactNode;
}>;
type Shown = Readonly<{ snapshot: StandardVoiceSnapshot; review: StandardTurnReview | null }>;

const manual = () => {};
const limitsOn = (value: unknown) =>
  typeof value === 'object' && value !== null && (value as { configured?: unknown }).configured === true;
const progress: Partial<Record<StandardVoiceSnapshot['phase'], string>> = {
  acquiring: 'Getting your microphone ready…', capturing: 'Listening…', processing: 'Waiting for your coach…',
  playing: 'Your coach is answering.', stopping: 'Stopping…',
};

/** Spoken coaching on the Coach tab. It stays hidden until this device can record and the server confirms that coaching limits are on. */
export function StandardCoach({ canRecord, readUsage, create, fallback, permissions }: StandardCoachProps) {
  const [checking, setChecking] = useState(false);
  const ports = useRef({ canRecord, readUsage, create });
  const [session, setSession] = useState<StandardCoachingSession | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  useEffect(() => {
    let mounted = true, subscription: { remove(): void } | undefined;
    const { current } = ports;
    void current.canRecord().then(ready => ready && mounted ? current.readUsage() : null).then(value => {
      const next = mounted && limitsOn(value) ? current.create(manual) : null;
      if (!next) return;
      const { consumer } = next.props;
      const show = (snapshot: StandardVoiceSnapshot) => {
        if (mounted) setShown({ snapshot, review: consumer.review() });
      };
      subscription = consumer.subscribe(show);
      setSession(next);
      show(consumer.snapshot());
    }).catch(() => { /* Recording or limits cannot be confirmed: spoken coaching stays hidden. */ });
    return () => { mounted = false; subscription?.remove(); };
  }, []);
  if (!session || !shown) return <>{fallback}</>;

  const { consumer } = session.props, { snapshot, review } = shown, { phase } = snapshot;
  const ask = async () => {
    try {
      if ((await consumer.stop('user_stop')).status === 'released') await consumer.start();
    } catch { /* The consumer publishes the state that explains a refused start. */ }
  };
  const send = () => { void consumer.finishAndSend().catch(() => {}); };
  const stop = () => { void consumer.stop('user_stop').catch(() => {}); };
  const working = progress[phase], notice = standardCoachingNotice(snapshot), reply = review?.reply;
  const closed = phase === 'stopping' || phase === 'cleanup_incomplete' || phase === 'disposed';
  const panel = (
    <Section tight>
      <Txt role="sectionTitle" accessibilityRole="header">Ask your coach</Txt>
      {working ? <Txt tone="secondary" accessibilityLiveRegion="polite">{working}</Txt> : null}
      {!working && notice ? <Notice kind="info" announce text={`${notice.title}. ${notice.message}`} /> : null}
      {reply ? <Txt selectable>{reply}</Txt> : null}
      {phase === 'capturing' ? <PrimaryAction label="Send question" onPress={send} /> : null}
      {checking ? <AiPermissions source={permissions} onReady={() => { setChecking(false); void ask(); }}
        onClose={() => setChecking(false)} /> : closed ? null
        : working ? <OutlineAction label={phase === 'playing' ? 'Stop audio' : 'Cancel'} onPress={stop} />
          : <PrimaryAction label={phase === 'idle' && !notice && !reply ? 'Ask a question' : 'Ask another question'}
              onPress={() => setChecking(true)} />}
    </Section>
  );
  if (fallback === null) return <ScrollView testID="a-coach-spoken" style={s.docked}>{panel}</ScrollView>;
  return (
    <Screen testID="screen-coach" nav={<Nav leading={<Txt role="bodyStrong">Coach</Txt>} />}>
      <Gutter><Title text="Coach" /></Gutter>
      {panel}
    </Screen>
  );
}

// Docked under the session check-in, so a safety warning there always comes first.
const s = StyleSheet.create({ docked: { flexGrow: 0, flexShrink: 1 } });
