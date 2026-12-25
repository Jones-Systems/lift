import { ApiError } from '../api/transport';
import type { HealthKitBindMode, HealthKitCheckpoint, HealthKitJournalReceipt, HealthKitQueryContext, HealthKitSourceBinding, HealthType } from '../native/healthKit.types';
import { createHealthApi, type SessionBoundRequest } from '../wearables/api';
import { createHealthImport } from '../wearables/importer';
import type { FormHealthNative } from '../wearables/native';
import { memoryUploadJournal, type HealthDeviceRecord, type HealthDeviceStore } from './device';
import { addDays, firstWindow, localDay, nextWindow } from './windows';

export const HEALTH_TYPES = ['workouts', 'steps', 'activeEnergy', 'restingHeartRate', 'hrvSdnn', 'sleep', 'bodyMass'] as const satisfies readonly HealthType[];
const METRICS: Record<HealthType, readonly string[]> = {
  workouts: ['workout_duration', 'workout_energy', 'workout_distance'], steps: ['steps'], activeEnergy: ['active_energy'],
  restingHeartRate: ['resting_hr'], hrvSdnn: ['hrv_sdnn'], sleep: ['sleep_asleep', 'sleep_in_bed'], bodyMass: ['body_mass'],
};
/**
 * Names the wording on the connect screen that the person agreed to. Change it when that wording changes.
 * Version 1 promised to stop after its last day, so those connections stop there until the person agrees to go on.
 */
export const HEALTH_CONSENT_VERSION = 'apple-health-connect-v2';
/** Opening Form syncs by itself when the last sync is older than this. */
export const SYNC_AFTER_HOURS = 6;

export type HealthAvailability = 'available' | 'phone' | 'build';
type Connection = { id: string; provider: string; generation: number; connected: boolean; consentVersion: string; lastImportAt: string | null };
export type HealthProblem = 'permission' | 'connect' | 'connect_unconfirmed' | 'sync' | 'agree' | 'cleanup';
export type HealthView =
  | { phase: 'loading' | 'server_off' | 'load_failed' | 'connecting' | 'disconnecting' | 'disconnect_unconfirmed' }
  | { phase: 'unavailable'; reason: 'phone' | 'build' }
  | { phase: 'ready'; problem: HealthProblem | null; disconnected: boolean }
  | { phase: 'connected'; syncing: boolean; problem: 'sync' | 'agree' | null; lastSyncAt: string | null;
      /** Null when Form could not tell what it holds. */
      found: Readonly<Record<HealthType, boolean>> | null;
      /** False when another phone made the connection. */
      here: boolean;
      /** The last day an older agreement covers, or null when Form may keep reading until the person disconnects. */
      readsUntil: string | null; ended: boolean };

export interface HealthSource extends FormHealthNative {
  bindContext(owner: HealthKitSourceBinding, mode: HealthKitBindMode): Promise<HealthKitJournalReceipt>;
  reconcileCheckpoint(): Promise<HealthKitJournalReceipt>;
  dispose(): Promise<void>;
}
export type HealthConnectionPorts = {
  accountId: string; sessionGeneration: string; isCurrentSession(): boolean;
  api: SessionBoundRequest; source: HealthSource; store: HealthDeviceStore;
  availability(): Promise<HealthAvailability>;
  forget(context: HealthKitQueryContext, journalId: string, serial: number, receipt: string): Promise<void>;
  newKey(): string; now(): Date; timeZone(): string;
};

const serverOff = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.code === 'health_not_configured');
const unknownEffect = (error: unknown) => !(error instanceof ApiError) || error.effectUnknown;

/** One visit to the Apple Health screen, bound to one sign-in. Nothing asks for permission or reads until connect() or sync(). */
export function createHealthConnection(ports: HealthConnectionPorts) {
  const { source, store } = ports;
  const api = createHealthApi(ports.api, ports);
  let view: HealthView = { phase: 'loading' };
  let record: HealthDeviceRecord | null = null, connection: Connection | null = null;
  let disposed = false, run = 0, attemptedAt = 0;
  const listeners = new Set<() => void>();
  let importers = new Map<string, { importer: ReturnType<typeof createHealthImport>; unresolved: boolean }>();

  const alive = (id: number) => !disposed && id === run && ports.isCurrentSession();
  function show(id: number, next: HealthView) { if (alive(id)) { view = next; for (const listener of [...listeners]) listener(); } }
  function check(id: number) { if (!alive(id)) throw new Error('health_visit_ended'); }
  async function remember(id: number, next: HealthDeviceRecord | null) { check(id); await store.save(next); record = next; check(id); }

  async function readConnection(): Promise<Connection | null> {
    const { items } = await ports.api.request<{ items: Connection[] }>('/v1/health/connections');
    const live = items.filter(item => item.provider === 'healthkit' && item.connected);
    return live.find(item => item.id === record?.connectionId) ?? live[0] ?? null;
  }
  async function readFound(): Promise<Readonly<Record<HealthType, boolean>> | null> {
    const now = ports.now().getTime(), reader = record?.reader;
    // The last month read. After a long gap, that is not the last month on the calendar.
    const to = localDay(reader ? Math.min(now, Date.parse(reader.to)) : now, reader?.timeZone ?? ports.timeZone()), from = addDays(to, -30);
    try {
      const { items } = await ports.api.request<{ items: { selected: { metric: string; provider: string } }[] }>(`/v1/health/summary?from=${from}&to=${to}`);
      const held = new Set(items.filter(item => item.selected.provider === 'healthkit').map(item => item.selected.metric));
      return Object.fromEntries(HEALTH_TYPES.map(type => [type, METRICS[type].some(metric => held.has(metric))])) as Record<HealthType, boolean>;
    } catch { return null; }
  }
  const keepsReading = () => connection?.consentVersion === HEALTH_CONSENT_VERSION;
  function connected(found: Readonly<Record<HealthType, boolean>> | null, extra: { syncing?: boolean; problem?: 'sync' | 'agree' | null } = {}): HealthView {
    const last = record?.reader && !keepsReading() ? record.reader.to : null;
    return { phase: 'connected', syncing: false, problem: null, lastSyncAt: connection?.lastImportAt ?? null, found, here: !!record?.reader,
      readsUntil: last && new Date(Date.parse(last) - 1).toISOString(), ended: last !== null && ports.now().toISOString() >= last, ...extra };
  }

  /** The server has confirmed the disconnect, so this phone's own reading position can go. */
  async function clearPhone(id: number): Promise<boolean> {
    if (record?.journal && record.disconnectKey) {
      try { await ports.forget(record.journal.context, record.journal.journalId, record.journal.serial, record.disconnectKey); }
      catch { return false; }
    }
    await remember(id, null);
    return true;
  }

  let loading: Promise<void> | null = null;
  /** Opening the screen must not cut short what is already under way. */
  function load(): Promise<void> {
    if (view.phase === 'connecting' || view.phase === 'disconnecting' || (view.phase === 'connected' && view.syncing)) return Promise.resolve();
    return loading ??= readState().finally(() => { loading = null; });
  }
  async function readState() {
    const id = ++run;
    if (view.phase !== 'connected') show(id, { phase: 'loading' });
    const availability = await ports.availability().catch(() => 'build' as const);
    try {
      record = await store.load();
      check(id);
      connection = await readConnection();
      check(id);
      if (record && connection?.id !== record.connectionId) {
        // Never confirmed, or already disconnected here or on another phone.
        if (!record.disconnectKey) await remember(id, { ...record, disconnectKey: ports.newKey() });
        await clearPhone(id);
      }
      if (!connection) show(id, availability === 'available' ? { phase: 'ready', problem: null, disconnected: false } : { phase: 'unavailable', reason: availability });
      else if (record?.disconnectKey && record.connectionId === connection.id) show(id, { phase: 'disconnect_unconfirmed' });
      else {
        if (record?.connectionId === connection.id && record.generation === null) await remember(id, { ...record, generation: connection.generation });
        show(id, connected(await readFound()));
      }
    } catch (error) {
      show(id, availability !== 'available' ? { phase: 'unavailable', reason: availability }
        : { phase: serverOff(error) ? 'server_off' : 'load_failed' });
    }
  }

  async function connect() {
    if (view.phase !== 'ready') return;
    const id = ++run;
    show(id, { phase: 'connecting' });
    try { await source.requestRead([...HEALTH_TYPES]); }
    catch { show(id, { phase: 'ready', problem: 'permission', disconnected: false }); return; }
    try {
      check(id);
      const now = ports.now(), timeZone = ports.timeZone();
      // An unconfirmed attempt keeps its original identity and key, so it can only ever make one connection.
      if (!record || record.disconnectKey || record.generation !== null) await remember(id, { version: 1, accountId: ports.accountId,
        connectionId: ports.newKey(), connectKey: ports.newKey(), generation: null, journal: null, reading: null, disconnectKey: null,
        reader: { deviceGeneration: ports.newKey(), ...firstWindow(now, timeZone), timeZone }, earlier: null });
      const attempt = record!;
      const made = await ports.api.request<Connection>('/v1/health/connections/healthkit', 'POST', { connectionId: attempt.connectionId,
        types: HEALTH_TYPES.flatMap(type => METRICS[type]), consentVersion: HEALTH_CONSENT_VERSION, retentionConsent: true }, attempt.connectKey);
      check(id);
      connection = made;
      await remember(id, { ...attempt, generation: made.generation });
    } catch (error) {
      if (!alive(id)) return;
      if (serverOff(error)) { await store.save(null).catch(() => {}); record = null; show(id, { phase: 'server_off' }); return; }
      if (error instanceof ApiError && !unknownEffect(error)) { await store.save(null).catch(() => {}); record = null; }
      show(id, { phase: 'ready', problem: unknownEffect(error) ? 'connect_unconfirmed' : 'connect', disconnected: false });
      return;
    }
    await readAll(id);
  }

  async function bind(owner: HealthKitSourceBinding, started: boolean): Promise<HealthKitJournalReceipt> {
    let failure: unknown;
    // Resuming and adding a window change nothing when they do not apply; the reader itself refuses to replace a position.
    // Once this phone has read anything, a missing position is a fault. Starting over would add the same days twice.
    for (const mode of started ? ['resume', 'create_stream'] as const : ['resume', 'create_stream', 'create_connection'] as const) {
      try { return await source.bindContext(owner, mode); } catch (error) { failure = error; }
      if (!ports.isCurrentSession()) break;
    }
    throw failure;
  }
  function target(held: HealthDeviceRecord, type: HealthType, earlier: boolean): Pick<HealthKitSourceBinding, 'context' | 'checkpoint'> {
    const reader = { ...held.reader!, ...(earlier ? held.earlier! : {}) }, generation = held.generation!;
    const query = new URLSearchParams({ connectionId: held.connectionId, generation: String(generation), type, from: reader.from, to: reader.to });
    return {
      context: { accountId: ports.accountId, sessionGeneration: ports.sessionGeneration, connectionId: held.connectionId, generation,
        deviceGeneration: reader.deviceGeneration, type, from: reader.from, to: reader.to, timeZone: reader.timeZone, normalizationVersion: 1 },
      checkpoint: { read: () => ports.api.request<HealthKitCheckpoint>(`/v1/health/connections/healthkit/checkpoint?${query}`) },
    };
  }
  async function readType(id: number, type: HealthType, earlier: boolean) {
    await remember(id, { ...record!, reading: type, readingEarlier: earlier });
    const held = record!, { context, checkpoint } = target(held, type, earlier), key = `${type} ${context.from}`;
    const input = { connectionId: held.connectionId, generation: context.generation, type, from: context.from, to: context.to };
    let entry = importers.get(key);
    if (!entry) {
      entry = { unresolved: false, importer: createHealthImport({ native: source, api, configured: true, session: ports, newKey: ports.newKey,
        consentCurrent: () => !disposed && record?.connectionId === held.connectionId && record.disconnectKey === null,
        isUnknown: unknownEffect, journal: memoryUploadJournal(), onUnresolved() {},
        reconcileCheckpoint: async () => ({ cursor: (await source.reconcileCheckpoint()).cursor }) }) };
      importers.set(key, entry);
    }
    const owner = { context, checkpoint, isCurrentSession: () => alive(id) };
    try {
      let receipt = await bind(owner, held.journal !== null);
      check(id);
      if (entry.unresolved) {
        const retried = await entry.importer.retryUnknown();
        check(id);
        if (retried.status !== 'complete') throw new Error('health_upload_unconfirmed');
        entry.unresolved = false;
        receipt = await source.reconcileCheckpoint();
      }
      const result = await entry.importer.refresh({ ...input, cursor: receipt.cursor });
      check(id);
      if (result.status === 'unknown') { entry.unresolved = true; throw new Error('health_upload_unconfirmed'); }
      if (result.status !== 'complete' && result.status !== 'unknown_no_accessible_data') throw new Error('health_read_stopped');
      const after = await source.reconcileCheckpoint();
      await remember(id, { ...record!, reading: null, journal: { context, journalId: after.journalId, serial: after.journalSerial } });
    } finally {
      if (!entry.unresolved && importers.get(key) === entry) importers.delete(key);
    }
  }
  /**
   * Reads every type, then keeps opening windows until one reaches today. A window is left behind only after a full round
   * that began once it was over, by the server's clock and not this phone's, so no entry from its last hours is missed.
   */
  async function readWindows(id: number) {
    type Part = { type: HealthType; earlier: boolean };
    const current = (): Part[] => HEALTH_TYPES.map(type => ({ type, earlier: false }));
    const everything = () => [...(record!.earlier ? HEALTH_TYPES.map(type => ({ type, earlier: true })) : []), ...current()];
    // Carry on from an interrupted type, so a long catch-up over a poor connection still gets there.
    const stopped = record!.reading, at = everything().findIndex(part => part.type === stopped && part.earlier === !!record!.readingEarlier);
    let parts = everything().slice(Math.max(at, 0)), partial = at > 0;
    if (at < 0) await remember(id, { ...record!, since: connection!.lastImportAt });
    for (;;) {
      for (const part of parts) await readType(id, part.type, part.earlier);
      const latest = await readConnection();
      check(id);
      if (latest?.id !== record!.connectionId) throw new Error('health_connection_gone');
      connection = latest;
      const { from, to, timeZone } = record!.reader!, since = latest.lastImportAt;
      const over = (time: string | null | undefined) => !!time && Date.parse(time) >= Date.parse(to);
      if (keepsReading() && over(since)) {
        const next = over(record!.since) ? { earlier: { from, to }, reader: { ...record!.reader!, ...nextWindow({ from, to }, timeZone) } } : {};
        await remember(id, { ...record!, ...next, since });
        parts = current();
      } else if (partial) {
        await remember(id, { ...record!, since });
        parts = everything();
      } else return;
      partial = false;
    }
  }
  async function readAll(id: number) {
    const before = view.phase === 'connected' ? view.found : null;
    show(id, connected(before, { syncing: true }));
    let problem: 'sync' | null = null;
    try { await readWindows(id); } catch { problem = 'sync'; }
    if (!alive(id)) return;
    try { connection = await readConnection() ?? connection; } catch { /* Keep the last confirmed time. */ }
    show(id, connected(await readFound(), { problem }));
  }
  async function sync() {
    if (view.phase !== 'connected' || view.syncing || view.ended || !view.here) return;
    attemptedAt = ports.now().getTime();
    await readAll(++run);
  }
  /** Sync without being asked. It does nothing, and asks the server nothing, unless this phone made a connection. */
  async function keepUp() {
    if (view.phase === 'connecting' || view.phase === 'disconnecting' || (view.phase === 'connected' && view.syncing)) return;
    if (Math.abs(ports.now().getTime() - attemptedAt) < 60000) return;
    const held = await store.load().catch(() => null);
    if (disposed || !held?.reader || held.generation === null || held.disconnectKey) return;
    if (view.phase !== 'connected') await load();
    if (view.phase !== 'connected' || !keepsReading()) return;
    const last = view.lastSyncAt, age = last ? ports.now().getTime() - Date.parse(last) : Infinity;
    if (record?.reading || Math.abs(age) >= SYNC_AFTER_HOURS * 3600000) await sync();
  }
  /** An older connection stops on its last day. Agreeing to the current wording lets the same one go on. */
  async function keepReading() {
    if (view.phase !== 'connected' || view.syncing || !view.here || !connection || keepsReading()) return;
    const id = ++run, { found } = view, { id: connectionId, generation } = connection;
    show(id, connected(found, { syncing: true }));
    try {
      connection = await ports.api.request<Connection>('/v1/health/connections/healthkit/consent', 'POST',
        { connectionId, generation, consentVersion: HEALTH_CONSENT_VERSION, retentionConsent: true }, ports.newKey());
    } catch { show(id, connected(found, { problem: 'agree' })); return; }
    if (alive(id)) await readAll(id);
  }

  /** Note the phone's exact position while the server still answers for it; clearing it later must match. */
  async function locate(id: number, type: HealthType, earlier: boolean) {
    try {
      const { context, checkpoint } = target(record!, type, earlier);
      const at = await source.bindContext({ context, checkpoint, isCurrentSession: () => alive(id) }, 'resume');
      await remember(id, { ...record!, journal: { context, journalId: at.journalId, serial: at.journalSerial } });
    } catch { /* Nothing read here yet, or already disconnected. The last known position is kept. */ }
  }
  async function disconnect() {
    if (view.phase !== 'connected' && view.phase !== 'disconnect_unconfirmed') return;
    const target = connection;
    if (!target) return;
    const id = ++run;
    show(id, { phase: 'disconnecting' });
    // Stop reading and drop anything waiting to upload before telling the server.
    const stopping = [...importers.values()];
    importers = new Map();
    for (const { importer } of stopping) void importer.dispose();
    await source.cancelAll().catch(() => {});
    try {
      const own = record?.connectionId === target.id ? record : null;
      if (!own?.disconnectKey) await remember(id, own ? { ...own, disconnectKey: ports.newKey() } : { version: 1, accountId: ports.accountId,
        connectionId: target.id, connectKey: '', generation: target.generation, reader: null, journal: null, reading: null, disconnectKey: ports.newKey() });
      if (own?.reader && own.generation !== null) await locate(id, own.reading ?? 'workouts', !!own.reading && !!own.readingEarlier);
      await api.disconnect({ connectionId: target.id, generation: target.generation }, record!.disconnectKey!);
    } catch {
      if (!alive(id)) return;
      let stillConnected = true;
      try { stillConnected = (await readConnection())?.id === target.id; } catch { /* Not proved either way. */ }
      if (stillConnected) { show(id, { phase: 'disconnect_unconfirmed' }); return; }
    }
    if (!alive(id)) return;
    connection = null;
    const cleared = await clearPhone(id).catch(() => false);
    const availability = await ports.availability().catch(() => 'build' as const);
    show(id, availability === 'available' ? { phase: 'ready', problem: cleared ? null : 'cleanup', disconnected: true } : { phase: 'unavailable', reason: availability });
  }

  return {
    getSnapshot: () => view,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load, connect, sync, keepUp, keepReading, disconnect,
    dispose() {
      disposed = true; run += 1; listeners.clear();
      for (const { importer } of importers.values()) void importer.dispose();
      importers = new Map();
      void source.dispose().catch(() => {});
    },
  };
}
export type HealthConnection = ReturnType<typeof createHealthConnection>;
