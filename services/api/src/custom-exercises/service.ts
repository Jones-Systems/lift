import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { DomainError, notFound, revision } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import { command, type Sqlite } from '../storage.js';
import { CUSTOM_EXERCISE_LIMIT, customExerciseDocument, customExerciseId, exerciseKind,
  type customExerciseCreate, type customExercisePatch, type CustomExercise } from './schemas.js';

type Row = { kind: string; data: string; revision: number };
export function storedCustom<T>(schema: z.ZodType<T>, raw: string): T {
  let value: unknown;
  try { value = JSON.parse(raw) as unknown; }
  catch { throw new DomainError(503, 'stored_training_data_invalid'); }
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(503, 'stored_training_data_invalid');
  return result.data;
}
function definition(row: Row): CustomExercise {
  const value = storedCustom(customExerciseDocument, row.data);
  if (exerciseKind(value.id) !== row.kind || !Number.isSafeInteger(row.revision) || row.revision < 1)
    throw new DomainError(503, 'stored_training_data_invalid');
  return { ...value, revision: row.revision };
}
export function readCustomExercise(db: Sqlite, accountId: string, id: string, atRevision?: number): CustomExercise {
  assertAccountActive(db, accountId);
  if (!customExerciseId.safeParse(id).success) notFound();
  const row = (atRevision === undefined
    ? db.prepare('SELECT kind,data,revision FROM documents WHERE account_id=? AND kind=?').get(accountId, exerciseKind(id))
    : db.prepare('SELECT kind,data,revision FROM document_revisions WHERE account_id=? AND kind=? AND revision=?')
      .get(accountId, exerciseKind(id), atRevision)) as Row | undefined;
  if (!row) {
    if (atRevision !== undefined) throw new DomainError(503, 'stored_training_data_invalid');
    notFound();
  }
  return definition(row);
}
export function listCustomExercises(db: Sqlite, accountId: string): CustomExercise[] {
  assertAccountActive(db, accountId);
  return (db.prepare("SELECT kind,data,revision FROM documents WHERE account_id=? AND kind GLOB 'custom-exercise:*' ORDER BY kind")
    .all(accountId) as Row[]).map(definition);
}

/** Also used for write-once item identities and workout references. */
export function insertCustomDocument(db: Sqlite, accountId: string, kind: string, value: object) {
  if (!db.inTransaction) throw new DomainError(503, 'custom_exercise_transaction_required');
  const data = JSON.stringify(value);
  db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(accountId, kind, data);
  db.prepare('INSERT INTO document_revisions VALUES (?,?,1,?,?)').run(accountId, kind, data, new Date().toISOString());
}

export function createCustomExercise(db: Sqlite, accountId: string, key: string | undefined, fields: z.infer<typeof customExerciseCreate>) {
  return command(db, accountId, 'custom-exercise.create', key, fields, () => {}, () => {
    const count = db.prepare("SELECT count(*) FROM documents WHERE account_id=? AND kind GLOB 'custom-exercise:*'").pluck().get(accountId) as number;
    if (count >= CUSTOM_EXERCISE_LIMIT) throw new DomainError(409, 'custom_exercise_limit');
    const id = 'cx_' + randomUUID().replaceAll('-', ''), now = new Date().toISOString();
    const value = customExerciseDocument.parse({ ...fields, id, retired: false, createdAt: now, updatedAt: now });
    insertCustomDocument(db, accountId, exerciseKind(id), value);
    return { status: 201, body: { ...value, revision: 1 } };
  });
}

type Change = { operation: 'patch'; input: z.infer<typeof customExercisePatch> }
  | { operation: 'retire'; input: { expectedRevision: number } };
export function changeCustomExercise(db: Sqlite, accountId: string, id: string, key: string | undefined, change: Change) {
  return command(db, accountId, `custom-exercise.${change.operation}:${id}`, key, change.input,
    () => { readCustomExercise(db, accountId, id); }, () => {
      const { revision: current, ...value } = readCustomExercise(db, accountId, id);
      const { expectedRevision, ...patch } = change.input;
      revision(current, expectedRevision);
      if (value.retired) throw new DomainError(409, 'exercise_retired');
      const now = new Date().toISOString(), kind = exerciseKind(id);
      const next = customExerciseDocument.safeParse({ ...value, ...patch, retired: change.operation === 'retire', updatedAt: now });
      if (!next.success) throw new DomainError(422, 'invalid_request');
      const data = JSON.stringify(next.data);
      const result = db.prepare('UPDATE documents SET data=?,revision=revision+1 WHERE account_id=? AND kind=? AND revision=?')
        .run(data, accountId, kind, current);
      if (result.changes !== 1) throw new DomainError(409, 'stale_revision');
      db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(accountId, kind, current + 1, data, now);
      return { status: 200, body: { ...next.data, revision: current + 1 } };
    });
}
