import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { Domain } from '../../domain.js';
import { DomainError } from '../../errors.js';
import { assertActive } from '../../lifecycle/guards.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { adaptiveDecisionSchema, adaptiveRequestSchema, decideAdaptivePlan, proposeAdaptivePlan,
  type AdaptiveDecisionResult, type AdaptiveHold, type AdaptiveProposal, type AdaptiveRequest,
  type AdaptiveSnapshot } from '../../planning/adaptive/index.js';
import { resolveConversation, unavailable } from '../../planning/adaptive/conversation.js';
import type { CapturePin } from '../../planning/constraints/confirmed-capture.js';
import { freeze, key } from '../../planning/first-plan/normalization.js';
import type { PlanFields, SavedPlan } from '../../schemas.js';
import { createCanonicalAccountWriter, type CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { hasRetainedFeedbackWithinWrite } from '../account-modules/index.js';
import { captureCurrentAnalysisWithinWrite, type CurrentAnalysisAssociation } from '../training-feedback/context-association.js';
import { adultForCapture, prepareAdaptiveEvidence, type AdaptivePort } from './evidence.js';
import { bindAdaptiveHost, isSafetyPause } from './changes.js';

export type { AdaptiveEvidence, AdaptivePort, AdaptivePreflight } from './evidence.js';
export { adaptiveApplyRequestSchema, adaptiveUndoRequestSchema, createAdaptiveChanges } from './changes.js';
export { adaptiveRequestSchema };
export const adaptiveDecisionRequestSchema = z.object({ request: adaptiveRequestSchema, decision: adaptiveDecisionSchema }).strict();
/** No answer in a check-in supplies these. */
const neverAnswered: ReadonlySet<string> = new Set(['confirmed_capture_required', 'capture_not_current']);
type Selected = Extract<AdaptiveDecisionResult, { status: 'selected' }>;

function readFeedback(domain: Domain, writer: CanonicalAccountWriter, actor: AccountContext,
  analysis: CurrentAnalysisAssociation, port: AdaptivePort): AdaptiveSnapshot['feedback'] | undefined {
  const { db } = domain;
  if (!hasRetainedFeedbackWithinWrite(db, writer, actor)) return null;
  const training = port.trainingFeedback;
  if (!training) return undefined;
  // The training service enforces retention and replays live sources, but even read() updates
  // projections. Discard that refresh in a savepoint so planning has no persistent effects.
  const rollback = Symbol();
  const read = () => {
    try { return training.read(actor); }
    catch (error) {
      // Discard any partial refresh and leave feedback unavailable for planning.
      // Writer, identity and changed-source errors still fail the request.
      if (error instanceof DomainError && error.status === 503 &&
          (error.code === 'training_feedback_retention_unavailable' ||
           error.code === 'training_feedback_registration_unavailable' ||
           error.code === 'training_feedback_schema_unavailable')) throw rollback;
      throw error;
    }
  };
  let feedback: AdaptiveSnapshot['feedback'] | undefined;
  try {
    db.transaction(() => {
      const { result, analysis: basis } = read();
      if (basis.basis !== analysis.basis || basis.contextId !== analysis.contextId ||
          basis.profileRevision !== analysis.profile.revision || basis.preferencesRevision !== analysis.preferences.revision)
        throw new DomainError(409, 'adaptive_feedback_changed');
      const { ledgerRevision, projectionRevision, records, sources } = result;
      feedback = structuredClone({ ledgerRevision, projectionRevision, records, sources });
      throw rollback;
    })();
  } catch (error) {
    if (error !== rollback) throw error;
  }
  writer.lifecycleStoreOptions.assertRootWriter(db);
  writer.assertWithinWrite(actor);
  return feedback;
}

export function createAdaptiveHost(domain: Domain, port: AdaptivePort = {}) {
  const { db } = domain;
  const writer = port.writer ?? createCanonicalAccountWriter(db);
  function initialWithinWrite(actor: AccountContext, plan: SavedPlan) {
    const analysis = captureCurrentAnalysisWithinWrite({ domain, writer, context: actor });
    const { profile, preferences, contextId } = analysis;
    const activeWorkout = !!db.prepare("SELECT 1 FROM workout_sessions WHERE account_id=? AND status='active' LIMIT 1")
      .get(actor.accountId);
    const base: AdaptiveSnapshot = {
      now: new Date().toISOString(), plan, activeWorkout, contextId, feedback: null,
      context: { accountId: actor.accountId,
        profile: { revision: profile.revision, goals: profile.goals, injuryHistory: profile.injuryHistory,
          trainingBackground: profile.trainingBackground,
          ...(profile.trainingContext === undefined ? {} : { trainingContext: profile.trainingContext }) },
        preferences: { revision: preferences.revision, equipment: preferences.equipment,
          sessionMinutes: preferences.sessionMinutes, trainingDaysPerWeek: preferences.trainingDaysPerWeek } },
      confirmation: null, constraints: null, catalog: null,
    };
    return { base, analysis };
  }
  function prepare(actor: AccountContext, initial: AdaptiveSnapshot, plan: Extract<SavedPlan, PlanFields>) {
    const changes = db.prepare('SELECT total_changes() AS n');
    const before = changes.get();
    const prepared = prepareAdaptiveEvidence(domain, actor, writer, port, initial, plan);
    writer.assertWithinWrite(actor);
    if (!isDeepStrictEqual(changes.get(), before)) throw new DomainError(409, 'adaptive_sources_changed');
    return prepared;
  }
  function run<T, R>(input: AccountContext, schema: z.ZodType<T>, raw: unknown,
    requestFor: (value: T) => AdaptiveRequest,
    finish: (value: T, snapshot: AdaptiveSnapshot, proposal: Extract<AdaptiveProposal, { status: 'proposed' }>,
      proposalId: string, pin: CapturePin) => R) {
    const actor = Object.freeze({ ...input });
    assertActive(db, actor);
    const parsed = schema.safeParse(raw);
    if (!parsed.success) throw new DomainError(422, 'invalid_request');
    const request = requestFor(parsed.data);
    return writer.lifecycle.withActiveWrite(actor, () => {
      writer.lifecycleStoreOptions.assertRootWriter(db);
      writer.assertWithinWrite(actor);
      const plan = freeze(domain.plan(actor.accountId, request.planId));
      const { base, analysis } = initialWithinWrite(actor, plan);
      const evaluated = (reply: AdaptiveHold | R, snapshot: AdaptiveSnapshot) => ({ reply, snapshot, request });
      const block = (snapshot: AdaptiveSnapshot, gap: string) => {
        const response = proposeAdaptivePlan(request, snapshot);
        // A request without answers asks whether a check-in can finish at all. Once there are answers, safety replies come first.
        if (!request.turns.length && response.status === 'clarify' && !response.evidenceIds.length && neverAnswered.has(gap))
          return evaluated(unavailable(gap), snapshot);
        if (response.status === 'clarify' && response.field === 'context')
          return evaluated(unavailable(gap, response.evidenceIds), snapshot);
        return evaluated(response.status === 'proposed' ? unavailable(gap) : response, snapshot);
      };
      // A reported emergency does not depend on availability of the evidence providers.
      const direct = resolveConversation(request, base);
      if (direct.status === 'interrupt' && direct.route === 'emergency') return evaluated(direct, base);
      const feedback = readFeedback(domain, writer, actor, analysis, port);
      const initial = { ...base, feedback: feedback ?? null };
      if ('schema' in plan || plan.archived || plan.revision !== request.expectedRevision || base.activeWorkout)
        return block(initial, 'plan_not_current_or_busy');
      const { createdAt, updatedAt, ...expected } = plan;
      if (!isDeepStrictEqual(domain.planRevision(actor.accountId, plan.id, plan.revision), expected))
        return block(initial, 'plan_revision_mismatch');
      const prepared = prepare(actor, initial, plan);
      if (feedback === undefined)
        return block({ ...prepared.snapshot, confirmation: null }, 'adaptive_feedback_unavailable');
      if ('gap' in prepared) return block(prepared.snapshot, prepared.gap);
      const { snapshot, pin } = prepared;
      if (!adultForCapture(writer, actor, pin))
        return block({ ...snapshot, confirmation: null }, 'adaptive_adult_eligibility_unavailable');
      const proposal = proposeAdaptivePlan(request, snapshot);
      if (proposal.status !== 'proposed') return evaluated(proposal, snapshot);
      // Bind the public decision to this exact confirmation, including its original session.
      const proposalId = key('form-adaptive-host-v1', { pin, proposalId: proposal.proposalId });
      return evaluated(finish(parsed.data, snapshot, proposal, proposalId, pin), snapshot);
    });
  }
  function decide<R>(actor: AccountContext, input: unknown,
    selected: (result: Selected, snapshot: AdaptiveSnapshot, pin: CapturePin) => R) {
    return run(actor, adaptiveDecisionRequestSchema, input, value => value.request,
      ({ request, decision }, snapshot, proposal, proposalId, pin) => {
        if (decision.proposalId !== proposalId) return unavailable('proposal_changed');
        const result = decideAdaptivePlan(request, { ...decision, proposalId: proposal.proposalId }, snapshot);
        if (result.status === 'selected') return selected({ ...result, proposalId }, snapshot, pin);
        return result.status === 'declined' ? { ...result, proposalId } : result;
      });
  }
  const host = Object.freeze({
    propose(actor: AccountContext, request: unknown): AdaptiveProposal {
      return run(actor, adaptiveRequestSchema, request, input => input,
        (_, _snapshot, proposal, proposalId) => ({ ...proposal, proposalId })).reply;
    },
    decide(actor: AccountContext, input: unknown): AdaptiveDecisionResult {
      return decide(actor, input, result => result).reply;
    },
  });
  return bindAdaptiveHost(host, {
    domain, writer,
    selectWithinWrite(actor, input) {
      writer.assertWithinWrite(actor);
      const { reply: selection, snapshot, request } = decide(actor, input,
        (result, snapshot, pin) => ({ ...result, snapshot, pin }));
      if (selection.status === 'interrupt' ||
          (selection.status === 'clarify' && isSafetyPause(selection, snapshot, request.turns))) return selection;
      if (selection.status !== 'selected') throw new DomainError(409, 'adaptive_selection_unavailable');
      return selection;
    },
    reviewWithinWrite(actor, before, current) {
      const { base, analysis } = initialWithinWrite(actor, before);
      const feedback = readFeedback(domain, writer, actor, analysis, port);
      if (base.activeWorkout) throw new DomainError(409, 'adaptive_context_changed');
      // A current-revision reviewer may reject the old baseline. Keep the same
      // feedback result across both lookups so a denial cannot be retried away.
      const initial = { ...base, feedback: feedback ?? null };
      let prepared = prepare(actor, initial, before);
      if ('gap' in prepared && (prepared.gap === 'adaptive_preflight_required' || prepared.gap === 'adaptive_evidence_mismatch'))
        prepared = prepare(actor, { ...initial, plan: current }, current);
      if (feedback === undefined && !('gap' in prepared))
        return { gap: 'adaptive_feedback_unavailable', snapshot: prepared.snapshot };
      return prepared;
    },
  });
}
