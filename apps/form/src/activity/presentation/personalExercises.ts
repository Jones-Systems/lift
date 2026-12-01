// Personal-exercise management: pure field-draft model, row projection and review summary.
// No React, network, storage or consumer access. Wire validation stays in ../drafts/validation
// (sanitizePersonalExercise) and command custody stays in ActivityEntryConsumer; this module only
// shapes what the person types and what the leaf displays. Rejected text is never echoed back.
import type { PersonalExercise, PersonalExerciseFields } from '../contracts';
import type { ActivityEntryState } from '../entryConsumer';
import { instantMilliseconds } from '../drafts/dates';
import { ActivityValidationError, resourceId, sanitizePersonalExercise } from '../drafts/validation';
import { ACTIVITY_COPY } from '../screens/model';

export type ExerciseFilter = 'current' | 'retired';
export const EXERCISE_PAGE_SIZE = 20;
export const EXERCISE_CURSOR_LIMIT = 500;

/** What the person is typing: text stays text and empty optional fields stand for null until sanitized. */
export type ExerciseFieldDraft = {
  name: string; description: string; movement: string;
  measurementType: PersonalExerciseFields['measurementType']; kind: PersonalExerciseFields['kind'];
  loadApplicability: PersonalExerciseFields['loadApplicability']; loadLabel: string;
};
export type ExerciseFieldName = keyof ExerciseFieldDraft;
export type ExerciseFieldProblem = { field: ExerciseFieldName; code: string };
export type ExerciseMode = 'create' | 'edit' | 'retire';
export type ExerciseWork = {
  mode: ExerciseMode; id: string | null; name: string; fields: ExerciseFieldDraft;
  base: PersonalExerciseFields | null; problems: ExerciseFieldProblem[];
};
export type ExerciseReload = 'stale' | 'rejected' | 'lost' | null;
export type ExerciseReceipt = { operation: ExerciseMode; exercise: PersonalExercise };
export type ExerciseRow = { id: string; revision: number; title: string; detail: string; retired: boolean };
export type ExerciseListView = { status: 'idle' | 'loading' | 'ready' | 'unavailable'; rows: readonly unknown[]; nextCursor: string | null };

export const EXERCISE_FIELD_NAMES: readonly ExerciseFieldName[] = ['name', 'description', 'movement', 'measurementType', 'kind', 'loadApplicability', 'loadLabel'];
export const MEASUREMENT_OPTIONS = [
  { value: 'repetitions', label: 'Repetitions' }, { value: 'duration', label: 'Duration' }, { value: 'distance', label: 'Distance' },
  { value: 'mixed', label: 'Mixed' }, { value: 'unspecified', label: 'Not specified' },
] as const;
export const KIND_OPTIONS = [{ value: 'resistance', label: 'Resistance' }, { value: 'timed', label: 'Timed' }, { value: 'run', label: 'Run' }] as const;
export const LOAD_OPTIONS = [{ value: 'applicable', label: 'Uses weight' }, { value: 'notApplicable', label: 'No weight' }, { value: 'unspecified', label: 'Not set' }] as const;
const label = (options: readonly { value: string; label: string }[], value: string) => options.find(option => option.value === value)?.label ?? 'Unknown';

/** Copy that the shared Activity copy table has no entry for. Existing entries (noExercises, customUnassessed, retireExplain) are reused. */
export const EXERCISE_COPY = {
  intro: 'Exercises you added yourself. Every change is reviewed before it is saved.',
  idle: 'Load your exercises to see them.',
  loading: 'Loading your exercises.',
  unavailable: 'Your exercises didn’t load. Try again. Nothing you added is affected.',
  moreUnavailable: 'The next exercises didn’t load. The ones already shown are kept. Try again.',
  noRetired: 'You haven’t retired any exercises.',
  retiredReadOnly: 'Retired exercises can’t be changed here.',
  finishActivity: 'Finish or discard the current activity before managing your exercises.',
  finishRequest: 'Finish the current Activity request before managing your exercises.',
  nothingSavedCreate: 'Nothing is saved until you tap Create exercise.',
  nothingSavedEdit: 'Nothing is saved until you tap Save exercise.',
  nothingChangesRetire: 'Nothing changes until you tap Retire exercise.',
  stale: 'This exercise changed on another device. Load the latest version, check it, and save again.',
  rejectedEdit: 'Form couldn’t accept these details. Load the latest version and check them before trying again.',
  rejectedCreate: 'Form couldn’t accept these details. Check them and try again.',
  rejectedRetire: 'Form couldn’t retire this exercise. Your list is being refreshed; check it and try again.',
  lost: 'This change is no longer active. Load the latest version to start again.',
  alreadyRetired: 'This exercise is already retired.',
  unverified: 'This exercise couldn’t be checked, so it wasn’t opened.',
  noChanges: 'Nothing has changed yet. Change a detail to review it.',
  reviewLost: 'This review is no longer active. Go back and review again.',
  fieldHint: 'Check the marked details.',
} as const;
export const noExercisesText = ACTIVITY_COPY.noExercises;
export const retireExplainText = ACTIVITY_COPY.retireExplain;
export const customUnassessedText = ACTIVITY_COPY.customUnassessed;

export const blankExerciseDraft = (): ExerciseFieldDraft => ({
  name: '', description: '', movement: '', measurementType: 'unspecified', kind: 'resistance', loadApplicability: 'unspecified', loadLabel: '',
});
export function fieldsOfExercise(exercise: PersonalExerciseFields): PersonalExerciseFields {
  return { name: exercise.name, description: exercise.description, movement: exercise.movement, measurementType: exercise.measurementType,
    kind: exercise.kind, loadApplicability: exercise.loadApplicability, loadLabel: exercise.loadLabel };
}
export function draftFromFields(fields: PersonalExerciseFields): ExerciseFieldDraft {
  return { name: fields.name, description: fields.description, movement: fields.movement ?? '',
    measurementType: fields.measurementType, kind: fields.kind, loadApplicability: fields.loadApplicability, loadLabel: fields.loadLabel ?? '' };
}

/** Applies a known-field patch only; unknown keys and wrong-typed values are ignored, never stored. */
export function editExerciseDraft(draft: ExerciseFieldDraft, patch: Partial<ExerciseFieldDraft>): ExerciseFieldDraft {
  const next = { ...draft };
  const text = ['name', 'description', 'movement', 'loadLabel'] as const;
  for (const key of text) if (typeof patch[key] === 'string') next[key] = patch[key] as string;
  if (MEASUREMENT_OPTIONS.some(option => option.value === patch.measurementType)) next.measurementType = patch.measurementType!;
  if (KIND_OPTIONS.some(option => option.value === patch.kind)) next.kind = patch.kind!;
  if (LOAD_OPTIONS.some(option => option.value === patch.loadApplicability)) next.loadApplicability = patch.loadApplicability!;
  return next;
}

const PROBE: PersonalExerciseFields = { name: 'Probe', description: '', movement: null, measurementType: 'unspecified', kind: 'resistance', loadApplicability: 'unspecified', loadLabel: null };
function candidate(draft: ExerciseFieldDraft): Record<keyof PersonalExerciseFields, unknown> {
  const optional = (value: unknown) => (typeof value === 'string' && value.trim() === '' ? null : value);
  return { name: draft.name, description: draft.description, movement: optional(draft.movement), measurementType: draft.measurementType,
    kind: draft.kind, loadApplicability: draft.loadApplicability, loadLabel: optional(draft.loadLabel) };
}
/**
 * Bounds come from sanitizePersonalExercise alone: each field is probed against valid defaults so every
 * invalid field is reported, and a problem carries only its field and code. The rejected text is not kept.
 */
export function exerciseFieldsFromDraft(draft: ExerciseFieldDraft): { ok: true; fields: PersonalExerciseFields } | { ok: false; problems: ExerciseFieldProblem[] } {
  const values = candidate(draft), problems: ExerciseFieldProblem[] = [];
  for (const field of EXERCISE_FIELD_NAMES) {
    try { sanitizePersonalExercise({ ...PROBE, [field]: values[field] }); } catch (error) {
      if (!(error instanceof ActivityValidationError)) throw error;
      problems.push({ field, code: error.problems[0]?.code ?? 'invalid' });
    }
  }
  if (problems.length) return { ok: false, problems };
  return { ok: true, fields: sanitizePersonalExercise(values) };
}
export function exerciseProblemText(problem: ExerciseFieldProblem): string {
  switch (problem.field) {
    case 'name': return 'Enter a name of 1 to 100 characters.';
    case 'description': return 'Keep the description to 2000 characters or fewer.';
    case 'movement': return 'Keep the movement to 120 characters or fewer.';
    case 'loadLabel': return 'Keep the weight label to 80 characters or fewer.';
    default: return 'Choose one of the options.';
  }
}
export const exerciseFieldChanged = (draft: ExerciseFieldDraft, base: PersonalExerciseFields | null): boolean => {
  if (!base) return true;
  const result = exerciseFieldsFromDraft(draft);
  if (!result.ok) return true;
  return EXERCISE_FIELD_NAMES.some(key => result.fields[key] !== base[key]);
};

export function exerciseRow(exercise: PersonalExercise): ExerciseRow {
  const parts = [label(KIND_OPTIONS, exercise.kind), label(MEASUREMENT_OPTIONS, exercise.measurementType), `revision ${exercise.revision}`];
  if (exercise.retired) parts.push('Retired');
  return { id: exercise.id, revision: exercise.revision, title: exercise.name, detail: parts.join(' · '), retired: exercise.retired };
}
export function exerciseSummaryRows(fields: PersonalExerciseFields): { label: string; value: string }[] {
  return [
    { label: 'Name', value: fields.name },
    { label: 'Description', value: fields.description || 'None' },
    { label: 'Movement', value: fields.movement ?? 'Not specified' },
    { label: 'Measured by', value: label(MEASUREMENT_OPTIONS, fields.measurementType) },
    { label: 'Type', value: label(KIND_OPTIONS, fields.kind) },
    { label: 'Weight', value: label(LOAD_OPTIONS, fields.loadApplicability) },
    { label: 'Weight label', value: fields.loadLabel ?? 'None' },
  ];
}

/** The empty state only follows a successful read that returned nothing and offers no next page. */
export const showsExerciseEmptyState = (list: ExerciseListView): boolean => list.status === 'ready' && list.rows.length === 0 && list.nextCursor === null;

export function validPersonalExercise(value: unknown, expectedId?: string): value is PersonalExercise {
  try {
    if (!value || typeof value !== 'object') return false;
    const exercise = value as PersonalExercise;
    if (resourceId(exercise.id) !== exercise.id || (expectedId !== undefined && exercise.id !== expectedId)) return false;
    if (!Number.isSafeInteger(exercise.revision) || exercise.revision < 1 || typeof exercise.retired !== 'boolean') return false;
    if (typeof exercise.createdAt !== 'string' || typeof exercise.updatedAt !== 'string'
      || instantMilliseconds(exercise.createdAt) === null || instantMilliseconds(exercise.updatedAt) === null) return false;
    sanitizePersonalExercise(fieldsOfExercise(exercise));
    return true;
  } catch { return false; }
}
export function validExercisePage(value: unknown, retired: boolean | null, cursor: string | null): value is { items: PersonalExercise[]; nextCursor: string | null } {
  if (!value || typeof value !== 'object') return false;
  const page = value as { items?: unknown; nextCursor?: unknown };
  if (!Array.isArray(page.items)) return false;
  if (page.nextCursor !== null && (typeof page.nextCursor !== 'string' || page.nextCursor.length < 1
    || page.nextCursor.length > EXERCISE_CURSOR_LIMIT || page.nextCursor === cursor)) return false;
  return new Set(page.items.map(item => (item as PersonalExercise)?.id)).size === page.items.length
    && page.items.every(item => validPersonalExercise(item) && (retired === null || item.retired === retired));
}

/** Why Your exercises cannot be opened now, or null. The consumer has no personal-review cancel, so entry needs a quiet session. */
export function exerciseEntryBlock(state: ActivityEntryState): string | null {
  if (!state.available) return EXERCISE_COPY.finishRequest;
  if (!['idle', 'cancelled', 'saved'].includes(state.draft.phase)) return EXERCISE_COPY.finishActivity;
  const open = (phase: string, phases: readonly string[]) => phases.includes(phase);
  if (open(state.voidIntent.phase, ['loading', 'review', 'saving', 'unknown'])
    || open(state.scheduleIntent.phase, ['loading', 'editing', 'review', 'saving', 'unknown'])
    || open(state.personalCreateIntent.phase, ['review', 'saving', 'unknown'])
    || open(state.personalChangeIntent.phase, ['loading', 'editing', 'review', 'saving', 'unknown'])
    || open(state.calendarIntent.phase, ['review', 'saving', 'unknown'])) return EXERCISE_COPY.finishRequest;
  return null;
}
/** A personal review or edit that still holds the consumer until cancelled (cancel also ends the root draft). */
export const personalIntentOpen = (state: ActivityEntryState): boolean => state.personalCreateIntent.phase === 'review'
  || ['loading', 'editing', 'review'].includes(state.personalChangeIntent.phase);

/** Whether an edit or retire still has its fresh read behind it; a missing one needs an explicit fresh begin. */
export function exerciseReload(state: ActivityEntryState, work: ExerciseWork | null): ExerciseReload {
  if (!work || work.mode === 'create') return null;
  const intent = state.personalChangeIntent;
  switch (intent.phase) {
    case 'editing': return work.mode === 'edit' && intent.exercise.id === work.id ? null : 'lost';
    case 'review': return intent.operation === work.mode && intent.exercise.id === work.id ? null : 'lost';
    case 'stale': return 'stale';
    case 'rejected': return 'rejected';
    case 'idle': return 'lost';
    default: return null;
  }
}
export function exerciseFailureText(error?: { code?: string; status?: number } | null, operation: ExerciseMode = 'create'): string {
  switch (error?.code) {
    case 'stale_revision': return EXERCISE_COPY.stale;
    case 'exercise_retired': return EXERCISE_COPY.alreadyRetired;
    case 'not_found': return ACTIVITY_COPY.concealed;
    case 'invalid_personal_exercise_response': return EXERCISE_COPY.unverified;
    default:
      if (error?.status === 409) return EXERCISE_COPY.stale;
      if (error?.status === 404) return ACTIVITY_COPY.concealed;
      if (error?.status === 422) return operation === 'edit' ? EXERCISE_COPY.rejectedEdit : operation === 'retire' ? EXERCISE_COPY.rejectedRetire : EXERCISE_COPY.rejectedCreate;
      return ACTIVITY_COPY.network;
  }
}
