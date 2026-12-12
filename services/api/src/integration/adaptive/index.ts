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
import { bindAdaptiveHost } from './changes.js';

export type { AdaptiveEvidence, AdaptivePort, AdaptivePreflight } from './evidence.js';
export { adaptiveApplyRequestSchema, adaptiveUndoRequestSchema, createAdaptiveChanges } from './changes.js';
export { adaptiveRequestSchema };
export const adaptiveDecisionRequestSchema = z.object({ request: adaptiveRequestSchema, decision: adaptiveDecisionSchema }).strict();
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
  let feedback: AdaptiveSnapshot['feedback'] | undefined;
  try {
    db.transaction(() => {
      const { result, analysis: basis } = training.read(actor);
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
  return feedback;
}

function blocked(request: AdaptiveRequest, snapshot: AdaptiveSnapshot, gap: string): AdaptiveHold {
  const response = proposeAdaptivePlan(request, snapshot);
  if (response.status === 'clarify' && response.field === 'context') return unavailable(gap, response.evidenceIds);
  return response.status === 'proposed' ? unavailable(gap) : response;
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
      proposalId: string, pin: CapturePin) => R): AdaptiveHold | R {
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
      // A reported emergency does not depend on availability of the evidence providers.
      const direct = resolveConversation(request, base);
      if (direct.status === 'interrupt' && direct.route === 'emergency') return direct;
      const feedback = readFeedback(domain, writer, actor, analysis, port);
      const initial = { ...base, feedback: feedback ?? null };
      if ('schema' in plan || plan.archived || plan.revision !== request.expectedRevision || base.activeWorkout)
        return blocked(request, initial, 'plan_not_current_or_busy');
      const { createdAt, updatedAt, ...expected } = plan;
      if (!isDeepStrictEqual(domain.planRevision(actor.accountId, plan.id, plan.revision), expected))
        return blocked(request, initial, 'plan_revision_mismatch');
      const prepared = prepare(actor, initial, plan);
      if (feedback === undefined)
        return blocked(request, { ...prepared.snapshot, confirmation: null }, 'adaptive_feedback_unavailable');
      if ('gap' in prepared) return blocked(request, prepared.snapshot, prepared.gap);
      const { snapshot, pin } = prepared;
      if (!adultForCapture(writer, actor, pin))
        return blocked(request, { ...snapshot, confirmation: null }, 'adaptive_adult_eligibility_unavailable');
      const proposal = proposeAdaptivePlan(request, snapshot);
      if (proposal.status !== 'proposed') return proposal;
      // Bind the public decision to this exact confirmation, including its original session.
      const proposalId = key('form-adaptive-host-v1', { pin, proposalId: proposal.proposalId });
      return finish(parsed.data, snapshot, proposal, proposalId, pin);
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
        (_, _snapshot, proposal, proposalId) => ({ ...proposal, proposalId }));
    },
    decide(actor: AccountContext, input: unknown): AdaptiveDecisionResult {
      return decide(actor, input, result => result);
    },
  });
  return bindAdaptiveHost(host, {
    domain, writer,
    selectWithinWrite(actor, input) {
      writer.assertWithinWrite(actor);
      const selection = decide(actor, input, (result, snapshot, pin) => ({ ...result, snapshot, pin }));
      if (selection.status === 'interrupt') return selection;
      if (selection.status !== 'selected') throw new DomainError(409, 'adaptive_selection_unavailable');
      return selection;
    },
    reviewWithinWrite(actor, plan) {
      const { base, analysis } = initialWithinWrite(actor, plan);
      const feedback = readFeedback(domain, writer, actor, analysis, port);
      if (base.activeWorkout) throw new DomainError(409, 'adaptive_context_changed');
      const prepared = prepare(actor, { ...base, feedback: feedback ?? null }, plan);
      if (feedback === undefined && !('gap' in prepared))
        return { gap: 'adaptive_feedback_unavailable', snapshot: prepared.snapshot };
      return prepared;
    },
  });
}
