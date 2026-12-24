// The workout start the server has not answered, kept on this device so closing the app cannot lose it or its key.
// Without it, starting again would use a new key and could create a second active workout.
// One this-device-only item per account, as in pendingSets.ts: the name is a digest, and the value holds the plan
// that was sent, the chosen movements and the key. It outlives sign-out, because only this account can settle it.
import * as Crypto from 'expo-crypto';
import type { StoredPlan } from '../../api/domain';
import { decodePlan } from '../../api/trainingCodec';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';

export type StoredStart = { key: string; plan: StoredPlan; itemIds: string[] | null };
export type PendingStartStore = {
  /** Rejects when the item cannot be read; the caller must then leave it alone. */
  load(): Promise<StoredStart | null>;
  save(start: StoredStart | null): Promise<void>;
};

// One queue for every owner: a remounted screen must not read ahead of the previous one's write.
let tail: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = tail.then(operation);
  tail = result.catch(() => undefined);
  return result;
}

export function pendingStartStore(scope: { baseURL: string; accountId: string }, items: SecureItemPort = deviceSecureItems): PendingStartStore {
  const itemKey = async () => `form.workout.pending-start.v1.${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify([scope.baseURL, scope.accountId]))}`;
  return {
    load: () => serialize(async () => {
      const name = await itemKey(), text = await items.getItem(name);
      if (text === null) return null;
      const start = parse(text);
      if (!start) await items.deleteItem(name);
      return start;
    }),
    save: start => serialize(async () => {
      const name = await itemKey();
      await (start ? items.setItem(name, JSON.stringify({ version: 1, ...start })) : items.deleteItem(name));
    }),
  };
}

function parse(text: string): StoredStart | null {
  try {
    const row = JSON.parse(text) as { version?: unknown; key?: unknown; plan?: unknown; itemIds?: unknown } | null;
    if (row?.version !== 1 || typeof row.key !== 'string' || !row.key) return null;
    const plan = decodePlan(row.plan), ids = row.itemIds;
    if (ids === null) return { key: row.key, plan, itemIds: null };
    if (!Array.isArray(ids) || !ids.length || ids.some(id => !plan.items.some(item => item.id === id))) return null;
    return { key: row.key, plan, itemIds: ids as string[] };
  } catch { return null; }
}
