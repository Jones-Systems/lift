// Set commands the server has not confirmed, kept on this device so closing the app cannot lose them or their keys.
// One this-device-only Keychain item per account and workout. The item name is a digest and the value holds only the
// commands: no token, name or account identifier. A second item per account lists those names, because the Keychain
// cannot be searched and a deleted account must leave none behind. The browser reference build keeps it in memory, like the session.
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
function serialize<T>(scope: string, operation: () => Promise<T>): Promise<T> {
  const result = (operations.get(scope) ?? Promise.resolve()).then(operation);
  const settled = result.then(() => undefined, () => undefined);
  operations.set(scope, settled);
  void settled.then(() => { if (operations.get(scope) === settled) operations.delete(scope); });
  return result;
}

async function itemKey(binding: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, binding);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('pending_sets_unavailable');
  return `form.workout.pending-sets.v1.${digest}`;
}

const accountScope = (baseURL: string, accountId: string) => JSON.stringify([baseURL.replace(/\/$/, ''), accountId]);
async function indexKey(scope: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, scope);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('pending_sets_unavailable');
  return `form.workout.pending-sets-index.v1.${digest}`;
}
async function readIndex(items: SecureItemPort, key: string): Promise<string[]> {
  const text = await items.getItem(key);
  if (text === null) return [];
  let names: unknown;
  try { names = JSON.parse(text); } catch { return []; }
  return Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string' && name.startsWith('form.workout.pending-sets.v1.')) : [];
}
/** Listed before the item is written and removed after it is gone, so every stored item can be found. */
async function list(items: SecureItemPort, scope: string, name: string, stored: boolean): Promise<void> {
  const key = await indexKey(scope), names = await readIndex(items, key);
  if (names.includes(name) === stored) return;
  const next = stored ? [...names, name] : names.filter(value => value !== name);
  await (next.length ? items.setItem(key, JSON.stringify(next)) : items.deleteItem(key));
}

const deleted = new Set<string>();
/** For a deleted account: removes every unsent set on this device, and a workout still open can store no more. */
export function clearPendingSets(accountId: string, baseURL: string, items: SecureItemPort = deviceSecureItems): Promise<void> {
  const scope = accountScope(baseURL, accountId);
  deleted.add(scope);
  return serialize(scope, async () => {
    const key = await indexKey(scope);
    for (const name of await readIndex(items, key)) {
      await items.deleteItem(name);
      if (await items.getItem(name) !== null) throw new Error('pending_sets_unavailable');
    }
    await items.deleteItem(key);
  });
}

export function pendingSetStore({ baseURL, accountId, sessionId }: PendingSetScope,
  items: SecureItemPort = deviceSecureItems): PendingSetStore {
  const binding = JSON.stringify([baseURL, accountId, sessionId]), scope = accountScope(baseURL, accountId);
  let last: { text: string; done: Promise<void> } | null = null;
  return {
    load: () => serialize(scope, async () => {
      const key = await itemKey(binding), text = await items.getItem(key);
      if (text === null) return [];
      const commands = parse(text);
      if (!commands) await items.deleteItem(key);
      // Also lists an item that an earlier version of the app stored without a list. Failing to must not hide what was read.
      await list(items, scope, key, !!commands).catch(() => undefined);
      return commands ?? [];
    }),
    save(commands) {
      const text = JSON.stringify({ version: 1, commands });
      if (last?.text === text) return last.done;
      const done = serialize(scope, async () => {
        if (deleted.has(scope)) return;
        const key = await itemKey(binding);
        if (commands.length) { await list(items, scope, key, true); await items.setItem(key, text); }
        else { await items.deleteItem(key); await list(items, scope, key, false); }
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
