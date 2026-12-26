// The starting check, kept on this device only: one secure item per account. Its name is a digest and its value holds
// no name, token or account identifier. Nothing here is sent anywhere.
import * as Crypto from 'expo-crypto';
import { deviceSecureItems, type SecureItemPort } from '../onboarding/draft';
import { SENSATIONS, readBaseline, type Baseline, type StepResult } from './model';
import { AREAS } from '../onboarding/model';
import { EFFORT_PLACES } from './protocol';

export type BaselineStore = {
  /** Only an absent item returns null. Unreadable notes may still contain a stop. */
  load(accountId: string): Promise<Baseline | null>;
  save(accountId: string, baseline: Baseline): Promise<void>;
  /** Rejects unless the item is gone. */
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
    load: (accountId) => inTurn(async () => read(items, await baselineKey(accountId))),
    save: (accountId, baseline) => inTurn(async () => write(items, await baselineKey(accountId), baseline)),
    clear: (accountId) => inTurn(async () => {
      const key = await baselineKey(accountId);
      await items.deleteItem(key);
      if (await items.getItem(key) !== null) throw new Error('baseline_not_cleared');
    }),
  };
}
