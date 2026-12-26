import { isDeepStrictEqual } from 'node:util';
import { exerciseSeed, type Exercise } from '../../catalog.js';
import type { AdaptiveCandidate } from '../../planning/adaptive/index.js';
import type { Demand, SourceRef } from '../../planning/constraints/index.js';
import { freeze, key, prescriptionKey, sourceSchema } from '../../planning/first-plan/normalization.js';
import { planFields, resourceId, type PlanFields, type PlanItem } from '../../schemas.js';
import { canonical } from '../../storage.js';

export type ReviewedPrescription = Readonly<{
  exerciseKey: string;
  prescriptionKey: string;
  source: SourceRef;
  equipment: readonly string[];
  contexts: readonly string[] | 'any';
  purposes: readonly string[];
  demands: readonly Demand[];
}>;

export type ReviewedAdaptiveCatalog = Readonly<{
  source: SourceRef;
  expiresAtMs: number;
  prescriptions: readonly ReviewedPrescription[];
}>;

// Reviewers pin both the exact seed row and the exact prescription. A seed name,
// cue or load label supplies no demand, equipment, goal or effort assessment.
export const adaptiveExerciseKey = (exercise: Exercise) => key('form-adaptive-exercise-v1', canonical(exercise));
export const adaptiveCatalogKey = (catalog: ReviewedAdaptiveCatalog) => key('form-adaptive-catalog-v1', canonical(catalog));
const seed = freeze(structuredClone(exerciseSeed));

export function qualified(source: SourceRef): boolean {
  const parsed = sourceSchema.safeParse(source);
  return parsed.success && isDeepStrictEqual(parsed.data, source) &&
    source.currentness === 'current' && source.qualification === 'qualified';
}

type Option = Omit<AdaptiveCandidate, 'items'>;
type Proof = AdaptiveCandidate['items'][number];

export function bindReviewedPrescriptions(plan: PlanFields, options: readonly Option[], catalog: ReviewedAdaptiveCatalog,
  expectedKey: string) {
  if (!qualified(catalog.source) || !Array.isArray(options) || !options.length || options.length > 32 ||
      new Set(options.map(option => option.id)).size !== options.length ||
      !Array.isArray(catalog.prescriptions) || catalog.prescriptions.length > 33 * 50) return null;
  const byPrescription = new Map<string, ReviewedPrescription>();
  for (const row of catalog.prescriptions) {
    if (byPrescription.has(row.prescriptionKey)) return null;
    byPrescription.set(row.prescriptionKey, row);
  }
  const used = new Set<string>();
  function bind(items: readonly PlanItem[]): Proof[] | null {
    const proofs: Proof[] = [];
    for (const item of items) {
      const prescription = prescriptionKey(item);
      const review = byPrescription.get(prescription);
      const exercise = seed.find(row => row.id === item.exerciseId);
      if (!exercise || exercise.retired || !review || review.exerciseKey !== adaptiveExerciseKey(exercise) ||
          !qualified(review.source) || !Array.isArray(review.equipment) ||
          !(review.contexts === 'any' || Array.isArray(review.contexts)) || !Array.isArray(review.purposes) ||
          !Array.isArray(review.demands) || !review.demands.length || review.demands.length > 64 ||
          review.demands.some((demand: Demand) => demand.value === null || demand.side === 'unknown' || !qualified(demand.source))) return null;
      used.add(prescription);
      const { provenance } = exercise;
      proofs.push({ itemId: item.id, exerciseId: item.exerciseId, retired: false,
        variantId: `${provenance.variant}:${provenance.sourceItemId}`, prescriptionKey: prescription,
        source: review.source, equipment: review.equipment, contexts: review.contexts,
        purposes: review.purposes, demands: review.demands });
    }
    return proofs;
  }
  const baseline = bind(plan.items);
  if (!baseline) return null;
  const candidates: AdaptiveCandidate[] = [];
  for (const option of options) {
    const parsed = planFields.safeParse(option.plan);
    if (!resourceId.safeParse(option.id).success || !qualified(option.source) ||
        !['steady', 'lighter', 'progress'].includes(option.effort) ||
        !parsed.success || !isDeepStrictEqual(parsed.data, option.plan)) return null;
    const items = bind(parsed.data.items);
    if (!items) return null;
    candidates.push({ id: option.id, plan: parsed.data, source: option.source, effort: option.effort, items });
  }
  if (used.size !== byPrescription.size || expectedKey !== adaptiveCatalogKey(catalog)) return null;
  return { baseline, options: candidates };
}
