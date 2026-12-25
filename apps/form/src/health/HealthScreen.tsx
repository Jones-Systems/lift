import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, View } from 'react-native';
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
const RECONNECT = 'To start again, disconnect and then connect. Disconnecting deletes what Form has synced, and connecting brings back the last 14 days.';
const PROBLEMS: Record<HealthProblem, string> = {
  permission: 'Apple Health didn’t open. Nothing was connected.',
  connect: 'Form couldn’t connect Apple Health. Nothing was saved.',
  connect_unconfirmed: 'We couldn’t confirm the connection. Try again. It won’t connect twice.',
  sync: 'The last sync didn’t finish. Try again. Nothing is added twice.',
  reconnect: `Form has lost its place in Apple Health on this iPhone, so it can’t add new entries. What’s already synced is safe. ${RECONNECT}`,
  agree: 'We couldn’t save that. Try again.',
  agree_unconfirmed: 'We couldn’t confirm that. If it was saved, Form syncs the next time you open it. Try again to be sure.',
};

const day = (iso: string, timeZone?: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone });
function when(iso: string): string {
  const date = new Date(iso), time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString() ? `Today, ${time}` : `${day(iso)}, ${time}`;
}

const listed = (types: readonly HealthType[]) => types.map(type => LABELS[type].toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1');
const place = (zone: string) => zone.split('/').at(-1)!.replaceAll('_', ' ');

/** Shown until the phone is clear. Never say Apple Health data is deleted while this is true. */
function Leftover({ connection }: { connection: HealthConnection }) {
  return <Notice kind="warning" captureId="health-leftover" announce
    text="Some data from an Apple Health connection that has ended is still on this iPhone, because Form couldn’t clear it. It isn’t being sent."
    action={{ label: 'Try again', captureId: 'health-clear', onPress: () => { void connection.clear(); } }} />;
}

const foundNothing = ({ found }: Extract<HealthView, { phase: 'connected' }>) => found !== null && HEALTH_TYPES.every(type => !found[type]);

/** Says each wait, and that a sync worked. Anything that went wrong, or found nothing, is said by its own notice. */
function useSpokenProgress(view: HealthView) {
  const syncing = useRef(false);
  const wait = view.phase === 'connecting' ? 'Connecting' : view.phase === 'disconnecting' ? 'Disconnecting'
    : view.phase === 'connected' && view.syncing ? 'Syncing' : null;
  const worked = view.phase === 'connected' && !view.syncing && !view.problem && !view.failed.length && !foundNothing(view);
  useEffect(() => {
    if (wait) AccessibilityInfo.announceForAccessibility(wait);
    else if (syncing.current && worked) AccessibilityInfo.announceForAccessibility('Sync finished.');
    syncing.current = wait === 'Syncing';
  }, [wait]);
}

function Connected({ view, connection, onDisconnect }: { view: Extract<HealthView, { phase: 'connected' }>; connection: HealthConnection; onDisconnect: () => void }) {
  const { found } = view, elsewhere = !view.here;
  const nothing = foundNothing(view);
  const missing = found !== null && HEALTH_TYPES.some(type => !found[type]);
  return <Stack gap="s16">
    {view.problem ? <Notice kind="error" text={PROBLEMS[view.problem]} captureId="health-sync-problem" announce />
      : view.failed.length ? <Notice kind="error" captureId="health-types-failed" announce
        text={`Form couldn’t read ${listed(view.failed)}. Everything else is up to date. ${view.lost ? RECONNECT : 'Try again later.'}`} /> : null}
    {view.leftover ? <Leftover connection={connection} /> : null}
    {elsewhere ? <StatusLine testID="health-elsewhere" text="Apple Health is connected from another iPhone. To use this one, disconnect first, then connect here." />
      : nothing && !view.syncing && !view.problem ? <Notice kind="info" captureId="health-nothing" announce text="Nothing found. Either there’s no data yet, or access is off." /> : null}
    <View>
      <AccountRow label="Last synced" testID="health-last-sync" value={view.lastSyncAt ? when(view.lastSyncAt) : 'Not yet'} last={!view.readsUntil} />
      {view.readsUntil ? <AccountRow label={view.ended ? 'Ended' : 'Reads until'} value={day(view.readsUntil, view.zone ?? undefined)} last /> : null}
    </View>
    {elsewhere || view.ended || view.problem === 'reconnect' ? null : <PrimaryAction label={view.syncing ? 'Syncing' : view.problem === 'sync' ? 'Try again' : 'Sync now'}
      captureId="health-sync" loading={view.syncing} disabled={view.syncing} onPress={() => { void connection.sync(); }} />}
    {elsewhere ? null : view.readsUntil || view.ended ? <Stack gap="s16">
      <Txt testID="health-agree">{`${!view.readsUntil ? 'Form isn’t reading, because this version doesn’t know the agreement saved with this connection.' : `${view.ended ? 'Form has stopped reading' : 'Form stops reading after that day'}, as you agreed.`} It can go on instead, reading ${view.ended ? 'everything since then, and ' : ''}new entries whenever you open Form, until you disconnect. Each entry comes with the name of the app and the model of the device that recorded it. You keep everything already synced.`}</Txt>
      {view.ended ? <PrimaryAction label={view.syncing ? 'Syncing' : 'Keep syncing'} captureId="health-keep-reading" loading={view.syncing} disabled={view.syncing}
        onPress={() => { void connection.keepReading(); }} />
        : <PlainAction label="Keep syncing after that" chevron={null} captureId="health-keep-reading" disabled={view.syncing} onPress={() => { void connection.keepReading(); }} />}
    </Stack> : <Footnote testID="health-automatic" text="Form also syncs when you open it." />}
    {view.otherZone ? <Footnote testID="health-zone" text={`Days are counted in ${place(view.otherZone)} time, where you connected.`} /> : null}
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
    case 'unavailable': return <Stack gap="s16">
      <StatusLine testID="health-unavailable" text={view.reason === 'phone'
        ? 'Apple Health isn’t available on this device.' : 'This version of Form can’t connect to Apple Health.'} />
      {view.leftover ? <Leftover connection={connection} /> : null}
    </Stack>;
    case 'server_off': return <StatusLine testID="health-server-off" text="Apple Health isn’t available in Form yet. Nothing is being read." />;
    case 'load_failed': return <Notice kind="error" captureId="health-load-failed" announce text="We couldn’t check your Apple Health connection."
      action={{ label: 'Try again', captureId: 'health-reload', onPress: () => { void connection.load(); } }} />;
    case 'disconnecting': return <BusyIndicator label="Disconnecting" />;
    case 'disconnect_unconfirmed': return <Stack gap="s16">
      <Notice kind="warning" captureId="health-disconnect-unconfirmed" announce
        text="We couldn’t confirm that Apple Health is disconnected. Form may still hold what it read. This iPhone has stopped sending data. Try again before you close Form." />
      <PrimaryAction label="Try again" captureId="health-disconnect-retry" onPress={() => { void connection.disconnect(); }} />
    </Stack>;
    case 'ready': case 'connecting': {
      const problem = view.phase === 'ready' ? view.problem : null;
      return <Stack gap="s16">
        {view.phase === 'ready' && view.disconnected ? <Notice kind="success" captureId="health-disconnected" announce
          text={view.leftover ? 'Apple Health is disconnected. Form deleted the copy in your account.' : 'Apple Health is disconnected. Form deleted what it had read.'} /> : null}
        {view.phase === 'ready' && view.leftover ? <Leftover connection={connection} /> : null}
        {problem
          ? <Notice kind={problem === 'connect_unconfirmed' ? 'warning' : 'error'} captureId="health-connect-problem" announce text={PROBLEMS[problem]} /> : null}
        <Txt>{`Form can read your ${READ_LIST} from the last ${DAYS_BACK} days, and new entries whenever you open Form, until you disconnect.`}</Txt>
        <Txt tone="secondary">You choose what to share on Apple’s next screen. Form only reads. It never changes Apple Health.</Txt>
        <PrimaryAction label={view.phase === 'connecting' ? 'Connecting' : problem ? 'Try again' : 'Connect Apple Health'}
          captureId="health-connect" loading={view.phase === 'connecting'} disabled={view.phase === 'connecting'} onPress={() => { void connection.connect(); }} />
        <Footnote text="By connecting, you agree that Form saves a copy in your account, with the name of the app and the model of the device that recorded each entry. It doesn’t change your plan and Coach doesn’t see it. Disconnect at any time to delete it." />
      </Stack>;
    }
    case 'connected': return <Connected view={view} connection={connection} onDisconnect={onDisconnect} />;
  }
}

export function HealthScreen({ connection, onBack }: { connection: HealthConnection; onBack: () => void }) {
  const view = useSyncExternalStore(connection.subscribe, connection.getSnapshot, connection.getSnapshot);
  const [confirming, setConfirming] = useState(false);
  useSpokenProgress(view);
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
