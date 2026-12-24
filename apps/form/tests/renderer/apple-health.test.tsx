import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '../../src/api/transport';
import type { SettingsSlotContext } from '../../src/features/contract';
import { createHealthConnection, HEALTH_CONSENT_VERSION, HEALTH_TYPES, type HealthAvailability } from '../../src/health/connection';
import { assertHealthReadingSettled, clearHealthReading } from '../../src/health/cleanup';
import type { HealthDeviceRecord } from '../../src/health/device';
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
    receipts: new Map<string, unknown>(), calls: [] as { method: string; path: string; key?: string }[], fault: (_call: { method: string; path: string }): Fault => null };
  const find = (id: string, generation?: number) => {
    const row = state.connections.find(item => item.id === id);
    if (!row) throw new ApiError(404, 'health_connection_missing', 'missing');
    if (generation !== undefined && row.generation !== generation) throw new ApiError(409, 'health_connection_changed', 'changed');
    return row;
  };
  function handle(method: string, url: URL, body: any): unknown {
    if (method === 'GET' && url.pathname === '/v1/health/connections') return { items: state.connections };
    if (method === 'GET' && url.pathname === '/v1/health/summary') return { items: [...state.measures.values()]
      .filter(({ day }) => day >= url.searchParams.get('from')! && day <= url.searchParams.get('to')!).map(({ metric }) => ({ selected: { metric, provider: 'healthkit' } })) };
    if (method === 'GET') {
      const q = url.searchParams; find(q.get('connectionId')!, Number(q.get('generation')));
      const stream = JSON.stringify(['healthkit-v1', q.get('type'), q.get('from'), q.get('to')]);
      return { stream, cursor: state.cursors.get(stream) ?? null };
    }
    if (url.pathname === '/v1/health/connections/healthkit') {
      const row = { id: body.connectionId, provider: 'healthkit', generation: 1, connected: true, types: body.types, consentVersion: body.consentVersion, lastImportAt: null };
      state.connections.push(row); return row;
    }
    const row = find(body.connectionId, body.generation);
    if (url.pathname.endsWith('/consent')) { row.consentVersion = body.consentVersion; return { ...row }; }
    if (url.pathname === '/v1/health/imports') {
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
function setup(options: { records?: PhoneRecord[]; availability?: HealthAvailability } = {}) {
  const clock = { now: new Date(), ahead: 0, server: () => new Date(clock.now.getTime() - clock.ahead) };
  const phone = createFakeHealthPhone({ records: options.records ?? SYNTHETIC_HEALTH }), server = fakeServer(clock);
  const device = { saved: null as HealthDeviceRecord | null };
  function open() {
    const connection = createHealthConnection({
      accountId: 'synthetic-health', sessionGeneration: 'visit', isCurrentSession: () => true, api: { request: server.request },
      source: new FormHealthQuerySource({ module: phone.module as unknown as FormHealthQueryNative }, { currentState: 'active', addEventListener: () => ({ remove() {} }) }),
      store: { load: async () => structuredClone(device.saved), save: async value => { device.saved = structuredClone(value); } },
      availability: async () => options.availability ?? 'available',
      forget: (context, journalId, serial, receipt) => phone.module.forgetQueryContext(context, journalId, serial, receipt),
      newKey: () => `key-${++nextKey}`, now: () => clock.now, timeZone: () => ZONE,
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
  h.server.state.connections.push({ id: 'other', provider: 'healthkit', generation: 1, connected: true, types: [], consentVersion: 'any', lastImportAt: null });
  await h.show(); await label('health-elsewhere', 'another iPhone');
  expect(screen.queryByTestId('health-sync')).toBeNull();
  await disconnect(); await label('health-disconnected', 'disconnected');
});

/** Opens Form at a local hour, as many days on as asked, and lets it sync by itself. */
async function openForm(h: ReturnType<typeof setup>, day: string) {
  h.clock.now = new Date(Date.parse(dayStart(day, ZONE)) + 9 * 3600000 + h.clock.ahead);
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
async function connected(h: ReturnType<typeof setup>) {
  h.clock.now = new Date(Date.parse(dayStart('2026-02-01', ZONE)) + 9 * 3600000);
  h.phone.state.records = daysFrom('2026-01-18', 15).flatMap(day => [steps(day), sleep(day)]);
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
    const connection = await openForm(h, '2026-06-01'), view = connection.getSnapshot();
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
  expect((await openForm(h, '2026-03-20')).getSnapshot()).toMatchObject({ phase: 'connected', problem: 'sync' });
  expect(h.phone.state.journals.size).toBe(0); expect(h.server.state.stored).toBe(stored);
});

/** Exactly what the first version of the screen saved: one 31-day window, no later fields and the older agreement. */
async function olderConnection(h: ReturnType<typeof setup>) {
  await connected(h);
  const { earlier: _none, readingEarlier: _neither, ...saved } = h.device.saved!;
  const from = saved.reader!.from, to = dayStart('2026-02-18', ZONE), old = { from, to };
  h.device.saved = { ...saved, reader: { ...saved.reader!, ...old }, journal: { ...saved.journal!, context: { ...saved.journal!.context, ...old } } };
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
  await h.show(); await label('health-agree', 'You keep everything already synced');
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

test('after months of windows, deleting the account clears every one, once the last catch-up has finished', async () => {
  const h = setup(); await connected(h);
  const store = { load: async () => structuredClone(h.device.saved), save: async (value: HealthDeviceRecord | null) => { h.device.saved = structuredClone(value); } };
  const forget: Parameters<typeof clearHealthReading>[2] = ({ context, journalId, serial }, key) => h.phone.module.forgetQueryContext(context, journalId, serial, key);
  await openForm(h, '2026-02-20'); await openForm(h, '2026-03-20');
  expect(h.device.saved?.earlier).toBeTruthy(); expect(h.phone.state.journals.size).toBe(1);
  let sent = 0; h.server.state.fault = call => call.path === '/v1/health/imports' && ++sent > 9 ? 'offline' : null;
  await openForm(h, '2026-05-20');
  expect(h.device.saved?.reading).not.toBeNull();
  await expect(assertHealthReadingSettled('synthetic-health', store)).rejects.toMatchObject({ code: 'health_reading_unfinished' });
  h.server.state.fault = () => null; await openForm(h, '2026-05-21');
  await assertHealthReadingSettled('synthetic-health', store);
  await clearHealthReading('synthetic-health', store, forget);
  expect(h.phone.state.journals.size).toBe(0); expect(h.device.saved).toBeNull();
});
