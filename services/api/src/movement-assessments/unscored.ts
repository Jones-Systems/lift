import type { Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { unscoredReviewRecordSchema, type UnscoredReviewRecord, type UnscoredReviewV2 } from './schemas.js';

// Legacy assessment readers select every row in their table. Account-owned documents keep
// v2 out of those reads, even after server rollback, and share existing account erasure.
const prefix = 'movement-review/v2/';
const documentKind = (id: string) => prefix + id;
export const isUnscoredReviewDocument = (kind: string) => kind.startsWith(prefix);

export function readUnscoredReviewDocument(kind: string, raw: unknown, accountId: string): UnscoredReviewRecord {
  const parsed = unscoredReviewRecordSchema.safeParse(raw);
  if (!parsed.success || kind !== documentKind(parsed.data.id) || parsed.data.accountId !== accountId) {
    throw new DomainError(503, 'movement_assessment_corrupt');
  }
  return parsed.data;
}

export const unscoredDocumentPredicate = `kind GLOB '${prefix}*'`;
export const unscoredRowsSql = `SELECT json_extract(data, '$.id') AS id, account_id,
  data AS assessment, json_extract(data, '$.createdAt') AS created_at, NULL AS review_json,
  json_extract(data, '$.exerciseKind') AS exercise_kind, json_extract(data, '$.workoutSessionId') AS workout_session_id,
  rowid AS position, 2 AS version, kind FROM documents WHERE account_id=? AND ${unscoredDocumentPredicate}`;

export function unscoredReviews(db: Sqlite) {
  return {
    read(accountId: string, id: string) {
      const kind = documentKind(id);
      const row = db.prepare('SELECT data FROM documents WHERE account_id=? AND kind=?').get(accountId, kind) as { data: string } | undefined;
      return row ? readUnscoredReviewDocument(kind, JSON.parse(row.data), accountId) : null;
    },
    insert(record: UnscoredReviewRecord) {
      db.prepare('INSERT INTO documents(account_id,kind,revision,data) VALUES(?,?,1,?)')
        .run(record.accountId, documentKind(record.id), JSON.stringify(record));
    },
    delete(accountId: string, id: string) {
      return db.prepare('DELETE FROM documents WHERE account_id=? AND kind=?').run(accountId, documentKind(id)).changes;
    },
  };
}

export function validateUnscoredLinks(db: Sqlite, accountId: string, input: UnscoredReviewV2) {
  const { workoutSessionId: sessionId, exerciseOccurrenceId: occurrenceId, setId, setRevision } = input;
  const invalid = () => new DomainError(422, 'movement_assessment_invalid_input');
  if (!sessionId) {
    if (occurrenceId || setId) throw invalid();
    return;
  }
  if (!db.prepare('SELECT 1 FROM workout_sessions WHERE account_id=? AND id=?').get(accountId, sessionId)) throw invalid();
  if (occurrenceId && !db.prepare('SELECT 1 FROM session_occurrences WHERE account_id=? AND session_id=? AND id=?')
    .get(accountId, sessionId, occurrenceId)) throw invalid();
  if (!setId) return;
  const set = db.prepare('SELECT occurrence_id, revision FROM performed_sets WHERE account_id=? AND session_id=? AND id=?')
    .get(accountId, sessionId, setId) as { occurrence_id: string; revision: number } | undefined;
  if (!set || (occurrenceId && set.occurrence_id !== occurrenceId)) throw invalid();
  if (setRevision !== undefined && setRevision !== set.revision && !db.prepare(
    'SELECT 1 FROM set_revisions WHERE account_id=? AND session_id=? AND set_id=? AND revision=?',
  ).get(accountId, sessionId, setId, setRevision)) throw invalid();
}
