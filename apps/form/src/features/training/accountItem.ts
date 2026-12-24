// One small this-device-only value per signed-in account. The item's name is a digest, so it does not reveal the account.
import * as Crypto from 'expo-crypto';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';

export type AccountScope = { baseURL: string; accountId: string };
export type AccountItem<T> = { load(): Promise<T | null>; save(value: T | null): Promise<void> };

// One queue for every owner: a remounted screen must not read ahead of the previous one's write.
let tail: Promise<unknown> = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = tail.then(operation);
  tail = result.catch(() => undefined);
  return result;
}

/** `parse` returns null for a value it does not recognize, which then counts as nothing stored. */
export function accountItem<T>(name: string, scope: AccountScope, parse: (value: unknown) => T | null, items: SecureItemPort = deviceSecureItems): AccountItem<T> {
  const key = async () => `${name}.${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify([scope.baseURL, scope.accountId]))}`;
  return {
    load: () => serialize(async () => {
      const text = await items.getItem(await key());
      if (text === null) return null;
      try { return parse(JSON.parse(text)); } catch { return null; }
    }),
    save: value => serialize(async () => {
      const item = await key();
      await (value === null ? items.deleteItem(item) : items.setItem(item, JSON.stringify(value)));
    }),
  };
}

/** The plan of a workout start the server has not answered. It is a reminder to look for that workout, never a command to send. */
export const pendingStartStore = (scope: AccountScope) => accountItem('form.workout.pending-start.v1', scope, value => {
  const planId = (value as { planId?: unknown } | null)?.planId;
  return typeof planId === 'string' ? { planId } : null;
});
