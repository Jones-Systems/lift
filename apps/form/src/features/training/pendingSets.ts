// What a workout still has to tell the server, kept on this device so closing the app cannot lose it.
// One this-device-only Keychain item per account and workout. The item name is a digest and the value holds only sets,
// changes and keys: no token, name or account identifier. The browser reference build keeps it in memory, like the session.
import * as Crypto from 'expo-crypto';
import { decodeSourcePerformance } from '../../api/trainingCodec';
import type { SavedSet } from '../../api/domain';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';
import type { SetChanges, SetDraft } from './model';

export type PendingSetScope = { baseURL: string; accountId: string; sessionId: string };
type WithoutNumber<T> = T extends unknown ? Omit<T, 'setNumber'> : never;
/** Never altered once made. A new set keeps one key for life; a change names the whole version the person saw. */
export type PendingEntry<T extends SavedSet = SavedSet, D extends SetDraft = SetDraft, C extends SetChanges = SetChanges> = (
  | { readonly key: string; readonly kind: 'add'; readonly set: Readonly<WithoutNumber<D>> }
  | { readonly key: string; readonly kind: 'edit'; readonly base: T; readonly changes: C }
  | { readonly key: string; readonly kind: 'void'; readonly base: T }
) & {
  /** False means unsent. An absent marker is a legacy request that may already have left the phone. */
  readonly dispatched?: boolean;
};
export type PendingFinish = { readonly key: string; readonly expectedRevision: number };
/** Why an entry needs a decision before sending, including a server refusal or an interrupted leave. */
export type Refusal = { readonly status: number; readonly code: string; readonly message: string };
export type PendingRecord<E = PendingEntry> = {
  readonly entries: readonly E[]; readonly finish: PendingFinish | null;
  /** By the key of the entry. Absent when there are none, and in what earlier versions stored. */
  readonly refused?: Readonly<Record<string, Refusal>>;
  /** What could not be read, exactly as it was found. It is never sent. */
  readonly unreadable: readonly unknown[];
};
export type PendingSetStore = {
  /** Rejects when the item cannot be read; the caller must then leave it alone. */
  load(): Promise<PendingRecord>;
  /** Resolves once exactly this is stored. An empty record removes the item. */
  save(record: PendingRecord): Promise<void>;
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
  let last: { text: string | null; done: Promise<void> } | null = null;
  return {
    load: () => serialize(binding, async () => parse(await items.getItem(await itemKey(binding)))),
    // The only place that writes the item, whatever it holds.
    save({ entries, finish, unreadable, refused }) {
      // Older readers replay every v2 command and ignore refusals. They set aside the entire v3 record.
      const hasRefusals = refused && Object.keys(refused).length > 0;
      const text = entries.length || finish || unreadable.length ? JSON.stringify({ version: hasRefusals ? 3 : 2, commands: entries,
        ...(finish ? { finish } : {}), ...(unreadable.length ? { unreadable } : {}), ...(hasRefusals ? { refused } : {}) }) : null;
      if (last?.text === text) return last.done;
      const done = serialize(binding, async () => {
        const key = await itemKey(binding);
        await (text === null ? items.deleteItem(key) : storeListed({ baseURL, accountId }, key, text, items));
      });
      const written = { text, done };
      last = written;
      void done.catch(() => { if (last === written) last = null; });
      return done;
    },
  };
}

const plain = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const whole = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const name = (value: unknown) => typeof value === 'string' && /^[\w.:-]{1,128}$/.test(value);
/** As the app makes them (`commandKey`). A set sent again under a damaged key would be a second set. */
const madeKey = (value: unknown) => typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);

/** Every entry stands alone, so a damaged one is set aside without the others. */
function parse(text: string | null): PendingRecord {
  if (text === null) return { entries: [], finish: null, unreadable: [] };
  let row: unknown;
  try { row = JSON.parse(text); } catch { /* set aside below */ }
  if (!plain(row) || (row.version !== 1 && row.version !== 2 && row.version !== 3) || !Array.isArray(row.commands)) return { entries: [], finish: null, unreadable: [text] };
  const entries: PendingEntry[] = [], unreadable: unknown[] = Array.isArray(row.unreadable) ? [...row.unreadable] : [];
  for (const item of row.commands) {
    const entry: unknown = row.version === 1 ? fromVersion1(item) : item;
    if (isEntry(entry) && !entries.some((other) => other.key === entry.key)) entries.push(entry); else unreadable.push(item);
  }
  const finish = isFinish(row.finish) ? row.finish : null;
  if (row.finish && !finish) unreadable.push(row.finish);
  const reasons = plain(row.refused) ? row.refused : {};
  const refused = Object.fromEntries(entries.flatMap(({ key }) => (isRefusal(reasons[key]) ? [[key, reasons[key]]] : [])));
  return { entries, finish, unreadable, ...(Object.keys(refused).length ? { refused } : {}) };
}
/** Without a reason that can be read, the server is asked once more under the same key. */
const isRefusal = (value: unknown): value is Refusal => plain(value) && whole(value.status, 400, 499) && typeof value.code === 'string' && typeof value.message === 'string';

/** Earlier versions stored a set's number and session revision. The key alone already stands for the set. */
function fromVersion1(item: unknown): unknown {
  if (!plain(item) || !plain(item.payload)) return null;
  const { key, payload: { kind, set, setId, changes }, sentSet: base } = item;
  if (kind === 'add' && plain(set)) { const { setNumber: _, ...values } = set; return { key, kind, set: values }; }
  return plain(base) && base.id === setId ? { key, kind, base, ...(kind === 'edit' ? { changes } : {}) } : null;
}

function isEntry(value: unknown): value is PendingEntry {
  if (!plain(value) || !madeKey(value.key)) return false;
  if ('dispatched' in value && typeof value.dispatched !== 'boolean') return false;
  if (value.kind === 'add') return plain(value.set) && name(value.set.occurrenceId) && hasValues(value.set);
  const { base } = value;
  return (value.kind === 'void' || (value.kind === 'edit' && plain(value.changes) && hasValues(value.changes)))
    && plain(base) && name(base.id) && name(base.occurrenceId) && whole(base.setNumber, 1, 100) && whole(base.revision, 1) && hasValues(base);
}
const isFinish = (value: unknown): value is PendingFinish => plain(value) && madeKey(value.key) && whole(value.expectedRevision, 1);

/** Complete: everything the server is sent and the screen shows. */
function hasValues(set: Record<string, unknown>): boolean {
  if (set.status !== 'draft' && set.status !== 'confirmed') return false;
  if (!('schema' in set)) return whole(set.reps, 0, 100) && typeof set.weightKg === 'number' && set.weightKg >= 0 && set.weightKg <= 500;
  try {
    return set.schema === decodeSourcePerformance(set.performance).schema.replace('performance', 'performed-set');
  } catch { return false; }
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
/** Whether this phone still holds something for a workout that is not one of these. The list holds digests, so it cannot say which. */
export function holdsForOthers({ baseURL, accountId }: Owner, sessionIds: readonly string[], items: SecureItemPort = deviceSecureItems): Promise<boolean> {
  return withList({ baseURL, accountId }, async keys => {
    const names = new Set(await readNames(keys.names, items) ?? []);
    for (const id of sessionIds) names.delete(await itemKey(JSON.stringify([baseURL, accountId, id])));
    for (const name of names) if (await items.getItem(name) !== null) return true;
    return false;
  });
}
/** The same, with what it holds. Only the caller knows whether the workouts it names are all there are. */
export function keptForOthers({ baseURL, accountId }: Owner, sessionIds: readonly string[], items: SecureItemPort = deviceSecureItems): Promise<{ item: string; record: PendingRecord }[]> {
  return withList({ baseURL, accountId }, async keys => {
    const names = new Set(await readNames(keys.names, items) ?? []), kept: { item: string; record: PendingRecord }[] = [];
    for (const id of sessionIds) names.delete(await itemKey(JSON.stringify([baseURL, accountId, id])));
    for (const item of names) { const text = await items.getItem(item); if (text !== null) kept.push({ item, record: parse(text) }); }
    return kept;
  });
}
/** Once the person decides so. */
export const forgetKept = (owner: Owner, item: string, items: SecureItemPort = deviceSecureItems): Promise<void> => withList(owner, () => remove(item, items));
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
