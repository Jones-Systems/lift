import { planFields, resourceId, type PlanFields } from '../../schemas.js';
import { evaluateConstraints, isGroupedEquipmentRequirements, type CandidateItem, type CandidatePlan,
  type Comparison, type EvaluationRequest, type SourceRef } from '../constraints/index.js';
import { prescriptionKey } from '../first-plan/normalization.js';
import type { AdaptiveCandidate, AdaptiveHold, AdaptiveOption, AdaptiveSnapshot, Effort, Exclusion } from './contracts.js';
import { unavailable } from './conversation.js';
import { loadChangeCode } from './load-change.js';

type Catalog = NonNullable<AdaptiveSnapshot['catalog']>;
type Fit = {
  goal: string;
  minutes: number;
  equipment: string[];
  avoid: string[];
  effort: Effort;
  allowLighter: boolean;
  effortReason: string;
  /** The plan to compare weight, sets and reps with. Null only when restoring the person's own earlier plan. */
  current: PlanFields | null;
};
type Ranked = { status: 'ranked'; options: AdaptiveOption[]; excluded: Exclusion[] };

function qualified(source: SourceRef): boolean {
  return source.currentness === 'current' && source.qualification === 'qualified' &&
    [source.id, source.revision, source.locator].every(value => value.trim().length > 0);
}

export function matchesBaseline(baseline: CandidatePlan | null, plan: PlanFields): baseline is CandidatePlan {
  return baseline !== null && qualified(baseline.source) && baseline.minutes === plan.minutes &&
    baseline.items.length === plan.items.length && plan.items.every((item, index) => {
      const original = baseline.items[index];
      return original?.id === item.id && original.exerciseId === item.exerciseId &&
        original.prescriptionKey === prescriptionKey(item);
    });
}

function bind(option: AdaptiveCandidate, baseline: CandidatePlan, active: Set<string>):
  { plan: PlanFields; candidate: CandidatePlan } | { code: string } {
  const parsed = planFields.safeParse(option.plan);
  if (!parsed.success || !qualified(option.source)) return { code: 'unqualified_plan' };
  const plan = parsed.data;
  const proofs = new Map(option.items.map(item => [item.itemId, item]));
  if (proofs.size !== plan.items.length || proofs.size !== option.items.length) return { code: 'incomplete_catalog' };
  const items: CandidateItem[] = [];
  for (const item of plan.items) {
    const proof = proofs.get(item.id);
    if (!proof || !active.has(item.exerciseId) || proof.retired !== false || proof.exerciseId !== item.exerciseId ||
        proof.source.currentness !== 'current' || proof.source.qualification !== 'qualified' ||
        !proof.source.id.trim() || !proof.source.revision.trim() || !proof.source.locator.trim() ||
        proof.prescriptionKey !== prescriptionKey(item)) return { code: 'catalog_item_mismatch' };
    const original = baseline.items.find(previous => previous.id === item.id);
    if (original && original.exerciseId !== item.exerciseId) return { code: 'item_identity_conflict' };
    // A legacy plan cannot prove the native tuple required by grouped equipment.
    if (isGroupedEquipmentRequirements(proof.equipment)) return { code: 'native_equipment_unbound' };
    items.push({ id: item.id, exerciseId: item.exerciseId, variantId: proof.variantId,
      prescriptionKey: proof.prescriptionKey, equipment: proof.equipment, contexts: proof.contexts,
      purposes: proof.purposes, demands: proof.demands });
  }
  return { plan, candidate: { id: option.id, minutes: plan.minutes, source: option.source, items } };
}

function explain(fit: Fit, candidate: CandidatePlan, comparison: Comparison, effort: Effort): string[] {
  const equipment = [...new Set(candidate.items.flatMap(item =>
    item.equipment === null || isGroupedEquipmentRequirements(item.equipment) ? [] : item.equipment))];
  const reasons = [
    `Keeps the ${fit.goal} goal within your ${fit.minutes}-minute limit (${candidate.minutes} minutes planned).`,
    equipment.length ? `Uses your available ${equipment.join(', ')}.` : 'Requires no equipment.',
    effort === fit.effort ? fit.effortReason : 'This option reduces planned effort and fits the session limits.',
  ];
  const missed = [...new Set([...comparison.lostPurposes, ...comparison.missingPreferredPurposes])];
  if (missed.length) reasons.push(`Leaves out ${missed.join(', ')}.`);
  return reasons;
}

// Within the effort target favor retained goals, preferences and fewer edits. Catalog order breaks ties.
function rank(target: Effort, a: AdaptiveOption, b: AdaptiveOption): number {
  const changes = (value: Comparison) =>
    value.changedItemIds.length + value.removedItemIds.length + value.addedItemIds.length;
  const missed = (value: Comparison) => value.preferences.filter(preference => !preference.satisfied).length;
  return Number(a.effort !== target) - Number(b.effort !== target) ||
    a.comparison.lostPurposes.length - b.comparison.lostPurposes.length ||
    a.comparison.missingPreferredPurposes.length - b.comparison.missingPreferredPurposes.length ||
    missed(a.comparison) - missed(b.comparison) || changes(a.comparison) - changes(b.comparison) ||
    a.plan.minutes - b.plan.minutes;
}

export function matchCatalog(catalog: Catalog, constraints: Omit<EvaluationRequest, 'candidates'>,
  fit: Fit, evidenceIds: string[]): Ranked | AdaptiveHold {
  const { baseline } = constraints;
  if (!baseline || catalog.options.length > 32 || catalog.exercises.length > 4096 ||
    new Set(catalog.exercises.map(row => row.id)).size !== catalog.exercises.length ||
    new Set(catalog.options.map(option => option.id)).size !== catalog.options.length ||
    !catalog.options.every(option => resourceId.safeParse(option.id).success && option.items.length <= 50 &&
      option.plan.items.length <= 50 && option.items.every(item => item.demands.length <= 64 &&
        item.purposes.length <= 32 && (item.contexts === 'any' || (item.contexts?.length ?? 0) <= 32)))) {
    return unavailable('catalog_invalid', evidenceIds);
  }
  if (!catalog.options.length) return unavailable('no_catalog_options', evidenceIds);
  const active = new Set(catalog.exercises.filter(row => row.retired === false).map(row => row.id));
  const excluded: Exclusion[] = [];
  const eligible: AdaptiveOption[] = [];
  let unknown = false;
  const targets = [...new Set([...constraints.purposes.required, fit.goal])];
  for (const option of catalog.options) {
    const bound = bind(option, baseline, active);
    if ('code' in bound) {
      unknown = true;
      excluded.push({ optionId: option.id, codes: [bound.code] });
      continue;
    }
    const { candidate, plan } = bound;
    const result = evaluateConstraints({
      ...constraints, candidates: [candidate],
      limits: { ...constraints.limits, maxMinutes: fit.minutes, equipment: fit.equipment },
      purposes: { ...constraints.purposes, required: targets },
    });
    const evaluation = result.candidates[0]!;
    const codes = evaluation.reasons.map(reason => reason.code);
    if (candidate.items.some(item => fit.avoid.includes(item.exerciseId))) codes.push('avoided_exercise');
    if (option.effort !== fit.effort && !(fit.allowLighter && option.effort === 'lighter')) codes.push('effort_mismatch');
    const change = fit.current && loadChangeCode(fit.current, plan, option.effort);
    if (change) codes.push(change);
    if (evaluation.status !== 'eligible' || !evaluation.comparison || codes.length) {
      if (evaluation.status === 'unknown') unknown = true;
      excluded.push({ optionId: option.id, codes: [...new Set(codes)] });
      continue;
    }
    const comparison = evaluation.comparison;
    const sources = [candidate.source.id, ...option.items.map(item => item.source.id),
      ...evaluation.rules.flatMap(rule => [rule.source.id, ...rule.demandSources.map(source => source.id)])];
    eligible.push({ id: option.id, plan, effort: option.effort, comparison,
      evidenceIds: [...new Set([...evidenceIds, ...sources])], reasons: explain(fit, candidate, comparison, option.effort) });
  }
  if (!eligible.length) {
    return { status: unknown ? 'unavailable' : 'infeasible', applied: false, evidenceIds, excluded,
      codes: [...new Set(excluded.flatMap(row => row.codes))],
      message: 'No verified option fits all current limits. Keep the restrictions in place and review the goal, time or equipment.' };
  }
  return { status: 'ranked', options: eligible.sort((a, b) => rank(fit.effort, a, b)), excluded };
}
