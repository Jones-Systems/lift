import { savedPlan } from '../../schemas.js';
import { evaluateConstraints } from '../constraints/index.js';
import { normalizePlanningEquipment } from '../first-plan/equipment.js';
import { key, normalizeContext } from '../first-plan/normalization.js';
import { matchCatalog, matchesBaseline } from './catalog.js';
import { clarify, resolveConversation, unavailable } from './conversation.js';
import { adaptiveDecisionSchema, adaptiveRequestSchema, type AdaptiveDecision, type AdaptiveDecisionResult,
  type AdaptiveProposal, type AdaptiveRequest, type AdaptiveSnapshot, type Effort } from './contracts.js';

export * from './contracts.js';

function propose(request: AdaptiveRequest, snapshot: AdaptiveSnapshot): AdaptiveProposal {
  const { constraints, feedback } = snapshot;
  const conversation = resolveConversation(request, snapshot);
  if (conversation.status !== 'ready') return conversation;
  const { facts, evidenceIds, limitations } = conversation;
  const parsed = savedPlan.safeParse(snapshot.plan);
  if (!parsed.success || parsed.data.id !== request.planId || parsed.data.revision !== request.expectedRevision ||
    parsed.data.archived || snapshot.activeWorkout !== false) return unavailable('plan_not_current_or_busy', evidenceIds);
  const plan = parsed.data;
  if ('schema' in plan) return unavailable('source_plan_requires_native_review', evidenceIds);
  const normalized = normalizeContext(snapshot.context, snapshot.confirmation);
  if (normalized.status !== 'valid') {
    return clarify('context', evidenceIds, 'I need confirmation of the current profile and preferences.');
  }
  if (!snapshot.contextId.trim() || !constraints || constraints.binding.context !== normalized.contextKey) {
    return unavailable('confirmed_constraints_required', evidenceIds);
  }
  if (constraints.rules.length > 64 || constraints.facts.length > 128 || constraints.locks.length > 50 ||
      constraints.preferences.length > 128 || constraints.preflight.regions.length > 128 ||
      constraints.rules.some(rule => rule.factIds.length > 32 || rule.variantIds.length > 256) ||
      constraints.purposes.required.length > 64 || constraints.purposes.preferred.length > 64) {
    return unavailable('constraint_limit', evidenceIds);
  }
  // Verify preflight and the entire restriction inventory even if no catalog is configured.
  const check = evaluateConstraints({ ...constraints, baseline: null, candidates: [] });
  if (check.status === 'unavailable') {
    return { status: 'unavailable', applied: false, excluded: [], codes: check.reasons.map(reason => reason.code),
      evidenceIds: [...evidenceIds, constraints.preflight.source.id],
      message: 'A current assessment covering every restriction is required before comparing options.' };
  }
  if (!matchesBaseline(constraints.baseline, plan)) return unavailable('baseline_mismatch', evidenceIds);
  const { limits, purposes } = constraints;
  const { preferences } = normalized.context;
  const goal = facts.goal ?? (purposes.required.length === 1 ? purposes.required[0] : undefined);
  if (!goal) return clarify('goal', evidenceIds, 'Choose a goal for today so I can preserve it.');
  if (limits.maxMinutes === null) return clarify('minutes', evidenceIds, 'The accepted time limit needs review.');
  const requested = facts.minutes ?? preferences.sessionMinutes;
  const minutes = limits.maxMinutes === 'unrestricted' ? requested : Math.min(requested, limits.maxMinutes);
  if (minutes < requested) limitations.push(`The confirmed limit caps this session at ${minutes} minutes.`);
  if (limits.equipment === null) return clarify('equipment', evidenceIds, 'Available equipment needs confirmation.');
  // Onboarding aliases are for saved preferences. A session-specific list is exact.
  const available = facts.equipment ?? normalizePlanningEquipment(preferences.equipment);
  const equipment = available.filter(item => limits.equipment?.includes(item));
  if (equipment.length !== available.length) limitations.push('Only equipment covered by current constraints was considered.');
  const hard = facts.lastEffort === 'hard' || facts.lastEffort === 'too_hard';
  const sore = facts.symptoms === 'familiar_stable_soreness';
  const effort: Effort = facts.effort ?? (hard || sore ? 'lighter' : 'steady');
  if ((effort === 'progress' && (sore || facts.lastEffort !== 'easy')) ||
      (effort === 'steady' && facts.lastEffort === 'too_hard')) {
    return clarify(effort === 'progress' && !facts.lastEffort ? 'lastEffort' : 'effort', evidenceIds,
      'I need a consistent effort target before proposing that change.');
  }
  const effortReason = facts.effort
    ? { lighter: 'You asked for a lighter option.', steady: 'You asked to keep effort steady.',
        progress: 'You asked to progress and reported that the last session felt easy.' }[facts.effort]
    : hard ? 'The last session felt hard, so this option reduces the planned effort.'
      : sore ? 'This option keeps effort lower given the familiar soreness you reported.'
        : 'This keeps the planned effort steady.';
  const catalog = snapshot.catalog;
  if (!catalog || catalog.planId !== plan.id || catalog.planRevision !== plan.revision ||
    catalog.revision !== constraints.current.catalog) return unavailable('catalog_missing_or_stale', evidenceIds);
  evidenceIds.push(`plan:${plan.id}@${plan.revision}`, `profile:${normalized.context.profile.revision}`,
    `preferences:${preferences.revision}`, constraints.preflight.source.id, ...constraints.facts.map(fact => fact.id),
    ...constraints.rules.map(rule => rule.id), constraints.baseline.source.id);
  const result = matchCatalog(catalog, constraints,
    { goal, minutes, equipment, avoid: facts.avoidExercises ?? [], effort, effortReason, current: plan,
      allowLighter: !facts.effort && effort === 'steady' }, evidenceIds);
  if (result.status !== 'ranked') return result;
  const [recommended, ...alternatives] = result.options.slice(0, 3);
  if (!recommended) return unavailable('no_catalog_options', evidenceIds);
  limitations.push('Duration and effort are estimates. This comparison cannot provide medical clearance.');
  if (result.options.length > 3) limitations.push('Only the three highest ranked options are shown.');
  const proposalId = key('form-adaptive-v1', {
    request, contextId: snapshot.contextId, contextKey: normalized.contextKey, plan, constraints,
    options: catalog.options, observed: snapshot.feedbackTimes,
    ledgerRevision: feedback?.ledgerRevision, projectionRevision: feedback?.projectionRevision,
    recommended, alternatives, limitations, excluded: result.excluded,
  });
  return { status: 'proposed', proposalId, planId: plan.id, expectedRevision: plan.revision, recommended,
    alternatives, applied: false, requiresConfirmation: true, evidenceIds, limitations, excluded: result.excluded };
}

/**
 * The host supplies the complete episode and account-scoped snapshot. Bind user turns to
 * explicit user input, keep model output marked as suggestions and never accept a client snapshot.
 */
export function proposeAdaptivePlan(request: AdaptiveRequest, snapshot: AdaptiveSnapshot): AdaptiveProposal {
  const parsed = adaptiveRequestSchema.safeParse(request);
  if (!parsed.success) return unavailable('invalid_request');
  try {
    return propose(parsed.data, snapshot);
  } catch {
    return unavailable('invalid_snapshot');
  }
}

/** Recompute from fresh host evidence. Selection records intent only and grants no write capability. */
export function decideAdaptivePlan(request: AdaptiveRequest, decision: AdaptiveDecision,
  snapshot: AdaptiveSnapshot): AdaptiveDecisionResult {
  const current = proposeAdaptivePlan(request, snapshot);
  if (current.status !== 'proposed') return current;
  const parsed = adaptiveDecisionSchema.safeParse(decision);
  if (!parsed.success) return unavailable('invalid_decision');
  const choice = parsed.data;
  if (choice.proposalId !== current.proposalId) return unavailable('proposal_changed');
  if (choice.choice === 'decline') return { status: 'declined', applied: false, proposalId: choice.proposalId };
  const option = [current.recommended, ...current.alternatives].find(item => item.id === choice.optionId);
  if (!option) return unavailable('option_not_offered');
  return { status: 'selected', applied: false, proposalId: choice.proposalId, planId: current.planId,
    expectedRevision: current.expectedRevision, option };
}
