import { z } from 'zod';
import { DomainError } from '../errors.js';
import { expectedRevision, resourceId } from '../schemas.js';

export const CUSTOM_EXERCISE_REF_ID = '__form_custom_ref__';
export const CUSTOM_EXERCISE_LIMIT = 100;
export const customExerciseId = z.string().regex(/^cx_[0-9a-f]{32}$/);
export const exerciseKind = (id: string) => `custom-exercise:${id}`;
export const itemKind = (planId: string, itemId: string) => `custom-item:${planId}:${itemId}`;
export const sessionKind = (sessionId: string) => `custom-session:${sessionId}`;
export const isCustomDocument = (kind: string) =>
  kind.startsWith('custom-exercise:') || kind.startsWith('custom-item:') || kind.startsWith('custom-session:');

const label = z.string().trim().min(1).max(200);
const tags = z.array(z.string().trim().min(1).max(80)).max(20);
const fields = z.object({
  name: label, loadLabel: label, description: z.string().trim().max(2000),
  movementPattern: z.string().trim().max(80).nullable(), muscleGroups: tags, equipment: tags,
  defaultSets: z.number().int().min(1).max(20),
  defaultRepMin: z.number().int().min(1).max(100), defaultRepMax: z.number().int().min(1).max(100),
  cues: z.array(z.string().trim().min(1).max(400)).max(20), safetyNotes: z.string().trim().max(2000),
}).strict();
const validRange = (value: { defaultRepMin: number; defaultRepMax: number }) => value.defaultRepMin <= value.defaultRepMax;
export const customExerciseCreate = fields.extend({
  loadLabel: label.default('Weight'), description: fields.shape.description.default(''),
  movementPattern: fields.shape.movementPattern.default(null), muscleGroups: tags.default([]), equipment: tags.default([]),
  defaultSets: fields.shape.defaultSets.default(3), defaultRepMin: fields.shape.defaultRepMin.default(8),
  defaultRepMax: fields.shape.defaultRepMax.default(12), cues: fields.shape.cues.default([]), safetyNotes: fields.shape.safetyNotes.default(''),
}).refine(validRange, { message: 'Invalid repetition range' });
export const customExercisePatch = fields.partial().extend({ expectedRevision }).strict()
  .refine(value => Object.keys(value).length > 1, { message: 'Supply at least one change' });
export const customExerciseDocument = fields.extend({
  id: customExerciseId, retired: z.boolean(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
}).refine(validRange);
export const exerciseReference = z.object({
  exerciseId: customExerciseId, definitionRevision: z.number().int().positive(), name: label, loadLabel: label,
}).strict();
export const sessionReferences = z.object({
  exercises: z.array(exerciseReference).min(1).max(50)
    .refine(items => new Set(items.map(item => item.exerciseId)).size === items.length),
}).strict();
export type CustomExercise = z.infer<typeof customExerciseDocument> & { revision: number };
export type ExerciseReference = z.infer<typeof exerciseReference>;
export const CUSTOM_EXERCISE_RECEIPT_FIELDS = Object.freeze([...Object.keys(customExerciseDocument.shape), 'revision']);

/** Return null for unrelated kinds. Recognized documents must match their exact public schema. */
export function projectCustomExerciseDocument(kind: string, raw: unknown) {
  if (!isCustomDocument(kind)) return null;
  const invalid = () => new DomainError(503, 'account_export_invalid_data');
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) as unknown; } catch { throw invalid(); }
  }
  const [prefix, id, itemId, ...extra] = kind.split(':');
  if (extra.length || !resourceId.safeParse(id).success) throw invalid();
  if (prefix === 'custom-item') {
    const result = exerciseReference.safeParse(raw);
    if (!resourceId.safeParse(itemId).success || !result.success) throw invalid();
    return result.data;
  }
  if (itemId !== undefined) throw invalid();
  if (prefix === 'custom-session') {
    const result = sessionReferences.safeParse(raw);
    if (!result.success) throw invalid();
    return result.data;
  }
  const result = customExerciseDocument.safeParse(raw);
  if (!result.success || id !== result.data.id) throw invalid();
  return result.data;
}
