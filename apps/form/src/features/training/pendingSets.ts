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
        await (commands.length ? items.setItem(key, text) : items.deleteItem(key));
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
