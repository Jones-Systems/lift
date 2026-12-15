import { isDeepStrictEqual } from 'node:util';
import { catalogSeed } from '../../catalog.js';
import type { Domain } from '../../domain.js';
import { DomainError } from '../../errors.js';
import { adultEligibility, assertActive } from '../../lifecycle/guards.js';
import { normalizeFirstPlanInput, normalizePlanningEquipment, type CatalogDecision, type ConstraintDecision,
  type ConstraintRuleTrace, type EvaluationInput, type PlanCandidate, type PlanningContext,
  type SourceReference } from '../../planning/first-plan/index.js';
import { freeze, key } from '../../planning/first-plan/normalization.js';
import { strictJson } from '../../runtime-modules/configuration.js';
import { confirmedCaptureKind } from './confirmed-capture.js';
import type { FirstPlanPreparationPort, PreparedFirstPlan } from './contracts.js';

const template: SourceReference = freeze({
  id: 'form-generic-starter', revision: '1', locator: 'services/api/src/integration/first-plan/starter.ts',
  currentness: 'current', qualification: 'Editable general fitness defaults only. No individual load assessment or clinical screening.',
});
const limits: SourceReference = freeze({ ...template, id: 'form-starter-limits', revision: '2',
  qualification: 'Self-reported adult eligibility, starter answer scope, equipment and time budget only.' });
const seed = freeze(structuredClone(catalogSeed));
const catalogSource: SourceReference = freeze({
  id: 'form-catalog-seed', revision: key('seed', seed), locator: 'services/api/src/catalog.ts#catalogSeed',
  currentness: 'current', qualification: 'Built-in exercise identities only.',
});
const movements = {
  dumbbells: ['goblet-squat', 'floor-press', 'supported-row', 'dumbbell-hinge'],
  bodyweight: ['calf-raise'],
} as const;
const generalGoals = new Set(['stronger', 'build-muscle', 'keep-up-family', 'independent']);
const equipmentKeys = new Set(['dumbbells', 'bodyweight', 'barbell', 'bands', 'machines']);

// V3 serializes Continue with no work-around separately from Skip (an empty string).
function noWorkAround(history: string): boolean {
  try {
    return isDeepStrictEqual(strictJson(history), { format: 'form.injury.v1', areas: [], worsening: null, note: '' });
  } catch { return false; }
}

function starterCandidate({ profile, preferences }: PlanningContext, equipment: keyof typeof movements): PlanCandidate {
  const available = movements[equipment];
  // Reserve five minutes for setup and five per set, including transitions. These are template budgets.
  const slots = Math.floor((preferences.sessionMinutes - 5) / 5);
  const minimum = Math.min(3, available.length);
  const setTarget = profile.trainingBackground === 'regular' && slots >= minimum * 2 ? 2 : 1;
  const selected = available.slice(0, Math.max(minimum, Math.floor(slots / setTarget)));
  return {
    id: `starter-${equipment}-${selected.length}x${setTarget}`, qualification: 'qualified', source: template,
    plan: {
      name: equipment === 'bodyweight' ? 'Standing calf raise practice' : 'Dumbbell starter',
      minutes: 5 + 5 * selected.length * setTarget,
      // Repetition range only: Physical Activity Guidelines for Americans, 2nd edition, p. 61.
      // Legacy zero denotes body weight. The 1 kg dumbbell target is an editable template default.
      items: selected.map(exerciseId => ({ id: `starter-${exerciseId}`, exerciseId, setTarget,
        repMin: 8, repMax: 12, targetKg: equipment === 'bodyweight' ? 0 : 1 })),
    },
  };
}

function catalogGap(domain: Domain | undefined, exerciseId: string): string | null {
  const expected = seed.find(row => row.id === exerciseId);
  if (!expected || expected.retired || !expected.provenance.sourceItemId ||
      !/^[a-f0-9]{40}$/.test(expected.provenance.revision) ||
      !isDeepStrictEqual(catalogSeed.filter(row => row.id === exerciseId), [expected])) return 'starter_catalog_unavailable';
  if (domain) {
    const row = domain.db.prepare('SELECT data,retired FROM exercises WHERE id=?').get(exerciseId) as
      { data: string; retired: number } | undefined;
    if (!row || row.retired !== 0) return 'starter_exercise_unavailable';
    try {
      if (!isDeepStrictEqual(strictJson(row.data), expected)) return 'starter_catalog_mismatch';
    } catch { return 'starter_catalog_invalid'; }
  }
  return null;
}

function qualifyCatalog(input: EvaluationInput, gaps: (string | null)[]): CatalogDecision {
  const { contextKey, candidateKey, candidate } = input;
  const reasons = gaps.flatMap((code, i) => code ? [{ code, itemId: candidate.plan.items[i]!.id }] : []);
  if (reasons.length) return { contextKey, candidateKey, status: 'unknown', reasons };
  return { contextKey, candidateKey, status: 'qualified', source: catalogSource,
    items: candidate.plan.items.map((item, i) => {
      const { provenance } = seed.find(row => row.id === item.exerciseId)!;
      return { itemId: item.id, exerciseId: item.exerciseId, retired: false,
        prescriptionKey: input.prescriptions[i]!.prescriptionKey,
        variantId: `${provenance.variant}:${provenance.sourceItemId}`,
        source: { id: `form-seed:${item.exerciseId}`, revision: provenance.revision,
          locator: `${provenance.source}#${provenance.sourceItemId}`, currentness: 'current',
          qualification: provenance.qualification } };
    }) };
}

/** A detached seed can establish exercise identities. Eligibility requires the current account on the server. */
export function createStarterPreparation(domain?: Domain): FirstPlanPreparationPort {
  return async (actor, context): Promise<PreparedFirstPlan> => {
    if (domain) assertActive(domain.db, actor);
    const equipment = context.preferences.equipment.includes('bodyweight') ? 'bodyweight' : 'dumbbells';
    const normalized = normalizeFirstPlanInput({ context, confirmation: { accountId: actor.accountId,
      profileRevision: context.profile.revision, preferencesRevision: context.preferences.revision },
      candidate: starterCandidate(context, equipment) });
    if (normalized.status !== 'valid') throw new DomainError(422, 'invalid_starter_context');
    const expected = normalized.input;
    const { profile, preferences } = expected.context;
    const { candidate, contextKey, candidateKey } = expected;
    const sources = () => ({
      catalog: candidate.plan.items.map(item => catalogGap(domain, item.exerciseId)),
      account: domain && {
        eligibility: adultEligibility(domain.db, actor),
        completed: domain.onboarding(actor.accountId).status === 'completed',
        hasCapture: !!domain.db.prepare('SELECT 1 FROM documents WHERE account_id=? AND kind=?').get(actor.accountId, confirmedCaptureKind),
      },
    });
    const captured = sources();
    const catalog = freeze(qualifyCatalog(expected, captured.catalog));
    return {
      candidates: freeze([candidate]),
      assertCurrent() {
        if (!isDeepStrictEqual(captured, sources())) throw new DomainError(409, 'first_plan_sources_changed');
      },
      ports: {
        qualifyCatalog(input) {
          if (!isDeepStrictEqual(input, expected)) return { contextKey: input.contextKey, candidateKey: input.candidateKey,
            status: 'unknown', reasons: [{ code: 'starter_binding_mismatch' }] };
          return catalog;
        },
        evaluateConstraints(input, proof): ConstraintDecision {
          const rules: ConstraintRuleTrace[] = [];
          const check = (ruleId: string, gap: string, satisfied: boolean, failure: 'unknown' | 'violated' = 'unknown') => {
            rules.push({ ruleId, source: limits, outcome: satisfied ? 'satisfied' : failure,
              reasons: satisfied ? [] : [{ code: gap }] });
          };
          check('binding', 'starter_binding_mismatch', isDeepStrictEqual(input, expected) && isDeepStrictEqual(proof, catalog));
          const eligibility = captured.account?.eligibility;
          check('adult', 'starter_adult_eligibility_unavailable', eligibility?.policy === 'self_reported_adult_v1' &&
            eligibility.status === 'eligible' && eligibility.profileRevision === profile.revision);
          if (captured.account) {
            check('onboarding', 'starter_onboarding_incomplete', captured.account.completed);
            check('capture', 'starter_source_review_required', !captured.account.hasCapture);
          }
          check('answers', 'starter_answers_incomplete', profile.revision > 0 && preferences.revision > 0 &&
            profile.trainingBackground !== null && profile.goals.length > 0 && profile.goals.length <= 3 &&
            new Set(profile.goals).size === profile.goals.length);
          check('goals', 'starter_goal_unsupported', profile.goals.every(goal => generalGoals.has(goal)));
          check('context', 'starter_context_requires_review', !profile.trainingContext && noWorkAround(profile.injuryHistory));
          const keys = preferences.equipment;
          const known = keys.length > 0 && keys.every(id => equipmentKeys.has(id)) &&
            new Set(keys).size === keys.length && (equipment !== 'bodyweight' || keys.length === 1);
          check('inventory', 'equipment_unknown', known);
          if (known) check('equipment', 'equipment_missing', normalizePlanningEquipment(keys).includes(equipment), 'violated');
          check('duration', 'time_exceeded', candidate.plan.minutes <= preferences.sessionMinutes, 'violated');
          const status = rules.some(rule => rule.outcome === 'unknown') ? 'unknown'
            : rules.some(rule => rule.outcome === 'violated') ? 'excluded' : 'eligible';
          return { contextKey, candidateKey, status, source: limits, rules, reasons: rules.flatMap(rule => rule.reasons) };
        },
      },
    };
  };
}
