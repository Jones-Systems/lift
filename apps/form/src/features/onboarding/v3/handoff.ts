// The first-plan handoff marker (v3 onboarding). One this-device-only secure-store item that survives a kill
// between "the account finished" and "the person saw a verified plan", so a relaunch can replay the same keyed
// plan command, read the plan back, or show Unavailable again. It holds no answer and no raw account id: the
// account is a SHA-256 digest. Writing it is best effort; the person is never blocked on device storage.
import * as Crypto from 'expo-crypto';
import type { Weekday } from '../flow';
import { DRAFT_MAX_AGE_MS, DRAFT_MAX_BYTES, deviceSecureItems, type ClearableStore, type SecureItemPort } from '../draft';

export const HANDOFF_KEY = 'form.onboarding.handoff.v1';
export type HandoffStage = 'complete' | 'plan' | 'schedule' | 'ready';
export type HandoffMarker = {
  version: 1;
  /** Hex SHA-256 of the account id; never the raw id. */
  accountKey: string;
  /** ISO instant. Older than `DRAFT_MAX_AGE_MS` is ignored and cleared. */
  updatedAt: string;
  stage: HandoffStage;
  planCommand?: { key: string; profileRevision: number; preferencesRevision: number; unconfirmed?: true };
  planId?: string;
  planRevision?: number;
  starter?: true;
  weekdays?: Weekday[];
  outcome?: 'created' | 'unavailable';
};
export type HandoffInput = Omit<HandoffMarker, 'version' | 'accountKey' | 'updatedAt'>;

export interface HandoffStore extends ClearableStore {
  /** The marker for this account, or null (after clearing it) when it is for another account or has expired. */
  load(accountId: string): Promise<HandoffMarker | null>;
  save(accountId: string, marker: HandoffInput): Promise<void>;
  clear(): Promise<void>;
}

/** A tolerance for a device clock that moved backwards. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;
const STAGES: readonly HandoffStage[] = ['complete', 'plan', 'schedule', 'ready'];
/** Server command keys are 1–128 characters of this alphabet. */
const KEY_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

export async function sha256Hex(text: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text, { encoding: Crypto.CryptoEncoding.HEX });
}

export function createHandoffStore(
  port: SecureItemPort = deviceSecureItems,
  clock: () => number = Date.now,
  digest: (text: string) => Promise<string> = sha256Hex,
): HandoffStore {
  return {
    async load(accountId) {
      let text: string | null;
      try { text = await port.getItem(HANDOFF_KEY); } catch { return null; }
      if (text === null) return null;
      let marker: HandoffMarker | null = null;
      try { marker = sanitizeHandoff(JSON.parse(text)); } catch { marker = null; }
      const age = marker ? clock() - Date.parse(marker.updatedAt) : NaN;
      const fresh = marker !== null && age <= DRAFT_MAX_AGE_MS && age >= -FUTURE_TOLERANCE_MS;
      let mine = false;
      if (fresh) { try { mine = marker!.accountKey === await digest(accountId); } catch { mine = false; } }
      if (marker && fresh && mine) return marker;
      await port.deleteItem(HANDOFF_KEY).catch(() => undefined);
      return null;
    },
    async save(accountId, input) {
      const marker = sanitizeHandoff({ ...input, version: 1, accountKey: await digest(accountId), updatedAt: new Date(clock()).toISOString() });
      if (!marker) throw new TypeError('onboarding_handoff_invalid');
      const text = JSON.stringify(marker);
      if (utf8Length(text) > DRAFT_MAX_BYTES) throw new RangeError('onboarding_handoff_too_large');
      await port.setItem(HANDOFF_KEY, text);
    },
    clear: () => port.deleteItem(HANDOFF_KEY),
  };
}

/**
 * Rebuilds a marker from known structured fields only. Unknown keys are dropped; an invalid envelope, a stage that
 * lacks what it needs, or an out-of-range value returns null.
 */
export function sanitizeHandoff(value: unknown): HandoffMarker | null {
  const row = plain(value);
  if (!row || row.version !== 1 || typeof row.accountKey !== 'string' || !/^[0-9a-f]{64}$/.test(row.accountKey)) return null;
  if (!isInstant(row.updatedAt) || !STAGES.includes(row.stage as HandoffStage)) return null;
  const marker: HandoffMarker = { version: 1, accountKey: row.accountKey, updatedAt: row.updatedAt, stage: row.stage as HandoffStage };
  if (row.planCommand !== undefined) {
    const command = plain(row.planCommand);
    if (!command || typeof command.key !== 'string' || !KEY_PATTERN.test(command.key) ||
      !count(command.profileRevision) || !count(command.preferencesRevision)) return null;
    marker.planCommand = { key: command.key, profileRevision: command.profileRevision as number, preferencesRevision: command.preferencesRevision as number };
    if (command.unconfirmed === true) marker.planCommand.unconfirmed = true;
  }
  if (row.planId !== undefined) {
    if (typeof row.planId !== 'string' || !ID_PATTERN.test(row.planId)) return null;
    marker.planId = row.planId;
  }
  if (row.planRevision !== undefined) {
    if (!count(row.planRevision)) return null;
    marker.planRevision = row.planRevision as number;
  }
  if (row.weekdays !== undefined) {
    const days = row.weekdays;
    if (!Array.isArray(days) || days.length > 7 || new Set(days).size !== days.length ||
      !days.every(day => Number.isInteger(day) && day >= 1 && day <= 7)) return null;
    marker.weekdays = [...(days as Weekday[])].sort((a, b) => a - b);
  }
  if (row.outcome !== undefined) {
    if (row.outcome !== 'created' && row.outcome !== 'unavailable') return null;
    marker.outcome = row.outcome;
  }
  // A stage that records a plan needs it, and a created outcome names its plan.
  if ((marker.stage === 'schedule' || (marker.stage === 'ready' && marker.outcome !== 'unavailable')) && !marker.planId) return null;
  if (row.starter === true && marker.planId && marker.planRevision !== undefined &&
    (marker.stage === 'schedule' || (marker.stage === 'ready' && marker.outcome === 'created'))) marker.starter = true;
  if (marker.stage === 'plan' && !marker.planCommand) return null;
  return marker;
}

function plain(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function count(value: unknown): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function isInstant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
}
function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
