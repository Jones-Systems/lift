import { isDeepStrictEqual } from 'node:util';
import { exerciseSeed } from '../../catalog.js';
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
const seed = freeze(structuredClone(exerciseSeed));
const catalogSource: SourceReference = freeze({
  id: 'form-catalog-seed', revision: key('seed', seed), locator: 'services/api/src/catalog.ts#exerciseSeed',
  currentness: 'current', qualification: 'Built-in exercise identities only.',
});
type StarterEquipment = 'dumbbells' | 'machines' | 'barbell' | 'bands' | 'bodyweight';
// One movement per pattern, best choice first, from whatever the person ticked.
// Nobody is asked about a rack or bench, so no barbell movement here needs either.
const patterns: readonly (readonly (readonly [StarterEquipment, string])[])[] = [
  [['machines', 'starter-leg-press'], ['dumbbells', 'goblet-squat'], ['bands', 'starter-band-squat'], ['bodyweight', 'starter-squat']],
  [['machines', 'starter-chest-press'], ['dumbbells', 'floor-press'], ['bands', 'starter-band-press'], ['bodyweight', 'starter-push-up']],
  [['machines', 'starter-machine-row'], ['dumbbells', 'supported-row'], ['barbell', 'starter-barbell-row'], ['bands', 'starter-band-row'],
    ['bodyweight', 'starter-glute-bridge']],
  [['dumbbells', 'dumbbell-hinge'], ['machines', 'starter-leg-curl'], ['barbell', 'starter-barbell-hinge'], ['bands', 'starter-band-hinge'],
    ['bodyweight', 'starter-bird-dog']],
];
const starterNames: Record<StarterEquipment, string> = {
  dumbbells: 'Dumbbell starter', machines: 'Machine starter', barbell: 'Barbell starter', bands: 'Band starter',
  bodyweight: 'Bodyweight starter',
};
const setupMinutes = 5, setMinutes = 3;
const generalGoals = new Set(['stronger', 'build-muscle', 'keep-up-family', 'independent']);
const equipmentKeys = new Set(['dumbbells', 'bodyweight', 'barbell', 'bands', 'machines']);

// V3 serializes Continue with no work-around separately from Skip (an empty string).
function noWorkAround(history: string): boolean {
  try {
    return isDeepStrictEqual(strictJson(history), { format: 'form.injury.v1', areas: [], worsening: null, note: '' });
  } catch { return false; }
}

function starterCandidate({ profile, preferences }: PlanningContext, equipment: StarterEquipment): PlanCandidate {
  const slots = Math.floor((preferences.sessionMinutes - setupMinutes) / setMinutes);
  // People who are not training regularly and want everyday function start gently: one set each, plus balance practice.
  const everyday = profile.goals.some(goal => goal === 'independent' || goal === 'keep-up-family');
  const gentle = everyday && profile.trainingBackground !== 'regular' && !profile.goals.includes('build-muscle');
  const most = gentle ? 1 : profile.trainingBackground === 'regular' ? 3 : 2;
  // A trained lifter can load a barbell hinge further than the alternatives.
  const barbellHinge = profile.trainingBackground === 'regular' && preferences.equipment.includes('barbell');
  const main = patterns.map(options => options.find(([id, exercise]) => exercise === 'starter-barbell-hinge' ? preferences.equipment.includes(id)
    : id === 'bodyweight' || (preferences.equipment.includes(id) && !(barbellHinge && options === patterns[3])))!);
  const loaded = main.filter(([id]) => id !== 'bodyweight');
  // Start with a weighted leg movement. Swapping, not sorting, also keeps the hinge and the bent-over row apart.
  if (main[0]![0] === 'bodyweight' && main[3]![0] !== 'bodyweight') [main[0], main[3]] = [main[3]!, main[0]!];
  const ordered: string[] = main.map(([, exercise]) => exercise);
  if (equipment === 'bodyweight') ordered.push('calf-raise');
  if (gentle && slots > 5) ordered.push('starter-march');
  // Five minutes for setup, then three per set with its rest and the change to the next movement.
  const selected = ordered.slice(0, Math.max(3, slots));
  const total = Math.max(selected.length, Math.min(slots, selected.length * most));
  // Earlier movements take the spare sets.
  const sets = selected.map((_, i) => Math.floor(total / selected.length) + (i < total % selected.length ? 1 : 0));
  return {
    id: `starter-${equipment}-${sets.join('-')}`, qualification: 'qualified', source: template,
    plan: {
      name: new Set(loaded.map(([id]) => id)).size > 1 ? 'Mixed equipment starter' : starterNames[equipment],
      minutes: setupMinutes + setMinutes * total,
      // Repetition range only: Physical Activity Guidelines for Americans, 2nd edition, p. 61.
      // Zero means no weight was chosen: the app shows body weight, or asks the person to find a weight.
      items: selected.map((exerciseId, i) => ({ id: `starter-${exerciseId}`, exerciseId, setTarget: sets[i]!,
        repMin: 8, repMax: 12, targetKg: 0 })),
    },
  };
}

function catalogGap(domain: Domain | undefined, exerciseId: string): string | null {
  const expected = seed.find(row => row.id === exerciseId);
  if (!expected || expected.retired || !expected.provenance.sourceItemId ||
      !/^[a-f0-9]{40}$/.test(expected.provenance.revision) ||
      !isDeepStrictEqual(exerciseSeed.filter(row => row.id === exerciseId), [expected])) return 'starter_catalog_unavailable';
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
    // Equipment ticked beside "body weight only" is still equipment the person has.
    const equipment = (Object.keys(starterNames) as StarterEquipment[])
      .find(id => context.preferences.equipment.includes(id)) ?? 'bodyweight';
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
            new Set(keys).size === keys.length;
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
