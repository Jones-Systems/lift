// Two device-only items per account, keyed by a digest. The second survives deletion of the notes and
// contains only a local day, follow-up status and optional draft revision. Neither item holds an identifier or leaves this phone.
import * as Crypto from 'expo-crypto';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';
import { SENSATIONS, readBaseline, withInjuryReviewed, type Baseline, type StepResult } from './model';
import { AREAS } from '../onboarding/model';
import { EFFORT_PLACES } from './protocol';

export type CheckStatus = {
  pending: boolean;
  ended: boolean;
  /** A reported concern needs the full follow-up. A check interrupted at Start only needs reconfirmation. */
  followUp?: boolean;
  /** The intermediate injuries draft saved during this follow-up, never its contents. */
  reviewRevision?: number;
};
export type BaselineStore = {
  /** Read both items in one turn. An interrupted check may have no notes at all. */
  load(accountId: string): Promise<({ notes: Baseline | null } & CheckStatus) | null>;
  begin(accountId: string): Promise<void>;
  finish(accountId: string, ended: boolean): Promise<void>;
  confirmInjury(accountId: string, fromRevision?: number): Promise<void>;
  save(accountId: string, baseline: Baseline): Promise<void>;
  deleteNotes(accountId: string, status: CheckStatus): Promise<void>;
  /** Account deletion removes both items. */
  clear(accountId: string): Promise<void>;
};
/** A secure item holds about two kilobytes. */
export const BASELINE_MAX_BYTES = 2047;

export async function baselineKey(accountId: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `form.baseline:${accountId}`);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('baseline_unavailable');
  return `form.baseline.v1.${digest}`;
}

// Choices are written as positions, so a full check always fits. New choices may only be added at the end of these lists.
const positions = (options: readonly { readonly key: string }[], keys: readonly string[] | null) =>
  (keys ?? []).map((key) => options.findIndex((option) => option.key === key));
const pack = ({ sensation, effortAt, painAreas, ...rest }: StepResult) =>
  ({ ...rest, sensation: positions(SENSATIONS, sensation), effortAt: positions(EFFORT_PLACES, effortAt), painAreas: positions(AREAS, painAreas) });
const named = (options: readonly { readonly key: string }[], value: unknown) =>
  (Array.isArray(value) ? value.map((at) => (typeof at === 'number' ? options[at]?.key : undefined)) : value);
function unpack(value: unknown): unknown {
  const saved = value as { steps?: Record<string, { sensation?: unknown; effortAt?: unknown; painAreas?: unknown } | string | null> } | null;
  if (!saved || typeof saved !== 'object' || !saved.steps || typeof saved.steps !== 'object') return value;
  return { ...saved, steps: Object.fromEntries(Object.entries(saved.steps).map(([id, step]) => [id, step && typeof step === 'object'
    ? { ...step, sensation: named(SENSATIONS, step.sensation), effortAt: named(EFFORT_PLACES, step.effortAt), painAreas: named(AREAS, step.painAreas) } : step])) };
}
export const writeText = (baseline: Baseline): string => JSON.stringify({ ...baseline,
  steps: Object.fromEntries(Object.entries(baseline.steps).map(([id, step]) => [id, typeof step === 'object' ? pack(step) : step])) });

// One at a time, so deleting an account waits for a save that already started.
let tail: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = tail.then(work, work);
  tail = result.catch(() => undefined);
  return result;
}

async function read(items: SecureItemPort, key: string): Promise<Baseline | null> {
  const text = await items.getItem(key);
  if (text === null) return null;
  const saved = readBaseline(unpack(JSON.parse(text)));
  if (!saved) throw new Error('baseline_unreadable');
  return saved;
}

async function write(items: SecureItemPort, key: string, baseline: Baseline) {
  const text = writeText(baseline);
  if (new TextEncoder().encode(text).length > BASELINE_MAX_BYTES) throw new RangeError('baseline_too_large');
  await items.setItem(key, text);
}

function today() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);
}
const markerKey = (key: string) => `${key}.check`;

function statusOf(marker: string | null): CheckStatus {
  if (marker === null) return { pending: false, ended: false };
  const match = /^(pending|ended|followup):(\d{4}-\d{2}-\d{2})(?::(\d+))?$/.exec(marker);
  // An unrecognised marker still requires a fresh answer. Never infer a symptom from it.
  if (!match || !Number.isFinite(Date.parse(match[2])) || (match[3] && match[1] !== 'followup')) return { pending: true, ended: true };
  return { pending: match[1] !== 'ended', ended: match[2] === today(),
    ...(match[1] === 'followup' && { followUp: true }), ...(match[3] && { reviewRevision: Number(match[3]) }) };
}

async function remove(items: SecureItemPort, key: string) {
  await items.deleteItem(key);
  if (await items.getItem(key) !== null) throw new Error('baseline_not_cleared');
}

async function mark(items: SecureItemPort, key: string, { pending, ended, followUp, reviewRevision }: CheckStatus, day = today()) {
  const item = markerKey(key);
  if (!pending && !ended) return remove(items, item);
  const state = !pending ? 'ended' : followUp ? 'followup' : 'pending';
  const value = `${state}:${day}${reviewRevision === undefined ? '' : `:${reviewRevision}`}`;
  if (await items.getItem(item) === value) return;
  await items.setItem(item, value);
  if (await items.getItem(item) !== value) throw new Error('baseline_not_started');
}

/** Bind a restart to this exact intermediate save. Never turn a draft into an acknowledgement. */
export function recordInjuryProgress(accountId: string, revision: number, fromRevision?: number) {
  return inTurn(async () => {
    const key = await baselineKey(accountId);
    const marker = await deviceSecureItems.getItem(markerKey(key));
    if (fromRevision !== undefined && statusOf(marker).reviewRevision !== fromRevision) return;
    if (!marker && !await read(deviceSecureItems, key)) return;
    const day = marker?.split(':')[1];
    await mark(deviceSecureItems, key, { pending: true, ended: true, followUp: true, reviewRevision: revision },
      day && Number.isFinite(Date.parse(day)) ? day : today());
  });
}

/** An intake acknowledgement must never recreate notes that account deletion already cleared. */
export function updateSavedBaseline(accountId: string, change: (saved: Baseline) => Baseline) {
  return inTurn(async () => {
    const key = await baselineKey(accountId);
    const saved = await read(deviceSecureItems, key);
    if (saved) {
      const next = change(saved);
      if (next !== saved) await write(deviceSecureItems, key, next);
    }
  });
}

export function createBaselineStore(items: SecureItemPort = deviceSecureItems): BaselineStore {
  return {
    load: (accountId) => inTurn(async () => {
      const key = await baselineKey(accountId);
      const notes = await read(items, key);
      const status = statusOf(await items.getItem(markerKey(key)));
      return notes || status.pending || status.ended ? { notes, ...status } : null;
    }),
    begin: (accountId) => inTurn(async () => mark(items, await baselineKey(accountId), { pending: true, ended: true })),
    finish: (accountId, ended) => inTurn(async () => mark(items, await baselineKey(accountId), { pending: false, ended })),
    confirmInjury: (accountId, fromRevision) => inTurn(async () => {
      const key = await baselineKey(accountId);
      const status = statusOf(await items.getItem(markerKey(key)));
      if (fromRevision !== undefined && status.reviewRevision !== fromRevision) return;
      const saved = await read(items, key);
      if (saved) await write(items, key, withInjuryReviewed(saved));
      if (status.pending) await mark(items, key, { pending: false, ended: status.ended });
    }),
    save: (accountId, baseline) => inTurn(async () => write(items, await baselineKey(accountId), baseline)),
    deleteNotes: (accountId, status) => inTurn(async () => {
      const key = await baselineKey(accountId);
      // Older notes may be the only evidence of a stop. Protect it before touching them.
      if (status.pending || status.ended) await mark(items, key, status);
      await remove(items, key);
      if (!status.pending && !status.ended) await remove(items, markerKey(key));
    }),
    clear: (accountId) => inTurn(async () => {
      const key = await baselineKey(accountId);
      await remove(items, key);
      await remove(items, markerKey(key));
    }),
  };
}
