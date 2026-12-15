import { isDeepStrictEqual } from 'node:util';
import type { Domain } from '../../domain.js';
import { DomainError } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import type { AdaptiveCandidate } from '../../planning/adaptive/index.js';
import type { CapturePin } from '../../planning/constraints/confirmed-capture.js';
import type { ConstraintRule, ContextFact, Preflight, SourceRef } from '../../planning/constraints/index.js';
import { freeze, key } from '../../planning/first-plan/normalization.js';
import { resourceId, type PlanFields, type SavedPlan } from '../../schemas.js';
import { canonical } from '../../storage.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import type { CaptureContentPort, StoredConfirmedCapture } from '../first-plan/confirmed-capture.js';
import { bindReviewedPrescriptions, qualified, type ReviewedAdaptiveCatalog } from './context-catalog.js';
import { needsSafetyReview, type AdaptiveEvidence, type AdaptivePort, type AdaptivePreflight } from './evidence.js';

export { adaptiveCatalogKey, adaptiveExerciseKey, type ReviewedAdaptiveCatalog, type ReviewedPrescription } from './context-catalog.js';

type LegacyPlan = Extract<SavedPlan, PlanFields>;
export type AdaptiveReviewScope = Readonly<{
  actor: AccountContext;
  capture: CapturePin;
  planId: string;
  planRevision: number;
  planKey: string;
}>;

/** Bind when the review is made. The reader must return that original scope unchanged. */
export function adaptiveReviewScope(actor: AccountContext, capture: CapturePin, plan: LegacyPlan): AdaptiveReviewScope {
  return freeze({ actor: { ...actor }, capture: { ...capture }, planId: plan.id, planRevision: plan.revision,
    planKey: key('form-adaptive-baseline-v1', canonical(plan)) });
}

export type AdaptiveAssessment = Readonly<{
  scope: AdaptiveReviewScope;
  reviewedAtMs: number;
  expiresAtMs: number;
  catalogKey: string;
  preflight: Preflight;
  rules: readonly ConstraintRule[];
  acceptedFacts: readonly { id: string; qualification: 'qualified' | 'accepted_instruction' }[];
  goals: readonly { id: string; priority: 'required' | 'preferred' }[];
  constraints: Omit<AdaptiveEvidence['metadata'], 'purposes'>;
  baselineSource: SourceRef;
  options: readonly Omit<AdaptiveCandidate, 'items'>[];
  feedbackTimes?: NonNullable<AdaptiveEvidence['feedbackTimes']>;
}>;

/** Synchronous server-owned lookups only. Return null on withdrawal, supersession
 * or loss of authority. Expiries cover the earliest expiry of any included proof. */
export type AdaptiveContextSources = Readonly<{
  captureContent: CaptureContentPort;
  readAssessmentWithinWrite(scope: AdaptiveReviewScope): AdaptiveAssessment | null;
  readCatalogWithinWrite(scope: AdaptiveReviewScope): ReviewedAdaptiveCatalog | null;
  nowMs?: () => number;
}>;

function projectFacts(record: StoredConfirmedCapture, accepted: AdaptiveAssessment['acceptedFacts']): ContextFact[] | null {
  // The confirmed-capture adapter projects user exclusions itself and verifies
  // independent R1 coverage of their exact variants alongside these reports.
  const reports = record.payload.facts.filter(fact => fact.kind !== 'user_exclusion');
  if (reports.length !== accepted.length) return null;
  const approvals = new Map(accepted.map(entry => [entry.id, entry.qualification]));
  if (approvals.size !== reports.length) return null;
  const facts: ContextFact[] = [];
  for (const report of reports) {
    const { id, kind, region, side } = report;
    const qualification = approvals.get(id);
    if ((qualification !== 'qualified' && qualification !== 'accepted_instruction') ||
        report.resolution !== 'reported' || !report.wording.trim() || region === 'unknown' || side === 'unknown') return null;
    facts.push({ id, kind, region, side, revision: record.pin.revision, resolution: 'confirmed',
      source: { ...record.source, locator: `${record.source.locator}#fact=${encodeURIComponent(id)}`, qualification } });
  }
  return facts;
}

function assemble(record: StoredConfirmedCapture, scope: AdaptiveReviewScope, plan: LegacyPlan,
  review: AdaptiveAssessment, catalog: ReviewedAdaptiveCatalog | null, now: number): AdaptiveEvidence | AdaptivePreflight | null {
  const { reviewedAtMs, expiresAtMs, preflight, rules, constraints, goals } = review;
  if (!isDeepStrictEqual(review.scope, scope) || !Number.isSafeInteger(now) || !Number.isSafeInteger(reviewedAtMs) ||
      !Number.isSafeInteger(expiresAtMs) ||
      reviewedAtMs < Math.max(Date.parse(record.confirmation.confirmedAt), Date.parse(plan.updatedAt)) ||
      reviewedAtMs > now || now >= expiresAtMs ||
      !qualified(preflight.source) || isDeepStrictEqual(preflight.source, record.inventory.source)) return null;
  if (needsSafetyReview(preflight))
    return freeze({ planId: plan.id, planRevision: plan.revision, capture: scope.capture, preflight });
  if (!catalog || !Number.isSafeInteger(catalog.expiresAtMs) || now >= catalog.expiresAtMs ||
      !qualified(constraints.source) || !qualified(review.baselineSource) ||
      !Array.isArray(rules) || rules.length > 64 || record.payload.facts.length > 128 ||
      !Array.isArray(review.acceptedFacts) || !Array.isArray(goals)) return null;

  const saved = record.privateContext.profile.goals;
  if (!saved.length || saved.length !== goals.length || new Set(saved).size !== saved.length ||
      new Set(goals.map(goal => goal.id)).size !== goals.length ||
      goals.some(goal => !resourceId.safeParse(goal.id).success || !saved.includes(goal.id) ||
        !['required', 'preferred'].includes(goal.priority))) return null;
  const purposes = {
    required: goals.filter(goal => goal.priority === 'required').map(goal => goal.id),
    preferred: goals.filter(goal => goal.priority === 'preferred').map(goal => goal.id),
  };
  const facts = projectFacts(record, review.acceptedFacts);
  const bound = bindReviewedPrescriptions(plan, review.options, catalog, review.catalogKey);
  if (!facts || !bound) return null;
  const captureFactIds = record.payload.facts.map(fact => fact.id);
  // Include the entire accepted review (including expiry and catalog pin) in
  // the planner's revision set so a corrected review invalidates an old choice.
  const binding = { context: scope.capture.contextKey, catalog: catalog.source.revision,
    preflight: preflight.source.revision, rules: key('form-adaptive-assessment-v1', canonical(review)) };
  return freeze({ planId: plan.id, planRevision: plan.revision, catalogSource: catalog.source,
    baseline: { source: review.baselineSource, items: bound.baseline }, options: bound.options,
    metadata: { ...constraints, purposes },
    r1: { capture: scope.capture, captureFactIds, snapshot: { binding, current: binding, preflight,
      facts, requiredFactIds: captureFactIds, rules } },
    ...(review.feedbackTimes === undefined ? {} : { feedbackTimes: review.feedbackTimes }) });
}

/** Select explicitly when composing createAdaptiveHost. The host guards the
 * live consent/content lease, validates active catalog rows and repeats this
 * read before offering or selecting any proposal in the same writer frame. */
export function createAdaptiveContextPort(domain: Domain, writer: CanonicalAccountWriter, sources: AdaptiveContextSources):
  Readonly<{ writer: CanonicalAccountWriter; captureContent: CaptureContentPort; readCurrent: NonNullable<AdaptivePort['readCurrent']> }> {
  const { captureContent, readAssessmentWithinWrite, readCatalogWithinWrite, nowMs } = sources;
  const readCurrent: NonNullable<AdaptivePort['readCurrent']> = (actor, pin, plan) => {
    const guard = () => {
      writer.lifecycleStoreOptions.assertRootWriter(domain.db);
      writer.assertWithinWrite(actor);
      if (captureContent !== sources.captureContent || readAssessmentWithinWrite !== sources.readAssessmentWithinWrite ||
          readCatalogWithinWrite !== sources.readCatalogWithinWrite || nowMs !== sources.nowMs)
        throw new DomainError(409, 'adaptive_sources_changed');
    };
    guard();
    const record = domain.confirmedCapture(actor.accountId)?.record;
    if (!record || !isDeepStrictEqual(record.privateContext.actor, actor) ||
        !isDeepStrictEqual({ ...record.pin, sessionId: actor.sessionId }, pin) || plan.archived ||
        !isDeepStrictEqual(domain.plan(actor.accountId, plan.id), plan) ||
        !isDeepStrictEqual(domain.document(actor.accountId, 'profile'), record.privateContext.profile) ||
        !isDeepStrictEqual(domain.document(actor.accountId, 'preferences'), record.privateContext.preferences)) return null;
    const scope = adaptiveReviewScope(actor, pin, plan);
    const original = readAssessmentWithinWrite.call(sources, scope);
    guard();
    if (!original || !isDeepStrictEqual(original.scope, scope) || !Array.isArray(original.preflight?.regions) ||
        original.preflight.regions.some(region => !region)) return null;
    const review = structuredClone(original);
    const catalog = needsSafetyReview(review.preflight) ? null : readCatalogWithinWrite.call(sources, scope);
    guard();
    const now = nowMs ? nowMs.call(sources) : Date.now();
    if (!isDeepStrictEqual(original, review)) throw new DomainError(409, 'adaptive_sources_changed');
    try {
      return assemble(record, scope, plan, review, structuredClone(catalog), now);
    } catch {
      return null;
    } finally { guard(); }
  };
  return Object.freeze({ writer, captureContent, readCurrent });
}
