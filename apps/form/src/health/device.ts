import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { HealthKitQueryContext, HealthType } from '../native/healthKit.types';
import { sameIntent } from '../wearables/upload-intent';
import type { UploadIntentJournal, UploadIntentRecord, UploadIntentSnapshot } from '../wearables/upload-intent';

/** What this phone must remember about its own connection. It never holds health values. */
export type HealthDeviceRecord = {
  version: 1;
  accountId: string;
  connectionId: string;
  connectKey: string;
  /** Null until the server confirms the connection. */
  generation: number | null;
  /** The window being read now. Null when the connection was made on another phone. */
  reader: { deviceGeneration: string; from: string; to: string; timeZone: string } | null;
  /** The window before it, still read for late changes. Records saved before windows followed on have none. */
  earlier?: { from: string; to: string } | null;
  /** The phone's own reading position, needed to clear it after disconnecting. */
  journal: { context: HealthKitQueryContext; journalId: string; serial: number } | null;
  /** The type being read. The phone reader refuses every other type until an interrupted one finishes. */
  reading: HealthType | null;
  /** True when the unfinished type belongs to the earlier window. */
  readingEarlier?: boolean;
  /** The server's time when this round of reading began. */
  since?: string | null;
  /** Set before a disconnect is sent, so an unconfirmed one is retried with the same key. */
  disconnectKey: string | null;
};
export interface HealthDeviceStore {
  load(): Promise<HealthDeviceRecord | null>;
  save(record: HealthDeviceRecord | null): Promise<void>;
}

const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const webRecords = new Map<string, string>();

export function healthDeviceStore(accountId: string): HealthDeviceStore {
  const key = `form.health.v1.${accountId.replace(/[^A-Za-z0-9._-]/g, '_')}`;
  const web = Platform.OS === 'web';
  return {
    async load() {
      const text = web ? webRecords.get(key) ?? null : await SecureStore.getItemAsync(key, options);
      if (text === null) return null;
      try {
        const value = JSON.parse(text) as HealthDeviceRecord;
        return value.version === 1 && value.accountId === accountId && typeof value.connectionId === 'string' ? value : null;
      } catch { return null; }
    },
    async save(record) {
      if (web) { if (record) webRecords.set(key, JSON.stringify(record)); else webRecords.delete(key); }
      else if (record) await SecureStore.setItemAsync(key, JSON.stringify(record), options);
      else await SecureStore.deleteItemAsync(key, options);
    },
  };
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
