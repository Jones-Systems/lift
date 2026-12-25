// Set commands the server has not confirmed, kept on this device so closing the app cannot lose them or their keys.
// One this-device-only Keychain item per account and workout. The item name is a digest and the value holds only the
// commands: no token, name or account identifier. The browser reference build keeps it in memory, like the session.
// A record that cannot be read stays inside the same item, so whatever clears that item clears it too.
import * as Crypto from 'expo-crypto';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';
import type { StoredSetCommand } from './useWorkout';

export type PendingSetScope = { baseURL: string; accountId: string; sessionId: string };
/** A completion whose result is not known yet. */
export type StoredFinish = { key: string; expectedRevision: number };
export type PendingSetStore = {
  /** Rejects when the item cannot be read; the caller must then leave it alone. */
  load(): Promise<StoredSetCommand[]>;
  /** What else the last `load` came across. `unreadable`: a record from here or an earlier visit, which `save` keeps. */
  found(): { finish: StoredFinish | null; unreadable: boolean };
  /** Resolves once exactly this is stored. With nothing to store, the item is removed. */
  save(commands: readonly StoredSetCommand[], finish?: StoredFinish | null): Promise<void>;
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
  let finish: StoredFinish | null = null, unreadable: string | null = null;
  return {
    load: () => serialize(binding, async () => {
      const text = await items.getItem(await itemKey(binding)), row = text === null ? null : parse(text);
      finish = row?.finish ?? null; unreadable = row ? row.unreadable ?? null : text;
      return row?.commands ?? [];
    }),
    found: () => ({ finish, unreadable: unreadable !== null }),
    save(commands, open = null) {
      const text = JSON.stringify({ version: 1, commands, ...(open ? { finish: open } : {}), ...(unreadable === null ? {} : { unreadable }) });
      if (last?.text === text) return last.done;
      const done = serialize(binding, async () => {
        const key = await itemKey(binding);
        await (commands.length || open || unreadable !== null ? items.setItem(key, text) : items.deleteItem(key));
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

type Row = { commands: StoredSetCommand[]; finish?: StoredFinish; unreadable?: string };
/** A list with anything unrecognized is not resent in part: order and keys only mean something together. */
function parse(text: string): Row | null {
  let row: unknown;
  try { row = JSON.parse(text); } catch { return null; }
  if (!plain(row) || row.version !== 1 || !Array.isArray(row.commands) || !row.commands.every(isCommand)) return null;
  if (row.finish !== undefined && !(plain(row.finish) && typeof row.finish.key === 'string' && !!row.finish.key && revision(row.finish.expectedRevision))) return null;
  return row.unreadable === undefined || typeof row.unreadable === 'string' ? row as Row : null;
}

function isCommand(value: unknown): value is StoredSetCommand {
  if (!plain(value) || typeof value.key !== 'string' || !value.key || typeof value.wasUnknown !== 'boolean' || !plain(value.payload)) return false;
  if (value.sentRevision !== null && !revision(value.sentRevision)) return false;
  if (value.sentSet !== null && !(plain(value.sentSet) && typeof value.sentSet.id === 'string' && revision(value.sentSet.revision))) return false;
  const p = value.payload;
  if (p.kind === 'add') return plain(p.set) && typeof p.set.occurrenceId === 'string' && revision(p.set.setNumber);
  return typeof p.setId === 'string' && (p.kind === 'void' || (p.kind === 'edit' && plain(p.changes)));
}

// Account deletion. The Keychain cannot be searched, so the names come from the account's own workouts, read while it is
// still open. They are noted on the device before the deletion is confirmed, so clearing also works after an app kill.
async function cleanupKey(baseURL: string, accountId: string): Promise<string> {
  return (await itemKey(JSON.stringify([baseURL.replace(/\/$/, ''), accountId]))).replace('pending-sets.', 'pending-sets-cleanup.');
}
/** Notes every item that could hold an unsent set of this account. It removes nothing, and rejects unless the note is saved. */
export async function preparePendingSetsCleanup(accountId: string, baseURL: string, workouts: readonly { id: string; status: string }[],
  items: SecureItemPort = deviceSecureItems): Promise<void> {
  const names: string[] = [];
  for (const { id, status } of workouts) {
    const name = await itemKey(JSON.stringify([baseURL, accountId, id]));
    // An open workout can still store a set that fails to send meanwhile.
    if (status === 'active' || await items.getItem(name) !== null) names.push(name);
  }
  const key = await cleanupKey(baseURL, accountId), text = JSON.stringify(names);
  await items.setItem(key, text);
  if (await items.getItem(key) !== text) throw new Error('pending_sets_unavailable');
}
/** Removes the noted items, once the account is closed. */
export async function clearPendingSets(accountId: string, baseURL: string, items: SecureItemPort = deviceSecureItems): Promise<void> {
  await Promise.all(operations.values());
  const key = await cleanupKey(baseURL, accountId), text = await items.getItem(key);
  if (text === null) return;
  for (const name of JSON.parse(text) as string[]) {
    await items.deleteItem(name);
    if (await items.getItem(name) !== null) throw new Error('pending_sets_unavailable');
  }
  await items.deleteItem(key);
}
