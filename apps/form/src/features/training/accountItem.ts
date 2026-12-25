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

const itemName = async (name: string, { baseURL, accountId }: AccountScope) =>
  `${name}.${await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, JSON.stringify([baseURL.replace(/\/$/, ''), accountId]))}`;

/** `parse` returns null for a value it does not recognize, which then counts as nothing stored. */
export function accountItem<T>(name: string, scope: AccountScope, parse: (value: unknown) => T | null, items: SecureItemPort = deviceSecureItems): AccountItem<T> {
  const key = () => itemName(name, scope);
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

const PENDING_START = 'form.workout.pending-start.v1';
export const SHORT_CHOICE = 'form.workout.short.v1';

/** A workout start the server has not answered: exactly what was asked, and the key that makes asking again the same request. */
export type UnansweredStart = { planId: string; intent: string; key: string };
export const pendingStartStore = (scope: AccountScope) => accountItem<UnansweredStart[]>(PENDING_START, scope, value =>
  Array.isArray(value) && value.every(x => x && ['planId', 'intent', 'key'].every(name => typeof x[name] === 'string')) ? value : null);

/** For a deleted account. Waits for writes already under way, tries both items, and rejects unless both are gone. */
export async function clearAccountItems(accountId: string, baseURL: string, items: SecureItemPort = deviceSecureItems): Promise<void> {
  const results = await Promise.allSettled([PENDING_START, SHORT_CHOICE].map(name => serialize(async () => {
    const item = await itemName(name, { baseURL, accountId });
    await items.deleteItem(item);
    if (await items.getItem(item) !== null) throw new Error('account_item_not_cleared');
  })));
  if (results.some(result => result.status === 'rejected')) throw new Error('account_items_not_cleared');
}
