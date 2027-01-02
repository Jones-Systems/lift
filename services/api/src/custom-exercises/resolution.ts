import type { Exercise } from '../catalog.js';
import { DomainError } from '../errors.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { PlanItem } from '../schemas.js';
import type { Sqlite } from '../storage.js';
import { CUSTOM_EXERCISE_REF_ID, customExerciseId, exerciseReference, itemKind, sessionKind, sessionReferences,
  type CustomExercise, type ExerciseReference } from './schemas.js';
import { insertCustomDocument, readCustomExercise, storedCustom } from './service.js';

// All statistics queries use alias o for session_occurrences. Only the retired FK needs translation.
export const logicalExerciseSql = `CASE WHEN o.exercise_id='${CUSTOM_EXERCISE_REF_ID}' THEN json_extract(o.target,'$.exerciseId') ELSE o.exercise_id END`;
export const isCustomId = (id: string) => id.startsWith('cx_') && customExerciseId.safeParse(id).success;
export const physicalExerciseId = (id: string) => isCustomId(id) ? CUSTOM_EXERCISE_REF_ID : id;

export function isRetainedCustomItem(previous: readonly PlanItem[], itemId: string, exerciseId: string) {
  return isCustomId(exerciseId) && previous.some(item => item.id === itemId && item.exerciseId === exerciseId);
}

export function catalogExercise(value: CustomExercise) {
  const { id, name, loadLabel, retired, movementPattern, muscleGroups, equipment, description, safetyNotes, revision } = value;
  return { id, name, loadLabel, retired,
    provenance: { kind: 'user_custom' as const, movementPattern, muscleGroups, equipment, description, safetyNotes, revision },
    requiredConstraints: [], cues: value.cues.map((text, index) => ({ id: `cue-${index + 1}`, text, required: false })),
  } satisfies Omit<Exercise, 'provenance'> & { provenance: object };
}
export type CatalogExercise = Exercise | ReturnType<typeof catalogExercise>;

function reference({ id, revision, name, loadLabel }: CustomExercise): ExerciseReference {
  return { exerciseId: id, definitionRevision: revision, name, loadLabel };
}

export function retainCustomItem(db: Sqlite, accountId: string, planId: string, itemId: string, exercise: CustomExercise) {
  if (!db.inTransaction) throw new DomainError(503, 'custom_exercise_transaction_required');
  const data = JSON.stringify({ id: CUSTOM_EXERCISE_REF_ID, customRef: true });
  db.prepare('INSERT OR IGNORE INTO exercises(id,data,retired) VALUES (?,?,1)').run(CUSTOM_EXERCISE_REF_ID, data);
  if (!db.prepare('SELECT 1 FROM exercises WHERE id=? AND data=? AND retired=1').get(CUSTOM_EXERCISE_REF_ID, data))
    throw new DomainError(503, 'stored_training_data_invalid');
  insertCustomDocument(db, accountId, itemKind(planId, itemId), reference(exercise));
}

/** The original identity survives removal of an item from the current plan. */
export function retainedExerciseId(db: Sqlite, accountId: string, planId: string, itemId: string): string | undefined {
  const row = db.prepare(`SELECT i.exercise_id FROM plan_item_ids i JOIN exercises e ON e.id=i.exercise_id
    WHERE i.account_id=? AND i.plan_id=? AND i.id=?`).get(accountId, planId, itemId) as { exercise_id: string } | undefined;
  if (row?.exercise_id !== CUSTOM_EXERCISE_REF_ID) return row?.exercise_id;
  assertAccountActive(db, accountId);
  const data = db.prepare('SELECT data FROM document_revisions WHERE account_id=? AND kind=? AND revision=1')
    .pluck().get(accountId, itemKind(planId, itemId)) as string | undefined;
  if (!data) throw new DomainError(503, 'stored_training_data_invalid');
  return storedCustom(exerciseReference, data).exerciseId;
}

export function freezeSessionExercises(db: Sqlite, accountId: string, sessionId: string, ids: string[]) {
  const exercises = [...new Set(ids.filter(isCustomId))].map(id => {
    const exercise = readCustomExercise(db, accountId, id);
    if (exercise.retired) throw new DomainError(422, 'exercise_retired');
    return reference(exercise);
  });
  if (exercises.length) insertCustomDocument(db, accountId, sessionKind(sessionId), { exercises });
}

export function releaseSessionExercises(db: Sqlite, accountId: string, sessionId: string) {
  if (!db.inTransaction) throw new DomainError(503, 'custom_exercise_transaction_required');
  for (const table of ['document_revisions', 'documents'])
    db.prepare(`DELETE FROM ${table} WHERE account_id=? AND kind=?`).run(accountId, sessionKind(sessionId));
}

export function frozenSessionReferences(db: Sqlite, accountId: string, sessionId: string, ids: string[]): ExerciseReference[] {
  const expected = [...new Set(ids.filter(isCustomId))];
  if (!expected.length) return [];
  const data = db.prepare('SELECT data FROM document_revisions WHERE account_id=? AND kind=? AND revision=1')
    .pluck().get(accountId, sessionKind(sessionId)) as string | undefined;
  if (!data) throw new DomainError(503, 'stored_training_data_invalid');
  const { exercises } = storedCustom(sessionReferences, data);
  if (exercises.length !== expected.length || exercises.some((item, index) => item.exerciseId !== expected[index]))
    throw new DomainError(503, 'stored_training_data_invalid');
  return exercises;
}

export function frozenDefinitions(db: Sqlite, accountId: string, refs: ExerciseReference[]): CustomExercise[] {
  return refs.map(ref => {
    const value = readCustomExercise(db, accountId, ref.exerciseId, ref.definitionRevision);
    if (value.retired || value.name !== ref.name || value.loadLabel !== ref.loadLabel)
      throw new DomainError(503, 'stored_training_data_invalid');
    return value;
  });
}
