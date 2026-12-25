import type {
  AdaptiveDecision, AdaptiveDecisionResult, AdaptiveOption, AdaptiveProposal, AdaptiveRequest,
} from '../../../../../services/api/src/planning/adaptive/contracts';
import type { Plan, PlanItem } from '../../api/domain';
import { replyFields, type ReplyFields } from '../../api/replyFields';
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
function row(value: unknown, keys?: string[]): asserts value is Record<string, unknown> {
  requireValid(value && typeof value === 'object' && !Array.isArray(value));
  if (keys) requireValid(Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)));
}
// The coach's replies differ by their fields, so one that carries a field of another is refused, not trimmed.
const hold = ['status', 'applied', 'evidenceIds', 'message'];
const receipt = ['status', 'planId', 'changeId', 'fromRevision', 'toRevision'];
const proposal = ['status', 'applied', 'proposalId', 'planId', 'expectedRevision', 'requiresConfirmation',
  'evidenceIds', 'limitations', 'recommended', 'alternatives', 'excluded'];
const others = [...hold, 'route', 'references', 'question', 'field', 'codes', ...receipt, ...proposal, 'option'];
/** The reply without any field this app doesn't know. Options and exclusions inside it stay exact. */
function reply(value: unknown, needed: string[], asked: ReplyFields = {}, optional: string[] = []): ReplyFields {
  const fields = replyFields(value, needed, { optional, others, asked });
  requireValid(fields);
  return fields;
}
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
  const [path, , input, key] = command;
  const { planId, expectedRevision } = path === '/v1/adaptive/apply' ? input.request : input;
  const changeId = path === '/v1/adaptive/apply' ? key : input.changeId;
  const status = path === '/v1/adaptive/apply' ? 'applied' : 'undone';
  const exact: ChangeReceipt = { status, planId, changeId, fromRevision: expectedRevision, toRevision: expectedRevision + 1 };
  requireValid(validChangeId(changeId) && Number.isSafeInteger(exact.toRevision));
  reply(value, receipt, { ...exact, key, idempotencyKey: key });
  return exact;
}

function option(value: unknown, plan: Plan, evidence: string[]): asserts value is AdaptiveOption {
  row(value, ['id', 'plan', 'effort', 'comparison', 'evidenceIds', 'reasons']);
  requireValid(validId(value.id) && (value.effort === 'lighter' || value.effort === 'steady' || value.effort === 'progress'));
  const ids = value.evidenceIds;
  requireValid(strings(ids, 1) && evidence.every(id => ids.includes(id)) && strings(value.reasons, 1));
  row(value.plan, ['name', 'minutes', 'items']);
  // Reuse the training codec for the three proposed fields. No saved plan is returned or written.
  decodePlan({ ...plan, ...value.plan });
  const comparison = value.comparison;
  row(comparison, ['minutes', 'minutesDelta', 'preservedPurposes', 'lostPurposes', 'addedPurposes',
    'missingPreferredPurposes', 'removedItemIds', 'changedItemIds', 'addedItemIds', 'preferences']);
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

function sameOption(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object' || Array.isArray(left) !== Array.isArray(right))
    return false;
  const fields = Object.keys(left);
  return fields.length === Object.keys(right).length && fields.every(key => Object.hasOwn(right, key) &&
    sameOption((left as Record<string, unknown>)[key], (right as Record<string, unknown>)[key]));
}

function readHold(value: unknown, status: unknown, asked?: ReplyFields): ReplyFields {
  const held = status === 'interrupt' ? reply(value, [...hold, 'route', 'references'], asked, ['question'])
    : reply(value, status === 'clarify' ? [...hold, 'question', 'field'] : [...hold, 'codes', 'excluded'], asked);
  requireValid(held.applied === false && text(held.message) && strings(held.evidenceIds));
  if (status === 'interrupt') {
    requireValid(isInterruptRoute(held.route) && strings(held.references) &&
      (held.question === undefined || (held.route === 'clinical_review' && text(held.question))));
  } else if (status === 'clarify') {
    requireValid(text(held.question) && text(held.field) && ['context', 'correction', 'symptoms', 'minutes',
      'goal', 'equipment', 'avoidExercises', 'effort', 'lastEffort'].includes(held.field));
  } else {
    requireValid(strings(held.codes));
    excluded(held.excluded);
  }
  return held;
}

export function readChangeHold(value: unknown): SafetyHold | null {
  row(value);
  if (value.status !== 'interrupt' && !(value.status === 'clarify' && value.field === 'symptoms')) return null;
  return readHold(value, value.status) as SafetyHold;
}

export function readReply(value: unknown, plan: Plan, request: AdaptiveRequest,
  account: { profile: { revision: number }; preferences: { revision: number } }, choice?: Choice): Reply {
  row(value);
  const status = value.status;
  const asked = { applied: false, planId: plan.id, expectedRevision: plan.revision, ...(choice && { proposalId: choice.offer.proposalId }) };
  if (status === 'interrupt' || status === 'clarify' || status === 'infeasible' || status === 'unavailable')
    return readHold(value, status, asked) as Reply;
  if (choice) {
    const { offer, decision } = choice;
    requireValid(safeCheckIn(request) && offer.proposalId === decision.proposalId);
    if (decision.choice === 'decline') {
      requireValid(status === 'declined');
      return reply(value, ['status', 'applied', 'proposalId'], asked) as Reply;
    }
    const selection = reply(value, ['status', 'applied', 'proposalId', 'planId', 'expectedRevision', 'option'], asked);
    const selected = [offer.recommended, ...offer.alternatives].find(item => item.id === decision.optionId);
    requireValid(status === 'selected' && selected && sameOption(selected, selection.option));
    return selection as Reply;
  }
  const offered = reply(value, proposal, asked);
  requireValid(status === 'proposed' && offered.requiresConfirmation === true &&
    text(offered.proposalId) && offered.proposalId.length <= 128 &&
    strings(offered.limitations, 1) && Array.isArray(offered.alternatives) && offered.alternatives.length <= 2);
  const evidence = offered.evidenceIds;
  const facts = latestFacts(request);
  requireValid(strings(evidence) && evidence.includes(`plan:${plan.id}@${plan.revision}`) &&
    evidence.includes(`profile:${account.profile.revision}`) && evidence.includes(`preferences:${account.preferences.revision}`) &&
    Array.from(facts.values()).every(fact => evidence.includes(fact.id)) && safeCheckIn(request));
  const seen = excluded(offered.excluded);
  for (const item of [offered.recommended, ...offered.alternatives]) {
    option(item, plan, evidence);
    requireValid(!seen.has(item.id));
    seen.add(item.id);
  }
  return offered as Reply;
}
