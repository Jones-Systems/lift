import { isDeepStrictEqual } from 'node:util';
import { exerciseSeed } from '../../catalog.js';
import type { Domain } from '../../domain.js';
import { DomainError } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import type { AdaptiveCandidate, AdaptiveSnapshot } from '../../planning/adaptive/index.js';
import { prepareConfirmedConstraintReceipt, type AcceptedConstraintMetadata, type CapturePin,
  type R1CaptureWitness, type VariantInventory } from '../../planning/constraints/confirmed-capture.js';
import type { CandidatePlan, Preflight, SourceRef } from '../../planning/constraints/index.js';
import { normalizeFirstPlanInput, normalizePlanningEquipment } from '../../planning/first-plan/index.js';
import { freeze } from '../../planning/first-plan/normalization.js';
import { strictJson } from '../../runtime-modules/configuration.js';
import type { PlanFields, SavedPlan } from '../../schemas.js';
import type { SourceTrainingFeedback } from '../account-modules/index.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { createConfirmedCaptureHost, type CaptureContentPort } from '../first-plan/confirmed-capture.js';
import { qualified } from './context-catalog.js';

type LegacyPlan = Extract<SavedPlan, PlanFields>;
export type AdaptiveEvidence = Readonly<{
  planId: string;
  planRevision: number;
  r1: R1CaptureWitness;
  metadata: Omit<AcceptedConstraintMetadata, 'baseline' | 'candidate'>;
  catalogSource: SourceRef;
  baseline: Pick<AdaptiveCandidate, 'source' | 'items'>;
  options: readonly AdaptiveCandidate[];
  feedbackTimes?: NonNullable<AdaptiveSnapshot['feedbackTimes']>;
}>;

export type AdaptivePreflight = Readonly<{
  planId: string;
  planRevision: number;
  capture: CapturePin;
  preflight: Preflight;
}>;

/** A current, independent preflight can only stop planning. Proposals also require qualified prescriptions.
 * Return null on revocation. Neither intake answers nor exercise names grant qualification. */
export type AdaptivePort = Readonly<{
  writer?: CanonicalAccountWriter;
  trainingFeedback?: Pick<SourceTrainingFeedback, 'read'> | undefined;
  captureContent?: CaptureContentPort | undefined;
  readCurrent?(actor: AccountContext, pin: CapturePin, plan: LegacyPlan): AdaptiveEvidence | AdaptivePreflight | null;
}>;

const seed = freeze(structuredClone(exerciseSeed));

export function needsSafetyReview(preflight: Preflight): boolean {
  return ['urgent', 'same_day', 'clinical_review', 'safety_unknown'].includes(preflight.trainingState) ||
    preflight.regions.some(region => ['emergency', 'urgent_assessment', 'unknown'].includes(region.route));
}

function scopedPreflight(packet: AdaptivePreflight | AdaptiveEvidence, pin: CapturePin): AdaptivePreflight | null {
  if ('preflight' in packet) return packet;
  const { capture, snapshot: { binding, current, preflight } } = packet.r1;
  if (binding.context !== pin.contextKey || current.context !== pin.contextKey ||
      current.preflight !== binding.preflight) return null;
  return { planId: packet.planId, planRevision: packet.planRevision, capture, preflight };
}

export function adultForCapture(writer: CanonicalAccountWriter, actor: AccountContext, pin: CapturePin): boolean {
  const eligibility = writer.lifecycle.adultEligibility(actor);
  return eligibility.policy === 'self_reported_adult_v1' && eligibility.status === 'eligible' &&
    eligibility.profileRevision === pin.profileRevision && pin.accountId === actor.accountId;
}

// Legacy exercises use the same Open Mat variant identity as the starter. Qualification
// belongs to the supplied proof. Local rows only establish exact identity and retirement.
function checkCatalog(domain: Domain, actor: AccountContext, plan: LegacyPlan, evidence: AdaptiveEvidence):
  { gap: string } | { exercises: NonNullable<AdaptiveSnapshot['catalog']>['exercises']; variants: VariantInventory } {
  const { baseline, options, catalogSource } = evidence;
  if (!qualified(catalogSource) || !qualified(baseline.source) || baseline.items.length !== plan.items.length ||
      options.length > 32 || options.some(option => option.items.length > 50 || option.plan.items.length > 50))
    return { gap: 'catalog_invalid' };
  const exercise = domain.db.prepare('SELECT data,retired FROM exercises WHERE id=?');
  const mapping = domain.db.prepare('SELECT exercise_id FROM plan_item_ids WHERE account_id=? AND plan_id=? AND id=?');
  const variants = new Map<string, AdaptiveCandidate['items'][number]['source']>();
  const exercises = new Set<string>();
  for (const candidate of [baseline, ...options]) {
    for (const item of candidate.items) {
      const row = seed.find(entry => entry.id === item.exerciseId);
      if (!row || item.retired !== false || item.variantId !== `${row.provenance.variant}:${row.provenance.sourceItemId}` ||
          item.source.currentness !== 'current' || item.source.qualification !== 'qualified' ||
          !item.source.id.trim() || !item.source.locator.trim() || !item.source.revision.trim())
        return { gap: 'catalog_item_mismatch' };
      if (!exercises.has(row.id)) {
        const current = exercise.get(row.id) as { data: string; retired: number } | undefined;
        if (!current || current.retired !== 0 || row.retired) return { gap: 'exercise_unavailable' };
        if (!isDeepStrictEqual(strictJson(current.data), row)) return { gap: 'catalog_row_mismatch' };
        exercises.add(row.id);
      }
      const retained = mapping.get(actor.accountId, plan.id, item.itemId) as { exercise_id: string } | undefined;
      if (retained && retained.exercise_id !== item.exerciseId) return { gap: 'item_identity_conflict' };
      variants.set(item.variantId, item.source);
    }
  }
  return { exercises: [...exercises].map(id => ({ id, retired: false })),
    variants: { source: catalogSource, variants: [...variants].map(([id, source]) => ({ id, source })) } };
}

type Prepared = { snapshot: AdaptiveSnapshot; pin: CapturePin } | { gap: string; snapshot: AdaptiveSnapshot };

export function prepareAdaptiveEvidence(domain: Domain, actor: AccountContext, writer: CanonicalAccountWriter,
  port: AdaptivePort, initial: AdaptiveSnapshot, plan: LegacyPlan): Prepared {
  const stored = domain.confirmedCapture(actor.accountId);
  if (!stored) return { gap: 'confirmed_capture_required', snapshot: initial };
  const pin = freeze({ ...stored.record.pin, sessionId: actor.sessionId });
  const captures = createConfirmedCaptureHost(domain, writer, port.captureContent);
  const current = () => captures.readCurrentWithinWrite(actor, pin);
  const capture = current();
  if (capture.status !== 'current') return { gap: 'capture_not_current', snapshot: initial };
  const read = () => port.readCurrent?.(actor, pin, plan);
  const packet = read();
  if (!packet) return { gap: 'adaptive_preflight_required', snapshot: initial };
  const evidence = freeze(structuredClone(packet));
  const screen = scopedPreflight(evidence, pin);
  if (!screen || !isDeepStrictEqual(screen.capture, pin) || screen.planId !== plan.id || screen.planRevision !== plan.revision ||
      !qualified(screen.preflight.source) || isDeepStrictEqual(screen.preflight.source, capture.questions.source))
    return { gap: 'adaptive_evidence_mismatch', snapshot: initial };
  const { preflight } = screen;
  if ('preflight' in evidence || needsSafetyReview(preflight)) {
    // Recheck the assessment independently of the availability of prescriptions.
    const latest = read();
    if (!latest || !isDeepStrictEqual(scopedPreflight(latest, pin), screen) || !isDeepStrictEqual(current(), capture))
      throw new DomainError(409, 'adaptive_sources_changed');
    // Leave the confirmation, catalog and baseline absent so this snapshot can never produce a proposal.
    const binding = { context: pin.contextKey, preflight: preflight.source.revision, catalog: '', rules: '' };
    return { gap: 'adaptive_safety_review_required', snapshot: { ...initial, constraints: {
      preflight, binding, current: binding, baseline: null, facts: [], requiredFactIds: [], rules: [],
      limits: { maxMinutes: null, equipment: null, context: null }, purposes: { required: [], preferred: [] },
      locks: [], preferences: [],
    } } };
  }
  const { r1, baseline, metadata, catalogSource } = evidence;
  const { accountId, profileRevision, preferencesRevision } = pin;
  const confirmation = { accountId, profileRevision, preferencesRevision };
  const { context } = initial;
  const limits = { maxMinutes: context.preferences.sessionMinutes,
    equipment: normalizePlanningEquipment(context.preferences.equipment), context: metadata.structuredContext?.value ?? null };
  // Preserve the planner's own interrupt routing even if the remaining evidence is unusable.
  const snapshot: AdaptiveSnapshot = { ...initial, constraints: { ...r1.snapshot, limits, baseline: null,
    purposes: metadata.purposes, locks: metadata.locks, preferences: metadata.preferences } };
  const catalog = checkCatalog(domain, actor, plan, evidence);
  if ('gap' in catalog) return { gap: catalog.gap, snapshot };
  const normalized = normalizeFirstPlanInput({ context, confirmation,
    candidate: { id: plan.id, source: baseline.source, qualification: 'qualified',
      plan: { name: plan.name, minutes: plan.minutes, items: plan.items } } });
  if (normalized.status !== 'valid') return { gap: 'invalid_plan_context', snapshot };
  const { input } = normalized;
  const candidate: CandidatePlan = { id: plan.id, minutes: plan.minutes, source: metadata.source,
    items: baseline.items.map(({ itemId, ...item }) => ({ ...item, id: itemId })) };
  const prepared = prepareConfirmedConstraintReceipt(input, {
    status: 'qualified', contextKey: input.contextKey, candidateKey: input.candidateKey,
    source: catalogSource, items: [...baseline.items],
  }, { ...metadata, candidate, baseline: candidate }, {
    pin, assertActive: () => writer.assertWithinWrite(actor),
    readCurrent: () => ({ capture: capture.capture, questions: capture.questions, variants: catalog.variants, r1 }),
  });
  if (prepared.status !== 'prepared') return { gap: prepared.gaps[0]?.code ?? 'adaptive_constraints_unavailable', snapshot };
  if (!isDeepStrictEqual(read(), evidence) || !isDeepStrictEqual(current(), capture))
    throw new DomainError(409, 'adaptive_sources_changed');
  return { pin, snapshot: { ...initial, confirmation, constraints: { ...prepared.receipt.snapshot, limits },
    catalog: { planId: plan.id, planRevision: plan.revision, revision: catalogSource.revision,
      exercises: catalog.exercises, options: evidence.options },
    ...(evidence.feedbackTimes ? { feedbackTimes: evidence.feedbackTimes } : {}) } };
}
