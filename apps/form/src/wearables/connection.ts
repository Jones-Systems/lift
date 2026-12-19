// Connected Health state for the screen: availability, the read-access request, sync through the durable importer,
// original-operation recovery and a fenced disconnect. It adds no health-data path of its own. Imports go only
// through createHealthImport; disconnect goes through the importer's fence (scrub, then native cancel, then the
// bound API) or, without an importer, native cancel before the bound API. The root owns the importer and native
// adapter: dispose() here only stops publishing and never scrubs, cancels or disposes them.
import type { FormHealthNative } from './native.js';
import type { HealthType } from './model.js';
import type { ImportStatus } from './importer.js';
import type { HealthImportInput } from './upload-intent.js';
import { healthActions } from './presentation';

export type HealthConnectionRef = { connectionId: string; generation: number };
export type HealthImportPort = {
  refresh(input: HealthImportInput): Promise<ImportStatus>;
  retryUnknown(input?: HealthImportInput): Promise<ImportStatus>;
  disconnect(input: HealthConnectionRef, key: string): Promise<unknown>;
};

export type HealthConnectionPorts = {
  native: Pick<FormHealthNative, 'availability' | 'requestRead' | 'cancelAll'>;
  /** Types Form asks to read, in display order. */
  types: readonly HealthType[];
  /** The account's server connection, bound to the original session. Null when none exists yet. */
  connection: HealthConnectionRef | null;
  /** Durable importer; absent while the original upload-intent consumer isn't qualified for this build. */
  importer?: HealthImportPort | null;
  /** Root-built import input (window and checkpoint cursor) for one type; null skips that type. */
  importInput?: (type: HealthType) => HealthImportInput | null;
  /** Original-session API disconnect, used only when no importer exists. */
  disconnectApi?: (input: HealthConnectionRef, key: string) => Promise<unknown>;
  accessRequested?: boolean;
  lastSyncedAt?: number | null;
  newKey(): string;
  now(): number;
  isCurrentSession(): boolean;
};

export type HealthTypeResult = { type: HealthType; status: ImportStatus['status']; pages: number };
export type HealthConnectionPhase = 'checking' | 'unavailable' | 'ready' | 'requesting' | 'syncing' | 'unknown' | 'failed'
  | 'disconnecting' | 'disconnect_unknown' | 'disconnected' | 'stale_session';
export type HealthConnectionState = {
  phase: HealthConnectionPhase;
  availability: 'checking' | 'available' | 'unavailable_device' | 'restricted' | 'unknown';
  /** Only that Form asked; iOS never reveals whether read access was granted. */
  accessRequested: boolean;
  connected: boolean;
  importReady: boolean;
  disconnectReady: boolean;
  lastSyncedAt: number | null;
  summary: { at: number; results: HealthTypeResult[] } | null;
  progress: { done: number; total: number; current: HealthType | null } | null;
  /** Public-safe reason code only (never an error message or health value). */
  reason: string | null;
  receipt: { at: number; purged: boolean } | null;
};

const CODE = /^[a-z][a-z0-9_]{0,63}$/;
function errorCode(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const { code, message } = error as { code?: unknown; message?: unknown };
    if (typeof code === 'string' && CODE.test(code)) return code;
    if (typeof message === 'string' && CODE.test(message)) return message;
  }
  return fallback;
}

const purgedReceipt = (value: unknown): boolean =>
  !!value && typeof value === 'object' && (value as { disconnected?: unknown }).disconnected === true
  && (value as { purged?: unknown }).purged === true;

const copyState = (state: HealthConnectionState): HealthConnectionState => ({
  ...state,
  summary: state.summary ? { at: state.summary.at, results: state.summary.results.map(result => ({ ...result })) } : null,
  progress: state.progress ? { ...state.progress } : null,
  receipt: state.receipt ? { ...state.receipt } : null,
});

export class HealthConnectionController {
  private readonly ports: HealthConnectionPorts;
  private readonly connection: HealthConnectionRef | null;
  private readonly listeners = new Set<() => void>();
  private state: HealthConnectionState;
  /** Bumped by disconnect and dispose; continuations from an older epoch never publish. */
  private epoch = 0;
  private disposed = false;
  private pending: { type: HealthType; input: HealthImportInput } | null = null;
  /** The original disconnect key, reused on every retry until Form confirms. */
  private disconnectKey: string | null = null;

  constructor(ports: HealthConnectionPorts) {
    this.ports = ports;
    this.connection = ports.connection ? { connectionId: ports.connection.connectionId, generation: ports.connection.generation } : null;
    this.state = {
      phase: 'checking', availability: 'checking', accessRequested: ports.accessRequested === true, connected: !!this.connection,
      importReady: !!ports.importer && !!ports.importInput, disconnectReady: !!ports.importer || !!ports.disconnectApi,
      lastSyncedAt: ports.lastSyncedAt ?? null, summary: null, progress: null, reason: null, receipt: null,
    };
  }

  getState(): HealthConnectionState {
    if (!this.disposed && !this.ports.isCurrentSession()) {
      return { ...copyState(this.state), phase: 'stale_session', summary: null, progress: null, reason: null };
    }
    return copyState(this.state);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  async load(): Promise<void> {
    if (!this.live() || this.state.phase !== 'checking') return;
    const epoch = this.epoch;
    let availability: HealthConnectionState['availability'];
    try {
      const value = await this.ports.native.availability();
      availability = value === 'available' || value === 'unavailable_device' || value === 'restricted' ? value : 'unknown';
    } catch { availability = 'unknown'; }
    if (!this.live(epoch)) return;
    this.set({ availability, phase: availability === 'available' ? 'ready' : 'unavailable',
      reason: availability === 'unknown' ? 'native_probe_failed' : null });
  }

  async requestAccess(): Promise<void> {
    if (!this.live() || !healthActions(this.state).requestAccess.available) return;
    const epoch = this.epoch;
    this.set({ phase: 'requesting', reason: null });
    try { await this.ports.native.requestRead([...this.ports.types]); }
    catch (error) {
      if (this.live(epoch)) this.set({ phase: 'failed', reason: errorCode(error, 'health_native_unavailable') });
      return;
    }
    // 'prompted' and 'unnecessary' both mean only that iOS handled the request.
    if (this.live(epoch)) this.set({ phase: 'ready', accessRequested: true });
  }

  async sync(): Promise<void> {
    if (!this.live() || !healthActions(this.state).sync.available) return;
    const importer = this.ports.importer;
    const inputFor = this.ports.importInput;
    if (!importer || !inputFor) return;
    const epoch = this.epoch;
    const types = [...this.ports.types];
    const results: HealthTypeResult[] = [];
    this.set({ phase: 'syncing', reason: null, progress: { done: 0, total: types.length, current: types[0] ?? null } });
    for (const [index, type] of types.entries()) {
      const input = inputFor(type);
      if (input) {
        let status: ImportStatus;
        try { status = await importer.refresh(input); }
        catch (error) {
          if (this.live(epoch)) this.set({ phase: 'failed', reason: errorCode(error, 'health_sync_failed'), progress: null, summary: this.summary(results) });
          return;
        }
        if (!this.live(epoch)) return;
        results.push({ type, status: status.status, pages: status.pages });
        if (status.status === 'unknown') {
          // The importer retains this exact page; only Check again may resolve it.
          this.pending = { type, input };
          this.set({ phase: 'unknown', reason: 'health_import_unknown', progress: null, summary: this.summary(results) });
          return;
        }
      } else results.push({ type, status: 'unavailable', pages: 0 });
      this.set({ progress: { done: index + 1, total: types.length, current: types[index + 1] ?? null } });
    }
    const confirmed = results.some(result => result.status === 'complete' || result.status === 'unknown_no_accessible_data');
    this.set({ phase: 'ready', progress: null, summary: this.summary(results),
      lastSyncedAt: confirmed ? this.ports.now() : this.state.lastSyncedAt });
  }

  async checkAgain(): Promise<void> {
    if (!this.live() || !healthActions(this.state).checkAgain.available) return;
    if (this.state.phase === 'disconnect_unknown') { await this.runDisconnect(); return; }
    const importer = this.ports.importer;
    if (!importer) return;
    const epoch = this.epoch;
    const pending = this.pending;
    this.set({ phase: 'syncing', reason: null, progress: { done: 0, total: 1, current: pending?.type ?? null } });
    let status: ImportStatus;
    try { status = await importer.retryUnknown(pending?.input); }
    catch (error) {
      if (!this.live(epoch)) return;
      const code = errorCode(error, 'health_sync_failed');
      if (code === 'health_import_no_pending') {
        this.pending = null;
        this.set({ phase: 'ready', progress: null });
      } else this.set({ phase: 'failed', reason: code, progress: null });
      return;
    }
    if (!this.live(epoch)) return;
    if (status.status !== 'complete') {
      this.set({ phase: 'unknown', reason: 'health_import_unknown', progress: null });
      return;
    }
    this.pending = null;
    const now = this.ports.now();
    const results = (this.state.summary?.results ?? []).map(result => result.type === pending?.type
      ? { type: result.type, status: status.status, pages: result.pages + status.pages } : result);
    this.set({ phase: 'ready', progress: null, lastSyncedAt: now, summary: results.length ? { at: now, results } : this.state.summary });
  }

  async disconnect(): Promise<void> {
    if (!this.live() || !healthActions(this.state).disconnect.available) return;
    await this.runDisconnect();
  }

  dispose(): void {
    this.disposed = true;
    this.epoch += 1;
    this.listeners.clear();
  }

  private async runDisconnect(): Promise<void> {
    const connection = this.connection;
    if (!connection) return;
    // Fence first: any sync continuation from before this point is ignored from here on.
    this.epoch += 1;
    const epoch = this.epoch;
    this.pending = null;
    this.set({ phase: 'disconnecting', reason: null, progress: null });
    let result: unknown;
    try {
      this.disconnectKey ??= this.ports.newKey();
      const key = this.disconnectKey;
      if (this.ports.importer) result = await this.ports.importer.disconnect({ ...connection }, key);
      else {
        await this.ports.native.cancelAll();
        if (!this.ports.disconnectApi) throw new Error('health_disconnect_unavailable');
        result = await this.ports.disconnectApi({ ...connection }, key);
      }
    } catch (error) {
      if (this.live(epoch)) this.set({ phase: 'disconnect_unknown', reason: errorCode(error, 'health_disconnect_failed') });
      return;
    }
    if (!this.live(epoch)) return;
    this.disconnectKey = null;
    this.set({ phase: 'disconnected', connected: false, summary: null, receipt: { at: this.ports.now(), purged: purgedReceipt(result) } });
  }

  private summary(results: HealthTypeResult[]): HealthConnectionState['summary'] {
    return results.length ? { at: this.ports.now(), results: results.map(result => ({ ...result })) } : this.state.summary;
  }

  private live(epoch?: number): boolean {
    return !this.disposed && this.ports.isCurrentSession() && (epoch === undefined || epoch === this.epoch);
  }

  private set(patch: Partial<HealthConnectionState>): void {
    if (!this.live()) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
}
