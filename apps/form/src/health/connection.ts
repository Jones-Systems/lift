import { ApiError } from '../api/transport';
import type { HealthKitBindMode, HealthKitCheckpoint, HealthKitIdentity, HealthKitJournalReceipt, HealthKitSourceBinding, HealthKitWaiting, HealthType } from '../native/healthKit.types';
import { createHealthApi, type SessionBoundRequest } from '../wearables/api';
import { createHealthImport } from '../wearables/importer';
import type { FormHealthNative } from '../wearables/native';
import { identityOf, memoryUploadJournal, type HealthDeviceRecord, type HealthDeviceStore } from './device';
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
/** Only these allow reading until the person disconnects. An agreement this version doesn't know allows nothing. */
const CONTINUES = new Set(['apple-health-connect-v2', HEALTH_CONSENT_VERSION]);
/** Opening Form syncs by itself when the last sync is older than this. */
export const SYNC_AFTER_HOURS = 6;
/** After syncs that got nowhere, opening Form waits this many minutes before the next. Tapping never waits. */
const RETRY_MINUTES = [1, 15, 60, 360];
/** This phone's place no longer matches the server, or a saved page is unusable. Trying again cannot fix either. */
const PLACE_LOST = new Set(['health_journal_missing', 'health_journal_invalid', 'health_checkpoint_mismatch', 'health_native_contract',
  'health_revision_invalid', 'health_replay_mismatch', 'health_anchor_invalid']);

/**
 * Connections the person has ended, with the key that tells the server. It outlives the screen, because this phone may
 * have failed to save it, and nothing may be sent again until the disconnect is confirmed.
 */
const ending = new Map<string, string>();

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
  /** Drops a page that can never be sent, so it is read from Apple Health again and holds nothing else up. */
  discardPage(): Promise<HealthKitJournalReceipt>;
  dispose(): Promise<void>;
}
export type HealthConnectionPorts = {
  accountId: string; sessionGeneration: string; isCurrentSession(): boolean;
  api: SessionBoundRequest; source: HealthSource; store: HealthDeviceStore;
  availability(): Promise<HealthAvailability>;
  /** Removes everything this connection left on the phone, whatever state it is in. */
  erase(identity: HealthKitIdentity, receipt: string): Promise<void>;
  /** The same for every connection of this account, for when the record that names one can't be read. */
  eraseAccount(receipt: string): Promise<void>;
  waiting(identity: HealthKitIdentity): Promise<HealthKitWaiting | null>;
  newKey(): string; now(): Date; timeZone(): string;
};

const serverOff = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.code === 'health_not_configured');
const unknownEffect = (error: unknown) => !(error instanceof ApiError) || error.effectUnknown;
const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? '');
/** The network, the session or the person stopped it, not Apple Health. No other type would do better. */
const stopsEverything = (error: unknown) => (error instanceof ApiError && (error.status === 0 || error.status === 401 || error.status === 429 || error.status >= 500))
  || ['health_cancelled', 'health_backgrounded', 'health_cancel_pending', 'health_module_destroyed', 'health_context_changed', 'health_context_unavailable'].includes(codeOf(error))
  || (error instanceof Error && ['health_visit_ended', 'health_upload_unconfirmed'].includes(error.message));
/** The page itself was turned down, here or by the server. Sending the same one again cannot work. */
const turnedDown = (error: unknown) => (error instanceof ApiError && !error.effectUnknown && [400, 413, 422].includes(error.status))
  || codeOf(error) === 'health_native_contract' || (error instanceof Error && error.message === 'health_native_contract');

/** One visit to the Apple Health screen, bound to one sign-in. Nothing asks for permission or reads until connect() or sync(). */
export function createHealthConnection(ports: HealthConnectionPorts) {
  const { source, store } = ports;
  const api = createHealthApi(ports.api, ports);
  let view: HealthView = { phase: 'loading' };
  let record: HealthDeviceRecord | null = null, connection: Connection | null = null;
  let disposed = false, run = 0, attemptedAt = 0;
  /** There is a record on this phone that can't be read, so it can't say which connection's files are here. */
  let unreadable = false;
  /** The server's clock when it was last asked, and how far this phone's was from it. Null from a server too old to say. */
  let serverNow: string | null = null, skew = 0;
  const listeners = new Set<() => void>();
  let importers = new Map<string, { importer: ReturnType<typeof createHealthImport>; unresolved: boolean }>();

  const alive = (id: number) => !disposed && id === run && ports.isCurrentSession();
  function show(id: number, next: HealthView) { if (alive(id)) { view = next; for (const listener of [...listeners]) listener(); } }
  function check(id: number) { if (!alive(id)) throw new Error('health_visit_ended'); }
  async function remember(id: number, next: HealthDeviceRecord | null) { check(id); await store.save(next); record = next; check(id); }
  /** For what must hold even if this phone cannot save it. */
  async function keep(id: number, next: HealthDeviceRecord) { check(id); record = next; await store.save(next).catch(() => {}); check(id); }
  async function loadRecord(id: number) {
    let held: HealthDeviceRecord | null = null, failed = false;
    try { held = await store.load(); } catch (error) { if (codeOf(error) !== 'health_record_unreadable') throw error; failed = true; }
    check(id);
    record = held; unreadable = failed;
    const key = held && !held.disconnectKey ? ending.get(held.connectionId) : undefined;
    if (held && key) await keep(id, { ...held, disconnectKey: key });
  }

  async function readConnection(): Promise<Connection | null> {
    const { items, now } = await ports.api.request<{ items: Connection[]; now?: string }>('/v1/health/connections');
    const live = items.filter(item => item.provider === 'healthkit' && item.connected);
    const mine = live.find(item => item.id === record?.connectionId) ?? live[0] ?? null;
    // Without the server's clock nothing is read. The phone's own could be wrong, and skip days for good.
    serverNow = now ?? null;
    if (now) skew = Date.parse(now) - ports.now().getTime();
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
  const ended = () => own() && !keepsReading() && (connection!.consentVersion !== STOPS_ON_LAST_DAY || Math.max(time(), ports.now().getTime()) >= Date.parse(record!.reader!.to));
  function otherZone(): string | null {
    const zone = own() ? record!.reader!.timeZone : null, here = ports.timeZone(), today = localDay(time(), here);
    return zone && zone !== here && dayStart(today, zone) !== dayStart(today, here) ? zone : null;
  }
  function connected(found: Readonly<Record<HealthType, boolean>> | null, extra: { syncing?: boolean; problem?: SyncProblem | null; failed?: readonly HealthType[]; lost?: boolean } = {}): HealthView {
    const here = own(), last = here && connection!.consentVersion === STOPS_ON_LAST_DAY ? record!.reader!.to : null;
    // What could not be read last time is still missing after Form is opened again.
    const kept = here ? record!.failed ?? [] : [], gone = here && !!record!.lost?.length, none = kept.length === HEALTH_TYPES.length;
    return { phase: 'connected', syncing: false, problem: none ? (gone ? 'reconnect' : 'sync') : null,
      failed: none ? [] : kept, lost: gone, found, here, zone: here ? record!.reader!.timeZone : null, otherZone: otherZone(),
      lastSyncAt: (here && record!.syncedAt) || (connection?.lastImportAt ?? null), leftover: unreadable || (record !== null && record.connectionId !== connection?.id),
      readsUntil: last && new Date(Date.parse(last) - 1).toISOString(), ended: ended(), ...extra };
  }

  async function erasePhone(): Promise<boolean> {
    const identity = record && identityOf(record);
    if (!identity) return true;
    try { await ports.erase(identity, record!.disconnectKey!); return true; } catch { return false; }
  }
  /** The connection is over. Its record stays until this phone is clear, so clearing is tried again later. */
  async function clearPhone(id: number): Promise<boolean> {
    if (record && !record.disconnectKey) await keep(id, { ...record, disconnectKey: ports.newKey() });
    try { if (unreadable) await ports.eraseAccount(ports.newKey()); } catch { return false; }
    if (!await erasePhone()) return false;
    try { await remember(id, null); } catch (error) { check(id); return false; }
    unreadable = false;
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
      await loadRecord(id);
      connection = await readConnection();
      check(id);
      // Never confirmed, or already disconnected here or on another phone.
      if (unreadable || (record && connection?.id !== record.connectionId)) await clearPhone(id);
      if (!connection) show(id, availability === 'available' ? { phase: 'ready', problem: null, disconnected: false, leftover: unreadable || record !== null }
        : { phase: 'unavailable', reason: availability, leftover: unreadable || record !== null });
      else if (ending.has(connection.id) || (record?.disconnectKey && record.connectionId === connection.id)) { if (record?.disconnectKey) await erasePhone(); show(id, { phase: 'disconnect_unconfirmed' }); }
      else {
        if (record?.connectionId === connection.id && record.generation === null) await remember(id, { ...record, generation: connection.generation });
        show(id, connected(await readFound()));
      }
    } catch (error) {
      show(id, availability !== 'available' ? { phase: 'unavailable', reason: availability, leftover: unreadable || !!record?.disconnectKey }
        : { phase: serverOff(error) ? 'server_off' : 'load_failed' });
    }
  }

  async function connect() {
    if (view.phase !== 'ready') return;
    const id = ++run;
    const ready = (problem: HealthProblem | null, leftover = false) => show(id, { phase: 'ready', problem, disconnected: false, leftover });
    show(id, { phase: 'connecting' });
    // A new connection replaces the record, and with it the only way to find what an ended one left here.
    if ((unreadable || record?.disconnectKey) && !await clearPhone(id).catch(() => false)) { ready(null, true); return; }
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
  /** A page that can never be sent is dropped and read again once. If that is turned down too, it is dropped and only this type fails. */
  async function readWindow(id: number, type: HealthType, window: HealthWindow) {
    for (let again = true; ; again = false) {
      try { await readPages(id, type, window); return; }
      catch (error) {
        check(id);
        if (!turnedDown(error)) throw error;
        try { await source.discardPage(); } catch { throw error; }
        check(id);
        if (!again) throw error;
      }
    }
  }
  async function readPages(id: number, type: HealthType, window: HealthWindow) {
    const held = record!, { context, checkpoint } = target(held, type, window), key = `${type} ${context.from}`;
    const input = { connectionId: held.connectionId, generation: context.generation, type, from: context.from, to: context.to };
    let entry = importers.get(key);
    if (!entry) {
      entry = { unresolved: false, importer: createHealthImport({ native: source, api, configured: true, session: ports, newKey: ports.newKey,
        consentCurrent: () => !disposed && record?.connectionId === held.connectionId && record.disconnectKey === null && !ending.has(held.connectionId),
        isUnknown: unknownEffect, journal: memoryUploadJournal(), onUnresolved() {},
        reconcileCheckpoint: async () => ({ cursor: (await source.reconcileCheckpoint()).cursor }) }) };
      importers.set(key, entry);
    }
    const owner = { context, checkpoint, isCurrentSession: () => alive(id) };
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
      catch (error) { check(id); if (stopsEverything(error) || await waiting()) throw error; }
    }
    for (let resumed = !!record!.todo?.length; ; resumed = false) {
      if (!resumed) await remember(id, { ...record!, todo: [...HEALTH_TYPES], since: now });
      for (const type of record!.todo!) {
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
    await remember(id, { ...record!, tries: problem && !outcome.progress ? (record!.tries ?? 0) + 1 : 0, triedAt: ports.now().getTime() }).catch(() => {});
    show(id, connected(await readFound(), { problem, failed: problem ? [] : outcome.failed, lost: outcome.lost }));
  }
  async function sync(asked = true) {
    if (view.phase !== 'connected' || view.syncing || !view.here || ending.has(connection!.id)) return;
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
    if (held.disconnectKey || ending.has(held.connectionId)) { attemptedAt = ports.now().getTime(); await load(); return; }
    if (held.tries && since(held.triedAt ?? 0) < RETRY_MINUTES[Math.min(held.tries, RETRY_MINUTES.length) - 1] * 60000) return;
    if (view.phase !== 'connected') await load();
    if (view.phase === 'load_failed' && record) {
      await remember(run, { ...record, tries: (record.tries ?? 0) + 1, triedAt: ports.now().getTime() }).catch(() => {});
      return;
    }
    if (view.phase !== 'connected' || !view.here || !keepsReading()) return;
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
    const key = (record?.connectionId === target.id ? record.disconnectKey : null) ?? ending.get(target.id) ?? ports.newKey();
    ending.set(target.id, key);
    // Stop reading and drop anything waiting to upload before telling the server.
    const stopping = [...importers.values()];
    importers = new Map();
    for (const { importer } of stopping) void importer.dispose();
    await source.cancelAll().catch(() => {});
    try {
      if (record?.connectionId === target.id) {
        // If this can't be saved, the files are still cleared and the server still told.
        if (!record.disconnectKey) await keep(id, { ...record, disconnectKey: key });
        // This phone reads nothing more under this connection, whatever the server answers, so its copy goes now.
        await erasePhone();
      } else if ((!record && !unreadable) || await clearPhone(id)) {
        await keep(id, { version: 1, accountId: ports.accountId, connectionId: target.id, connectKey: '', generation: target.generation, reader: null, disconnectKey: key });
      }
      await api.disconnect({ connectionId: target.id, generation: target.generation }, key);
    } catch {
      if (!alive(id)) return;
      let stillConnected = true;
      try { stillConnected = (await readConnection())?.id === target.id; } catch { /* Not proved either way. */ }
      if (stillConnected) { show(id, { phase: 'disconnect_unconfirmed' }); return; }
    }
    if (!alive(id)) return;
    connection = null; ending.delete(target.id);
    const leftover = !await clearPhone(id).catch(() => false);
    const availability = await ports.availability().catch(() => 'build' as const);
    show(id, availability === 'available' ? { phase: 'ready', problem: null, disconnected: true, leftover } : { phase: 'unavailable', reason: availability, leftover });
  }

  /** Tries again to remove what an ended connection left on this phone. */
  async function clear() {
    if (!('leftover' in view) || !view.leftover) return;
    const id = run, cleared = await clearPhone(id).catch(() => false);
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
      void source.dispose().catch(() => {});
    },
  };
}
export type HealthConnection = ReturnType<typeof createHealthConnection>;
