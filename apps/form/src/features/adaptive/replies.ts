import type {
  AdaptiveDecision, AdaptiveDecisionResult, AdaptiveOption, AdaptiveProposal, AdaptiveRequest,
} from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan, PlanItem } from '../../api/domain';
import { decodePlan } from '../../api/trainingCodec';
import { isInterruptRoute, safeCheckIn, type SafetyHold } from './safety';
import { latestFacts, validId } from './updates';

export type Offer = Extract<AdaptiveProposal, { status: 'proposed' }>;
export type Reply = AdaptiveProposal | AdaptiveDecisionResult;
export type Choice = { offer: Offer; decision: AdaptiveDecision };
export type Selection = { request: AdaptiveRequest; decision: Extract<AdaptiveDecision, { choice: 'select' }> };
type Undo = { changeId: string; planId: string; expectedRevision: number };
export type ChangeCommand =
  | [path: '/v1/adaptive/apply', method: 'POST', input: Selection, key: string]
  | [path: '/v1/adaptive/undo', method: 'POST', input: Undo, key: string];
export type ChangeReceipt = {
  status: 'applied' | 'undone'; planId: string; changeId: string; fromRevision: number; toRevision: number;
};

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('Invalid coach response');
}
/** A reply needs every field this app knows. A newer server may send others, and they are ignored. */
function row(value: unknown, keys: string[] = []): asserts value is Record<string, unknown> {
  requireValid(value && typeof value === 'object' && !Array.isArray(value) && keys.every(key => Object.hasOwn(value, key)));
}
const pick = (value: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.map(key => [key, value[key]]));
const text = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const strings = (value: unknown, min = 0): value is string[] =>
  Array.isArray(value) && value.length >= min && value.every(text);

export const validChangeId = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

export function sameMovement(a: PlanItem, b: PlanItem) {
  return a.id === b.id && a.exerciseId === b.exerciseId && a.setTarget === b.setTarget &&
    a.repMin === b.repMin && a.repMax === b.repMax && a.targetKg === b.targetKg;
}

export function readReceipt(value: unknown, command: ChangeCommand): ChangeReceipt {
  row(value, ['status', 'planId', 'changeId', 'fromRevision', 'toRevision']);
  const [path, , input, key] = command;
  const { planId, expectedRevision } = path === '/v1/adaptive/apply' ? input.request : input;
  const changeId = path === '/v1/adaptive/apply' ? key : input.changeId;
  const status = path === '/v1/adaptive/apply' ? 'applied' : 'undone';
  requireValid(validChangeId(changeId) && value.status === status && value.planId === planId && value.changeId === changeId &&
    value.fromRevision === expectedRevision && value.toRevision === expectedRevision + 1 &&
    Number.isSafeInteger(value.toRevision));
  return { status, planId, changeId, fromRevision: expectedRevision, toRevision: expectedRevision + 1 };
}

/** Keeps only the fields this app knows, so a choice can be compared with what the person saw. */
function option(value: unknown, plan: Plan, evidence: string[]): AdaptiveOption {
  const fields = ['id', 'plan', 'effort', 'comparison', 'evidenceIds', 'reasons'];
  row(value, fields);
  requireValid(validId(value.id) && (value.effort === 'lighter' || value.effort === 'steady' || value.effort === 'progress'));
  const ids = value.evidenceIds;
  requireValid(strings(ids, 1) && evidence.every(id => ids.includes(id)) && strings(value.reasons, 1));
  row(value.plan, ['name', 'minutes', 'items']);
  // Reuse the training codec for the three proposed fields. No saved plan is returned or written.
  const { name, minutes, items } = value.plan;
  const proposed = { name, minutes, items: decodePlan({ ...plan, ...{ name, minutes, items } }).items };
  const comparison = value.comparison, compared = ['minutes', 'minutesDelta', 'preservedPurposes', 'lostPurposes', 'addedPurposes',
    'missingPreferredPurposes', 'removedItemIds', 'changedItemIds', 'addedItemIds', 'preferences'];
  row(comparison, compared);
  requireValid(typeof value.plan.minutes === 'number' && comparison.minutes === value.plan.minutes &&
    comparison.minutesDelta === value.plan.minutes - plan.minutes);
  for (const key of ['preservedPurposes', 'lostPurposes', 'addedPurposes', 'missingPreferredPurposes',
    'removedItemIds', 'changedItemIds', 'addedItemIds']) requireValid(strings(comparison[key]));
  requireValid(Array.isArray(comparison.preferences));
  for (const preference of comparison.preferences) {
    row(preference, ['id', 'kind', 'satisfied']);
    requireValid(text(preference.id) && (preference.kind === 'favorite' || preference.kind === 'progression') &&
      typeof preference.satisfied === 'boolean');
  }
  return { ...pick(value, fields), plan: proposed, comparison: { ...pick(comparison, compared),
    preferences: comparison.preferences.map(preference => pick(preference, ['id', 'kind', 'satisfied'])) } } as unknown as AdaptiveOption;
}

function excluded(value: unknown): Set<string> {
  requireValid(Array.isArray(value) && value.length <= 32);
  const ids = new Set<string>();
  for (const item of value) {
    row(item, ['optionId', 'codes']);
    requireValid(validId(item.optionId) && strings(item.codes));
    ids.add(item.optionId);
  }
  return ids;
}

/** The reply holds everything the person saw, unchanged. */
function sameOption(seen: unknown, reply: unknown): boolean {
  if (seen === reply) return true;
  if (!seen || !reply || typeof seen !== 'object' || typeof reply !== 'object' || Array.isArray(seen) !== Array.isArray(reply)
    || Array.isArray(seen) && seen.length !== (reply as unknown[]).length) return false;
  return Object.keys(seen).every(key => Object.hasOwn(reply, key) &&
    sameOption((seen as Record<string, unknown>)[key], (reply as Record<string, unknown>)[key]));
}

function validateHold(value: Record<string, unknown>) {
  const base = ['status', 'applied', 'evidenceIds', 'message'];
  requireValid(value.applied === false && text(value.message) && strings(value.evidenceIds));
  if (value.status === 'interrupt') {
    row(value, [...base, 'route', 'references']);
    requireValid(isInterruptRoute(value.route) && strings(value.references) &&
      (value.question === undefined || (value.route === 'clinical_review' && text(value.question))));
  } else if (value.status === 'clarify') {
    row(value, [...base, 'question', 'field']);
    requireValid(text(value.question) && text(value.field) && ['context', 'correction', 'symptoms', 'minutes',
      'goal', 'equipment', 'avoidExercises', 'effort', 'lastEffort'].includes(value.field));
  } else {
    row(value, [...base, 'codes', 'excluded']);
    requireValid(strings(value.codes));
    excluded(value.excluded);
  }
}

export function readChangeHold(value: unknown): SafetyHold | null {
  row(value);
  if (value.status !== 'interrupt' && !(value.status === 'clarify' && value.field === 'symptoms')) return null;
  validateHold(value);
  return value as SafetyHold;
}

export function readReply(value: unknown, plan: Plan, request: AdaptiveRequest,
  account: { profile: { revision: number }; preferences: { revision: number } }, choice?: Choice): Reply {
  row(value);
  requireValid(value.applied === false);
  const status = value.status;
  if (status === 'interrupt' || status === 'clarify' || status === 'infeasible' || status === 'unavailable') {
    validateHold(value);
  } else if (choice) {
    const { offer, decision } = choice;
    requireValid(safeCheckIn(request) && value.proposalId === offer.proposalId && value.proposalId === decision.proposalId);
    if (decision.choice === 'decline') {
      row(value, ['status', 'applied', 'proposalId']);
      requireValid(status === 'declined');
    } else {
      row(value, ['status', 'applied', 'proposalId', 'planId', 'expectedRevision', 'option']);
      const selected = [offer.recommended, ...offer.alternatives].find(item => item.id === decision.optionId);
      requireValid(status === 'selected' && value.planId === plan.id && value.expectedRevision === plan.revision &&
        selected && sameOption(selected, value.option));
      return { ...value, option: selected } as Reply;
    }
  } else {
    row(value, ['status', 'applied', 'proposalId', 'planId', 'expectedRevision', 'requiresConfirmation',
      'evidenceIds', 'limitations', 'recommended', 'alternatives', 'excluded']);
    requireValid(status === 'proposed' && value.planId === plan.id && value.expectedRevision === plan.revision &&
      value.requiresConfirmation === true && text(value.proposalId) && value.proposalId.length <= 128 &&
      strings(value.limitations, 1) && Array.isArray(value.alternatives) && value.alternatives.length <= 2);
    const evidence = value.evidenceIds;
    const facts = latestFacts(request);
    requireValid(strings(evidence) && evidence.includes(`plan:${plan.id}@${plan.revision}`) &&
      evidence.includes(`profile:${account.profile.revision}`) && evidence.includes(`preferences:${account.preferences.revision}`) &&
      Array.from(facts.values()).every(fact => evidence.includes(fact.id)) && safeCheckIn(request));
    const seen = excluded(value.excluded);
    const [recommended, ...alternatives] = [value.recommended, ...value.alternatives].map(item => {
      const known = option(item, plan, evidence);
      requireValid(!seen.has(known.id));
      seen.add(known.id);
      return known;
    });
    return { ...value, recommended, alternatives } as Reply;
  }
  return value as Reply;
}
