import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { ApiError } from '../../src/api/transport';
import type { SettingsSlotContext } from '../../src/features/contract';
import { createHealthConnection, HEALTH_CONSENT_VERSION, HEALTH_TYPES, type HealthAvailability } from '../../src/health/connection';
import { clearHealthReading } from '../../src/health/cleanup';
import { healthDeviceStore, inOrder, stoppedConnections, type HealthDeviceRecord } from '../../src/health/device';
import { HealthScreen } from '../../src/health/HealthScreen';
import { addDays, dayStart, firstWindow, localDay, nextWindow } from '../../src/health/windows';
import { FormHealthQuerySource } from '../../src/native/healthKit.query';
import type { FormHealthQueryNative } from '../../src/native/healthKit.types';
import { SettingsScreen } from '../../src/settings/SettingsScreen';
import App from '../../App';
import { createFakeHealthPhone, SYNTHETIC_HEALTH, type PhoneRecord } from './support/fakeHealthPhone';

const mockRuntime = jest.fn((_props: object) => null);
jest.mock('../../src/FormRuntime', () => ({ FormRuntime: (props: object) => mockRuntime(props) }));
jest.mock('react-native-gesture-handler', () => ({ GestureHandlerRootView: 'GestureHandlerRootView' }));
jest.mock('../../src/fonts', () => ({ useFormFonts: () => true }));

type Row = { id: string; provider: string; generation: number; connected: boolean; types: string[]; consentVersion: string; lastImportAt: string | null };
type Fault = 'off' | 'offline' | 'lost' | 'refused' | null;
/** Follows services/api/src/wearables: replayed keys, committed positions and deletion on disconnect. */
function fakeServer(clock: { server: () => Date }) {
  const state = { connections: [] as Row[], cursors: new Map<string, string | null>(), measures: new Map<string, { metric: string; value: number; day: string }>(), stored: 0,
    receipts: new Map<string, unknown>(), clock: true, badTime: null as string | null, calls: [] as { method: string; path: string; key?: string }[], fault: (_call: { method: string; path: string }): Fault => null };
  const find = (id: string, generation?: number) => {
    const row = state.connections.find(item => item.id === id);
    if (!row) throw new ApiError(404, 'health_connection_missing', 'missing');
    if (generation !== undefined && row.generation !== generation) throw new ApiError(409, 'health_connection_changed', 'changed');
    return row;
  };
  function handle(method: string, url: URL, body: any): unknown {
    if (method === 'GET' && url.pathname === '/v1/health/connections') return { items: state.connections, ...(state.clock ? { now: state.badTime ?? clock.server().toISOString() } : {}) };
    if (method === 'GET' && url.pathname === '/v1/health/summary') return { items: [...state.measures.values()]
      .filter(({ day }) => day >= url.searchParams.get('from')! && day <= url.searchParams.get('to')!).map(({ metric }) => ({ selected: { metric, provider: 'healthkit' } })) };
    if (method === 'GET') {
      const q = url.searchParams; find(q.get('connectionId')!, Number(q.get('generation')));
      const stream = JSON.stringify(['healthkit-v1', q.get('type'), q.get('from'), q.get('to')]);
      return { stream, cursor: state.cursors.get(stream) ?? null };
    }
    if (url.pathname === '/v1/health/connections/healthkit') {
      if (state.connections.some(item => item.connected && item.id !== body.connectionId)) throw new ApiError(409, 'health_connection_exists', 'exists');
      const row = { id: body.connectionId, provider: 'healthkit', generation: 1, connected: true, types: body.types, consentVersion: body.consentVersion, lastImportAt: null };
      state.connections.push(row); return row;
    }
    const row = find(body.connectionId, body.generation);
    if (url.pathname.endsWith('/consent')) { row.consentVersion = body.consentVersion; return { ...row }; }
    if (url.pathname === '/v1/health/imports') {
      if (JSON.stringify(body).length > 64 * 1024) throw new ApiError(413, 'body_too_large', 'large');
      if (body.batch.some((item: any) => item.source.name.length > 256)) throw new ApiError(400, 'health_invalid_input', 'name');
      if ((state.cursors.get(body.stream) ?? null) !== body.fromCursor) throw new ApiError(409, 'health_cursor_conflict', 'cursor');
      for (const item of body.batch) { state.stored += 1; state.measures.set(item.id, item); }
      for (const item of body.tombstones) state.measures.delete(item.id);
      state.cursors.set(body.stream, body.nextCursor); row.lastImportAt = clock.server().toISOString();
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
function setup(options: { records?: PhoneRecord[]; availability?: HealthAvailability; zone?: string } = {}) {
  const clock = { now: new Date(), ahead: 0, zone: options.zone ?? ZONE, server: () => new Date(clock.now.getTime() - clock.ahead) };
  const phone = createFakeHealthPhone({ records: options.records ?? SYNTHETIC_HEALTH }), server = fakeServer(clock);
  const device = { saved: null as HealthDeviceRecord | null, unreadable: false, failSave: false, beforeSave: null as Promise<void> | null };
  function open(visit = { current: () => true, request: server.request }) {
    const connection = createHealthConnection({
      accountId: 'synthetic-health', sessionGeneration: 'visit', isCurrentSession: visit.current, api: { request: visit.request },
      source: new FormHealthQuerySource({ module: phone.module as unknown as FormHealthQueryNative }, { currentState: 'active', addEventListener: () => ({ remove() {} }) }),
      store: inOrder('synthetic-health', {
        load: async () => { if (device.unreadable) throw Object.assign(new Error('x'), { code: 'health_record_unreadable' }); return structuredClone(device.saved); },
        save: async value => {
          const wait = device.beforeSave; device.beforeSave = null; await wait;
          if (device.failSave) throw new Error('synthetic_disk_full');
          device.saved = structuredClone(value); device.unreadable = false;
        },
      }),
      availability: async () => options.availability ?? 'available',
      erase: phone.module.eraseQueryPosition, waiting: phone.module.waitingQuery, eraseAccount: receipt => phone.module.eraseAccountPositions('synthetic-health', receipt), withhold: () => phone.module.withholdAccountPages('synthetic-health'),
      newKey: () => `key-${++nextKey}`, now: () => clock.now, timeZone: () => clock.zone,
    });
    disposals.push(() => connection.dispose());
    return connection;
  }
  const show = async () => { const connection = open(); await render(<HealthScreen connection={connection} onBack={() => {}} />); return connection; };
  return { phone, server, device, clock, show, open };
}
const ZONE = 'America/New_York';
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const label = (id: string, text: string) => waitFor(() => expect(screen.getByTestId(id)).toHaveTextContent(text, { exact: false }));
const connect = async () => { await waitFor(() => screen.getByTestId('health-connect')); await press('health-connect'); };
const disconnect = async () => { await press('health-disconnect'); await press('health-disconnect-confirm'); };
afterEach(async () => { stoppedConnections.clear(); await cleanup(); for (const dispose of disposals.splice(0)) dispose(); });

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
  expect(h.device.saved!.todo![0]).toBe('sleep');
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
  expect(new Set(keys).size).toBe(1); expect(keys).toHaveLength(3); expect(h.device.saved).toBeNull();
});

test('a disconnect nobody answered is still sent later, even when somebody else signed in meanwhile', async () => {
  const h = setup(); await connected(h);
  let signedIn = 'first', giveUp = () => {}, asked = () => {};
  const lost = new Promise<void>(done => { giveUp = done; }), sent = new Promise<void>(done => { asked = done; });
  // As in Form, a request goes out for whoever is signed in when it is made.
  const request: typeof h.server.request = async (path, method, body, key) => {
    if (signedIn === 'second') return { items: [], now: h.clock.now.toISOString() } as never;
    if (path.endsWith('/disconnect')) { asked(); await lost; throw new ApiError(409, 'session_changed', 'changed', true); }
    return h.server.request(path, method, body, key);
  };
  const connection = h.open({ current: () => signedIn === 'first', request }); await connection.load();
  const disconnecting = connection.disconnect(); await sent;
  signedIn = 'second'; connection.dispose(); giveUp(); await disconnecting;
  // The first person comes back after Form was closed.
  stoppedConnections.clear(); signedIn = 'first'; await h.open().load();
  expect(h.server.state.connections[0]!.connected).toBe(false); expect(h.server.state.measures.size).toBe(0);
  expect(h.device.saved).toBeNull();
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
  h.server.state.connections.push({ id: 'other', provider: 'healthkit', generation: 1, connected: true, types: [], consentVersion: 'any', lastImportAt: null });
  await h.show(); await label('health-elsewhere', 'another iPhone');
  expect(screen.queryByTestId('health-sync')).toBeNull();
  await disconnect(); await label('health-disconnected', 'disconnected');
});

/** Opens Form at a local hour, as many days on as asked, and lets it sync by itself. */
async function openForm(h: ReturnType<typeof setup>, day: string) {
  h.clock.now = new Date(Date.parse(dayStart(day, h.clock.zone)) + 9 * 3600000 + h.clock.ahead);
  const connection = h.open();
  await connection.keepUp();
  return connection;
}
const daysFrom = (first: string, count: number) => Array.from({ length: count }, (_, index) => addDays(first, index));
const steps = (day: string, value = 1000): PhoneRecord => ({ type: 'steps', metric: 'steps', unit: 'count', aggregation: 'sum', value, day });
const sleep = (day: string): PhoneRecord => ({ type: 'sleep', metric: 'sleep_asleep', unit: 's', aggregation: 'interval_union', value: 25200, day });
const heldDays = (h: ReturnType<typeof setup>, metric = 'steps') => [...h.server.state.measures.values()].filter(item => item.metric === metric).map(item => item.day).sort();
const journal = (h: ReturnType<typeof setup>) => [...h.phone.state.journals.values()][0];
/** Connected on 1 February 2026 with two weeks of history, so months of use cross both a clock change and a leap-free February. */
async function connected(h: ReturnType<typeof setup>, today = '2026-02-01') {
  h.clock.now = new Date(Date.parse(dayStart(today, h.clock.zone)) + 9 * 3600000 + h.clock.ahead);
  h.phone.state.records = daysFrom(addDays(today, -14), 15).flatMap(day => [steps(day), sleep(day)]);
  const connection = h.open(); await connection.load(); await connection.connect();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', problem: null, readsUntil: null, ended: false });
}

test('used every few days for five months, it keeps every day once without asking, disconnecting or growing on the phone', async () => {
  const h = setup(); await connected(h);
  for (const [index, day] of daysFrom('2026-02-02', 150).entries()) {
    h.phone.state.records.push(steps(day), sleep(day));
    if (index % 3 !== 2) continue;
    const connection = await openForm(h, day);
    expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', problem: null });
    expect(journal(h).streams.size).toBeLessThanOrEqual(14);
    connection.dispose();
  }
  const all = daysFrom('2026-01-18', 165);
  expect(heldDays(h)).toEqual(all); expect(heldDays(h, 'sleep_asleep')).toEqual(all);
  expect(h.server.state.stored).toBe(330);
  expect(h.server.state.connections).toHaveLength(1);
  expect(h.phone.state.prompts).toBe(1);
  expect(h.server.writes().some(call => call.path.endsWith('/disconnect'))).toBe(false);
});

test('after four months away, one opening reads every missed day once', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 120).map(day => steps(day)));
  expect((await openForm(h, '2026-06-01')).getSnapshot()).toMatchObject({ phase: 'connected', problem: null });
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 135));
  expect(journal(h).streams.size).toBe(14);
});

test('a catch-up cut off again and again, with replies lost, still ends with each day once', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 120).flatMap(day => [steps(day), sleep(day)]));
  let uploads = 0, stops = 0;
  h.server.state.fault = call => call.path !== '/v1/health/imports' ? null : ++uploads % 9 === 0 ? 'lost' : uploads % 13 === 0 ? 'offline' : null;
  for (let visit = 0; visit < 40; visit += 1) {
    const connection = await openForm(h, addDays('2026-06-01', visit)), view = connection.getSnapshot();
    connection.dispose();
    if (view.phase === 'connected' && !view.problem) break;
    stops += 1;
  }
  expect(stops).toBeGreaterThan(3);
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 135)); expect(heldDays(h, 'sleep_asleep')).toEqual(daysFrom('2026-01-18', 135));
  expect(h.server.state.measures.size).toBe(270);
});

test('a sync cut short just before a window ends does not lose that window’s last hours, even months later', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 13).map(day => steps(day)), steps('2026-02-15', 100));
  await openForm(h, '2026-02-10');
  h.phone.state.failQuery = 'bodyMass';
  expect((await openForm(h, '2026-02-15')).getSnapshot()).toMatchObject({ problem: 'sync' });
  h.phone.state.failQuery = null;
  h.phone.state.records = [...h.phone.state.records.filter(item => item.day !== '2026-02-15'), steps('2026-02-15', 9000), ...daysFrom('2026-02-16', 106).map(day => steps(day))];
  expect((await openForm(h, '2026-06-01')).getSnapshot()).toMatchObject({ problem: null });
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 135));
  expect([...h.server.state.measures.values()].find(item => item.day === '2026-02-15')?.value).toBe(9000);
});

test('late changes and removals from the last two weeks still arrive; older days keep the copy already made', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 16).map(day => steps(day)));
  await openForm(h, '2026-02-17');
  const edit = (day: string, value: number) => { h.phone.state.records = h.phone.state.records.map(item => item.type === 'steps' && item.day === day ? steps(day, value) : item); };
  edit('2026-02-10', 5555); edit('2026-01-20', 7777);
  h.phone.state.records = h.phone.state.records.filter(item => !(item.type === 'steps' && item.day === '2026-02-11'));
  await openForm(h, '2026-02-18');
  const value = (day: string) => [...h.server.state.measures.values()].find(item => item.metric === 'steps' && item.day === day)?.value;
  expect([value('2026-02-10'), value('2026-02-11'), value('2026-01-20')]).toEqual([5555, undefined, 1000]);
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 31).filter(day => day !== '2026-02-11'));
});

test('a phone clock set years ahead never skips days', async () => {
  const h = setup(); await connected(h);
  h.clock.ahead = 3 * 365 * 86400000;
  h.phone.state.records.push(...daysFrom('2026-02-02', 20).map(day => steps(day)));
  await openForm(h, '2026-02-10'); h.clock.ahead = 0; await openForm(h, '2026-02-21');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 35));
});

test('opening Form asks the server nothing without a connection, and does not sync again within six hours', async () => {
  const h = setup();
  await openForm(h, '2026-02-01'); expect(h.server.state.calls).toEqual([]);
  await connected(h);
  const writes = h.server.writes().length;
  await openForm(h, '2026-02-01'); expect(h.server.writes()).toHaveLength(writes);
  await openForm(h, '2026-02-02'); expect(h.server.writes().length).toBeGreaterThan(writes);
});

test('disconnecting after several months deletes every window everywhere, and nothing syncs afterwards', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 100).map(day => steps(day)));
  const connection = await openForm(h, '2026-05-12');
  expect(h.server.state.measures.size).toBeGreaterThan(100);
  await connection.disconnect();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'ready', problem: null, disconnected: true });
  expect([h.server.state.measures.size, h.server.state.cursors.size, h.phone.state.journals.size]).toEqual([0, 0, 0]);
  expect(h.device.saved).toBeNull();
  const calls = h.server.state.calls.length;
  await openForm(h, '2026-05-20'); expect(h.server.state.calls).toHaveLength(calls);
});

test('disconnecting partway through a catch-up still clears the phone', async () => {
  const h = setup(); await connected(h);
  for (const type of ['workouts', 'steps', 'bodyMass']) {
    h.phone.state.failQuery = type;
    expect((await openForm(h, '2026-05-12')).getSnapshot()).toMatchObject({ problem: 'sync' });
  }
  const connection = h.open(); await connection.load(); await connection.disconnect();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'ready', problem: null, disconnected: true });
  expect(h.phone.state.journals.size).toBe(0);
});

test('if this phone has lost its position, it stops rather than adding the same days twice', async () => {
  const h = setup(); await connected(h);
  h.phone.state.journals.clear();
  const stored = h.server.state.stored;
  expect((await openForm(h, '2026-03-20')).getSnapshot()).toMatchObject({ phase: 'connected', problem: 'reconnect' });
  expect(h.phone.state.journals.size).toBe(0); expect(h.server.state.stored).toBe(stored);
});

/** Exactly what the first version of the screen saved: one 31-day window, no later fields and the older agreement. */
async function olderConnection(h: ReturnType<typeof setup>) {
  await connected(h);
  const saved = h.device.saved!;
  const from = saved.reader!.from, to = dayStart('2026-02-18', ZONE), old = { from, to };
  h.device.saved = { version: 1, accountId: saved.accountId, connectionId: saved.connectionId, connectKey: saved.connectKey, generation: saved.generation,
    reader: { ...saved.reader!, ...old }, journal: { journalId: 'synthetic', serial: 1 }, disconnectKey: null };
  h.server.state.connections[0].consentVersion = 'apple-health-connect-v1';
  for (const stream of journal(h).streams.values()) stream.context = { ...stream.context, ...old };
  const streams = [...journal(h).streams.values()]; journal(h).streams.clear();
  h.server.state.cursors.clear();
  for (const stream of streams) h.server.state.cursors.set(JSON.stringify(['healthkit-v1', stream.context.type, from, to]), stream.cursor);
  h.phone.adopt(streams);
  h.phone.state.records.push(...daysFrom('2026-02-02', 78).map(day => steps(day)));
}

test('an older connection stops on the day it agreed to, keeps its data, and goes on once the person agrees', async () => {
  const h = setup(); await olderConnection(h);
  h.clock.now = new Date(Date.parse(dayStart('2026-02-10', ZONE)) + 9 * 3600000);
  await h.show(); await label('health-agree', 'Form stops reading after that day');
  await press('health-sync'); await label('health-sync', 'Sync now');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 31));
  await cleanup();
  const calls = h.server.writes().length;
  await openForm(h, '2026-04-20');
  await h.show(); await label('health-agree', 'reading everything since then, and new entries');
  expect(screen.queryByTestId('health-sync')).toBeNull(); expect(h.server.writes()).toHaveLength(calls);
  h.server.state.fault = call => call.path.endsWith('/consent') ? 'offline' : null;
  await press('health-keep-reading'); await label('health-sync-problem', 'couldn’t save that');
  expect(h.server.state.connections[0].consentVersion).toBe('apple-health-connect-v1');
  h.server.state.fault = () => null;
  await press('health-keep-reading'); await label('health-automatic', 'also syncs when');
  await label('health-sync', 'Sync now');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 93));
  expect(h.server.state.connections).toMatchObject([{ connected: true, generation: 1, consentVersion: HEALTH_CONSENT_VERSION }]);
  expect(h.server.writes().some(call => call.path.endsWith('/disconnect'))).toBe(false);
});

test('days that start at 01:00 when the clocks change at midnight do not stop syncing', async () => {
  const h = setup({ zone: 'America/Santiago' }); await connected(h, '2026-09-01');
  h.phone.state.records.push(...daysFrom('2026-09-02', 60).flatMap(day => [steps(day), sleep(day)]));
  for (const day of ['2026-09-05', '2026-09-06', '2026-09-07', '2026-10-31']) expect((await openForm(h, day)).getSnapshot()).toMatchObject({ problem: null, failed: [] });
  expect(heldDays(h)).toEqual(daysFrom('2026-08-18', 75)); expect(heldDays(h, 'sleep_asleep')).toEqual(daysFrom('2026-08-18', 75));
});

/** Stops with a workout saved on the phone and not yet confirmed by the server. */
async function withWaitingWorkout(h: ReturnType<typeof setup>) {
  h.phone.state.failQuery = 'workouts';
  await h.show(); await connect(); await label('health-sync', 'Try again');
  expect(h.phone.waitingValues()).toBe(1);
}

test('disconnecting clears a workout still waiting on the phone, even when a request fails on the way', async () => {
  for (const path of ['/checkpoint', '/disconnect']) {
    const h = setup(); await withWaitingWorkout(h);
    h.server.state.fault = call => call.path.endsWith(path) ? 'offline' : null;
    await disconnect(); await waitFor(() => expect(screen.queryByText('Disconnecting')).toBeNull());
    expect(h.phone.waitingValues()).toBe(0);
    h.server.state.fault = () => null;
    if (screen.queryByTestId('health-disconnect-retry')) await press('health-disconnect-retry');
    await label('health-disconnected', 'Form deleted what it had read');
    expect(h.device.saved).toBeNull(); expect(screen.queryByTestId('health-leftover')).toBeNull();
    await cleanup();
  }
});

test('if the phone cannot be cleared, the screen says so, keeps trying and will not connect over it', async () => {
  const h = setup(); await withWaitingWorkout(h);
  h.phone.state.failErase = true;
  await disconnect(); await label('health-leftover', 'still on this iPhone');
  expect(screen.getByTestId('health-disconnected')).toHaveTextContent(/deleted the copy in your account/); expect(screen.queryByText(/deleted what it had read/)).toBeNull();
  const saved = h.device.saved!; expect(saved.disconnectKey).not.toBeNull();
  await press('health-clear'); await label('health-leftover', 'still on this iPhone');
  await press('health-connect'); await label('health-leftover', 'still on this iPhone');
  expect(h.device.saved).toEqual(saved); expect(h.server.state.connections).toHaveLength(1);
  await cleanup(); await h.show(); await label('health-leftover', 'still on this iPhone');
  h.phone.state.failErase = false;
  await press('health-clear'); await waitFor(() => expect(screen.queryByTestId('health-leftover')).toBeNull());
  expect([h.phone.waitingValues(), h.device.saved]).toEqual([0, null]);
});

test('when another phone disconnects, opening Form clears this one, and a failure stays visible beside a newer connection', async () => {
  const h = setup(); await withWaitingWorkout(h); await cleanup();
  Object.assign(h.server.state.connections[0], { connected: false, generation: 2 });
  h.server.state.connections.push({ id: 'other', provider: 'healthkit', generation: 1, connected: true, types: [], consentVersion: 'any', lastImportAt: null });
  h.phone.state.failErase = true; h.phone.state.failQuery = null;
  h.clock.now = new Date(Date.now() + 3600000);
  const connection = h.open(); await connection.keepUp();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', here: false, leftover: true });
  // Disconnecting the other phone's connection must not lose the way back to what is left here.
  await connection.disconnect();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'ready', disconnected: true, leftover: true }); expect(h.device.saved!.reader).not.toBeNull();
  h.phone.state.failErase = false; h.clock.now = new Date(h.clock.now.getTime() + 3600000);
  await h.open().keepUp();
  expect([h.phone.waitingValues(), h.device.saved]).toEqual([0, null]);
});

test('a type Apple Health keeps failing to read holds up no other, for months, and catches up once it works', async () => {
  const h = setup(); await connected(h); h.phone.state.failScan = 'steps';
  h.phone.state.records.push(...daysFrom('2026-02-02', 78).flatMap(day => [steps(day), sleep(day)]));
  for (const day of ['2026-02-03', '2026-02-21', '2026-04-20']) expect((await openForm(h, day)).getSnapshot()).toMatchObject({ problem: null, failed: ['steps'], lost: false });
  expect(heldDays(h, 'sleep_asleep')).toEqual(daysFrom('2026-01-18', 93)); expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 15));
  await h.show(); await press('health-sync'); await label('health-types-failed', 'couldn’t read steps. Everything else is up to date');
  h.phone.state.failScan = null;
  await press('health-sync'); await waitFor(() => expect(screen.queryByTestId('health-types-failed')).toBeNull()); await label('health-sync', 'Sync now');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 93));
});

test('a phone that has lost its place says to reconnect instead of offering to try again', async () => {
  const h = setup(); await connected(h); h.phone.state.journals.clear();
  await h.show(); await press('health-sync'); await label('health-sync-problem', 'disconnect and then connect');
  expect(screen.queryByTestId('health-sync')).toBeNull();
});

test('visits too short for a whole sync still finish one between them, and an unchanged sync uploads nothing', async () => {
  const h = setup(); await connected(h); await openForm(h, '2026-02-17');
  const before = h.server.writes().length, calls = h.server.state.calls.length;
  await openForm(h, '2026-02-18');
  expect(h.server.writes()).toHaveLength(before);
  const whole = h.server.state.calls.length - calls; expect(whole).toBeLessThan(70);
  // Each visit is cut off after 20 requests, on a later day.
  let visits = 0, allowed = 0;
  h.server.state.fault = () => allowed-- > 0 ? null : 'offline';
  for (const day of daysFrom('2026-02-19', 12)) {
    allowed = 20; visits += 1;
    const view = (await openForm(h, day)).getSnapshot();
    if (view.phase === 'connected' && !view.problem) break;
  }
  expect(visits).toBeLessThan(6); expect(Date.parse(h.device.saved!.syncedAt!)).toBeGreaterThan(Date.parse('2026-02-19'));
});

test('syncs that get nowhere wait longer each time; tapping never waits', async () => {
  const h = setup(); await connected(h);
  h.server.state.fault = call => call.path.endsWith('/checkpoint') ? 'offline' : null;
  await openForm(h, '2026-02-03'); await h.open().keepUp();
  const later = async (minutes: number) => { h.clock.now = new Date(h.clock.now.getTime() + minutes * 60000); const calls = h.server.state.calls.length; await h.open().keepUp(); return h.server.state.calls.length > calls; };
  expect([await later(0.5), await later(1), await later(10), await later(6), await later(30), await later(31), await later(300), await later(61)]).toEqual([false, true, false, true, false, true, false, true]);
  const connection = h.open(), calls = h.server.state.calls.length; await connection.load(); await connection.sync();
  expect(h.server.state.calls.length).toBeGreaterThan(calls + 2);
});

test('an older agreement that ends while the screen is open is not read past its last day', async () => {
  const h = setup(); await olderConnection(h);
  h.clock.now = new Date(Date.parse(dayStart('2026-02-17', ZONE)) + 9 * 3600000);
  await h.show(); await label('health-sync', 'Sync now');
  h.clock.now = new Date(Date.parse(dayStart('2026-02-18', ZONE)) + 9 * 3600000);
  const writes = h.server.writes().length;
  await press('health-sync'); await label('health-agree', 'Form has stopped reading');
  expect(h.server.writes()).toHaveLength(writes);
});

test('a lost reply to “Keep syncing” is checked with the server before saying anything', async () => {
  const h = setup(); await olderConnection(h);
  h.clock.now = new Date(Date.parse(dayStart('2026-04-20', ZONE)) + 9 * 3600000);
  await h.show(); await label('health-agree', 'has stopped');
  let down = false;
  h.server.state.fault = call => { if (down) return 'offline'; if (!call.path.endsWith('/consent')) return null; down = true; return 'lost'; };
  await press('health-keep-reading'); await label('health-sync-problem', 'We couldn’t confirm that. If it was saved');
  h.server.state.connections[0].consentVersion = 'apple-health-connect-v1';
  h.server.state.fault = call => call.path.endsWith('/consent') ? 'lost' : null;
  await press('health-keep-reading'); await label('health-automatic', 'also syncs when'); await label('health-sync', 'Sync now');
  expect(screen.queryByTestId('health-sync-problem')).toBeNull(); expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 93));
});

test('an agreement this version doesn’t know stops reading until the person agrees again', async () => {
  const h = setup(); await connected(h);
  h.server.state.connections[0].consentVersion = 'apple-health-connect-v9';
  const queries = h.phone.state.queries, connection = await openForm(h, '2026-02-20'); await connection.sync();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', ended: true, readsUntil: null }); expect(h.phone.state.queries).toBe(queries);
  await render(<HealthScreen connection={connection} onBack={() => {}} />);
  await waitFor(() => screen.getByText(/doesn’t know the agreement/)); await cleanup();
  await connection.keepReading();
  expect(connection.getSnapshot()).toMatchObject({ ended: false, problem: null }); expect(h.phone.state.queries).toBeGreaterThan(queries);
});

test('an agreement that ends during a sync stops it before the next read or upload', async () => {
  const h = setup(); await olderConnection(h); h.clock.now = new Date('2026-02-18T04:59:00Z');
  const connection = h.open(); await connection.load(); expect(connection.getSnapshot()).toMatchObject({ ended: false });
  const queries = h.phone.state.queries, writes = h.server.writes().length;
  h.server.state.fault = call => { if (call.path.endsWith('/checkpoint')) h.clock.now = new Date('2026-02-18T05:01:00Z'); return null; };
  await connection.sync();
  expect([h.phone.state.queries, h.server.writes().length]).toEqual([queries, writes]);
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', ended: true, problem: null });
});

test('an agreement the server stops accepting during a sync ends it at once', async () => {
  const h = setup(); await connected(h); h.clock.now = new Date('2026-02-03T17:00:00Z');
  const connection = h.open(); await connection.load(); const queries = h.phone.state.queries;
  const asked = () => h.server.state.calls.filter(call => call.path.endsWith('/checkpoint')).length, before = asked();
  h.server.state.fault = call => { if (!call.path.endsWith('/checkpoint')) return null;
    h.server.state.connections[0].consentVersion = 'apple-health-connect-v9'; throw new ApiError(409, 'health_agreement_required', 'agree'); };
  await connection.sync();
  expect(h.phone.state.queries).toBe(queries); expect(asked() - before).toBe(1);
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', ended: true, problem: null });
});

test('when another phone connects first, this one shows that connection instead of making a second', async () => {
  const h = setup(), connection = h.open(); await connection.load();
  h.server.state.fault = call => { if (call.method === 'POST') h.server.state.connections.push({ id: 'other', provider: 'healthkit', generation: 1, connected: true, types: [], consentVersion: 'apple-health-connect-v3', lastImportAt: null }); return null; };
  await connection.connect();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', here: false }); expect(h.device.saved).toBeNull(); expect(h.phone.state.queries).toBe(0);
});

test('the last day of an older agreement is shown in the time zone it was counted in', async () => {
  const h = setup(); await olderConnection(h); h.clock.zone = 'Asia/Tokyo'; h.clock.now = new Date('2026-02-10T17:00:00Z');
  const connection = h.open(); await connection.load();
  expect(connection.getSnapshot()).toMatchObject({ zone: ZONE });
  const shown = new Date((connection.getSnapshot() as { readsUntil: string }).readsUntil).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: ZONE });
  await render(<HealthScreen connection={connection} onBack={() => {}} />); await waitFor(() => screen.getByText(shown));
  expect(shown).toBe('February 17');
});

test('a phone clock 40 days behind still starts two weeks before the server’s today', async () => {
  const h = setup(); h.clock.ahead = -40 * 86400000;
  await connected(h, '2026-03-20');
  expect(h.device.saved!.reader!.from).toBe(dayStart('2026-03-06', ZONE)); expect(heldDays(h)).toEqual(daysFrom('2026-03-06', 15));
});

test('after moving to another time zone, history stays, days join up and the screen says which time they use', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(...daysFrom('2026-02-02', 40).map(day => steps(day)));
  h.clock.zone = 'Asia/Tokyo'; await openForm(h, '2026-03-14');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 55));
  await h.show(); await label('health-zone', 'New York time');
  h.clock.zone = 'America/Toronto'; await cleanup(); await h.show(); await label('health-sync', 'Sync now');
  expect(screen.queryByTestId('health-zone')).toBeNull();
});

test('without a real time from the server nothing is read, so a wrong phone clock cannot skip days', async () => {
  for (const bad of [null, 'soon', '2026', '2026-13-45T00:00:00Z']) {
    const h = setup(), breakClock = () => { h.server.state.clock = bad !== null; h.server.state.badTime = bad; h.clock.ahead = 42 * 86400000; };
    breakClock();
    const connection = h.open(); await connection.load(); await connection.connect();
    expect(connection.getSnapshot()).toMatchObject({ phase: 'server_off' });
    expect([h.phone.state.queries, h.server.writes().length]).toEqual([0, 0]);
    h.server.state.clock = true; h.server.state.badTime = null; h.clock.ahead = 0; await connected(h);
    breakClock();
    const before = [h.phone.state.queries, h.server.writes().length], windows = structuredClone(h.device.saved!.windows);
    h.phone.state.records.push(steps('2026-02-03'));
    expect((await openForm(h, '2026-03-17')).getSnapshot()).toMatchObject({ phase: 'connected', problem: 'sync' });
    expect([h.phone.state.queries, h.server.writes().length]).toEqual(before); expect(h.device.saved!.windows).toEqual(windows);
    h.server.state.clock = true; h.server.state.badTime = null;
    const back = h.open(); await back.load(); await back.sync();
    expect(back.getSnapshot()).toMatchObject({ problem: null }); expect(heldDays(h)).toContain('2026-02-03');
  }
});

test('opening the screen during an automatic sync joins it instead of stopping it', async () => {
  const h = setup(); await connected(h);
  h.phone.state.records.push(steps('2026-02-02'));
  h.clock.now = new Date(Date.parse(dayStart('2026-02-02', ZONE)) + 9 * 3600000);
  const connection = h.open(), running = connection.keepUp();
  await render(<HealthScreen connection={connection} onBack={() => {}} />);
  await act(async () => { await running; });
  await label('health-sync', 'Sync now');
  expect(heldDays(h)).toEqual(daysFrom('2026-01-18', 16));
});

test('windows run end to end on whole local days through every clock change', () => {
  // Santiago and Havana change their clocks at midnight, so some of their days do not start at 00:00.
  for (const zone of ['America/New_York', 'America/Santiago', 'America/Havana', 'Asia/Kolkata', 'Pacific/Auckland', 'UTC']) {
    let window = firstWindow(new Date('2026-01-10T15:00:00Z'), zone);
    for (let index = 0; index < 60; index += 1) {
      const next = nextWindow(window, zone);
      expect(next.from).toBe(window.to);
      for (const edge of [next.from, next.to]) expect(localDay(Date.parse(edge) - 1, zone)).not.toBe(localDay(Date.parse(edge), zone));
      expect((Date.parse(localDay(Date.parse(next.to), zone)) - Date.parse(localDay(Date.parse(next.from), zone))) / 86400000).toBe(14);
      window = next;
    }
  }
  expect(dayStart('2026-09-06', 'America/Santiago')).toBe('2026-09-06T04:00:00.000Z');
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
      const props = mockRuntime.mock.calls.at(-1)![0] as { renderHome(ctx: object): React.ReactElement<{ children: unknown[] }> };
      expect('renderHealth' in props).toBe(mounted);
      expect(props.renderHome({}).props.children[0] !== null).toBe(mounted);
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

test('deleting the account clears the phone, even with a workout read but not sent, and can be repeated after a failure', async () => {
  const h = setup(), store = { load: async () => structuredClone(h.device.saved), save: async (value: HealthDeviceRecord | null) => { h.device.saved = structuredClone(value); } };
  const clear = () => clearHealthReading('synthetic-health', store, h.phone.module);
  await clear();
  await withWaitingWorkout(h); expect(h.phone.waitingValues()).toBeGreaterThan(0);
  h.phone.state.failErase = true;
  await expect(clear()).rejects.toThrow('health_journal_effect_unknown');
  expect(h.device.saved).not.toBeNull();
  h.phone.state.failErase = false;
  // The phone cleared its files, but the app closed before it could note that.
  const record = structuredClone(h.device.saved);
  await clear(); h.device.saved = record; await clear();
  expect([h.phone.waitingValues(), h.device.saved]).toEqual([0, null]);
});

test('after months of windows, deleting the account clears every one', async () => {
  const h = setup(); await connected(h);
  const store = { load: async () => structuredClone(h.device.saved), save: async (value: HealthDeviceRecord | null) => { h.device.saved = structuredClone(value); } };
  for (const day of ['2026-02-20', '2026-03-20', '2026-05-20']) await openForm(h, day);
  expect(h.phone.state.journals.size).toBe(1);
  await clearHealthReading('synthetic-health', store, h.phone.module);
  expect(h.phone.state.journals.size).toBe(0); expect(h.device.saved).toBeNull();
});

test('VoiceOver hears connecting, syncing, the result and disconnecting', async () => {
  const said: string[] = [];
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  try {
    const h = setup();
    await h.show(); await waitFor(() => screen.getByTestId('health-connect'));
    expect(said).toEqual([]);
    await connect(); await label('health-sync', 'Sync now');
    expect(said).toEqual(['Connecting', 'Syncing', 'Sync finished.']);
    await disconnect(); await waitFor(() => screen.getByTestId('health-disconnected'));
    expect(said.slice(3)).toEqual(['Disconnecting', 'Apple Health is disconnected. Form deleted what it had read.']);
    await cleanup(); said.length = 0;
    const empty = setup({ records: [] });
    await empty.show(); await connect(); await label('health-nothing', 'Nothing found');
    expect(said).toEqual(['Connecting', 'Syncing', 'Nothing found. Either there’s no data yet, or access is off.']);
    await cleanup(); said.length = 0;
    const offline = setup(); offline.server.state.fault = () => 'offline';
    await offline.show(); await waitFor(() => screen.getByTestId('health-load-failed'));
    expect(said).toEqual(['We couldn’t check your Apple Health connection.']);
  } finally { say.mockRestore(); }
});

const memoryStore = (device: { saved: HealthDeviceRecord | null }) => inOrder('synthetic-health', { load: async () => structuredClone(device.saved),
  save: async (value: HealthDeviceRecord | null) => { device.saved = structuredClone(value); } });
/** Leaves another account's journal on the phone, as if that person had used Form here before. */
async function otherAccount(h: ReturnType<typeof setup>, accountId = 'someone-else') {
  const context = { accountId, sessionGeneration: 'before', connectionId: `of-${accountId}`, generation: 1, deviceGeneration: 'd', type: 'steps',
    ...firstWindow(new Date('2026-02-01T17:00:00Z'), ZONE), timeZone: ZONE, normalizationVersion: 1 };
  await h.phone.module.bindQueryContext(context, { cursor: null }, 'create_connection');
  await h.phone.module.query({ anchor: null });
  await h.phone.module.cancelAll();
  return [...h.phone.state.journals.values()].at(-1)!;
}

test('deleting an account never touches another account’s files, even from an older version or with a damaged marker', async () => {
  for (const marker of ['account', 'legacy', 'damaged'] as const) {
    const h = setup(); await connected(h);
    const other = await otherAccount(h); other.marker = marker;
    await clearHealthReading('synthetic-health', memoryStore(h.device), h.phone.module);
    expect([...h.phone.state.journals.values()]).toEqual([other]); expect(h.device.saved).toBeNull();
    // What an older version left out is filled in once it is known.
    expect(other.marker).toBe(marker === 'legacy' ? 'account' : marker);
  }
});

test('files nobody can be proved to own are kept and reported, and the account’s own still go', async () => {
  const h = setup(); await connected(h);
  const other = await otherAccount(h); other.marker = 'legacy'; other.damaged = true;
  await expect(clearHealthReading('synthetic-health', memoryStore(h.device), h.phone.module)).rejects.toThrow('health_journal_owner_unknown');
  expect([...h.phone.state.journals.values()]).toEqual([other]); expect(h.device.saved).not.toBeNull();
});

test('a missing or unreadable record can’t hide this account’s files from deletion', async () => {
  for (const unreadable of [false, true]) {
    const h = setup(); await withWaitingWorkout(h); await cleanup();
    [...h.phone.state.journals.values()][0].marker = 'legacy'; h.device.saved = null;
    const store = { ...memoryStore(h.device), ...(unreadable ? { load: async () => { throw Object.assign(new Error('x'), { code: 'health_record_unreadable' }); } } : {}) };
    await clearHealthReading('synthetic-health', store, h.phone.module);
    expect(h.phone.state.journals.size).toBe(0);
  }
});

test('without a phone reader, deletion fails while a record says files may be here', async () => {
  const h = setup(), store = memoryStore(h.device);
  await clearHealthReading('synthetic-health', store, null);
  await connected(h);
  await expect(clearHealthReading('synthetic-health', store, null)).rejects.toThrow('health_native_unavailable');
  const unreadable = { ...store, load: async () => { throw Object.assign(new Error('x'), { code: 'health_record_unreadable' }); } };
  await expect(clearHealthReading('synthetic-health', unreadable, null)).rejects.toThrow('health_native_unavailable');
});

test('the saved record is null only when nothing is saved', async () => {
  const saved = new Map<string, string>();
  const spies = [jest.spyOn(SecureStore, 'getItemAsync').mockImplementation(async key => saved.get(key) ?? null),
    jest.spyOn(SecureStore, 'setItemAsync').mockImplementation(async (key, value) => { saved.set(key, value); }),
    jest.spyOn(SecureStore, 'deleteItemAsync').mockImplementation(async key => { saved.delete(key); })];
  try {
    const store = healthDeviceStore('synthetic-health');
    expect(await store.load()).toBeNull();
    const value = { version: 1 as const, accountId: 'synthetic-health', connectionId: 'c', connectKey: 'k', generation: 1, reader: null, disconnectKey: null };
    await store.save(value); expect(await store.load()).toEqual(value);
    await store.save({ ...value, version: 9 } as unknown as HealthDeviceRecord);
    await expect(store.load()).rejects.toThrow('health_record_unreadable');
  } finally { for (const spy of spies) spy.mockRestore(); }
});

/** The phone's own storage, as iOS behaves: a delete that fails says nothing. */
async function withPhoneStorage(run: (storage: { items: Map<string, string>; keepsItems: boolean; readFails: boolean }) => Promise<void>) {
  const storage = { items: new Map<string, string>(), keepsItems: false, readFails: false };
  const spies = [jest.spyOn(SecureStore, 'getItemAsync').mockImplementation(async key => {
    if (storage.readFails && storage.items.has(key)) throw new Error('synthetic_keychain_failure');
    return storage.items.get(key) ?? null;
  }), jest.spyOn(SecureStore, 'setItemAsync').mockImplementation(async (key, value) => { storage.items.set(key, value); }),
  jest.spyOn(SecureStore, 'deleteItemAsync').mockImplementation(async key => { if (!storage.keepsItems) storage.items.delete(key); })];
  try { await run(storage); } finally { for (const spy of spies) spy.mockRestore(); }
}
const recordKey = 'form.health.v1.synthetic-health';

test('a damaged record is cleared only once it is really gone, and can be tried again until then', () => withPhoneStorage(async storage => {
  for (const damaged of ['{"version":1,"acc', 'null', '{"version":9}']) {
    const h = setup(); await withWaitingWorkout(h); await cleanup();
    const clear = () => clearHealthReading('synthetic-health', healthDeviceStore('synthetic-health'), h.phone.module);
    storage.items.set(recordKey, damaged);
    h.phone.state.failErase = true;
    await expect(clear()).rejects.toThrow('health_journal_effect_unknown');
    h.phone.state.failErase = false; storage.keepsItems = true;
    await expect(clear()).rejects.toThrow('health_record_not_removed');
    expect(storage.items.get(recordKey)).toBe(damaged);
    storage.keepsItems = false;
    await clear();
    expect([storage.items.has(recordKey), h.phone.state.journals.size]).toEqual([false, 0]);
  }
}));

test('a record the phone can never read is still removed with its account, and nobody else’s files are', () => withPhoneStorage(async storage => {
  const h = setup(); await withWaitingWorkout(h); await cleanup();
  const other = await otherAccount(h), store = healthDeviceStore('synthetic-health');
  storage.items.set(recordKey, 'x'); storage.items.set('form.health.v1.someone-else', 'theirs'); storage.readFails = true;
  // Without the phone reader nothing shows that its files are gone, so the record stays.
  await expect(clearHealthReading('synthetic-health', store, null)).rejects.toThrow('health_native_unavailable');
  // Outside account deletion it may be another connection's, so it is left alone.
  await expect(store.forget('c')).rejects.toThrow('synthetic_keychain_failure');
  expect(storage.items.has(recordKey)).toBe(true);
  await clearHealthReading('synthetic-health', store, h.phone.module);
  expect([...storage.items]).toEqual([['form.health.v1.someone-else', 'theirs']]);
  expect([...h.phone.state.journals.values()]).toEqual([other]);
}));

test('signing out leaves no unsent health values on the phone, and coming back reads them again once', async () => {
  // The page may or may not have reached the server before the person left.
  for (const fault of ['offline', 'lost'] as const) {
    const h = setup(); await connected(h);
    h.phone.state.records.push(steps('2026-02-03')); h.clock.now = new Date('2026-02-03T17:00:00Z');
    const connection = h.open(); await connection.load();
    h.server.state.fault = call => call.path.endsWith('/imports') ? fault : null;
    await connection.sync(); expect(h.phone.waitingValues()).toBe(1);
    connection.dispose(); await waitFor(() => expect(h.phone.waitingValues()).toBe(0));
    h.server.state.fault = () => null;
    const back = h.open(); await back.load(); await back.sync();
    expect(back.getSnapshot()).toMatchObject({ phase: 'connected', problem: null });
    expect(heldDays(h)).toEqual([...daysFrom('2026-01-18', 15), '2026-02-03']);
  }
});

/** Form is closed and opened again: only what was saved is left. */
const restart = (h: ReturnType<typeof setup>, day: string) => { stoppedConnections.clear(); return openForm(h, day); };
const uploads = (h: ReturnType<typeof setup>) => h.server.writes().filter(call => call.path.endsWith('/imports')).length;
const opened = async (h: ReturnType<typeof setup>) => { const connection = h.open(); await connection.load(); return connection; };

test('a save that lands late can’t undo a disconnect', async () => {
  const h = setup(); await connected(h); h.clock.now = new Date('2026-02-03T17:00:00Z');
  h.phone.state.records.push(steps('2026-02-03'));
  const connection = await opened(h), sent = uploads(h);
  let release = () => {}; h.device.beforeSave = new Promise<void>(resolve => { release = resolve; });
  const syncing = connection.sync(); await waitFor(() => expect(h.device.beforeSave).toBeNull());
  h.phone.state.failErase = true; h.server.state.fault = () => 'offline';
  const stopping = connection.disconnect(); release(); await stopping; await syncing;
  expect(h.device.saved!.disconnectKey).toBeTruthy();
  h.phone.state.failErase = false; h.server.state.fault = () => null;
  await restart(h, '2026-02-20');
  expect(uploads(h)).toBe(sent); expect([h.server.state.connections[0].connected, h.phone.state.journals.size, h.device.saved]).toEqual([false, 0, null]);
  // The same from a screen that still holds the old record.
  await connection.sync(); expect(h.device.saved).toBeNull();
});

test('closing Form while a disconnect waits for the phone reader still disconnects', async () => {
  const h = setup(); await connected(h);
  const connection = await opened(h), cancelAll = h.phone.module.cancelAll;
  h.phone.module.cancelAll = () => new Promise<void>(() => {});
  h.server.state.fault = () => 'offline';
  void connection.disconnect(); connection.dispose();
  await waitFor(() => expect(h.device.saved!.disconnectKey).toBeTruthy()); await waitFor(() => expect(h.phone.state.journals.size).toBe(0));
  h.phone.module.cancelAll = cancelAll; h.server.state.fault = () => null;
  const sent = uploads(h); await restart(h, '2026-02-20');
  expect([uploads(h), h.server.state.connections[0].connected, h.device.saved]).toEqual([sent, false, null]);
});

test('a missing, partial or unreadable record never passes for a cleared phone', async () => {
  for (const damage of [device => { device.saved = null; }, device => { device.saved!.reader = null; }, device => { device.unreadable = true; }] as ((device: ReturnType<typeof setup>['device']) => void)[]) {
    const h = setup(); await withWaitingWorkout(h); await cleanup();
    damage(h.device); h.phone.state.failErase = true;
    const connection = await opened(h); await connection.disconnect();
    expect(connection.getSnapshot()).toMatchObject({ phase: 'ready', disconnected: true, leftover: true }); expect(h.phone.waitingValues()).toBe(1);
    h.phone.state.failErase = false; await connection.clear();
    expect(connection.getSnapshot()).toMatchObject({ leftover: false }); expect([h.phone.state.journals.size, h.device.saved]).toEqual([0, null]);
  }
});

test('what a disconnect left on the phone goes at the next opening, even offline, and the server is told once it can be', async () => {
  const h = setup(); await withWaitingWorkout(h); await cleanup();
  const connection = await opened(h);
  h.phone.state.failErase = true; h.server.state.fault = () => 'offline'; await connection.disconnect();
  expect(h.phone.waitingValues()).toBe(1);
  h.phone.state.failErase = false; await restart(h, '2026-02-20');
  expect([h.phone.waitingValues(), h.server.state.connections[0].connected]).toEqual([0, true]);
  h.server.state.fault = () => null;
  expect((await restart(h, '2026-02-21')).getSnapshot()).toMatchObject({ phase: 'ready', disconnected: true, leftover: false });
  expect([h.server.state.connections[0].connected, h.device.saved]).toEqual([false, null]);
});

test('when the connection is ended elsewhere, nothing read stays in memory and connecting again works at once', async () => {
  const h = setup(); await connected(h); h.clock.now = new Date('2026-02-03T17:00:00Z'); h.phone.state.records.push(steps('2026-02-03'));
  const connection = await opened(h);
  h.server.state.fault = call => call.path.endsWith('/imports') ? 'lost' : null; await connection.sync();
  h.server.state.fault = () => null; h.server.state.connections[0].connected = false; h.server.state.measures.clear(); h.server.state.cursors.clear();
  const cancel = jest.spyOn(h.phone.module, 'cancelAll');
  await connection.load(); expect(cancel).toHaveBeenCalled();
  expect(connection.getSnapshot()).toMatchObject({ phase: 'ready', leftover: false }); expect(h.phone.state.journals.size).toBe(0);
  await connection.connect(); expect(connection.getSnapshot()).toMatchObject({ phase: 'connected', problem: null });
  expect(new Set(heldDays(h)).size).toBe(heldDays(h).length);
});

test('a disconnect that could not be saved or sent is not undone by opening Form again', async () => {
  const h = setup(); h.clock.now = new Date('2026-02-01T17:00:00Z');
  h.server.state.fault = call => call.path.endsWith('/checkpoint') ? 'offline' : null;
  const connection = await opened(h); await connection.connect();
  expect(h.phone.state.journals.size).toBe(0);
  h.device.failSave = true; h.server.state.fault = () => 'offline'; await connection.disconnect();
  expect(connection.getSnapshot().phase).toBe('disconnect_unconfirmed'); expect(h.device.saved!.disconnectKey).toBeNull();
  h.device.failSave = false; h.server.state.fault = () => null;
  await restart(h, '2026-02-20'); expect(uploads(h)).toBe(0);
});

/** Connects on 1 February 2026 with whatever records the phone was given, however that goes. */
async function join(h: ReturnType<typeof setup>) {
  h.clock.now = new Date(Date.parse(dayStart('2026-02-01', ZONE)) + 9 * 3600000);
  const connection = h.open(); await connection.load(); await connection.connect(); return connection.getSnapshot();
}
const workouts = (count: number): PhoneRecord[] => Array.from({ length: count }, (_, index) => ['workout_duration', 'workout_energy', 'workout_distance'].map((metric, at) => (
  { type: 'workouts', metric, unit: ['s', 'kcal', 'm'][at], aggregation: 'workout', value: index + 1, originalId: `00000000-0000-4000-a000-${String(index + 100).padStart(12, '0')}` }))).flat();

test('many workouts go up in requests the server accepts', async () => {
  const h = setup({ records: workouts(100) }); h.phone.state.sourceName = 'S'.repeat(300);
  expect(await join(h)).toMatchObject({ problem: null, failed: [] });
  expect(h.server.state.measures.size).toBe(300); expect(h.server.state.stored).toBe(300);
});

test('a saved page the server will never take is tried twice in a whole sync, and only its type fails', async () => {
  const h = setup({ records: [...workouts(100), ...SYNTHETIC_HEALTH.slice(1)] }); h.phone.state.pageBytes = 1e9;
  h.phone.state.failQuery = 'workouts'; await join(h); expect(h.phone.waitingValues()).toBe(1); h.phone.state.failQuery = null;
  const connection = await opened(h), before = uploads(h); await connection.sync();
  expect(connection.getSnapshot()).toMatchObject({ problem: null, failed: ['workouts'] });
  // Two for the page that is too large, and one for each of the six other types.
  expect(uploads(h) - before).toBe(2 + 6); expect(h.phone.waitingValues()).toBe(0);
  h.phone.state.pageBytes = 48 * 1024; await connection.sync();
  expect(connection.getSnapshot()).toMatchObject({ problem: null, failed: [] });
  expect([...h.server.state.measures.values()].filter(item => item.metric.startsWith('workout'))).toHaveLength(300);
});

test('a saved page that fails Form’s own checks does not hold everything up', async () => {
  const spoil: ((output: any) => void)[] = [
    output => { output.records[0].end = new Date(Date.parse(output.records[0].end) + 3600000).toISOString(); },
    output => { output.records[0].revision.token = 'wrong'; }];
  for (const change of spoil) {
    const h = setup(); h.phone.state.failQuery = 'steps'; await join(h);
    change([...journal(h).streams.values()].find(item => item.prepared)!.prepared![0].output);
    h.phone.state.failQuery = null; const connection = await opened(h); await connection.sync();
    expect(connection.getSnapshot()).toMatchObject({ problem: null, failed: [] });
    expect([...h.server.state.measures.values()].filter(item => item.metric === 'steps')).toHaveLength(1);
  }
});

test('a retry the server refuses does not block the rest of the visit', async () => {
  const h = setup(); await connected(h); h.phone.state.records.push(steps('2026-02-03')); h.clock.now = new Date('2026-02-03T17:00:00Z');
  const connection = await opened(h);
  h.server.state.fault = call => call.path.endsWith('/imports') ? 'offline' : null; await connection.sync();
  expect(connection.getSnapshot()).toMatchObject({ problem: 'sync' });
  h.server.state.fault = call => call.path.endsWith('/imports') ? 'refused' : null; await connection.sync();
  h.server.state.fault = () => null; await connection.sync();
  expect(connection.getSnapshot()).toMatchObject({ problem: null, failed: [] }); expect(heldDays(h)).toContain('2026-02-03');
});

test('types that could not be read are still named after Form is closed and opened', async () => {
  const h = setup(); await connected(h);
  h.phone.state.failScan = 'sleep'; await openForm(h, '2026-02-04');
  const again = await opened(h);
  expect(again.getSnapshot()).toMatchObject({ phase: 'connected', problem: null, failed: ['sleep'] });
  h.phone.state.failScan = null; await again.sync();
  expect(again.getSnapshot()).toMatchObject({ failed: [] }); expect(h.device.saved!.failed).toEqual([]);
});

test('opening Form with the server unreachable waits longer each time too', async () => {
  const h = setup(); await connected(h); h.clock.now = new Date('2026-02-04T17:00:00Z'); h.server.state.fault = () => 'offline';
  const tried = async (minutes: number) => { h.clock.now = new Date(h.clock.now.getTime() + minutes * 60000); const calls = h.server.state.calls.length; await h.open().keepUp(); return h.server.state.calls.length > calls; };
  expect([await tried(0), await tried(0.5), await tried(1), await tried(10), await tried(6)]).toEqual([true, false, true, false, true]);
});
