import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '../../src/api/transport';
import type { SettingsSlotContext } from '../../src/features/contract';
import { createHealthConnection, HEALTH_TYPES, type HealthAvailability } from '../../src/health/connection';
import { assertHealthReadingSettled, clearHealthReading } from '../../src/health/cleanup';
import type { HealthDeviceRecord } from '../../src/health/device';
import { HealthScreen } from '../../src/health/HealthScreen';
import { FormHealthQuerySource } from '../../src/native/healthKit.query';
import type { FormHealthQueryNative } from '../../src/native/healthKit.types';
import { SettingsScreen } from '../../src/settings/SettingsScreen';
import App from '../../App';
import { createFakeHealthPhone, SYNTHETIC_HEALTH, type PhoneRecord } from './support/fakeHealthPhone';

const mockRuntime = jest.fn((_props: object) => null);
jest.mock('../../src/FormRuntime', () => ({ FormRuntime: (props: object) => mockRuntime(props) }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: 'GestureHandlerRootView' }));
jest.mock('../../src/fonts', () => ({ useFormFonts: () => true }));

type Row = { id: string; provider: string; generation: number; connected: boolean; types: string[]; lastImportAt: string | null };
type Fault = 'off' | 'offline' | 'lost' | 'refused' | null;
/** Follows services/api/src/wearables: replayed keys, committed positions and deletion on disconnect. */
function fakeServer() {
  const state = { connections: [] as Row[], cursors: new Map<string, string | null>(), measures: new Map<string, { metric: string; value: number }>(),
    receipts: new Map<string, unknown>(), calls: [] as { method: string; path: string; key?: string }[], fault: (_call: { method: string; path: string }): Fault => null };
  const find = (id: string, generation?: number) => {
    const row = state.connections.find(item => item.id === id);
    if (!row) throw new ApiError(404, 'health_connection_missing', 'missing');
    if (generation !== undefined && row.generation !== generation) throw new ApiError(409, 'health_connection_changed', 'changed');
    return row;
  };
  function handle(method: string, url: URL, body: any): unknown {
    if (method === 'GET' && url.pathname === '/v1/health/connections') return { items: state.connections };
    if (method === 'GET' && url.pathname === '/v1/health/summary') return { items: [...state.measures.values()].map(({ metric }) => ({ selected: { metric, provider: 'healthkit' } })) };
    if (method === 'GET') {
      const q = url.searchParams; find(q.get('connectionId')!, Number(q.get('generation')));
      const stream = JSON.stringify(['healthkit-v1', q.get('type'), q.get('from'), q.get('to')]);
      return { stream, cursor: state.cursors.get(stream) ?? null };
    }
    if (url.pathname === '/v1/health/connections/healthkit') {
      const row = { id: body.connectionId, provider: 'healthkit', generation: 1, connected: true, types: body.types, lastImportAt: null };
      state.connections.push(row); return row;
    }
    const row = find(body.connectionId, body.generation);
    if (url.pathname === '/v1/health/imports') {
      if ((state.cursors.get(body.stream) ?? null) !== body.fromCursor) throw new ApiError(409, 'health_cursor_conflict', 'cursor');
      for (const item of body.batch) state.measures.set(item.id, item);
      state.cursors.set(body.stream, body.nextCursor); row.lastImportAt = '2026-12-24T17:00:00.000Z';
      return { accepted: body.batch.length, duplicates: 0, cursor: body.nextCursor, pageId: body.pageId };
    }
    row.connected = false; row.generation += 1; state.measures.clear(); state.cursors.clear();
    return { disconnected: true, purged: true };
  }
  const request = async <T,>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> => {
    const url = new URL(path, 'https://form.renderer.invalid'), call = { method, path: url.pathname, ...(key ? { key } : {}) };
    state.calls.push(call);
    const fault = state.fault(call);
    if (fault === 'off') throw new ApiError(503, 'health_not_configured', 'off');
    if (fault === 'offline') throw new ApiError(0, 'network_unavailable', 'offline', method !== 'GET');
    if (fault === 'refused') throw new ApiError(400, 'health_invalid_input', 'refused');
    let result = key ? state.receipts.get(key) : undefined;
    if (result === undefined) { result = structuredClone(handle(method, url, structuredClone(body))); if (key) state.receipts.set(key, result); }
    if (fault === 'lost') throw new ApiError(0, 'network_unavailable', 'lost', method !== 'GET');
    return structuredClone(result) as T;
  };
  const writes = () => state.calls.filter(call => call.method !== 'GET');
  return { state, request, writes };
}

let nextKey = 0;
const disposals: (() => void)[] = [];
function setup(options: { records?: PhoneRecord[]; availability?: HealthAvailability } = {}) {
  const phone = createFakeHealthPhone({ records: options.records ?? SYNTHETIC_HEALTH }), server = fakeServer();
  const device = { saved: null as HealthDeviceRecord | null }, clock = { now: new Date() };
  function open() {
    const connection = createHealthConnection({
      accountId: 'synthetic-health', sessionGeneration: 'visit', isCurrentSession: () => true, api: { request: server.request },
      source: new FormHealthQuerySource({ module: phone.module as unknown as FormHealthQueryNative }, { currentState: 'active', addEventListener: () => ({ remove() {} }) }),
      store: { load: async () => structuredClone(device.saved), save: async value => { device.saved = structuredClone(value); } },
      availability: async () => options.availability ?? 'available',
      forget: (context, journalId, serial, receipt) => phone.module.forgetQueryContext(context, journalId, serial, receipt),
      newKey: () => `key-${++nextKey}`, now: () => clock.now, timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    disposals.push(() => connection.dispose());
    return connection;
  }
  const show = async () => { const connection = open(); await render(<HealthScreen connection={connection} onBack={() => {}} />); return connection; };
  return { phone, server, device, clock, show };
}
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const label = (id: string, text: string) => waitFor(() => expect(screen.getByTestId(id)).toHaveTextContent(text, { exact: false }));
const connect = async () => { await waitFor(() => screen.getByTestId('health-connect')); await press('health-connect'); };
const disconnect = async () => { await press('health-disconnect'); await press('health-disconnect-confirm'); };
afterEach(async () => { await cleanup(); for (const dispose of disposals.splice(0)) dispose(); });

test('opening the screen asks for nothing; connecting asks once, reads every type and says what it found', async () => {
  const h = setup();
  await h.show();
  await waitFor(() => screen.getByTestId('health-connect'));
  expect([h.phone.state.prompts, h.phone.state.queries, h.server.writes().length]).toEqual([0, 0, 0]);
  await connect();
  await label('health-sync', 'Sync now');
  expect(h.phone.state.prompts).toBe(1);
  expect(h.phone.state.queries).toBe(HEALTH_TYPES.length);
  expect([...h.server.state.measures.values()].map(item => item.metric).sort()).toEqual(['active_energy', 'sleep_asleep', 'steps', 'workout_duration']);
  expect(screen.getByTestId('health-type-steps')).toHaveTextContent('StepsFound');
  expect(screen.getByTestId('health-type-bodyMass')).toHaveTextContent('Body weightNothing found');
  expect(screen.getByTestId('health-access-help')).toHaveTextContent(/Apple doesn’t tell Form when access is off/);
  expect(screen.getByTestId('health-last-sync')).not.toHaveTextContent('Not yet', { exact: false });
});

test('connected with nothing found says access may be off, never that it was refused', async () => {
  const h = setup({ records: [] });
  await h.show(); await connect();
  await label('health-nothing', 'Either there’s no data yet, or access is off.');
  expect(screen.getByTestId('health-access-help')).toHaveTextContent(/Privacy & Security, Health, Form/);
  expect(screen.queryByText(/refused|denied/i)).toBeNull();
});

test('syncing again, in this visit or a later one, keeps one copy of each record', async () => {
  const h = setup();
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  await press('health-sync'); await label('health-sync', 'Sync now');
  expect(h.server.state.measures.size).toBe(4);
  await cleanup(); await h.show(); await label('health-sync', 'Sync now');
  const queries = h.phone.state.queries;
  await press('health-sync'); await waitFor(() => expect(h.phone.state.queries).toBe(queries + HEALTH_TYPES.length)); await label('health-sync', 'Sync now');
  expect(h.server.state.measures.size).toBe(4);
  expect(h.phone.state.prompts).toBe(1);
});

test('a lost upload reply is retried with the same key and leaves one record', async () => {
  const h = setup(); let lost = 0;
  h.server.state.fault = call => call.path === '/v1/health/imports' && lost++ === 0 ? 'lost' : null;
  await h.show(); await connect();
  await label('health-sync', 'Try again');
  await press('health-sync'); await label('health-sync', 'Sync now');
  const uploads = h.server.writes().filter(call => call.path === '/v1/health/imports');
  expect(uploads[1].key).toBe(uploads[0].key);
  expect(h.server.state.measures.size).toBe(4);
});

test('a read that stops partway resumes with the same type, even after reopening the app', async () => {
  const h = setup(); h.phone.state.failQuery = 'sleep';
  await h.show(); await connect(); await label('health-sync', 'Try again');
  expect(h.device.saved!.reading).toBe('sleep');
  await cleanup(); h.phone.state.failQuery = null;
  await h.show(); await label('health-sync', 'Sync now');
  await press('health-sync'); await waitFor(() => expect(screen.getByTestId('health-type-sleep')).toHaveTextContent('SleepFound'));
  expect(screen.queryByTestId('health-sync-problem')).toBeNull();
});

test('a failed permission request connects nothing', async () => {
  const h = setup(); h.phone.state.permission = 'fails';
  await h.show(); await connect();
  await label('health-connect-problem', 'Nothing was connected');
  expect(h.server.writes()).toEqual([]); expect(h.device.saved).toBeNull();
});

test('an unconfirmed connection is retried with the same key and connects once', async () => {
  const h = setup(); let lost = 0;
  h.server.state.fault = call => call.path === '/v1/health/connections/healthkit' && lost++ === 0 ? 'lost' : null;
  await h.show(); await connect();
  await label('health-connect-problem', 'It won’t connect twice');
  await press('health-connect'); await label('health-sync', 'Sync now');
  expect(h.server.state.connections).toHaveLength(1);
});

test('disconnecting deletes what was read, clears the phone and stops every later write', async () => {
  const h = setup();
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  await disconnect();
  await label('health-disconnected', 'Form deleted what it had read');
  expect(h.server.state.measures.size).toBe(0); expect(h.device.saved).toBeNull(); expect(h.phone.state.journals.size).toBe(0);
  const writes = h.server.writes().length;
  await cleanup(); await h.show(); await waitFor(() => screen.getByTestId('health-connect'));
  expect(h.server.writes()).toHaveLength(writes);
  await press('health-connect'); await label('health-sync', 'Sync now');
  expect(h.server.state.measures.size).toBe(4);
});

test('disconnecting while a type is unfinished still clears the phone', async () => {
  const h = setup(); h.phone.state.failQuery = 'steps';
  await h.show(); await connect(); await label('health-sync', 'Try again');
  await disconnect(); await label('health-disconnected', 'disconnected');
  expect(h.phone.state.journals.size).toBe(0);
});

test('an unconfirmed disconnect stays visible after reopening, never syncs and retries with the same key', async () => {
  const h = setup();
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  h.server.state.fault = call => call.path.endsWith('/disconnect') ? 'offline' : null;
  await disconnect(); await label('health-disconnect-unconfirmed', 'couldn’t confirm');
  await cleanup(); await h.show(); await label('health-disconnect-unconfirmed', 'couldn’t confirm');
  expect(screen.queryByTestId('health-sync')).toBeNull();
  h.server.state.fault = () => null;
  await press('health-disconnect-retry'); await label('health-disconnected', 'disconnected');
  const keys = h.server.writes().filter(call => call.path.endsWith('/disconnect')).map(call => call.key);
  expect(new Set(keys).size).toBe(1); expect(keys).toHaveLength(2); expect(h.device.saved).toBeNull();
});

test('a disconnect whose reply was lost is recognised as done', async () => {
  const h = setup();
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  h.server.state.fault = call => call.path.endsWith('/disconnect') ? 'lost' : null;
  await disconnect(); await label('health-disconnected', 'disconnected');
  expect(h.phone.state.journals.size).toBe(0);
});

test('a connection made on another iPhone is shown but not read here', async () => {
  const h = setup();
  h.server.state.connections.push({ id: 'other', provider: 'healthkit', generation: 1, connected: true, types: [], lastImportAt: null });
  await h.show(); await label('health-elsewhere', 'another iPhone');
  expect(screen.queryByTestId('health-sync')).toBeNull();
  await disconnect(); await label('health-disconnected', 'disconnected');
});

test('a connection past its last day says how to continue and stops syncing', async () => {
  const h = setup();
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  await cleanup(); h.clock.now = new Date(Date.now() + 32 * 86400000);
  await h.show(); await label('health-ended', 'disconnect, then connect again');
  expect(screen.queryByTestId('health-sync')).toBeNull();
});

test('phone, build, server-off and offline states are told apart, and none asks for permission', async () => {
  for (const [availability, fault, id] of [['phone', null, 'health-unavailable'], ['build', null, 'health-unavailable'],
    ['available', 'off', 'health-server-off'], ['available', 'offline', 'health-load-failed']] as const) {
    const h = setup({ availability }); h.server.state.fault = () => fault;
    await h.show(); await waitFor(() => screen.getByTestId(id));
    expect(screen.queryByTestId('health-connect')).toBeNull(); expect(h.phone.state.prompts).toBe(0);
    if (availability !== 'available') expect(screen.getByTestId(id)).toHaveTextContent(availability === 'phone' ? /on this device/ : /This version of Form/);
    await cleanup();
  }
});

test('the build switch is off by default, and Settings shows Apple Health only when it is mounted', async () => {
  const before = process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH;
  try {
    for (const [value, mounted] of [[undefined, false], ['0', false], ['1', true]] as const) {
      if (value === undefined) delete process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH; else process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH = value;
      mockRuntime.mockClear(); await render(<App />);
      expect('renderHealth' in mockRuntime.mock.calls.at(-1)![0]).toBe(mounted);
      await cleanup();
    }
  } finally { if (before === undefined) delete process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH; else process.env.EXPO_PUBLIC_FORM_APPLE_HEALTH = before; }
  const openHealth = jest.fn(), ctx = {
    account: { accountId: 'synthetic', appAccountToken: 'synthetic-token',
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
      profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
        coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false } },
    appMode: 'basic', settings: null, capabilities: null, entitlements: null, resources: { api: { baseURL: 'https://form.renderer.invalid' } },
  } as unknown as SettingsSlotContext;
  await render(<SettingsScreen {...ctx} />);
  expect(screen.queryByTestId('a-row-health')).toBeNull();
  await cleanup(); await render(<SettingsScreen {...ctx} openHealth={openHealth} />);
  await press('a-row-health'); expect(openHealth).toHaveBeenCalledTimes(1);
});

test('deleting the account clears the phone’s own reading position, and can be repeated after a failure', async () => {
  const h = setup(), store = { load: async () => structuredClone(h.device.saved), save: async (value: HealthDeviceRecord | null) => { h.device.saved = structuredClone(value); } };
  const forget: Parameters<typeof clearHealthReading>[2] = ({ context, journalId, serial }, key) => h.phone.module.forgetQueryContext(context, journalId, serial, key);
  await clearHealthReading('synthetic-health', store, forget);
  await h.show(); await connect(); await label('health-sync', 'Sync now');
  await assertHealthReadingSettled('synthetic-health', store);
  h.phone.state.failForget = true;
  await expect(clearHealthReading('synthetic-health', store, forget)).rejects.toThrow();
  expect(h.device.saved).not.toBeNull();
  h.phone.state.failForget = false;
  // The phone forgot, but the app closed before it could note that. The same key is accepted again.
  const record = structuredClone(h.device.saved);
  await clearHealthReading('synthetic-health', store, forget); h.device.saved = record;
  await clearHealthReading('synthetic-health', store, forget);
  expect(h.device.saved).toBeNull();
});

test('an interrupted read has to finish before the account can close', async () => {
  const h = setup(), store = { load: async () => structuredClone(h.device.saved), save: async () => {} };
  h.phone.state.failQuery = 'sleep';
  await h.show(); await connect(); await waitFor(() => expect(h.device.saved?.reading).toBe('sleep'));
  await expect(assertHealthReadingSettled('synthetic-health', store)).rejects.toMatchObject({ code: 'health_reading_unfinished' });
  h.phone.state.failQuery = null;
  await label('health-sync', 'Try again'); await press('health-sync'); await waitFor(() => expect(h.device.saved?.reading).toBeNull());
  await assertHealthReadingSettled('synthetic-health', store);
});
