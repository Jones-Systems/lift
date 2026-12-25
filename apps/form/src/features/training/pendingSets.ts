// Set commands the server has not confirmed, kept on this device so closing the app cannot lose them or their keys.
// One this-device-only Keychain item per account and workout. The item name is a digest and the value holds only the
// commands: no token, name or account identifier. The browser reference build keeps it in memory, like the session.
import * as Crypto from 'expo-crypto';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';
import type { StoredSetCommand } from './useWorkout';

export type PendingSetScope = { baseURL: string; accountId: string; sessionId: string };
export type PendingSetStore = {
  /** Rejects when the item cannot be read; the caller must then leave it alone. */
  load(): Promise<StoredSetCommand[]>;
  /** Resolves once this exact list is stored. An empty list removes the item. */
  save(commands: readonly StoredSetCommand[]): Promise<void>;
};

// A reopened workout must not read ahead of a write that its previous owner already issued.
const operations = new Map<string, Promise<void>>();
function serialize<T>(binding: string, operation: () => Promise<T>): Promise<T> {
  const result = (operations.get(binding) ?? Promise.resolve()).then(operation);
  const settled = result.then(() => undefined, () => undefined);
  operations.set(binding, settled);
  void settled.then(() => { if (operations.get(binding) === settled) operations.delete(binding); });
  return result;
}

async function itemKey(binding: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, binding);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('pending_sets_unavailable');
  return `form.workout.pending-sets.v1.${digest}`;
}

export function pendingSetStore({ baseURL, accountId, sessionId }: PendingSetScope,
  items: SecureItemPort = deviceSecureItems): PendingSetStore {
  const binding = JSON.stringify([baseURL, accountId, sessionId]);
  let last: { text: string; done: Promise<void> } | null = null, listed = false;
  // After the set is safe, and never in its way: a list that cannot be written neither delays nor loses a set.
  const list = (name: string) => {
    if (listed) return;
    listed = true;
    void listItem(accountId, baseURL, name, items).catch(() => { listed = false; });
  };
  return {
    load: () => serialize(binding, async () => {
      const key = await itemKey(binding), text = await items.getItem(key);
      if (text === null) return [];
      const commands = parse(text);
      if (!commands) await items.deleteItem(key);
      return commands ?? [];
    }),
    save(commands) {
      const text = JSON.stringify({ version: 1, commands });
      if (last?.text === text) return last.done;
      const done = serialize(binding, async () => {
        const key = await itemKey(binding);
        await (commands.length ? items.setItem(key, text) : items.deleteItem(key));
        if (commands.length) list(key);
      });
      const written = { text, done };
      last = written;
      void done.catch(() => { if (last === written) last = null; });
      return done;
    },
  };
}

const plain = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const revision = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 1;

/** A list with anything unrecognized is not resent in part: order and keys only mean something together. */
function parse(text: string): StoredSetCommand[] | null {
  let row: unknown;
  try { row = JSON.parse(text); } catch { return null; }
  return plain(row) && row.version === 1 && Array.isArray(row.commands) && row.commands.every(isCommand) ? row.commands : null;
}

function isCommand(value: unknown): value is StoredSetCommand {
  if (!plain(value) || typeof value.key !== 'string' || !value.key || typeof value.wasUnknown !== 'boolean' || !plain(value.payload)) return false;
  if (value.sentRevision !== null && !revision(value.sentRevision)) return false;
  if (value.sentSet !== null && !(plain(value.sentSet) && typeof value.sentSet.id === 'string' && revision(value.sentSet.revision))) return false;
  const p = value.payload;
  if (p.kind === 'add') return plain(p.set) && typeof p.set.occurrenceId === 'string' && revision(p.set.setNumber);
  return typeof p.setId === 'string' && (p.kind === 'void' || (p.kind === 'edit' && plain(p.changes)));
}

// Account deletion. The Keychain cannot be searched, so each account has a list of the items that can hold its unsent sets.
// Every set saved on this phone adds its item. The list is known to be complete only after it was compared with the
// account's own workouts, which needs the account open: a set saved by an earlier version may not be on it.
type ItemList = { version: 1; names: string[]; complete: boolean };
/** One at a time for each account, and queued at once, so clearing never overlooks a set that is just being listed. */
function withList<T>(baseURL: string, accountId: string, operation: (key: string) => Promise<T>): Promise<T> {
  const binding = JSON.stringify([baseURL.replace(/\/$/, ''), accountId]);
  return serialize(binding, async () => operation((await itemKey(binding)).replace('pending-sets.', 'pending-sets-list.')));
}
async function readList(key: string, items: SecureItemPort): Promise<ItemList> {
  const text = await items.getItem(key);
  try {
    const list = JSON.parse(text ?? '') as ItemList;
    if (list.version === 1 && list.names.every(name => typeof name === 'string')) return { version: 1, names: list.names, complete: list.complete === true };
  } catch { /* None yet, or unreadable: nothing is known. */ }
  return { version: 1, names: [], complete: false };
}
async function writeList(key: string, list: ItemList, items: SecureItemPort): Promise<void> {
  const text = JSON.stringify(list);
  await items.setItem(key, text);
  if (await items.getItem(key) !== text) throw new Error('pending_sets_unavailable');
}
function listItem(accountId: string, baseURL: string, name: string, items: SecureItemPort): Promise<void> {
  return withList(baseURL, accountId, async key => {
    const list = await readList(key, items);
    if (list.names.includes(name)) return;
    const names = [name];
    // Workouts whose sets were all sent have no item any more.
    for (const other of list.names) if (await items.getItem(other) !== null) names.push(other);
    try { await writeList(key, { ...list, names }, items); }
    catch (error) {
      // A list that misses an item must not keep calling itself complete.
      if (list.complete) await items.deleteItem(key);
      throw error;
    }
  });
}
/** Completes the list from the account's own workouts. It removes no set, and rejects unless the list is saved. */
export async function preparePendingSetsCleanup(accountId: string, baseURL: string, workouts: readonly { id: string; status: string }[],
  items: SecureItemPort = deviceSecureItems): Promise<void> {
  await withList(baseURL, accountId, async key => {
    const names = new Set((await readList(key, items)).names);
    for (const { id, status } of workouts) {
      const name = await itemKey(JSON.stringify([baseURL, accountId, id]));
      // An open workout can still store a set that fails to send meanwhile.
      if (status === 'active' || await items.getItem(name) !== null) names.add(name);
    }
    await writeList(key, { version: 1, names: [...names], complete: true }, items);
  });
}
/** Removes every listed item, once the account is closed. Returns false if this phone cannot know that the list was complete. */
export async function clearPendingSets(accountId: string, baseURL: string, items: SecureItemPort = deviceSecureItems): Promise<boolean> {
  while (operations.size) await Promise.all(operations.values());
  return withList(baseURL, accountId, async key => {
    const list = await readList(key, items);
    for (const name of list.names) {
      await items.deleteItem(name);
      if (await items.getItem(name) !== null) throw new Error('pending_sets_unavailable');
    }
    // It holds no names now, and stays so that a later check knows whether everything was covered.
    if (list.names.length) await writeList(key, { ...list, names: [] }, items);
    return list.complete;
  });
}
