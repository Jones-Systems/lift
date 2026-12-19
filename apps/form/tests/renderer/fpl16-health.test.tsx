// FPL-16 Connected Health UI over HealthConnectionController with synthetic ports: the permission rationale and
// access request, sync progress and the pulse (still under Reduce Motion), freshness bands, import summaries,
// unknown-upload recovery through the importer's original page, the confirmed disconnect with its fence and receipt,
// and a changed session. All data is synthetic. Nothing here touches HealthKit, VoiceOver or a device.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import * as Haptics from 'expo-haptics';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { HealthConnectionController, type HealthConnectionPorts } from '../../src/wearables/connection';
import { HealthScreen } from '../../src/wearables/HealthScreen';
import type { ImportStatus } from '../../src/wearables/importer';
import type { HealthType } from '../../src/wearables/model';
import { FRESHNESS_WINDOW, freshnessView } from '../../src/wearables/presentation';
import type { HealthImportInput } from '../../src/wearables/upload-intent';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 11, 12);
const TYPES: HealthType[] = ['workouts', 'steps', 'sleep'];
const CONNECTION = { connectionId: 'connection-a', generation: 1 };

type Deferred<T> = { promise: Promise<T>; resolve(value: T): void; reject(error: unknown): void };
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

type Call = { kind: string; args: unknown[] };

function fixture(change: (ports: HealthConnectionPorts) => void = () => undefined) {
  const calls: Call[] = [];
  const log = (kind: string, ...args: unknown[]) => { calls.push({ kind, args }); };
  const env = { current: true, clock: NOW, keys: 0 };
  const results = new Map<HealthType, ImportStatus | Promise<ImportStatus>>();
  const importer = {
    refresh: async (input: HealthImportInput): Promise<ImportStatus> => { log('refresh', input); return results.get(input.type) ?? { status: 'complete', pages: 2 }; },
    retryUnknown: async (input?: HealthImportInput): Promise<ImportStatus> => { log('retry', input); return { status: 'complete', pages: 1 }; },
    disconnect: async (connection: typeof CONNECTION, key: string): Promise<unknown> => {
      log('disconnect', connection, key); return { disconnected: true, purged: true, remoteRevocation: 'not_applicable' };
    },
  };
  const native = {
    availability: async (): Promise<'available' | 'unavailable_device' | 'restricted'> => 'available',
    requestRead: async (types: HealthType[]): Promise<'prompted' | 'unnecessary'> => { log('requestRead', types); return 'prompted'; },
    cancelAll: async () => { log('cancelAll'); },
  };
  const ports: HealthConnectionPorts = {
    native, types: TYPES, connection: { ...CONNECTION }, importer,
    importInput: type => ({ ...CONNECTION, type, from: '2026-11-11', to: '2026-12-11', cursor: null }),
    newKey: () => `disconnect-key-${++env.keys}`, now: () => env.clock, isCurrentSession: () => env.current,
  };
  change(ports);
  const controller = new HealthConnectionController(ports);
  return { calls, env, results, importer, native, ports, controller, count: (kind: string) => calls.filter(call => call.kind === kind).length };
}
type Fixture = ReturnType<typeof fixture>;

function tree(f: Fixture, reduceMotion = true) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <HealthScreen controller={f.controller} onBack={() => undefined} types={TYPES} now={() => f.env.clock} formatTime={() => 'Dec 11, 12:00'} />
    </MotionProvider>
  );
}

async function show(f: Fixture, reduceMotion = true) {
  const view = await render(tree(f, reduceMotion));
  await act(async () => { await f.controller.load(); });
  return view;
}

// The pulse is decorative and hidden from assistive tech, so queries must opt in to hidden elements.
const HIDDEN = { includeHiddenElements: true };
const notified = () => jest.mocked(Haptics.notificationAsync).mock.calls.map(call => call[0]);

beforeEach(() => {
  jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
});
afterEach(async () => { await cleanup(); });

describe('permission rationale and access', () => {
  test('explains each type and the privacy limits, asks iOS once per tap, and never claims what was granted', async () => {
    const f = fixture(ports => { ports.connection = null; ports.importer = null; });
    await show(f);
    expect(screen.getByTestId('health-type-sleep')).toHaveProp('accessibilityLabel', expect.stringContaining('Time asleep each night'));
    expect(screen.getByTestId('health-privacy-read-only')).toHaveTextContent('Form only reads. It never writes to Apple Health.');
    expect(screen.getByTestId('health-privacy-silent')).toHaveTextContent(/doesn’t tell apps which types you allowed/);
    expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Not synced yet');
    expect(screen.getByTestId('health-sync-now')).toBeDisabled();
    expect(screen.getByTestId('health-sync-now-reason')).toHaveTextContent('Form hasn’t set up an Apple Health connection for this account yet.');
    expect(screen.queryByTestId('health-disconnect')).toBeNull();

    await fireEvent.press(screen.getByText('Allow Apple Health access'));
    await waitFor(() => expect(screen.getByTestId('health-access-note')).toBeTruthy());
    expect(f.calls.filter(call => call.kind === 'requestRead').map(call => call.args[0])).toEqual([TYPES]);
    expect(screen.getByText('Review Apple Health access')).toBeTruthy();
    expect(screen.queryByText(/granted/i)).toBeNull();
  });

  test('a device without Apple Health keeps the request visible, disabled, with the reason', async () => {
    const f = fixture(ports => { ports.native = { ...ports.native, availability: async () => 'unavailable_device' }; });
    await show(f);
    expect(screen.getByTestId('health-status-title')).toHaveTextContent('Apple Health unavailable');
    expect(screen.getByTestId('health-request-access')).toBeDisabled();
    expect(screen.getByTestId('health-request-access-reason')).toHaveTextContent('Apple Health isn’t available on this device.');
    await fireEvent.press(screen.getByTestId('health-request-access'));
    expect(f.count('requestRead')).toBe(0);
  });
});

describe('freshness', () => {
  test('bands follow the 6-hour and 36-hour windows', () => {
    expect(freshnessView(null, NOW).level).toBe('never');
    expect(freshnessView(NOW - 2 * HOUR, NOW)).toMatchObject({ level: 'fresh', label: 'Up to date', detail: 'Last synced 2 h ago.' });
    expect(freshnessView(NOW - FRESHNESS_WINDOW.freshMs - HOUR, NOW)).toMatchObject({ level: 'aging', tone: 'info' });
    expect(freshnessView(NOW - FRESHNESS_WINDOW.staleMs, NOW).level).toBe('aging');
    expect(freshnessView(NOW - FRESHNESS_WINDOW.staleMs - 1, NOW)).toMatchObject({ level: 'stale', tone: 'warning' });
    expect(freshnessView(NOW + HOUR, NOW).detail).toBe('Last synced just now.');
  });

  test('stale data is labelled in words and on the band track, and ages while the screen stays open', async () => {
    jest.useFakeTimers({ now: NOW });
    try {
      const f = fixture(ports => { ports.lastSyncedAt = NOW - 5 * HOUR - 59 * 60 * 1000; });
      await show(f);
      expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Up to date');
      expect(screen.getByTestId('health-band-fresh-on')).toBeTruthy();
      f.env.clock = NOW + 31 * HOUR;
      await act(async () => { jest.advanceTimersByTime(60 * 1000); });
      expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Data may be out of date');
      expect(screen.getByTestId('health-band-stale-on')).toBeTruthy();
      expect(screen.getByTestId('health-freshness-track')).toHaveProp('accessibilityLabel', 'Data freshness: Data may be out of date');
    } finally { jest.useRealTimers(); }
  });
});

describe('sync', () => {
  test('shows progress and the pulse while syncing, then an import summary and an up-to-date freshness', async () => {
    const f = fixture();
    const steps = deferred<ImportStatus>();
    f.results.set('steps', steps.promise);
    f.results.set('sleep', { status: 'unknown_no_accessible_data', pages: 0 });
    await show(f, false);
    await fireEvent.press(screen.getByTestId('health-sync-now'));
    await waitFor(() => expect(screen.getByTestId('health-freshness-detail')).toHaveTextContent('Reading Steps…'));
    expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Syncing Apple Health');
    expect(screen.getByTestId('health-sync-progress')).toHaveProp('accessibilityLabel', 'Synced 1 of 3 types');
    expect(screen.getByTestId('health-pulse-halo', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('health-disconnect')).toBeDisabled();
    expect(screen.getByTestId('health-disconnect-reason')).toHaveTextContent('A sync is already running.');

    await act(async () => { steps.resolve({ status: 'complete', pages: 3 }); });
    await waitFor(() => expect(screen.getByTestId('health-summary-title')).toHaveTextContent('2 of 3 types imported'));
    expect(screen.getByTestId('health-summary-sleep-status')).toHaveTextContent('Nothing readable');
    expect(screen.getByTestId('health-summary-workouts-status')).toHaveTextContent('Imported');
    expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Up to date');
    expect(screen.queryByTestId('health-pulse-halo', HIDDEN)).toBeNull();
    expect(notified()).toEqual([Haptics.NotificationFeedbackType.Success]);
  });

  test('Reduce Motion keeps the sync indicator still', async () => {
    const f = fixture();
    f.results.set('workouts', deferred<ImportStatus>().promise);
    await show(f, true);
    await fireEvent.press(screen.getByTestId('health-sync-now'));
    await waitFor(() => expect(screen.getByTestId('health-pulse', HIDDEN)).toBeTruthy());
    expect(screen.queryByTestId('health-pulse-halo', HIDDEN)).toBeNull();
  });

  test('an unconfirmed upload stops the sync; Check again retries that same page and nothing else', async () => {
    const f = fixture();
    f.results.set('steps', { status: 'unknown', pages: 1 });
    await show(f);
    await fireEvent.press(screen.getByTestId('health-sync-now'));
    await waitFor(() => expect(screen.getByTestId('health-status-title')).toHaveTextContent('Upload not confirmed'));
    expect(screen.getByTestId('health-status-reference')).toHaveTextContent(/health_import_unknown/);
    expect(screen.getByTestId('health-status')).toHaveTextContent(/nothing is duplicated/);
    expect(screen.getByTestId('health-sync-now')).toBeDisabled();
    expect(screen.getByTestId('health-sync-now-reason')).toHaveTextContent('Check the last step first.');
    expect(f.calls.filter(call => call.kind === 'refresh').map(call => (call.args[0] as HealthImportInput).type)).toEqual(['workouts', 'steps']);
    expect(notified()).toEqual([Haptics.NotificationFeedbackType.Warning]);

    await fireEvent.press(screen.getByTestId('health-check-again'));
    await waitFor(() => expect(screen.queryByTestId('health-status')).toBeNull());
    const retried = f.calls.filter(call => call.kind === 'retry');
    expect(retried).toHaveLength(1);
    expect(retried[0].args[0]).toEqual(f.calls.filter(call => call.kind === 'refresh')[1].args[0]);
    expect(f.count('refresh')).toBe(2);
    expect(screen.getByTestId('health-summary-steps-status')).toHaveTextContent('Imported');
    expect(screen.getByTestId('health-freshness-label')).toHaveTextContent('Up to date');
  });

  test('leaving mid-sync fences the rest: no later type is requested and nothing more is published', async () => {
    const f = fixture();
    const workouts = deferred<ImportStatus>();
    f.results.set('workouts', workouts.promise);
    await f.controller.load();
    const listener = jest.fn();
    f.controller.subscribe(listener);
    const sync = f.controller.sync();
    expect(f.controller.getState().phase).toBe('syncing');
    listener.mockClear();
    f.controller.dispose();
    workouts.resolve({ status: 'complete', pages: 1 });
    await sync;
    expect(f.count('refresh')).toBe(1);
    expect(listener).not.toHaveBeenCalled();
    expect(f.count('cancelAll')).toBe(0);
    expect(f.count('disconnect')).toBe(0);
  });
});

describe('disconnect', () => {
  test('asks first, explains the fence and purge, and shows a receipt that claims purge only when Form confirms it', async () => {
    const f = fixture(ports => { ports.lastSyncedAt = NOW - HOUR; });
    await show(f);
    await fireEvent.press(screen.getByTestId('health-disconnect'));
    expect(screen.getByTestId('health-disconnect-step-stop')).toHaveTextContent(/Imports stop on this iPhone first/);
    expect(screen.getByTestId('health-disconnect-step-purge')).toHaveTextContent(/removes the Apple Health data/);
    await fireEvent.press(screen.getByTestId('health-disconnect-keep'));
    expect(screen.queryByTestId('health-disconnect-sheet')).toBeNull();
    expect(f.count('disconnect')).toBe(0);

    await fireEvent.press(screen.getByTestId('health-disconnect'));
    await fireEvent.press(screen.getByTestId('health-disconnect-confirm'));
    await waitFor(() => expect(screen.getByTestId('health-disconnect-receipt')).toHaveTextContent(/removed the Apple Health data imported/));
    expect(screen.getByTestId('health-disconnect-receipt-at')).toHaveTextContent('Confirmed Dec 11, 12:00');
    expect(f.calls.filter(call => call.kind === 'disconnect').map(call => call.args)).toEqual([[CONNECTION, 'disconnect-key-1']]);
    expect(screen.queryByTestId('health-sync')).toBeNull();
    expect(screen.queryByTestId('health-disconnect')).toBeNull();
    expect(screen.queryByTestId('health-request-access')).toBeNull();
    expect(notified()).toEqual([Haptics.NotificationFeedbackType.Success]);
  });

  test('an unconfirmed disconnect keeps imports stopped and Check again reuses the original key', async () => {
    const f = fixture();
    let attempts = 0;
    f.importer.disconnect = async (connection, key) => {
      f.calls.push({ kind: 'disconnect', args: [connection, key] });
      attempts += 1;
      if (attempts === 1) throw new Error('health_disconnect_failed');
      return { disconnected: true };
    };
    await show(f);
    await fireEvent.press(screen.getByTestId('health-disconnect'));
    await fireEvent.press(screen.getByTestId('health-disconnect-confirm'));
    await waitFor(() => expect(screen.getByTestId('health-status-title')).toHaveTextContent('Disconnect not confirmed'));
    expect(screen.getByTestId('health-status')).toHaveTextContent(/Imports are already stopped on this iPhone/);
    expect(screen.getByTestId('health-sync-now')).toBeDisabled();
    expect(screen.queryByTestId('health-disconnect')).toBeNull();

    await fireEvent.press(screen.getByTestId('health-check-again'));
    await waitFor(() => expect(screen.getByTestId('health-disconnect-receipt')).toBeTruthy());
    expect(f.calls.filter(call => call.kind === 'disconnect').map(call => call.args[1])).toEqual(['disconnect-key-1', 'disconnect-key-1']);
    expect(screen.getByTestId('health-disconnect-receipt')).toHaveTextContent(/Imports stopped on this iPhone and Form closed the connection\./);
    expect(screen.getByTestId('health-disconnect-receipt')).not.toHaveTextContent(/removed/);
  });

  test('without an importer, native requests are cancelled before the bound API disconnect', async () => {
    const f = fixture(ports => {
      ports.importer = null;
      ports.disconnectApi = async (connection, key) => { f.calls.push({ kind: 'api-disconnect', args: [connection, key] }); return { disconnected: true, purged: true }; };
    });
    await show(f);
    expect(screen.getByTestId('health-sync-now-reason')).toHaveTextContent('Syncing isn’t available in this build yet.');
    await fireEvent.press(screen.getByTestId('health-disconnect'));
    await fireEvent.press(screen.getByTestId('health-disconnect-confirm'));
    await waitFor(() => expect(screen.getByTestId('health-disconnect-receipt')).toBeTruthy());
    expect(f.calls.map(call => call.kind)).toEqual(['cancelAll', 'api-disconnect']);
  });
});

test('a changed account session closes the screen state and blocks every action', async () => {
  const f = fixture();
  const view = await show(f);
  f.env.current = false;
  await view.rerender(tree(f));
  expect(screen.getByTestId('health-status-title')).toHaveTextContent('Connected Health closed');
  expect(screen.queryByTestId('health-sync')).toBeNull();
  expect(screen.getByTestId('health-request-access')).toBeDisabled();
  expect(screen.getByTestId('health-request-access-reason')).toHaveTextContent('Open Connected Health again.');
  await act(async () => { await f.controller.sync(); await f.controller.disconnect(); await f.controller.requestAccess(); });
  expect(f.calls).toEqual([]);
});
