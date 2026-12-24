import { useEffect, useState, useSyncExternalStore } from 'react';
import { View } from 'react-native';
import {
  AccountRow, BusyIndicator, Footnote, Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Sheet, Stack, StatusLine, Title, Txt,
} from '../features/shared/ui';
import { LoadingSkeleton } from '../variants/a/components';
import type { HealthType } from '../native/healthKit.types';
import { HEALTH_TYPES, type HealthConnection, type HealthProblem, type HealthView } from './connection';
import { DAYS_BACK } from './windows';

const LABELS: Record<HealthType, string> = {
  workouts: 'Workouts', steps: 'Steps', activeEnergy: 'Active energy', restingHeartRate: 'Resting heart rate',
  hrvSdnn: 'Heart rate variability', sleep: 'Sleep', bodyMass: 'Body weight',
};
const READ_LIST = 'workouts, steps, active energy, resting heart rate, heart rate variability, sleep and body weight';
const ACCESS_PATH = 'open iPhone Settings, then Privacy & Security, Health, Form';
const PROBLEMS: Record<Exclude<HealthProblem, 'cleanup'>, string> = {
  permission: 'Apple Health didn’t open. Nothing was connected.',
  connect: 'Form couldn’t connect Apple Health. Nothing was saved.',
  connect_unconfirmed: 'We couldn’t confirm the connection. Try again. It won’t connect twice.',
  sync: 'The last sync didn’t finish. Try again. Nothing is added twice.',
  agree: 'We couldn’t save that. Try again.',
};

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
function when(iso: string): string {
  const date = new Date(iso), time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString() ? `Today, ${time}` : `${day(iso)}, ${time}`;
}

function Connected({ view, connection, onDisconnect }: { view: Extract<HealthView, { phase: 'connected' }>; connection: HealthConnection; onDisconnect: () => void }) {
  const { found } = view, elsewhere = !view.here;
  const nothing = found !== null && HEALTH_TYPES.every(type => !found[type]);
  const missing = found !== null && HEALTH_TYPES.some(type => !found[type]);
  return <Stack gap="s16">
    {view.problem ? <Notice kind="error" text={PROBLEMS[view.problem]} captureId="health-sync-problem" announce /> : null}
    {elsewhere ? <StatusLine testID="health-elsewhere" text="Apple Health is connected from another iPhone. To use this one, disconnect first, then connect here." />
      : nothing && !view.syncing && !view.problem ? <Notice kind="info" captureId="health-nothing" text="Nothing found. Either there’s no data yet, or access is off." /> : null}
    <View>
      <AccountRow label="Last synced" testID="health-last-sync" value={view.lastSyncAt ? when(view.lastSyncAt) : 'Not yet'} last={!view.readsUntil} />
      {view.readsUntil ? <AccountRow label={view.ended ? 'Ended' : 'Reads until'} value={day(view.readsUntil)} last /> : null}
    </View>
    {elsewhere || view.ended ? null : <PrimaryAction label={view.syncing ? 'Syncing' : view.problem === 'sync' ? 'Try again' : 'Sync now'}
      captureId="health-sync" loading={view.syncing} disabled={view.syncing} onPress={() => { void connection.sync(); }} />}
    {elsewhere ? null : view.readsUntil ? <Stack gap="s8">
      <Txt testID="health-agree">{`${view.ended ? 'Form has stopped reading' : 'Form stops reading after that day'}, as you agreed. It can go on instead, reading new entries whenever you open Form until you disconnect. You keep everything already synced.`}</Txt>
      {view.ended ? <PrimaryAction label={view.syncing ? 'Syncing' : 'Keep syncing'} captureId="health-keep-reading" loading={view.syncing} disabled={view.syncing}
        onPress={() => { void connection.keepReading(); }} />
        : <PlainAction label="Keep syncing after that" chevron={null} captureId="health-keep-reading" disabled={view.syncing} onPress={() => { void connection.keepReading(); }} />}
    </Stack> : <Footnote testID="health-automatic" text="Form also syncs by itself when you open it." />}
    <View>
      <Txt role="meta" tone="secondary" accessibilityRole="header">What Form reads</Txt>
      {HEALTH_TYPES.map((type, index) => <AccountRow key={type} label={LABELS[type]} testID={`health-type-${type}`}
        value={found === null || view.syncing ? null : found[type] ? 'Found' : 'Nothing found'} last={index === HEALTH_TYPES.length - 1} />)}
    </View>
    {missing && !view.syncing && !elsewhere ? <Footnote testID="health-access-help" text={`Apple doesn’t tell Form when access is off, so “Nothing found” can mean either. To check or change it, ${ACCESS_PATH}.`} /> : null}
    <PlainAction label="Disconnect" tone="ink" chevron={null} captureId="health-disconnect" onPress={onDisconnect} />
  </Stack>;
}

function Body({ view, connection, onDisconnect }: { view: HealthView; connection: HealthConnection; onDisconnect: () => void }) {
  switch (view.phase) {
    case 'loading': return <LoadingSkeleton />;
    case 'unavailable': return <StatusLine testID="health-unavailable" text={view.reason === 'phone'
      ? 'Apple Health isn’t available on this device.' : 'This version of Form can’t connect to Apple Health.'} />;
    case 'server_off': return <StatusLine testID="health-server-off" text="Apple Health isn’t available in Form yet. Nothing is being read." />;
    case 'load_failed': return <Notice kind="error" captureId="health-load-failed" text="We couldn’t check your Apple Health connection."
      action={{ label: 'Try again', captureId: 'health-reload', onPress: () => { void connection.load(); } }} />;
    case 'disconnecting': return <BusyIndicator label="Disconnecting" />;
    case 'disconnect_unconfirmed': return <Stack gap="s16">
      <Notice kind="warning" captureId="health-disconnect-unconfirmed" announce
        text="We couldn’t confirm that Apple Health is disconnected. This iPhone has stopped sending data, but Form may still hold what it read." />
      <PrimaryAction label="Try again" captureId="health-disconnect-retry" onPress={() => { void connection.disconnect(); }} />
    </Stack>;
    case 'ready': case 'connecting': {
      const problem = view.phase === 'ready' ? view.problem : null;
      return <Stack gap="s16">
        {view.phase === 'ready' && view.disconnected ? <Notice kind="success" captureId="health-disconnected" announce
          text="Apple Health is disconnected. Form deleted what it had read." /> : null}
        {problem === 'cleanup' ? <Footnote text="Form’s private sync notes are still on this iPhone. They hold no health values." /> : problem
          ? <Notice kind={problem === 'connect_unconfirmed' ? 'warning' : 'error'} captureId="health-connect-problem" announce text={PROBLEMS[problem]} /> : null}
        <Txt>{`Form can read your ${READ_LIST} from the last ${DAYS_BACK} days, and new entries whenever you open Form, until you disconnect.`}</Txt>
        <Txt tone="secondary">You choose what to share on Apple’s next screen. Form only reads. It never changes Apple Health.</Txt>
        <PrimaryAction label={view.phase === 'connecting' ? 'Connecting' : problem && problem !== 'cleanup' ? 'Try again' : 'Connect Apple Health'}
          captureId="health-connect" loading={view.phase === 'connecting'} disabled={view.phase === 'connecting'} onPress={() => { void connection.connect(); }} />
        <Footnote text="By connecting, you agree that Form saves a copy in your account. It doesn’t change your plan and Coach doesn’t see it. Disconnect at any time to delete it." />
      </Stack>;
    }
    case 'connected': return <Connected view={view} connection={connection} onDisconnect={onDisconnect} />;
  }
}

export function HealthScreen({ connection, onBack }: { connection: HealthConnection; onBack: () => void }) {
  const view = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getSnapshot);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { void connection.load(); }, [connection]);
  return <>
    <Screen testID="screen-health" nav={<Nav back="Settings" onBack={onBack} />}>
      <Gutter><Stack gap="s16">
        <Title text="Apple Health" testID="health-title" />
        <Body view={view} connection={connection} onDisconnect={() => setConfirming(true)} />
      </Stack></Gutter>
    </Screen>
    <Sheet visible={confirming} title="Disconnect Apple Health?" onClose={() => setConfirming(false)} testID="health-disconnect-sheet"
      actions={<>
        <PrimaryAction label="Disconnect" captureId="health-disconnect-confirm" onPress={() => { setConfirming(false); void connection.disconnect(); }} />
        <PlainAction label="Cancel" chevron={null} placement="centered" captureId="health-disconnect-cancel" onPress={() => setConfirming(false)} />
      </>}>
      <Txt tone="secondary">Form stops reading and deletes what it read from Apple Health. Your data in Apple Health stays as it is, and so do your Form workouts and plans.</Txt>
    </Sheet>
  </>;
}
