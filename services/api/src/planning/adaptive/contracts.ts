import { z } from 'zod';
import { expectedRevision, resourceId, type PlanFields, type SavedPlan } from '../../schemas.js';
import type { Exercise } from '../../catalog.js';
import type { FeedbackCurrentView } from '../../training-feedback/ledger-types.js';
import type { CandidateItem, Comparison, EvaluationRequest, SourceRef } from '../constraints/index.js';
import type { ContextConfirmation, PlanningContext, QualifiedCatalogItem } from '../first-plan/types.js';

export const symptomSchema = z.enum([
  'none', 'familiar_stable_soreness', 'uncertain', 'new_or_unusual', 'worsening', 'loss_of_function',
  'chest_pain_or_pressure', 'severe_breathlessness', 'fainted_during_exercise',
  'sudden_neurological_change', 'back_pain_with_new_saddle_or_bladder_bowel_changes',
  'dark_urine_after_exertion', 'unexpectedly_severe_muscle_pain', 'weakness_preventing_usual_tasks',
  'head_injury_on_anticoagulant', 'painful_one_sided_leg_swelling', 'dark_urine_with_severe_weakness',
  'hot_swollen_joint', 'traumatic_loss_of_arm_lift',
  'near_fainting_now', 'near_fainting_recurrent_or_persistent',
  'new_leg_radiation', 'fall_with_unsteadiness',
]);
export type Symptom = z.infer<typeof symptomSchema>;
const identity = { id: resourceId, corrects: resourceId.optional() };
const keys = z.array(resourceId).max(30).refine(values => new Set(values).size === values.length);
export const adaptiveFactSchema = z.discriminatedUnion('kind', [
  z.object({ ...identity, kind: z.literal('symptoms'), value: symptomSchema }).strict(),
  z.object({ ...identity, kind: z.literal('goal'), value: resourceId }).strict(),
  z.object({ ...identity, kind: z.literal('minutes'), value: z.number().int().min(0).max(180) }).strict(),
  z.object({ ...identity, kind: z.literal('equipment'), value: keys }).strict(),
  z.object({ ...identity, kind: z.literal('avoidExercises'), value: keys }).strict(),
  z.object({ ...identity, kind: z.literal('effort'), value: z.enum(['lighter', 'steady', 'progress']) }).strict(),
  z.object({ ...identity, kind: z.literal('lastEffort'), value: z.enum(['easy', 'manageable', 'hard', 'too_hard']) }).strict(),
]);
export const adaptiveRequestSchema = z.object({
  planId: resourceId, expectedRevision: expectedRevision.min(1),
  turns: z.array(z.object({
    id: resourceId, at: z.iso.datetime().max(32), source: z.enum(['user', 'suggestion']),
    facts: z.array(adaptiveFactSchema).min(1).max(12),
  }).strict()).max(32),
}).strict();
export const adaptiveDecisionSchema = z.discriminatedUnion('choice', [
  z.object({ choice: z.literal('select'), proposalId: z.string().min(1).max(128), optionId: resourceId }).strict(),
  z.object({ choice: z.literal('decline'), proposalId: z.string().min(1).max(128) }).strict(),
]);
export type AdaptiveRequest = z.infer<typeof adaptiveRequestSchema>;
export type AdaptiveFact = z.infer<typeof adaptiveFactSchema>;
export type AdaptiveDecision = z.infer<typeof adaptiveDecisionSchema>;
export type Effort = Extract<AdaptiveFact, { kind: 'effort' }>['value'];

// A trusted catalog supplies whole prescriptions and relative effort for this exact baseline.
// An exercise name or a model-generated substitution cannot establish either capability.
export type AdaptiveCandidate = Readonly<{
  id: string;
  plan: PlanFields;
  source: SourceRef;
  effort: Effort;
  items: readonly (QualifiedCatalogItem & Omit<CandidateItem, 'id'>)[];
}>;
export type AdaptiveSnapshot = Readonly<{
  now: string;
  contextId: string;
  context: PlanningContext;
  confirmation: ContextConfirmation | null;
  plan: SavedPlan;
  activeWorkout: boolean;
  constraints: Omit<EvaluationRequest, 'candidates'> | null;
  feedback: Pick<FeedbackCurrentView, 'ledgerRevision' | 'projectionRevision' | 'records' | 'sources'> | null;
  // The ledger has no observation clock. Never infer age from a revision or array position.
  feedbackTimes?: readonly { recordId: string; revision: number; at: string }[];
  catalog: Readonly<{
    planId: string;
    planRevision: number;
    revision: string;
    exercises: readonly Pick<Exercise, 'id' | 'retired'>[];
    options: readonly AdaptiveCandidate[];
  }> | null;
}>;

export type AdaptiveOption = Readonly<{
  id: string;
  plan: PlanFields;
  effort: Effort;
  comparison: Comparison;
  evidenceIds: string[];
  reasons: string[];
}>;
export type Exclusion = { optionId: string; codes: string[] };
export type AdaptiveHold = Readonly<{
  applied: false;
  evidenceIds: string[];
  message: string;
} & (
  | { status: 'interrupt'; route: 'emergency' | 'urgent' | 'same_day' | 'clinical_review';
      references: string[]; question?: string }
  | { status: 'clarify'; field: AdaptiveFact['kind'] | 'context' | 'correction'; question: string }
  | { status: 'unavailable' | 'infeasible'; codes: string[]; excluded: Exclusion[] }
)>;
export type AdaptiveProposal = AdaptiveHold | Readonly<{
  status: 'proposed';
  applied: false;
  requiresConfirmation: true;
  proposalId: string;
  planId: string;
  expectedRevision: number;
  evidenceIds: string[];
  limitations: string[];
  recommended: AdaptiveOption;
  alternatives: AdaptiveOption[];
  excluded: Exclusion[];
}>;
export type AdaptiveDecisionResult = AdaptiveHold |
  { status: 'declined'; applied: false; proposalId: string } |
  { status: 'selected'; applied: false; proposalId: string; planId: string; expectedRevision: number; option: AdaptiveOption };
