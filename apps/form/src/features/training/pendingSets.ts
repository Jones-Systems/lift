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
  let last: { text: string; done: Promise<void> } | null = null;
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
        await (commands.length ? storeListed({ baseURL, accountId }, key, text, items) : items.deleteItem(key));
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
// Rule for every write above: an item is only ever stored through `storeListed`, whatever it holds and however often.
// The list stands for everything on this phone only while the second item below exists, which `preparePendingSetsCleanup`
// writes after comparing the list with the account's own workouts. An earlier version may have stored a set unlisted.
type Owner = Pick<PendingSetScope, 'baseURL' | 'accountId'>;
/** `names` is the note earlier versions wrote before a deletion, in the same form, so theirs is read as well. */
type ListKeys = { names: string; complete: string };
const trimmed = (baseURL: string) => baseURL.replace(/\/$/, '');
/** One at a time for each account, so nothing drops a name between its listing and its storing. */
function withList<T>({ baseURL, accountId }: Owner, operation: (keys: ListKeys) => Promise<T>): Promise<T> {
  const binding = JSON.stringify([trimmed(baseURL), accountId]);
  return serialize(binding, async () => {
    const key = await itemKey(binding);
    return operation({ names: key.replace('pending-sets.', 'pending-sets-cleanup.'), complete: key.replace('pending-sets.', 'pending-sets-complete.') });
  });
}
/** Null for a list that is damaged: which items it named is not known any more. */
async function readNames(key: string, items: SecureItemPort): Promise<string[] | null> {
  const text = await items.getItem(key);
  if (text === null) return [];
  try {
    const names: unknown = JSON.parse(text);
    return Array.isArray(names) && names.every(name => typeof name === 'string' && /^form\.workout\.pending-sets\.v1\.[a-f0-9]{64}$/.test(name)) ? names : null;
  } catch { return null; }
}
async function write(key: string, text: string, items: SecureItemPort): Promise<void> {
  await items.setItem(key, text);
  if (await items.getItem(key) !== text) throw new Error('pending_sets_unavailable');
}
async function remove(key: string, items: SecureItemPort): Promise<void> {
  await items.deleteItem(key);
  if (await items.getItem(key) !== null) throw new Error('pending_sets_unavailable');
}
/** Lists the item first, so closing the app in between leaves a name without an item and never an item without a name. */
function storeListed(owner: Owner, name: string, text: string, items: SecureItemPort): Promise<void> {
  return withList(owner, async keys => {
    try {
      const listed = await readNames(keys.names, items);
      if (!listed) throw new Error('pending_sets_unavailable');
      if (!listed.includes(name)) {
        const names = [name];
        // Workouts whose sets were all sent have no item any more. They are listed again if they store another.
        for (const other of listed) if (await items.getItem(other) !== null) names.push(other);
        await write(keys.names, JSON.stringify(names), items);
      }
    } catch {
      // The set is stored all the same, but a list without it must not stand for everything.
      await remove(keys.complete, items);
    }
    await items.setItem(name, text);
  });
}
/** Completes the list from the account's own workouts, while it is still open. It removes no set, and rejects unless the list is saved. */
export async function preparePendingSetsCleanup(accountId: string, baseURL: string, workouts: readonly { id: string; status: string }[],
  items: SecureItemPort = deviceSecureItems): Promise<void> {
  await withList({ baseURL, accountId }, async keys => {
    const names = new Set(await readNames(keys.names, items) ?? []);
    for (const { id, status } of workouts) for (const url of [trimmed(baseURL), `${trimmed(baseURL)}/`]) {
      const name = await itemKey(JSON.stringify([url, accountId, id]));
      // An open workout can still store a set that fails to send meanwhile.
      if (status === 'active' || await items.getItem(name) !== null) names.add(name);
    }
    await write(keys.names, JSON.stringify([...names]), items);
    await write(keys.complete, '1', items);
  });
}
/** Removes every listed item, once the account is closed. Returns false if this phone cannot know that the list was complete. */
export async function clearPendingSets(accountId: string, baseURL: string, items: SecureItemPort = deviceSecureItems): Promise<boolean> {
  while (operations.size) await Promise.all(operations.values());
  return withList({ baseURL, accountId }, async keys => {
    const names = await readNames(keys.names, items);
    if (!names) await remove(keys.complete, items);
    for (const name of names ?? []) await remove(name, items);
    await remove(keys.names, items);
    // This one stays, so that clearing again later still knows that everything was covered.
    return await items.getItem(keys.complete) !== null;
  });
}
