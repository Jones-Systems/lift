import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { HealthKitIdentity, HealthType } from '../native/healthKit.types';
import { sameIntent } from '../wearables/upload-intent';
import type { UploadIntentJournal, UploadIntentRecord, UploadIntentSnapshot } from '../wearables/upload-intent';

/** What this phone must remember about its own connection. It holds no health values itself; the phone reader's files can. */
export type HealthDeviceRecord = {
  version: 1;
  accountId: string;
  connectionId: string;
  connectKey: string;
  /** Null until the server confirms the connection. */
  generation: number | null;
  /** The first window, and the days' time zone. Null when the connection was made on another phone. */
  reader: { deviceGeneration: string; from: string; to: string; timeZone: string } | null;
  /** Where each type has got to, once past the first window. `earlier` is when the window before it began; it is still read for late changes. */
  windows?: Partial<Record<HealthType, { from: string; to: string; earlier: string | null }>>;
  /** True once this phone has a reading position. A missing one is then a fault, never a reason to start over. */
  started?: boolean;
  /** Types the current round still has to read. */
  todo?: HealthType[] | null;
  /** The server's time when the current round began, and when the last finished one did. */
  since?: string | null;
  syncedAt?: string | null;
  /** Types whose last read failed, and those among them that only reconnecting can help. */
  failed?: HealthType[];
  lost?: HealthType[];
  /** Syncs in a row that got nowhere, and this phone's time at the last sync. */
  tries?: number;
  triedAt?: number;
  /** Only in records saved by earlier builds, which moved every type together. */
  earlier?: { from: string; to: string } | null;
  journal?: object | null;
  /** Set before a disconnect is sent, so an unconfirmed one is retried with the same key. */
  disconnectKey: string | null;
};
/** Names the phone reader's files for this connection. Null while nothing can have been read under it. */
export const identityOf = (record: HealthDeviceRecord): HealthKitIdentity | null => record.reader && record.generation !== null
  ? { accountId: record.accountId, connectionId: record.connectionId, generation: record.generation, deviceGeneration: record.reader.deviceGeneration } : null;
export interface HealthDeviceStore {
  /** Null only when nothing is saved. A record that can't be read rejects with `health_record_unreadable`, since files may be here for it. */
  load(): Promise<HealthDeviceRecord | null>;
  /** Null removes the record, and rejects unless it is really gone. */
  save(record: HealthDeviceRecord | null): Promise<void>;
  /** Removes the record, unless it has since become another connection's. */
  forget(connectionId: string): Promise<void>;
}

/**
 * Connections that are over, with the key that tells the server. From then on no save can bring one back without it,
 * whichever screen it comes from and however late it lands.
 */
export const stoppedConnections = new Map<string, string>();
export function withStop(record: HealthDeviceRecord): HealthDeviceRecord {
  const key = record.disconnectKey ? undefined : stoppedConnections.get(record.connectionId);
  return key ? { ...record, disconnectKey: key } : record;
}
const lines = new Map<string, Promise<unknown>>();
/** Runs an account's reads and writes one at a time and in order, across every screen that has the record open. */
export function inOrder(accountId: string, store: Pick<HealthDeviceStore, 'load' | 'save'>): HealthDeviceStore {
  function next<T>(work: () => Promise<T>): Promise<T> {
    const turn = (lines.get(accountId) ?? Promise.resolve()).then(work);
    lines.set(accountId, turn.catch(() => {}));
    return turn;
  }
  return {
    load: () => next(() => store.load()),
    save: record => next(() => store.save(record && withStop(record))),
    forget: connectionId => next(async () => {
      const held = await store.load().catch(error => {
        // Damaged for good names no connection. One that can't be read just now may be another's.
        if ((error as { code?: unknown } | null)?.code !== 'health_record_unreadable') throw error;
        return null;
      });
      if (!held || held.connectionId === connectionId) await store.save(null);
    }),
  };
}

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const webRecords = new Map<string, string>();

export function healthDeviceStore(accountId: string): HealthDeviceStore {
  const key = `form.health.v1.${accountId.replace(/[^A-Za-z0-9._-]/g, '_')}`;
  const web = Platform.OS === 'web';
  return inOrder(accountId, {
    async load() {
      const text = web ? webRecords.get(key) ?? null : await SecureStore.getItemAsync(key, options);
      if (text === null) return null;
      let value: HealthDeviceRecord | null = null;
      try { value = JSON.parse(text) as HealthDeviceRecord | null; } catch { /* Rejected below. */ }
      if (value?.version === 1 && value.accountId === accountId && typeof value.connectionId === 'string') return value;
      throw Object.assign(new Error('health_record_unreadable'), { code: 'health_record_unreadable' });
    },
    async save(record) {
      if (web) { if (record) webRecords.set(key, JSON.stringify(record)); else webRecords.delete(key); }
      else if (record) await SecureStore.setItemAsync(key, JSON.stringify(record), options);
      else {
        await SecureStore.deleteItemAsync(key, options);
        // The phone doesn't say when a delete fails.
        if (await SecureStore.getItemAsync(key, options) !== null) throw new Error('health_record_not_removed');
      }
    },
  });
}

/**
 * Holds the page being uploaded so a lost reply is retried exactly. Health values stay in memory only.
 * If the app closes first, the server's saved position decides whether the phone moves on or sends the page again.
 */
export function memoryUploadJournal(): UploadIntentJournal {
  let revision = 0, fenced = false, record: UploadIntentRecord | null = null;
  const snapshot = (): UploadIntentSnapshot => structuredClone({ revision: String(revision), fenced, record });
  return {
    async load() { return snapshot(); },
    async compareAndSwap(expected, next, assertCurrent) {
      if (fenced || expected !== String(revision)) return { status: 'conflict', snapshot: snapshot() };
      assertCurrent();
      if (!sameIntent(record, next)) record = structuredClone(next);
      revision += 1;
      return { status: 'committed', snapshot: snapshot() };
    },
    fenceAndScrub(metadata) {
      fenced = true;
      const original = record ? { binding: record.binding, key: record.key, pageId: record.pageId } : metadata;
      record = original ? { ...structuredClone(original), phase: 'scrubbed' } : null;
      revision += 1;
      return Promise.resolve({ status: 'scrubbed', snapshot: snapshot() });
    },
  };
}
