import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Sqlite } from '../storage.js';
import type { AccountContext } from '../lifecycle/types.js';
import { withActiveWrite } from '../lifecycle/guards.js';
import { DomainError } from '../errors.js';
import { bodyScanSaveRequestSchema, type BodyScanSaveRequest } from './schemas.js';

// Derived Body Scan results only. No photo, landmark, pixel, file path or device identifier is ever accepted or stored.
export const bodyScanOwnedTables = Object.freeze(['body_scan_receipts', 'body_scan_results'] as const);
export const bodyScanSchemaSql = `
CREATE TABLE IF NOT EXISTS body_scan_results (
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 assessment TEXT NOT NULL CHECK(json_valid(assessment) AND length(assessment) <= 4096),
 consented_at TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS body_scan_results_account ON body_scan_results(account_id, created_at, id);
CREATE TABLE IF NOT EXISTS body_scan_receipts (
 account_id TEXT NOT NULL REFERENCES form_accounts(id), key TEXT NOT NULL, intent_hash TEXT NOT NULL,
 operation TEXT NOT NULL CHECK(operation IN('save','delete')), scan_id TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(account_id, key));`;

export const BODY_SCAN_CAPACITY = 100;
export type SavedBodyScan = BodyScanSaveRequest & { id: string; createdAt: string };
type ScanRow = { id: string; assessment: string; createdAt: string };
const selectScans = 'SELECT id, assessment, created_at AS createdAt FROM body_scan_results WHERE account_id=?';
const recentScans = `${selectScans} ORDER BY created_at DESC, rowid DESC LIMIT ?`;
const decodeScan = (row: ScanRow): SavedBodyScan => ({
  id: row.id, createdAt: row.createdAt, ...(JSON.parse(row.assessment) as BodyScanSaveRequest),
});

// Media-like keys or long strings are refused with a dedicated code before schema parsing so a client that tries to
// send a photo learns that photos are never accepted here, not merely that a field is unknown.
const mediaKey = /photo|image|picture|pixel|frame|jpe?g|png|heic|base64|bytes|blob|data.?url|uri|landmark|joint|keypoint|exif|location/i;
function containsMedia(value: unknown, depth = 0): boolean {
  if (depth > 6) return true;
  if (typeof value === 'string') return value.length > 64;
  if (Array.isArray(value)) return true;
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, child]) => mediaKey.test(key) || containsMedia(child, depth + 1));
  }
  return false;
}

const idempotencyKey = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);
const scanId = z.uuid();

// Tables are created by the first save, not at startup, so a server that never keeps a scan (including databases
// later adopted by a lifecycle composition) never gains tables that account erasure does not yet cover.
export function bodyScanTablesPresent(db: Sqlite): boolean {
  const placeholders = bodyScanOwnedTables.map(() => '?').join(',');
  const { n } = db.prepare(`SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name IN (${placeholders})`)
    .get(...bodyScanOwnedTables) as { n: number };
  return n === bodyScanOwnedTables.length;
}

export function createBodyScans(db: Sqlite, now: () => Date = () => new Date()) {
  // Another handle can create the tables. Only cache their presence after the outer transaction commits.
  let present = !db.inTransaction && bodyScanTablesPresent(db);
  const hasTables = () => {
    if (present) return true;
    const found = bodyScanTablesPresent(db);
    if (!db.inTransaction) present = found;
    return found;
  };
  const read = (accountId: string, id: string): SavedBodyScan | null => {
    const row = db.prepare(`${selectScans} AND id=?`).get(accountId, id) as ScanRow | undefined;
    return row ? decodeScan(row) : null;
  };
  const key = (value: unknown) => {
    const parsed = idempotencyKey.safeParse(value);
    if (!parsed.success) throw new DomainError(400, 'idempotency_key_required');
    return parsed.data;
  };
  const receipt = <T>(actor: AccountContext, rawKey: unknown, operation: 'save' | 'delete', intent: unknown,
    effect: () => { scanId: string; result: T }, replay: (scanId: string) => T): T => {
    const commandKey = key(rawKey);
    const hash = createHash('sha256').update(JSON.stringify({ operation, intent })).digest('hex');
    // Another server may have closed the account since the route checked it, so the check and the write share a transaction.
    const result = withActiveWrite(db, actor, () => {
      if (operation === 'save' && !hasTables()) db.exec(bodyScanSchemaSql);
      const prior = db.prepare('SELECT intent_hash, scan_id FROM body_scan_receipts WHERE account_id=? AND key=?')
        .get(actor.accountId, commandKey) as { intent_hash: string; scan_id: string } | undefined;
      if (prior) {
        if (prior.intent_hash !== hash) throw new DomainError(409, 'idempotency_conflict');
        return replay(prior.scan_id);
      }
      const value = effect();
      db.prepare('INSERT INTO body_scan_receipts VALUES(?,?,?,?,?,?)')
        .run(actor.accountId, commandKey, hash, operation, value.scanId, now().toISOString());
      return value.result;
    });
    if (!db.inTransaction) present = true;
    return result;
  };

  return {
    save(actor: AccountContext, raw: unknown, rawKey: unknown): SavedBodyScan {
      if (containsMedia(raw)) throw new DomainError(422, 'body_scan_photo_forbidden');
      const parsed = bodyScanSaveRequestSchema.safeParse(raw);
      if (!parsed.success) throw new DomainError(422, 'body_scan_invalid_input');
      const input = parsed.data;
      return receipt(actor, rawKey, 'save', input, () => {
        const { n } = db.prepare('SELECT count(*) AS n FROM body_scan_results WHERE account_id=?').get(actor.accountId) as { n: number };
        if (n >= BODY_SCAN_CAPACITY) throw new DomainError(409, 'body_scan_capacity');
        const id = randomUUID();
        db.prepare('INSERT INTO body_scan_results VALUES(?,?,?,?,?)')
          .run(id, actor.accountId, JSON.stringify(input), input.consentedAt, now().toISOString());
        return { scanId: id, result: read(actor.accountId, id)! };
      }, id => {
        const saved = read(actor.accountId, id);
        if (!saved) throw new DomainError(404, 'body_scan_not_found');
        return saved;
      });
    },
    list(actor: AccountContext): { items: SavedBodyScan[] } {
      if (!hasTables()) return { items: [] };
      const rows = db.prepare(recentScans).all(actor.accountId, BODY_SCAN_CAPACITY) as ScanRow[];
      return { items: rows.map(decodeScan) };
    },
    latest(actor: AccountContext): { scan: SavedBodyScan | null } {
      if (!hasTables()) return { scan: null };
      const row = db.prepare(recentScans).get(actor.accountId, 1) as ScanRow | undefined;
      return { scan: row ? decodeScan(row) : null };
    },
    delete(actor: AccountContext, rawId: string, rawKey: unknown): { deleted: true; id: string } {
      const parsed = scanId.safeParse(rawId);
      if (!parsed.success) throw new DomainError(404, 'body_scan_not_found');
      const id = parsed.data;
      key(rawKey);
      if (!hasTables()) throw new DomainError(404, 'body_scan_not_found');
      return receipt(actor, rawKey, 'delete', { id }, () => {
        // Scoped by account: another account's scan is indistinguishable from a missing one.
        if (!db.prepare('DELETE FROM body_scan_results WHERE account_id=? AND id=?').run(actor.accountId, id).changes) {
          throw new DomainError(404, 'body_scan_not_found');
        }
        return { scanId: id, result: { deleted: true as const, id } };
      }, () => ({ deleted: true as const, id }));
    },
    /** Account erasure for compositions that own deletion. Removes every derived scan and receipt. */
    erase(accountId: string): number {
      let count = 0;
      if (!hasTables()) return count;
      for (const table of bodyScanOwnedTables) count += db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId).changes;
      return count;
    },
  };
}
export type BodyScans = ReturnType<typeof createBodyScans>;
