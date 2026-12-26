import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Sqlite } from '../storage.js';
import type { AccountContext } from '../lifecycle/types.js';
import { withActiveWrite } from '../lifecycle/guards.js';
import { DomainError } from '../errors.js';
import { buildMovementCapabilities, type MovementCapabilities, type RollupRow } from './capabilities.js';
import { claimsIdentity, containsMedia } from './media-guard.js';
import {
  UNCALIBRATED_METRIC_MESSAGE, movementAssessmentInputSchema, movementAssessmentLimits, movementCapabilitiesQuerySchema,
  movementListQuerySchema, type MovementAssessmentInput, type MovementAssessmentRecord,
} from './schemas.js';

export const movementAssessmentOwnedTables = Object.freeze(['movement_assessment_receipts', 'movement_assessments'] as const);
export const movementAssessmentSchemaSql = `
CREATE TABLE IF NOT EXISTS movement_assessments (
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 exercise_kind TEXT NOT NULL, workout_session_id TEXT, protocol_fingerprint TEXT NOT NULL,
 assessment TEXT NOT NULL CHECK(json_valid(assessment) AND length(assessment) <= ${movementAssessmentLimits.recordBytes}),
 created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS movement_assessments_account ON movement_assessments(account_id, created_at, id);
CREATE INDEX IF NOT EXISTS movement_assessments_exercise ON movement_assessments(account_id, exercise_kind, created_at);
CREATE TABLE IF NOT EXISTS movement_assessment_receipts (
 account_id TEXT NOT NULL REFERENCES form_accounts(id), key TEXT NOT NULL, intent_hash TEXT NOT NULL,
 operation TEXT NOT NULL CHECK(operation IN('save','delete')), assessment_id TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(account_id, key));`;

export const MOVEMENT_ASSESSMENT_CAPACITY = 1000;
export const MOVEMENT_CAPABILITY_WINDOW = 500;
export const MOVEMENT_LIST_DEFAULT = 50;

const idempotencyKey = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);
const assessmentId = z.uuid();
type StoredRow = { id: string; account_id: string; assessment: string; created_at: string };

// Tables are created by the first save, not at startup, so a server that never keeps an assessment (including
// databases later adopted by a lifecycle composition) never gains tables that account erasure does not yet cover.
export function movementAssessmentTablesPresent(db: Sqlite): boolean {
  const placeholders = movementAssessmentOwnedTables.map(() => '?').join(',');
  const { n } = db.prepare(`SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name IN (${placeholders})`)
    .get(...movementAssessmentOwnedTables) as { n: number };
  return n === movementAssessmentOwnedTables.length;
}

const corrupt = () => new DomainError(503, 'movement_assessment_corrupt');
function parseStored<T>(text: string | null): T {
  try { return JSON.parse(text ?? 'null') as T; } catch { throw corrupt(); }
}
function recordOf(row: StoredRow): MovementAssessmentRecord {
  return { id: row.id, accountId: row.account_id, createdAt: row.created_at, ...parseStored<MovementAssessmentInput>(row.assessment) };
}
function query<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new DomainError(422, 'movement_assessment_invalid_input');
  return parsed.data;
}

export function createMovementAssessments(db: Sqlite, now: () => Date = () => new Date()) {
  let present = movementAssessmentTablesPresent(db);
  const ensure = () => { if (!present) { db.exec(movementAssessmentSchemaSql); present = true; } };
  const read = (accountId: string, id: string): MovementAssessmentRecord | null => {
    const row = db.prepare('SELECT id, account_id, assessment, created_at FROM movement_assessments WHERE account_id=? AND id=?')
      .get(accountId, id) as StoredRow | undefined;
    return row ? recordOf(row) : null;
  };
  const key = (value: unknown) => {
    const parsed = idempotencyKey.safeParse(value);
    if (!parsed.success) throw new DomainError(400, 'idempotency_key_required');
    return parsed.data;
  };
  const receipt = <T>(actor: AccountContext, rawKey: unknown, operation: 'save' | 'delete', intent: unknown,
    effect: () => { assessmentId: string; result: T }, replay: (assessmentId: string) => T): T => {
    const commandKey = key(rawKey);
    const hash = createHash('sha256').update(JSON.stringify({ operation, intent })).digest('hex');
    // Another server may have closed the account since the route checked it, so the check and the write share a transaction.
    return withActiveWrite(db, actor, () => {
      const prior = db.prepare('SELECT intent_hash, assessment_id FROM movement_assessment_receipts WHERE account_id=? AND key=?')
        .get(actor.accountId, commandKey) as { intent_hash: string; assessment_id: string } | undefined;
      if (prior) {
        if (prior.intent_hash !== hash) throw new DomainError(409, 'idempotency_conflict');
        return replay(prior.assessment_id);
      }
      const value = effect();
      db.prepare('INSERT INTO movement_assessment_receipts VALUES(?,?,?,?,?,?)')
        .run(actor.accountId, commandKey, hash, operation, value.assessmentId, now().toISOString());
      return value.result;
    });
  };

  return {
    save(actor: AccountContext, raw: unknown, rawKey: unknown): MovementAssessmentRecord {
      if (containsMedia(raw)) throw new DomainError(422, 'movement_assessment_media_forbidden');
      if (claimsIdentity(raw)) throw new DomainError(422, 'movement_assessment_owner_identity_forbidden');
      const parsed = movementAssessmentInputSchema.safeParse(raw);
      if (!parsed.success) {
        throw new DomainError(422, parsed.error.issues.some(issue => issue.message === UNCALIBRATED_METRIC_MESSAGE)
          ? 'movement_assessment_uncalibrated_metric' : 'movement_assessment_invalid_input');
      }
      const input = parsed.data;
      // Treat a missing measurement and an explicit null alike in both the receipt and the stored JSON.
      if (input.summary.avgBottomElbowAngleDeg === null) delete input.summary.avgBottomElbowAngleDeg;
      for (const rep of input.reps) if (rep.bottomElbowAngleDeg === null) delete rep.bottomElbowAngleDeg;
      key(rawKey);
      const stored = JSON.stringify(input);
      if (stored.length > movementAssessmentLimits.recordBytes) throw new DomainError(422, 'movement_assessment_invalid_input');
      ensure();
      return receipt(actor, rawKey, 'save', input, () => {
        const { n } = db.prepare('SELECT count(*) AS n FROM movement_assessments WHERE account_id=?').get(actor.accountId) as { n: number };
        if (n >= MOVEMENT_ASSESSMENT_CAPACITY) throw new DomainError(409, 'movement_assessment_capacity');
        const id = randomUUID();
        db.prepare('INSERT INTO movement_assessments VALUES(?,?,?,?,?,?,?)')
          .run(id, actor.accountId, input.exerciseKind, input.workoutSessionId ?? null, input.captureProtocol.protocolFingerprint,
            stored, now().toISOString());
        return { assessmentId: id, result: read(actor.accountId, id)! };
      }, id => {
        const saved = read(actor.accountId, id);
        if (!saved) throw new DomainError(404, 'movement_assessment_not_found');
        return saved;
      });
    },
    list(actor: AccountContext, rawQuery: unknown): { items: MovementAssessmentRecord[] } {
      const filters = query(movementListQuerySchema, rawQuery);
      if (!present) return { items: [] };
      const where = ['account_id=?'], values: (string | number)[] = [actor.accountId];
      if (filters.exerciseKind) { where.push('exercise_kind=?'); values.push(filters.exerciseKind); }
      if (filters.workoutSessionId) { where.push('workout_session_id=?'); values.push(filters.workoutSessionId); }
      const rows = db.prepare(`SELECT id, account_id, assessment, created_at FROM movement_assessments WHERE ${where.join(' AND ')} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
        .all(...values, filters.limit ?? MOVEMENT_LIST_DEFAULT) as StoredRow[];
      return { items: rows.map(recordOf) };
    },
    get(actor: AccountContext, rawId: string): MovementAssessmentRecord {
      const parsed = assessmentId.safeParse(rawId);
      // Scoped by account: another account's assessment is indistinguishable from a missing one.
      const found = parsed.success && present ? read(actor.accountId, parsed.data) : null;
      if (!found) throw new DomainError(404, 'movement_assessment_not_found');
      return found;
    },
    capabilities(actor: AccountContext, rawQuery: unknown): MovementCapabilities {
      const filters = query(movementCapabilitiesQuerySchema, rawQuery);
      if (!present) return buildMovementCapabilities([], now(), MOVEMENT_CAPABILITY_WINDOW, false);
      const where = ['account_id=?'], values: string[] = [actor.accountId];
      if (filters.exerciseKind) { where.push('exercise_kind=?'); values.push(filters.exerciseKind); }
      // Only the derived fields the rollup needs are decoded: reps and bar paths are never read here.
      const found = db.prepare(`SELECT id, exercise_kind AS exerciseKind, created_at AS createdAt,
        json_extract(assessment,'$.captureMode') AS captureMode, json_extract(assessment,'$.captureProtocol') AS captureProtocol,
        json_extract(assessment,'$.summary') AS summary, json_extract(assessment,'$.capability') AS capability,
        json_extract(assessment,'$.critique') AS critique
        FROM movement_assessments WHERE ${where.join(' AND ')} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
        .all(...values, MOVEMENT_CAPABILITY_WINDOW + 1) as Array<Record<string, string>>;
      const truncated = found.length > MOVEMENT_CAPABILITY_WINDOW;
      const rows: RollupRow[] = found.slice(0, MOVEMENT_CAPABILITY_WINDOW).reverse().map(row => ({
        id: row.id!, exerciseKind: row.exerciseKind as RollupRow['exerciseKind'], createdAt: row.createdAt!,
        captureMode: row.captureMode as RollupRow['captureMode'],
        captureProtocol: parseStored(row.captureProtocol!), summary: parseStored(row.summary!),
        capability: parseStored(row.capability!), critique: parseStored(row.critique!),
      }));
      return buildMovementCapabilities(rows, now(), MOVEMENT_CAPABILITY_WINDOW, truncated);
    },
    delete(actor: AccountContext, rawId: string, rawKey: unknown): { deleted: true; id: string } {
      const parsed = assessmentId.safeParse(rawId);
      if (!parsed.success) throw new DomainError(404, 'movement_assessment_not_found');
      const id = parsed.data;
      key(rawKey);
      if (!present) throw new DomainError(404, 'movement_assessment_not_found');
      return receipt(actor, rawKey, 'delete', { id }, () => {
        if (!db.prepare('DELETE FROM movement_assessments WHERE account_id=? AND id=?').run(actor.accountId, id).changes) {
          throw new DomainError(404, 'movement_assessment_not_found');
        }
        return { assessmentId: id, result: { deleted: true as const, id } };
      }, () => ({ deleted: true as const, id }));
    },
    /** Account erasure for compositions that own deletion. Removes every derived assessment and receipt. */
    erase(accountId: string): number {
      let count = 0;
      if (!present) return count;
      for (const table of movementAssessmentOwnedTables) count += db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId).changes;
      return count;
    },
  };
}
export type MovementAssessments = ReturnType<typeof createMovementAssessments>;
