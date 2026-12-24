import { ApiError } from '../api/transport';
import type { HealthKitBindMode, HealthKitCheckpoint, HealthKitJournalReceipt, HealthKitQueryContext, HealthKitSourceBinding, HealthType } from '../native/healthKit.types';
import { createHealthApi, type SessionBoundRequest } from '../wearables/api';
import { createHealthImport } from '../wearables/importer';
import type { FormHealthNative } from '../wearables/native';
import { memoryUploadJournal, type HealthDeviceRecord, type HealthDeviceStore } from './device';

export const HEALTH_TYPES = ['workouts', 'steps', 'activeEnergy', 'restingHeartRate', 'hrvSdnn', 'sleep', 'bodyMass'] as const satisfies readonly HealthType[];
const METRICS: Record<HealthType, readonly string[]> = {
  workouts: ['workout_duration', 'workout_energy', 'workout_distance'], steps: ['steps'], activeEnergy: ['active_energy'],
  restingHeartRate: ['resting_hr'], hrvSdnn: ['hrv_sdnn'], sleep: ['sleep_asleep', 'sleep_in_bed'], bodyMass: ['body_mass'],
};
/** Names the wording on the connect screen that the person agreed to. Change it when that wording changes. */
export const HEALTH_CONSENT_VERSION = 'apple-health-connect-v1';
/** The phone reader accepts one fixed window of at most 31 days for each connection. */
export const DAYS_BACK = 14;
export const DAYS_AHEAD = 17;

export type HealthAvailability = 'available' | 'phone' | 'build';
type Connection = { id: string; provider: string; generation: number; connected: boolean; lastImportAt: string | null };
export type HealthProblem = 'permission' | 'connect' | 'connect_unconfirmed' | 'sync' | 'cleanup';
export type HealthView =
  | { phase: 'loading' | 'server_off' | 'load_failed' | 'connecting' | 'disconnecting' | 'disconnect_unconfirmed' }
  | { phase: 'unavailable'; reason: 'phone' | 'build' }
  | { phase: 'ready'; problem: HealthProblem | null; disconnected: boolean }
  | { phase: 'connected'; syncing: boolean; problem: 'sync' | null; lastSyncAt: string | null;
      /** Null when Form could not tell what it holds. */
      found: Readonly<Record<HealthType, boolean>> | null;
      /** Last day this connection can read; null when another phone made the connection. */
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
const midnight = (now: Date, days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString();
const localDay = (iso: string) => { const d = new Date(iso); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

/** One visit to the Apple Health screen, bound to one sign-in. Nothing asks for permission or reads until connect() or sync(). */
export function createHealthConnection(ports: HealthConnectionPorts) {
  const { source, store } = ports;
  const api = createHealthApi(ports.api, ports);
  let view: HealthView = { phase: 'loading' };
  let record: HealthDeviceRecord | null = null, connection: Connection | null = null;
  let disposed = false, run = 0;
  const listeners = new Set<() => void>();
  let importers = new Map<HealthType, { importer: ReturnType<typeof createHealthImport>; unresolved: boolean }>();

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
    const now = ports.now(), reader = record?.reader;
    const from = localDay(reader?.from ?? midnight(now, -DAYS_BACK - DAYS_AHEAD)), to = localDay(reader?.to ?? midnight(now, 1));
    try {
      const { items } = await ports.api.request<{ items: { selected: { metric: string; provider: string } }[] }>(`/v1/health/summary?from=${from}&to=${to}`);
      const held = new Set(items.filter(item => item.selected.provider === 'healthkit').map(item => item.selected.metric));
      return Object.fromEntries(HEALTH_TYPES.map(type => [type, METRICS[type].some(metric => held.has(metric))])) as Record<HealthType, boolean>;
    } catch { return null; }
  }
  const windowEnded = () => !!record?.reader && ports.now().toISOString() >= record.reader.to;
  function connected(found: Readonly<Record<HealthType, boolean>> | null, extra: { syncing?: boolean; problem?: 'sync' | null } = {}): HealthView {
    return { phase: 'connected', syncing: false, problem: null, lastSyncAt: connection?.lastImportAt ?? null, found,
      readsUntil: record?.reader ? new Date(Date.parse(record.reader.to) - 1).toISOString() : null, ended: windowEnded(), ...extra };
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

  async function load() {
    const id = ++run;
    show(id, { phase: 'loading' });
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
      const now = ports.now();
      // An unconfirmed attempt keeps its original identity and key, so it can only ever make one connection.
      if (!record || record.disconnectKey || record.generation !== null) await remember(id, { version: 1, accountId: ports.accountId,
        connectionId: ports.newKey(), connectKey: ports.newKey(), generation: null, journal: null, reading: null, disconnectKey: null,
        reader: { deviceGeneration: ports.newKey(), from: midnight(now, -DAYS_BACK), to: midnight(now, DAYS_AHEAD), timeZone: ports.timeZone() } });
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

  async function bind(owner: HealthKitSourceBinding): Promise<HealthKitJournalReceipt> {
    let failure: unknown;
    // Resuming and adding a type change nothing when they do not apply; the reader itself refuses to replace a position.
    for (const mode of ['resume', 'create_stream', 'create_connection'] as const) {
      try { return await source.bindContext(owner, mode); } catch (error) { failure = error; }
      if (!ports.isCurrentSession()) break;
    }
    throw failure;
  }
  function target(held: HealthDeviceRecord, type: HealthType): Pick<HealthKitSourceBinding, 'context' | 'checkpoint'> {
    const reader = held.reader!, generation = held.generation!;
    const query = new URLSearchParams({ connectionId: held.connectionId, generation: String(generation), type, from: reader.from, to: reader.to });
    return {
      context: { accountId: ports.accountId, sessionGeneration: ports.sessionGeneration, connectionId: held.connectionId, generation,
        deviceGeneration: reader.deviceGeneration, type, from: reader.from, to: reader.to, timeZone: reader.timeZone, normalizationVersion: 1 },
      checkpoint: { read: () => ports.api.request<HealthKitCheckpoint>(`/v1/health/connections/healthkit/checkpoint?${query}`) },
    };
  }
  async function readType(id: number, type: HealthType) {
    await remember(id, { ...record!, reading: type });
    const held = record!, { context, checkpoint } = target(held, type);
    const input = { connectionId: held.connectionId, generation: context.generation, type, from: context.from, to: context.to };
    let entry = importers.get(type);
    if (!entry) {
      entry = { unresolved: false, importer: createHealthImport({ native: source, api, configured: true, session: ports, newKey: ports.newKey,
        consentCurrent: () => !disposed && record?.connectionId === held.connectionId && record.disconnectKey === null,
        isUnknown: unknownEffect, journal: memoryUploadJournal(), onUnresolved() {},
        reconcileCheckpoint: async () => ({ cursor: (await source.reconcileCheckpoint()).cursor }) }) };
      importers.set(type, entry);
    }
    const owner = { context, checkpoint, isCurrentSession: () => alive(id) };
    try {
      let receipt = await bind(owner);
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
    } catch (error) {
      if (!entry.unresolved) importers.delete(type);
      throw error;
    }
  }
  async function readAll(id: number) {
    const before = view.phase === 'connected' ? view.found : null;
    show(id, connected(before, { syncing: true }));
    let problem: 'sync' | null = null;
    const interrupted = record?.reading;
    try { for (const type of [...HEALTH_TYPES].sort((a, b) => Number(b === interrupted) - Number(a === interrupted))) await readType(id, type); }
    catch { problem = 'sync'; }
    if (!alive(id)) return;
    try { connection = await readConnection() ?? connection; } catch { /* Keep the last confirmed time. */ }
    show(id, connected(await readFound(), { problem }));
  }
  async function sync() {
    if (view.phase !== 'connected' || view.syncing || view.ended || view.readsUntil === null) return;
    await readAll(++run);
  }

  /** Note the phone's exact position while the server still answers for it; clearing it later must match. */
  async function locate(id: number, type: HealthType) {
    try {
      const { context, checkpoint } = target(record!, type);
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
      if (own?.reader && own.generation !== null) await locate(id, own.reading ?? 'workouts');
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
    load, connect, sync, disconnect,
    dispose() {
      disposed = true; run += 1; listeners.clear();
      for (const { importer } of importers.values()) void importer.dispose();
      importers = new Map();
      void source.dispose().catch(() => {});
    },
  };
}
export type HealthConnection = ReturnType<typeof createHealthConnection>;
