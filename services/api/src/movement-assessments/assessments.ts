import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Sqlite } from '../storage.js';
import type { AccountContext } from '../lifecycle/types.js';
import { withActiveWrite } from '../lifecycle/guards.js';
import { DomainError } from '../errors.js';
import { buildMovementCapabilities, type MovementCapabilities, type RollupRow } from './capabilities.js';
import { claimsIdentity, containsMedia } from './media-guard.js';
import { movementClaimApproved } from './approvedClaims.js';
import { readUnscoredReviewDocument, unscoredDocumentPredicate, unscoredReviews, unscoredRowsSql, validateUnscoredLinks } from './unscored.js';
import {
  UNCALIBRATED_METRIC_MESSAGE, movementAssessmentInputSchema, movementAssessmentLimits, movementCapabilitiesQuerySchema,
  MOVEMENT_HISTORY_SCHEMA, movementListQuerySchema, unscoredReviewSchema,
  type MovementAssessmentInput, type MovementAssessmentRecord, type UnscoredReviewRecord,
} from './schemas.js';

export const movementAssessmentOwnedTables = Object.freeze(['movement_assessment_receipts', 'movement_assessments'] as const);
// A new table blocks all account deletion on rollback. An eighth writable column breaks the old
// seven-value INSERT. Derive the duplicate fingerprint from assessment and use slot five for reviews.
const fingerprintColumn = `protocol_fingerprint TEXT GENERATED ALWAYS AS
 (json_extract(assessment, '$.captureProtocol.protocolFingerprint')) VIRTUAL NOT NULL
 CHECK(review_json IS NULL OR review_json = protocol_fingerprint OR
       (json_valid(review_json) AND length(review_json) <= ${movementAssessmentLimits.recordBytes}))`;
// A rolled-back writer still supplies the fingerprint in slot five. It has no review.
const legacyInsertSql = `
CREATE TRIGGER IF NOT EXISTS movement_assessments_legacy_insert AFTER INSERT ON movement_assessments
 WHEN NEW.review_json = NEW.protocol_fingerprint
 BEGIN UPDATE movement_assessments SET review_json = NULL WHERE id = NEW.id; END;`;
export const movementAssessmentSchemaSql = `
CREATE TABLE IF NOT EXISTS movement_assessments (
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
 exercise_kind TEXT NOT NULL, workout_session_id TEXT, review_json TEXT,
 assessment TEXT NOT NULL CHECK(json_valid(assessment) AND length(assessment) <= ${movementAssessmentLimits.recordBytes}),
 created_at TEXT NOT NULL, ${fingerprintColumn});
CREATE INDEX IF NOT EXISTS movement_assessments_account ON movement_assessments(account_id, created_at, id);
CREATE INDEX IF NOT EXISTS movement_assessments_exercise ON movement_assessments(account_id, exercise_kind, created_at);
CREATE TABLE IF NOT EXISTS movement_assessment_receipts (
 account_id TEXT NOT NULL REFERENCES form_accounts(id), key TEXT NOT NULL, intent_hash TEXT NOT NULL,
 operation TEXT NOT NULL CHECK(operation IN('save','delete')), assessment_id TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(account_id, key));${legacyInsertSql}`;

const upgradeSql = `
ALTER TABLE movement_assessments RENAME COLUMN protocol_fingerprint TO review_json;
ALTER TABLE movement_assessments ALTER COLUMN review_json DROP NOT NULL;
ALTER TABLE movement_assessments ADD COLUMN ${fingerprintColumn};
UPDATE movement_assessments SET review_json = NULL WHERE review_json = protocol_fingerprint;
${legacyInsertSql}`;

export const MOVEMENT_ASSESSMENT_CAPACITY = 1000;
export const MOVEMENT_CAPABILITY_WINDOW = 500;
export const MOVEMENT_LIST_DEFAULT = 50;

const idempotencyKey = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);
const assessmentId = z.uuid();
type StoredRow = { id: string; account_id: string; assessment: string; created_at: string; review_json?: string | null };
type HistoryRow = StoredRow & { kind: string | null; exercise_kind: string };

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

// The installed decoder rejects extra keys even inside a rep or the capture protocol.
function splitAssessment(input: MovementAssessmentInput) {
  const { aspectRatio, ...captureProtocol } = input.captureProtocol;
  const { totalRepCount, avgBottomElbowAngleDeg, ...summary } = input.summary;
  const elbowAngles: Record<number, number> = {};
  const reps = input.reps.map(({ bottomElbowAngleDeg, ...rep }) => {
    if (bottomElbowAngleDeg != null) elbowAngles[rep.repIndex] = bottomElbowAngleDeg;
    return rep;
  });
  const review = aspectRatio == null && totalRepCount == null && avgBottomElbowAngleDeg == null && !Object.keys(elbowAngles).length
    ? null : { aspectRatio, totalRepCount, avgBottomElbowAngleDeg, elbowAngles };
  return { legacy: { ...input, captureProtocol, summary, reps }, review };
}
type StoredReview = NonNullable<ReturnType<typeof splitAssessment>['review']>;

function recordOf(row: StoredRow, detailed: boolean): MovementAssessmentRecord {
  const input = parseStored<MovementAssessmentInput>(row.assessment);
  const identity = { id: row.id, accountId: row.account_id, createdAt: row.created_at };
  // Pre-existing rows can already contain the clip shape.
  if (!detailed) return { ...identity, ...splitAssessment(input).legacy };
  if (row.review_json != null) {
    const review = parseStored<StoredReview>(row.review_json);
    if (review.aspectRatio != null) input.captureProtocol.aspectRatio = review.aspectRatio;
    if (review.totalRepCount != null) input.summary.totalRepCount = review.totalRepCount;
    if (review.avgBottomElbowAngleDeg != null) input.summary.avgBottomElbowAngleDeg = review.avgBottomElbowAngleDeg;
    for (const rep of input.reps) {
      const angle = review.elbowAngles[rep.repIndex];
      if (angle != null) rep.bottomElbowAngleDeg = angle;
    }
  }
  return { ...identity, ...input };
}
function query<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new DomainError(422, 'movement_assessment_invalid_input');
  return parsed.data;
}

export function createMovementAssessments(db: Sqlite, now: () => Date = () => new Date()) {
  const unscored = unscoredReviews(db);
  const present = () => movementAssessmentTablesPresent(db);
  const hasReviewColumn = () => !!db.prepare("SELECT 1 FROM pragma_table_info('movement_assessments') WHERE name='review_json'").get();
  const select = (detailed: boolean) =>
    `SELECT id, account_id, assessment, created_at${detailed && hasReviewColumn() ? ', review_json' : ''} FROM movement_assessments`;
  const read = (accountId: string, id: string, detailed: boolean): MovementAssessmentRecord | null => {
    const row = db.prepare(`${select(detailed)} WHERE account_id=? AND id=?`)
      .get(accountId, id) as StoredRow | undefined;
    return row ? recordOf(row, detailed) : null;
  };
  const key = (value: unknown) => {
    const parsed = idempotencyKey.safeParse(value);
    if (!parsed.success) throw new DomainError(400, 'idempotency_key_required');
    return parsed.data;
  };
  const checkCapacity = (accountId: string) => {
    const { n } = db.prepare(`SELECT
      (SELECT count(*) FROM movement_assessments WHERE account_id=?) +
      (SELECT count(*) FROM documents WHERE account_id=? AND ${unscoredDocumentPredicate}) AS n`)
      .get(accountId, accountId) as { n: number };
    if (n >= MOVEMENT_ASSESSMENT_CAPACITY) throw new DomainError(409, 'movement_assessment_capacity');
  };
  const historyQuery = (accountId: string, raw: unknown, limit: number) => {
    const filters = query(movementListQuerySchema, raw);
    const parts = [unscoredRowsSql], values: (string | number)[] = [accountId];
    if (present()) {
      const review = hasReviewColumn() ? 'review_json' : 'NULL AS review_json';
      parts.push(`SELECT id, account_id, assessment, created_at, ${review}, exercise_kind, workout_session_id,
        rowid AS position, 1 AS version, NULL AS kind FROM movement_assessments WHERE account_id=?`);
      values.push(accountId);
    }
    const where: string[] = [];
    if (filters.exerciseKind) { where.push('exercise_kind=?'); values.push(filters.exerciseKind); }
    if (filters.workoutSessionId) { where.push('workout_session_id=?'); values.push(filters.workoutSessionId); }
    // The union and filters must precede the limit for mixed histories and linked set badges.
    const sql = `FROM (${parts.join(' UNION ALL ')})${where.length ? ` WHERE ${where.join(' AND ')}` : ''}
      ORDER BY created_at DESC, version DESC, position DESC LIMIT ?`;
    return { sql, values: [...values, filters.limit ?? limit] };
  };
  const receipt = <T>(actor: AccountContext, rawKey: unknown, operation: 'save' | 'delete', intent: unknown,
    effect: () => { assessmentId: string; result: T }, replay: (assessmentId: string) => T): { key: string; result: T } => {
    const commandKey = key(rawKey);
    const hash = createHash('sha256').update(JSON.stringify({ operation, intent })).digest('hex');
    // Another server may have closed the account since the route checked it, so the check and the write share a transaction.
    return withActiveWrite(db, actor, () => {
      if (operation === 'save' && !present()) db.exec(movementAssessmentSchemaSql);
      const prior = db.prepare('SELECT key, intent_hash, assessment_id FROM movement_assessment_receipts WHERE account_id=? AND key=?')
        .get(actor.accountId, commandKey) as { key: string; intent_hash: string; assessment_id: string } | undefined;
      if (prior) {
        if (prior.intent_hash !== hash) throw new DomainError(409, 'idempotency_conflict');
        return { key: prior.key, result: replay(prior.assessment_id) };
      }
      const value = effect();
      db.prepare('INSERT INTO movement_assessment_receipts VALUES(?,?,?,?,?,?)')
        .run(actor.accountId, commandKey, hash, operation, value.assessmentId, now().toISOString());
      return { key: commandKey, result: value.result };
    });
  };

  return {
    save(actor: AccountContext, raw: unknown, rawKey: unknown, detailed = true): MovementAssessmentRecord {
      if (containsMedia(raw)) throw new DomainError(422, 'movement_assessment_media_forbidden');
      if (claimsIdentity(raw)) throw new DomainError(422, 'movement_assessment_owner_identity_forbidden');
      const parsed = movementAssessmentInputSchema.safeParse(raw);
      if (!parsed.success) {
        throw new DomainError(422, parsed.error.issues.some(issue => issue.message === UNCALIBRATED_METRIC_MESSAGE)
          ? 'movement_assessment_uncalibrated_metric' : 'movement_assessment_invalid_input');
      }
      const input = parsed.data;
      // The shape-aware client verifies the full receipt. It retries this refusal without shape under the same key.
      if (!detailed && input.captureProtocol.aspectRatio !== undefined) throw new DomainError(422, 'movement_assessment_invalid_input');
      // Treat a missing measurement and an explicit null alike in both the receipt and the stored JSON.
      if (input.summary.avgBottomElbowAngleDeg === null) delete input.summary.avgBottomElbowAngleDeg;
      for (const rep of input.reps) if (rep.bottomElbowAngleDeg === null) delete rep.bottomElbowAngleDeg;
      key(rawKey);
      if (JSON.stringify(input).length > movementAssessmentLimits.recordBytes) throw new DomainError(422, 'movement_assessment_invalid_input');
      return receipt(actor, rawKey, 'save', input, () => {
        checkCapacity(actor.accountId);
        const id = randomUUID();
        const { legacy, review } = splitAssessment(input);
        if (!hasReviewColumn()) db.exec(upgradeSql);
        db.prepare(`INSERT INTO movement_assessments
          (id, account_id, exercise_kind, workout_session_id, review_json, assessment, created_at) VALUES(?,?,?,?,?,?,?)`)
          .run(id, actor.accountId, input.exerciseKind, input.workoutSessionId ?? null,
            review ? JSON.stringify(review) : null, JSON.stringify(legacy), now().toISOString());
        return { assessmentId: id, result: read(actor.accountId, id, detailed)! };
      }, id => {
        const saved = read(actor.accountId, id, detailed);
        if (!saved) throw new DomainError(404, 'movement_assessment_not_found');
        return saved;
      }).result;
    },
    saveUnscored(actor: AccountContext, raw: unknown, rawKey: unknown): { saveKey: string; record: UnscoredReviewRecord } {
      if (!movementClaimApproved('unscoredSave')) throw new DomainError(501, 'unscored_review_unavailable');
      if (containsMedia(raw)) throw new DomainError(422, 'movement_assessment_media_forbidden');
      if (claimsIdentity(raw)) throw new DomainError(422, 'movement_assessment_owner_identity_forbidden');
      const input = query(unscoredReviewSchema, raw);
      const saved = receipt(actor, rawKey, 'save', input, () => {
        checkCapacity(actor.accountId);
        validateUnscoredLinks(db, actor.accountId, input);
        const id = randomUUID();
        const saved = { ...input, id, accountId: actor.accountId, createdAt: now().toISOString() };
        unscored.insert(saved);
        return { assessmentId: id, result: saved };
      }, id => {
        const saved = unscored.read(actor.accountId, id);
        if (!saved) throw new DomainError(404, 'movement_assessment_not_found');
        return saved;
      });
      return { saveKey: saved.key, record: saved.result };
    },
    listHistory(actor: AccountContext, rawQuery: unknown): { items: (MovementAssessmentRecord | UnscoredReviewRecord)[] } {
      const { sql, values } = historyQuery(actor.accountId, rawQuery, MOVEMENT_LIST_DEFAULT);
      const rows = db.prepare(`SELECT id, account_id, assessment, created_at, review_json, kind ${sql}`).all(...values) as HistoryRow[];
      return { items: rows.map(row => row.kind
        ? readUnscoredReviewDocument(row.kind, parseStored(row.assessment), row.account_id) : recordOf(row, true)) };
    },
    history(actor: AccountContext, rawQuery: unknown) {
      const filters = query(movementCapabilitiesQuerySchema, rawQuery);
      const { sql, values } = historyQuery(actor.accountId, filters, MOVEMENT_CAPABILITY_WINDOW + 1);
      const rows = db.prepare(`SELECT exercise_kind, created_at,
        json_extract(assessment, '$.captureProtocol.protocolFingerprint') AS protocol ${sql}`).all(...values) as
        (Pick<HistoryRow, 'exercise_kind' | 'created_at'> & { protocol: string | null })[];
      const exercises = new Map<string, { exerciseKind: string; assessmentCount: number; latestAt: string; protocols: Set<string> }>();
      for (const row of rows.slice(0, MOVEMENT_CAPABILITY_WINDOW)) {
        const previous = exercises.get(row.exercise_kind);
        if (previous) {
          previous.assessmentCount += 1;
          if (row.protocol !== null) previous.protocols.add(row.protocol);
        } else exercises.set(row.exercise_kind, { exerciseKind: row.exercise_kind, latestAt: row.created_at, assessmentCount: 1,
          protocols: new Set(row.protocol === null ? [] : [row.protocol]) });
      }
      return { schema: MOVEMENT_HISTORY_SCHEMA, unscoredSave: movementClaimApproved('unscoredSave'),
        window: { assessmentCount: Math.min(rows.length, MOVEMENT_CAPABILITY_WINDOW), limit: MOVEMENT_CAPABILITY_WINDOW,
          truncated: rows.length > MOVEMENT_CAPABILITY_WINDOW },
        exercises: [...exercises.values()].map(({ protocols, ...facts }) => ({ ...facts, protocolChanged: protocols.size > 1 })) };
    },
    list(actor: AccountContext, rawQuery: unknown, detailed = true): { items: MovementAssessmentRecord[] } {
      const filters = query(movementListQuerySchema, rawQuery);
      if (!present()) return { items: [] };
      const where = ['account_id=?'], values: (string | number)[] = [actor.accountId];
      if (filters.exerciseKind) { where.push('exercise_kind=?'); values.push(filters.exerciseKind); }
      if (filters.workoutSessionId) { where.push('workout_session_id=?'); values.push(filters.workoutSessionId); }
      const rows = db.prepare(`${select(detailed)} WHERE ${where.join(' AND ')} ORDER BY created_at DESC, rowid DESC LIMIT ?`)
        .all(...values, filters.limit ?? MOVEMENT_LIST_DEFAULT) as StoredRow[];
      return { items: rows.map(row => recordOf(row, detailed)) };
    },
    get(actor: AccountContext, rawId: string, detailed = true): MovementAssessmentRecord {
      const parsed = assessmentId.safeParse(rawId);
      // Scoped by account: another account's assessment is indistinguishable from a missing one.
      const found = parsed.success && present() ? read(actor.accountId, parsed.data, detailed) : null;
      if (!found) throw new DomainError(404, 'movement_assessment_not_found');
      return found;
    },
    getHistoryRecord(actor: AccountContext, rawId: string): MovementAssessmentRecord | UnscoredReviewRecord {
      const parsed = assessmentId.safeParse(rawId);
      const found = parsed.success && (unscored.read(actor.accountId, parsed.data)
        ?? (present() ? read(actor.accountId, parsed.data, true) : null));
      if (!found) throw new DomainError(404, 'movement_assessment_not_found');
      return found;
    },
    capabilities(actor: AccountContext, rawQuery: unknown): MovementCapabilities {
      const filters = query(movementCapabilitiesQuerySchema, rawQuery);
      if (!present()) return buildMovementCapabilities([], now(), MOVEMENT_CAPABILITY_WINDOW, false);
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
    delete(actor: AccountContext, rawId: string, rawKey: unknown, unscoredOnly = false): { deleted: true; id: string } {
      const parsed = assessmentId.safeParse(rawId);
      if (!parsed.success) throw new DomainError(404, 'movement_assessment_not_found');
      const id = parsed.data;
      key(rawKey);
      if (!present()) throw new DomainError(404, 'movement_assessment_not_found');
      return receipt(actor, rawKey, 'delete', unscoredOnly ? { id, schemaVersion: 2 } : { id }, () => {
        const removed = unscoredOnly ? unscored.delete(actor.accountId, id)
          : db.prepare('DELETE FROM movement_assessments WHERE account_id=? AND id=?').run(actor.accountId, id).changes;
        if (!removed) {
          throw new DomainError(404, 'movement_assessment_not_found');
        }
        return { assessmentId: id, result: { deleted: true as const, id } };
      }, () => ({ deleted: true as const, id })).result;
    },
    /** Account erasure for compositions that own deletion. Removes every derived assessment and receipt. */
    erase(accountId: string): number {
      let count = db.prepare(`DELETE FROM documents WHERE account_id=? AND ${unscoredDocumentPredicate}`).run(accountId).changes;
      if (!present()) return count;
      for (const table of movementAssessmentOwnedTables) {
        count += db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId).changes;
      }
      return count;
    },
  };
}
export type MovementAssessments = ReturnType<typeof createMovementAssessments>;
