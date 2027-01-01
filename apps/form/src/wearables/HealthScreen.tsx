// Connected Health: what Form reads and why, live sync status with data freshness, the last import summary,
// original-operation recovery, and a confirmed, fenced disconnect with its receipt. The screen only presents
// HealthConnectionController state; import idempotency, the disconnect fence and session binding stay there and in
// the durable importer.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../features/shared/icons';
import { haptic } from '../features/shared/motion';
import { L, t } from '../features/shared/tokens';
import { Gutter, Nav, OutlineAction, PrimaryAction, Screen, Section, Sheet, Subtitle, Title, Txt } from '../features/shared/ui';
import type { HealthConnectionController, HealthConnectionState } from './connection';
import {
  DisconnectReceipt, HealthAction, HealthStateCard, ImportSummaryCard, PermissionRationaleCard, SyncStatusCard, useHealthState,
} from './HealthParts';
import type { HealthType } from './model.js';
import {
  disconnectReceiptView, freshnessView, healthActions, healthStatusView, importSummaryView,
} from './presentation';

/** Display order for the types Form asks to read. */
export const HEALTH_TYPES: readonly HealthType[] = ['workouts', 'steps', 'activeEnergy', 'restingHeartRate', 'hrvSdnn', 'sleep', 'bodyMass'];

/** First frame before the controller exists: reads as checking, offers no action. */
export const HEALTH_CHECKING: HealthConnectionState = {
  phase: 'checking', availability: 'checking', accessRequested: false, connected: false, importReady: false, disconnectReady: false,
  lastSyncedAt: null, summary: null, progress: null, reason: null, receipt: null,
};

const MINUTE_MS = 60 * 1000;

export function formatHealthTime(ms: number): string {
  const date = new Date(ms);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** What disconnecting does, in order. Grounded in the disconnect fence and the server's purge. */
const DISCONNECT_STEPS: readonly { id: string; icon: IconName; text: string }[] = [
  { id: 'stop', icon: 'circle-stop', text: 'Imports stop on this iPhone first, so nothing more is sent once you confirm.' },
  { id: 'purge', icon: 'trash-2', text: 'Form then removes the Apple Health data it imported through this connection, and any pending suggestions built from it.' },
  { id: 'untouched', icon: 'shield-check', text: 'Apple Health itself is untouched. Connecting again later starts a fresh import.' },
];

export type HealthScreenProps = {
  controller: HealthConnectionController | null;
  onBack(): void;
  backLabel?: string;
  types?: readonly HealthType[];
  now?: () => number;
  formatTime?: (ms: number) => string;
};

export function HealthScreen({
  controller, onBack, backLabel = 'Settings', types = HEALTH_TYPES, now = Date.now, formatTime = formatHealthTime,
}: HealthScreenProps) {
  const state = useHealthState(controller, HEALTH_CHECKING);
  const [confirm, setConfirm] = useState(false);
  // Relative ages ("5 min ago") and the freshness band advance while the screen stays open.
  const [clock, setClock] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setClock(now()), MINUTE_MS);
    return () => clearInterval(timer);
  }, [now]);
  const current = Math.max(clock, now());

  // One haptic for the outcome of the person's own action; none for the initial availability check.
  const acting = useRef(false);
  const previous = useRef(state.phase);
  useEffect(() => {
    if (previous.current === state.phase) return;
    previous.current = state.phase;
    if (!acting.current || state.phase === 'syncing' || state.phase === 'requesting' || state.phase === 'disconnecting') return;
    acting.current = false;
    if (state.phase === 'ready' || state.phase === 'disconnected') haptic('success');
    else if (state.phase === 'unknown' || state.phase === 'disconnect_unknown') haptic('warning');
    else if (state.phase === 'failed') haptic('error');
  }, [state.phase]);

  const act = (operation: (target: HealthConnectionController) => Promise<void>) => {
    if (!controller) return;
    acting.current = true;
    void operation(controller);
  };

  const actions = healthActions(state);
  const status = healthStatusView(state);
  const freshness = freshnessView(state.lastSyncedAt, current);
  const summary = importSummaryView(state.summary, current);
  const receipt = disconnectReceiptView(state.receipt, formatTime);
  const live = state.phase !== 'disconnected' && state.phase !== 'stale_session';
  const confirmDisconnect = () => {
    setConfirm(false);
    act(target => target.disconnect());
  };

  return (
    <Screen testID="health-screen" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter>
        <Title text="Connected health" testID="health-title" />
        <Subtitle text="Bring Apple Health data into Form to see the fuller picture of your week. Read-only, and you choose each type." />
      </Gutter>
      <Section>
        {receipt ? <DisconnectReceipt view={receipt} /> : null}
        {status ? (
          <HealthStateCard stateKey={`${state.phase}:${state.reason ?? ''}`} tone={status.tone} title={status.title}
            detail={status.detail} reference={status.reference}>
            <HealthAction kind="primary" label="Check again" view={actions.checkAgain} testID="health-check-again"
              onPress={() => act(target => target.checkAgain())} />
          </HealthStateCard>
        ) : null}
        {live ? <SyncStatusCard state={state} freshness={freshness} action={actions.sync} onSync={() => act(target => target.sync())} /> : null}
        {summary && live ? <ImportSummaryCard view={summary} stateKey={String(state.summary?.at ?? 0)} /> : null}
      </Section>
      <Section>
        <Txt role="sectionTitle" accessibilityRole="header">What Form reads</Txt>
        <PermissionRationaleCard types={types} accessRequested={state.accessRequested}>
          <HealthAction kind={state.accessRequested ? 'outline' : 'primary'} icon="heart" testID="health-request-access"
            label={state.accessRequested ? 'Review Apple Health access' : 'Allow Apple Health access'}
            view={actions.requestAccess} loading={state.phase === 'requesting'} onPress={() => act(target => target.requestAccess())} />
        </PermissionRationaleCard>
      </Section>
      {actions.disconnect.visible ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header">Disconnect</Txt>
          <Txt role="meta" tone="secondary">Stops imports and removes what Form imported from Apple Health. You’ll confirm first.</Txt>
          <HealthAction label="Disconnect Apple Health" icon="log-out" view={actions.disconnect} testID="health-disconnect"
            loading={state.phase === 'disconnecting'} onPress={() => setConfirm(true)} />
        </Section>
      ) : null}
      <Sheet visible={confirm} title="Disconnect Apple Health?" onClose={() => setConfirm(false)} testID="health-disconnect-sheet"
        closeTestID="health-disconnect-close" actions={(
          <>
            <PrimaryAction label="Disconnect" captureId="health-disconnect-confirm" onPress={confirmDisconnect} />
            <OutlineAction label="Keep connected" testID="health-disconnect-keep" onPress={() => setConfirm(false)} />
          </>
        )}>
        <View style={s.steps}>
          {DISCONNECT_STEPS.map(step => (
            <View key={step.id} style={s.step} testID={`health-disconnect-step-${step.id}`}>
              <View style={s.icon}><Icon name={step.icon} size={L.icon.inline} color={t.color.ink} /></View>
              <Txt role="body" style={s.flex}>{step.text}</Txt>
            </View>
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  steps: { gap: t.space.s12 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  icon: { marginTop: t.space.s2 },
});
