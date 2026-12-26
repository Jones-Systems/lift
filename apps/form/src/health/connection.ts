import { ApiError } from '../api/transport';
import type { HealthKitBindMode, HealthKitCheckpoint, HealthKitIdentity, HealthKitJournalReceipt, HealthKitSourceBinding, HealthKitWaiting, HealthType } from '../native/healthKit.types';
import { createHealthApi, type SessionBoundRequest } from '../wearables/api';
import { createHealthImport } from '../wearables/importer';
import type { FormHealthNative } from '../wearables/native';
import { identityOf, memoryUploadJournal, stoppedConnections, withStop, type HealthDeviceRecord, type HealthDeviceStore } from './device';
import { addDays, dayStart, firstWindow, localDay, nextWindow, type HealthWindow } from './windows';

export const HEALTH_TYPES = ['workouts', 'steps', 'activeEnergy', 'restingHeartRate', 'hrvSdnn', 'sleep', 'bodyMass'] as const satisfies readonly HealthType[];
const METRICS: Record<HealthType, readonly string[]> = {
  workouts: ['workout_duration', 'workout_energy', 'workout_distance'], steps: ['steps'], activeEnergy: ['active_energy'],
  restingHeartRate: ['resting_hr'], hrvSdnn: ['hrv_sdnn'], sleep: ['sleep_asleep', 'sleep_in_bed'], bodyMass: ['body_mass'],
};
/**
 * Names the wording on the connect screen that the person agreed to. Change it when that wording changes.
 * Version 1 promised to stop after its last day, so those connections stop there until the person agrees to go on.
 */
export const HEALTH_CONSENT_VERSION = 'apple-health-connect-v3';
const STOPS_ON_LAST_DAY = 'apple-health-connect-v1';
/** Only these allow reading until the person disconnects, and the server lists them too. Any other wording allows nothing. */
const CONTINUES = new Set(['apple-health-connect-v2', HEALTH_CONSENT_VERSION]);
/** Opening Form syncs by itself when the last sync is older than this. */
export const SYNC_AFTER_HOURS = 6;
/** After syncs that got nowhere, opening Form waits this many minutes before the next. Tapping never waits. */
const RETRY_MINUTES = [1, 15, 60, 360];
/** This phone's place no longer matches the server, or a saved page is unusable. Trying again cannot fix either. */
const PLACE_LOST = new Set(['health_journal_missing', 'health_journal_invalid', 'health_checkpoint_mismatch', 'health_native_contract',
  'health_revision_invalid', 'health_replay_mismatch', 'health_anchor_invalid']);

export type HealthAvailability = 'available' | 'phone' | 'build';
type Connection = { id: string; provider: string; generation: number; connected: boolean; consentVersion: string; lastImportAt: string | null };
export type HealthProblem = 'permission' | 'connect' | 'connect_unconfirmed' | 'sync' | 'reconnect' | 'agree' | 'agree_unconfirmed';
type SyncProblem = Extract<HealthProblem, 'sync' | 'reconnect' | 'agree' | 'agree_unconfirmed'>;
export type HealthView =
  | { phase: 'loading' | 'server_off' | 'load_failed' | 'connecting' | 'disconnecting' | 'disconnect_unconfirmed' }
  /** `leftover`: an ended connection's Apple Health data is still on this phone because clearing it failed. */
  | { phase: 'unavailable'; reason: 'phone' | 'build'; leftover: boolean }
  | { phase: 'ready'; problem: HealthProblem | null; disconnected: boolean; leftover: boolean }
  | { phase: 'connected'; syncing: boolean; problem: SyncProblem | null; lastSyncAt: string | null; leftover: boolean;
      /** Types the last sync could not read, while the others went ahead. `lost` when only reconnecting can help. */
      failed: readonly HealthType[]; lost: boolean;
      /** The time zone days are counted in, and the same again when it no longer matches this phone's. */
      zone: string | null;
      otherZone: string | null;
      /** Null when Form could not tell what it holds. */
      found: Readonly<Record<HealthType, boolean>> | null;
      /** False when another phone made the connection. */
      here: boolean;
      /** The last day an older agreement covers. Null when Form may keep reading, or, once `ended`, when it doesn't know the agreement. */
      readsUntil: string | null; ended: boolean };

export interface HealthSource extends FormHealthNative {
  bindContext(owner: HealthKitSourceBinding, mode: HealthKitBindMode): Promise<HealthKitJournalReceipt>;
  reconcileCheckpoint(): Promise<HealthKitJournalReceipt>;
  /** Drops a page that was turned down, so it is read from Apple Health again and holds nothing else up. */
  discardPage(): Promise<HealthKitJournalReceipt>;
  dispose(): Promise<void>;
}
export type HealthConnectionPorts = {
  accountId: string; sessionGeneration: string; isCurrentSession(): boolean;
  api: SessionBoundRequest; source: HealthSource; store: HealthDeviceStore;
  availability(): Promise<HealthAvailability>;
  /** Removes everything this connection left on the phone, whatever state it is in. */
  erase(identity: HealthKitIdentity, receipt: string): Promise<void>;
  /** The same for every connection of this account, for when the record can't name one. */
  eraseAccount(receipt: string): Promise<void>;
  /** Removes health values that are saved on this phone but not sent. */
  withhold(): Promise<void>;
  waiting(identity: HealthKitIdentity): Promise<HealthKitWaiting | null>;
  newKey(): string; now(): Date; timeZone(): string;
};

const serverOff = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.code === 'health_not_configured');
const unknownEffect = (error: unknown) => !(error instanceof ApiError) || error.effectUnknown;
const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '');
/** The network, the session or the person stopped it, not Apple Health. No other type would do better. */
const stopsEverything = (error: unknown) => (error instanceof ApiError && (error.status === 0 || error.status === 401 || error.status === 429 || error.status >= 500))
  || ['health_cancelled', 'health_backgrounded', 'health_cancel_pending', 'health_module_destroyed', 'health_context_changed', 'health_context_unavailable', 'health_agreement_required'].includes(codeOf(error))
  || (error instanceof Error && ['health_visit_ended', 'health_upload_unconfirmed'].includes(error.message));
/** The page itself was turned down, by the server or by the check before sending it. Sending the same one again cannot work. */
const turnedDown = (error: unknown) => (error instanceof ApiError && !error.effectUnknown && [400, 413, 422].includes(error.status))
  || ['health_native_contract', 'health_revision_invalid', 'health_replay_changed', 'health_incarnation_reused'].includes(codeOf(error))
  || (error instanceof Error && error.message === 'health_native_contract');
/** A time the server wrote, as opposed to anything else that could pass for one. */
const instant = (value: unknown) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;

/** One visit to the Apple Health screen, bound to one sign-in. Nothing asks for permission or reads until connect() or sync(). */
export function createHealthConnection(ports: HealthConnectionPorts) {
  const { source, store } = ports;
  const api = createHealthApi(ports.api, ports);
  let view: HealthView = { phase: 'loading' };
  let record: HealthDeviceRecord | null = null, connection: Connection | null = null;
  let disposed = false, run = 0, attemptedAt = 0;
  /** The server's clock when it was last asked, and how far this phone's was from it. Null when it didn't say. */
  let serverNow: string | null = null, skew = 0;
  /** Windows with a page that was turned down in this sync, and types that were given up because it happened twice. */
  const turned = new Set<string>(), givenUp = new Map<HealthType, unknown>();
  const listeners = new Set<() => void>();
  let importers = new Map<string, { importer: ReturnType<typeof createHealthImport>; unresolved: boolean }>();

  const alive = (id: number) => !disposed && id === run && ports.isCurrentSession();
  function show(id: number, next: HealthView) { if (alive(id)) { view = next; for (const listener of [...listeners]) listener(); } }
  function check(id: number) { if (!alive(id)) throw new Error('health_visit_ended'); }
  async function remember(id: number, next: HealthDeviceRecord | null) { check(id); await store.save(next); record = next && withStop(next); check(id); }

  async function readConnection(): Promise<Connection | null> {
    const { items, now } = await ports.api.request<{ items: Connection[]; now?: string }>('/v1/health/connections');
    // Asked after somebody else has signed in, this is that person's list, and says nothing about this connection.
    if (!ports.isCurrentSession()) throw new Error('health_visit_ended');
    const live = items.filter(item => item.provider === 'healthkit' && item.connected);
    const mine = live.find(item => item.id === record?.connectionId) ?? live[0] ?? null;
    // Without the server's clock nothing is read. The phone's own could be wrong, and skip days for good.
    serverNow = instant(now);
    if (serverNow) skew = Date.parse(serverNow) - ports.now().getTime();
    return mine;
  }
  const time = () => ports.now().getTime() + skew;
  const own = () => record !== null && record.connectionId === connection?.id && record.reader !== null;
  const windowOf = (type: HealthType) => record!.windows?.[type]
    ?? { from: record!.reader!.from, to: record!.reader!.to, earlier: record!.earlier?.from ?? null };
  async function readFound(): Promise<Readonly<Record<HealthType, boolean>> | null> {
    const reader = own() ? record!.reader : null, readTo = reader ? Math.max(...HEALTH_TYPES.map(type => Date.parse(windowOf(type).to))) : Infinity;
    // The last month read. After a long gap, that is not the last month on the calendar.
    const to = localDay(Math.min(time(), readTo), reader?.timeZone ?? ports.timeZone()), from = addDays(to, -30);
    try {
      const { items } = await ports.api.request<{ items: { selected: { metric: string; provider: string } }[] }>(`/v1/health/summary?from=${from}&to=${to}`);
      const held = new Set(items.filter(item => item.selected.provider === 'healthkit').map(item => item.selected.metric));
      return Object.fromEntries(HEALTH_TYPES.map(type => [type, METRICS[type].some(metric => held.has(metric))])) as Record<HealthType, boolean>;
    } catch { return null; }
  }
  const keepsReading = () => connection !== null && CONTINUES.has(connection.consentVersion);
  /** An older agreement ended, or this version doesn't know the agreement. Either clock is enough to stop. */
  const ended = () => own() && !keepsReading() && (connection!.consentVersion !== STOPS_ON_LAST_DAY
    || Math.max(time(), ports.now().getTime()) >= Date.parse(record!.reader!.to));
  function otherZone(): string | null {
    const zone = own() ? record!.reader!.timeZone : null, here = ports.timeZone(), today = localDay(time(), here);
    return zone && zone !== here && dayStart(today, zone) !== dayStart(today, here) ? zone : null;
  }
  function connected(found: Readonly<Record<HealthType, boolean>> | null, extra: { syncing?: boolean; problem?: SyncProblem | null; failed?: readonly HealthType[]; lost?: boolean } = {}): HealthView {
    const here = own(), last = here && connection!.consentVersion === STOPS_ON_LAST_DAY ? record!.reader!.to : null;
    // What could not be read last time is still missing after Form is opened again.
    const kept = here ? record!.failed ?? [] : [], gone = here && !!record!.lost?.length, none = kept.length === HEALTH_TYPES.length;
    return { phase: 'connected', syncing: false, problem: none ? (gone ? 'reconnect' : 'sync') : null, failed: none ? [] : kept, lost: gone, found, here, zone: here ? record!.reader!.timeZone : null, otherZone: otherZone(),
      lastSyncAt: (here && record!.syncedAt) || (connection?.lastImportAt ?? null), leftover: record !== null && record.connectionId !== connection?.id,
      readsUntil: last && new Date(Date.parse(last) - 1).toISOString(), ended: ended(), ...extra };
  }

  async function erasePhone(): Promise<boolean> {
    if (!record) return true;
    const identity = identityOf(record), key = record.disconnectKey!;
    try {
      if (identity) await ports.erase(identity, key);
      // Without the details that name its files, only the files can say. A connection never confirmed has read nothing.
      else if (!record.reader) await ports.eraseAccount(key);
      return true;
    } catch { return false; }
  }
  /** Marks the record's connection as over, for good. What this phone can't save still holds until Form is closed. */
  function stop(key = record!.disconnectKey ?? stoppedConnections.get(record!.connectionId) ?? ports.newKey()): void {
    stoppedConnections.set(record!.connectionId, key);
    record = { ...record!, disconnectKey: key };
    void store.save(record).catch(() => {});
  }
  /** Drops everything read but not sent from memory. */
  function stopReading(): void {
    for (const { importer } of importers.values()) void importer.dispose();
    importers = new Map();
    void source.cancelAll().catch(() => {});
  }
  /**
   * The connection is over. Its record stays until this phone is clear, so clearing is tried again later.
   * This goes on after the screen is closed, because nothing else would finish it.
   */
  async function clearPhone(): Promise<boolean> {
    if (!record) return true;
    stop();
    const { connectionId } = record;
    if (!await erasePhone()) return false;
    try { await store.forget(connectionId); } catch { return false; }
    if (record?.connectionId === connectionId) record = null;
    return true;
  }
  /** Whether the server has ended the connection. The key makes asking again harmless. */
  async function endOnServer(target: Connection, key: string): Promise<boolean> {
    try { await api.disconnect({ connectionId: target.id, generation: target.generation }, key); return true; }
    catch {
      try { return (await readConnection())?.id !== target.id; } catch { return false; /* Not proved either way. */ }
    }
  }
  async function loadRecord(id: number) {
    let held: HealthDeviceRecord | null;
    try { held = await store.load(); }
    catch (error) {
      if (codeOf(error) !== 'health_record_unreadable') throw error;
      // It can't say which connection it was for, so whatever this account has here goes.
      held = { version: 1, accountId: ports.accountId, connectionId: '', connectKey: '', generation: null, reader: null, disconnectKey: ports.newKey() };
    }
    check(id);
    record = held && withStop(held);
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
      await loadRecord(id);
      // What an ended connection left here needs no server to be removed.
      if (record?.disconnectKey) await erasePhone();
      connection = await readConnection();
      check(id);
      // Never confirmed, or already disconnected here or on another phone.
      if (record && connection?.id !== record.connectionId) { stopReading(); await clearPhone(); }
      const ended = connection && ((record?.connectionId === connection.id ? record.disconnectKey : null) ?? stoppedConnections.get(connection.id));
      if (!connection) show(id, availability === 'available' ? { phase: 'ready', problem: null, disconnected: false, leftover: record !== null }
        : { phase: 'unavailable', reason: availability, leftover: record !== null });
      // The person already asked for this, so it is sent again without asking them twice.
      else if (ended) { if (await endOnServer(connection, ended)) await disconnected(id); else show(id, { phase: 'disconnect_unconfirmed' }); }
      else {
        if (record?.connectionId === connection.id && record.generation === null) await remember(id, { ...record, generation: connection.generation });
        show(id, connected(await readFound()));
      }
    } catch (error) {
      show(id, availability !== 'available' ? { phase: 'unavailable', reason: availability, leftover: !!record?.disconnectKey }
        : { phase: serverOff(error) ? 'server_off' : 'load_failed' });
    }
  }

  async function connect() {
    if (view.phase !== 'ready') return;
    const id = ++run;
    const ready = (problem: HealthProblem | null, leftover = false) => show(id, { phase: 'ready', problem, disconnected: false, leftover });
    show(id, { phase: 'connecting' });
    // A new connection replaces the record, and with it the only way to find what an ended one left here.
    if (record?.disconnectKey && !await clearPhone()) { ready(null, true); return; }
    try { await source.requestRead([...HEALTH_TYPES]); } catch { ready('permission'); return; }
    try {
      check(id);
      const live = await readConnection();
      check(id);
      if (live && live.id !== record?.connectionId) { connection = live; show(id, connected(await readFound())); return; }
      if (!serverNow) { show(id, { phase: 'server_off' }); return; }
    } catch (error) {
      if (serverOff(error)) show(id, { phase: 'server_off' }); else ready(record ? 'connect_unconfirmed' : 'connect');
      return;
    }
    try {
      check(id);
      const now = new Date(time()), timeZone = ports.timeZone();
      // An unconfirmed attempt keeps its original identity and key, so it can only ever make one connection.
      if (!record || record.disconnectKey || record.generation !== null) await remember(id, { version: 1, accountId: ports.accountId,
        connectionId: ports.newKey(), connectKey: ports.newKey(), generation: null, disconnectKey: null,
        reader: { deviceGeneration: ports.newKey(), ...firstWindow(now, timeZone), timeZone } });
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
      // Another phone connected first.
      if (codeOf(error) === 'health_connection_exists') { await readState(); return; }
      ready(unknownEffect(error) ? 'connect_unconfirmed' : 'connect');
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
      if (!ports.isCurrentSession() || !['health_journal_missing', 'health_reconciliation_required'].includes(codeOf(failure))) break;
    }
    throw failure;
  }
  function target(held: HealthDeviceRecord, type: HealthType, { from, to }: HealthWindow): Pick<HealthKitSourceBinding, 'context' | 'checkpoint'> {
    const { deviceGeneration, timeZone } = held.reader!, generation = held.generation!;
    const query = new URLSearchParams({ connectionId: held.connectionId, generation: String(generation), type, from, to });
    return {
      context: { accountId: ports.accountId, sessionGeneration: ports.sessionGeneration, connectionId: held.connectionId, generation,
        deviceGeneration, type, from, to, timeZone, normalizationVersion: 1 },
      checkpoint: { read: () => ports.api.request<HealthKitCheckpoint>(`/v1/health/connections/healthkit/checkpoint?${query}`) },
    };
  }
  /** A page that was turned down is dropped and read again, once per sync however many times that window comes up. */
  async function readWindow(id: number, type: HealthType, window: HealthWindow) {
    const key = `${type} ${window.from}`;
    for (;;) {
      if (givenUp.has(type)) throw givenUp.get(type);
      try { await readPages(id, type, window); return; }
      catch (error) {
        check(id);
        if (!turnedDown(error)) throw error;
        if (turned.has(key)) givenUp.set(type, error);
        turned.add(key);
        try { await source.discardPage(); } catch { throw error; }
        check(id);
      }
    }
  }
  async function readPages(id: number, type: HealthType, window: HealthWindow) {
    const held = record!, { context, checkpoint } = target(held, type, window), key = `${type} ${context.from}`;
    const input = { connectionId: held.connectionId, generation: context.generation, type, from: context.from, to: context.to };
    let entry = importers.get(key);
    if (!entry) {
      entry = { unresolved: false, importer: createHealthImport({ native: source, api, configured: true, session: ports, newKey: ports.newKey,
        consentCurrent: () => !disposed && record?.connectionId === held.connectionId && record.disconnectKey === null && !ended(),
        isUnknown: unknownEffect, journal: memoryUploadJournal(), onUnresolved() {},
        reconcileCheckpoint: async () => ({ cursor: (await source.reconcileCheckpoint()).cursor }) }) };
      importers.set(key, entry);
    }
    const owner = { context, checkpoint, isCurrentSession: () => alive(id) && !ended() };
    try {
      let receipt = await bind(owner, started(held));
      check(id);
      if (!started(held)) await remember(id, { ...record!, started: true });
      if (entry.unresolved) {
        // If the retry is refused, the upload is settled: it was not saved, and nothing is left to retry.
        entry.unresolved = false;
        const retried = await entry.importer.retryUnknown();
        check(id);
        if (retried.status !== 'complete') { entry.unresolved = retried.status === 'unknown'; throw new Error('health_upload_unconfirmed'); }
        receipt = await source.reconcileCheckpoint();
      }
      const result = await entry.importer.refresh({ ...input, cursor: receipt.cursor });
      check(id);
      if (result.status === 'unknown') { entry.unresolved = true; throw new Error('health_upload_unconfirmed'); }
      if (result.status !== 'complete' && result.status !== 'unknown_no_accessible_data') throw new Error('health_read_stopped');
    } finally {
      if (!entry.unresolved && importers.get(key) === entry) importers.delete(key);
    }
  }
  const started = (held: HealthDeviceRecord) => !!held.started || !!held.journal;

  /**
   * Reads one type up to today: the window before the newest for late changes, then the newest, opening the next while one is over.
   * A window is left behind only after a read that began once it was over, by the server's clock and not this phone's,
   * so no entry from its last hours is missed. Each type moves on by itself, so one that keeps failing holds up no other.
   */
  async function readType(id: number, type: HealthType, now: string) {
    const { earlier, from } = windowOf(type);
    if (earlier) await readWindow(id, type, { from: earlier, to: from });
    for (;;) {
      const window = windowOf(type);
      await readWindow(id, type, window);
      if (!keepsReading() || Date.parse(now) < Date.parse(window.to)) return;
      await remember(id, { ...record!, windows: { ...record!.windows, [type]: { ...nextWindow(window, record!.reader!.timeZone), earlier: window.from } } });
    }
  }
  type Outcome = { failed: HealthType[]; lost: boolean; progress: boolean; done: boolean; error: unknown };
  /** A round reads every type once. An interrupted one carries on with the types it had left and then counts as done. */
  async function readTypes(id: number, asked: boolean, outcome: Outcome) {
    const latest = await readConnection();
    check(id);
    if (latest?.id !== record!.connectionId) throw new Error('health_connection_gone');
    connection = latest;
    if (ended()) return;
    if (!serverNow) throw new Error('health_server_clock_missing');
    const now = serverNow, waiting = async () => started(record!) ? ports.waiting(identityOf(record!)!) : null;
    // A saved page is finished first. The phone refuses every other read until then.
    const page = await waiting();
    check(id);
    if (page) {
      try { await readWindow(id, page.type, { from: page.from, to: page.to }); outcome.progress = true; }
      // Once the page is out of the way, the round below reads that type or names it as failed.
      catch (error) { check(id); if (stopsEverything(error) || await waiting()) throw error; }
    }
    for (let resumed = !!record!.todo?.length; ; resumed = false) {
      if (!resumed) await remember(id, { ...record!, todo: [...HEALTH_TYPES], since: now });
      for (const type of record!.todo!) {
        // The agreement can end partway. What is left waits for the person to agree again.
        if (ended()) return;
        // Saved with the round, so a visit that is cut short does not forget what could not be read.
        const without = (types: HealthType[] | undefined) => (types ?? []).filter(item => item !== type);
        let failed = without(record!.failed), lost = without(record!.lost);
        try { await readType(id, type, now); outcome.progress = true; }
        catch (error) {
          check(id);
          if (stopsEverything(error) || await waiting()) throw error;
          outcome.error = error;
          failed = [...failed, type];
          if (PLACE_LOST.has(codeOf(error))) lost = [...lost, type];
        }
        await remember(id, { ...record!, failed, lost, todo: record!.todo!.filter(item => item !== type) });
      }
      outcome.failed = record!.failed ?? []; outcome.lost = !!record!.lost?.length;
      if (outcome.failed.length === HEALTH_TYPES.length) throw outcome.error ?? new Error('health_read_failed');
      await remember(id, { ...record!, todo: null, syncedAt: record!.since ?? null });
      outcome.done = true;
      // Finishing a round begun earlier leaves its first types out of date. Someone who taps Sync wants every type.
      if (!resumed || (!asked && Date.parse(now) - Date.parse(record!.syncedAt ?? now) < SYNC_AFTER_HOURS * 3600000)) return;
    }
  }
  async function readAll(id: number, asked = true) {
    const before = view.phase === 'connected' ? view.found : null, outcome: Outcome = { failed: [], lost: false, progress: false, done: false, error: null };
    turned.clear(); givenUp.clear();
    show(id, connected(before, { syncing: true, problem: null, failed: [], lost: false }));
    let problem: SyncProblem | null = null;
    try { await readTypes(id, asked, outcome); }
    catch (error) {
      // Form was closed. That says nothing about whether the next try will work.
      if (['health_cancelled', 'health_backgrounded'].includes(codeOf(error))) outcome.progress = true;
      problem = PLACE_LOST.has(codeOf(error)) ? 'reconnect' : outcome.done && !asked ? null : 'sync';
    }
    if (!alive(id)) return;
    try {
      connection = await readConnection();
      if (connection?.id !== record?.connectionId) { await readState(); return; }
    } catch { /* Keep the last confirmed state. */ }
    if (!alive(id)) return;
    if (ended()) problem = null;
    await remember(id, { ...record!, tries: problem && !outcome.progress ? (record!.tries ?? 0) + 1 : 0, triedAt: ports.now().getTime() }).catch(() => {});
    show(id, connected(await readFound(), { problem, failed: problem ? [] : outcome.failed, lost: outcome.lost }));
  }
  async function sync(asked = true) {
    if (view.phase !== 'connected' || view.syncing || !view.here) return;
    // The screen may have been open since before an older agreement ended.
    if (ended()) { if (!view.ended) show(run, connected(view.found)); return; }
    attemptedAt = ports.now().getTime();
    await readAll(++run, asked);
  }
  /** Sync without being asked. It does nothing, and asks the server nothing, unless this phone made a connection. */
  async function keepUp() {
    if (view.phase === 'connecting' || view.phase === 'disconnecting' || (view.phase === 'connected' && view.syncing)) return;
    const since = (at: number) => Math.abs(ports.now().getTime() - at);
    if (since(attemptedAt) < RETRY_MINUTES[0] * 60000) return;
    let held: HealthDeviceRecord | null = null;
    try { held = await store.load(); }
    catch (error) { if (codeOf(error) === 'health_record_unreadable') { attemptedAt = ports.now().getTime(); await load(); } return; }
    if (disposed || !held?.reader || held.generation === null) return;
    // Ended but not yet confirmed or cleared. Loading tries both again.
    if (held.disconnectKey) { attemptedAt = ports.now().getTime(); await load(); return; }
    if (held.tries && since(held.triedAt ?? 0) < RETRY_MINUTES[Math.min(held.tries, RETRY_MINUTES.length) - 1] * 60000) return;
    if (view.phase !== 'connected') await load();
    if (view.phase === 'load_failed' && record) {
      await remember(run, { ...record, tries: (record.tries ?? 0) + 1, triedAt: ports.now().getTime() }).catch(() => {});
      return;
    }
    if (view.phase !== 'connected' || !view.here || !keepsReading()) return;
    // The first read belongs to someone tapping Connect or Sync. A disconnect this phone could not save looks the same.
    if (!record || !started(record)) return;
    const last = view.lastSyncAt, age = last ? time() - Date.parse(last) : Infinity;
    if (record?.todo?.length || Math.abs(age) >= SYNC_AFTER_HOURS * 3600000) await sync(false);
  }
  /** An older connection stops on its last day. Agreeing to the current wording lets the same one go on. */
  async function keepReading() {
    if (view.phase !== 'connected' || view.syncing || !view.here || !connection || keepsReading()) return;
    const id = ++run, { found } = view, { id: connectionId, generation } = connection;
    show(id, connected(found, { syncing: true, problem: null, failed: [], lost: false }));
    try {
      connection = await ports.api.request<Connection>('/v1/health/connections/healthkit/consent', 'POST',
        { connectionId, generation, consentVersion: HEALTH_CONSENT_VERSION, retentionConsent: true }, ports.newKey());
    } catch (error) {
      // The reply may be all that was lost. Only the server knows whether the agreement was saved.
      const known = await readConnection().catch(() => null);
      if (!alive(id)) return;
      if (known?.id === connectionId) connection = known;
      if (!keepsReading()) { show(id, connected(found, { problem: known || !unknownEffect(error) ? 'agree' : 'agree_unconfirmed' })); return; }
    }
    if (alive(id)) await readAll(id);
  }

  async function disconnect() {
    if (view.phase !== 'connected' && view.phase !== 'disconnect_unconfirmed') return;
    const target = connection;
    if (!target) return;
    const id = ++run;
    show(id, { phase: 'disconnecting' });
    const key = (record?.connectionId === target.id ? record.disconnectKey : null) ?? stoppedConnections.get(target.id) ?? ports.newKey();
    stoppedConnections.set(target.id, key);
    // Nothing below waits for the screen, and the stop is saved first, so closing Form now can't undo it.
    // An earlier connection's record stays while its files do, because it is the only way to find them.
    if (record?.connectionId === target.id) stop(key);
    stopReading();
    if (record && record.connectionId !== target.id) await clearPhone();
    if (!record) {
      record = { version: 1, accountId: ports.accountId, connectionId: target.id, connectKey: '', generation: target.generation, reader: null, disconnectKey: key };
      void store.save(record).catch(() => {});
    }
    // This phone reads nothing more under this connection, whatever the server answers, so its copy goes now.
    await erasePhone();
    if (await endOnServer(target, key)) await disconnected(id); else show(id, { phase: 'disconnect_unconfirmed' });
  }
  async function disconnected(id: number) {
    connection = null;
    const leftover = !await clearPhone();
    const availability = await ports.availability().catch(() => 'build' as const);
    show(id, availability === 'available' ? { phase: 'ready', problem: null, disconnected: true, leftover } : { phase: 'unavailable', reason: availability, leftover });
  }

  /** Tries again to remove what an ended connection left on this phone. */
  async function clear() {
    if (!('leftover' in view) || !view.leftover) return;
    const id = run, cleared = await clearPhone();
    if (cleared && 'leftover' in view) show(id, { ...view, leftover: false });
  }

  return {
    getSnapshot: () => view,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load, connect, sync: () => sync(), keepUp, keepReading, disconnect, clear,
    dispose() {
      disposed = true; run += 1; listeners.clear();
      for (const { importer } of importers.values()) void importer.dispose();
      importers = new Map();
      // Whoever uses this phone next must not find what was read but not sent.
      void source.dispose().catch(() => {}).then(() => ports.withhold()).catch(() => {});
    },
  };
}
export type HealthConnection = ReturnType<typeof createHealthConnection>;
