import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogSeed } from '../../src/catalog.js';
import { normalizeContext, prescriptionKey } from '../../src/planning/first-plan/normalization.js';
import type { CandidatePlan, SourceRef } from '../../src/planning/constraints/index.js';
import { adaptiveRequestSchema, decideAdaptivePlan, proposeAdaptivePlan,
  type AdaptiveCandidate, type AdaptiveFact, type AdaptiveRequest, type AdaptiveSnapshot, type Effort,
  type Symptom } from '../../src/planning/adaptive/index.js';
import type { FeedbackSignal } from '../../src/training-feedback/index.js';
import type { PlanItem } from '../../src/schemas.js';

const now = '2026-06-05T16:00:00Z';
const earlier = '2026-06-05T15:00:00Z';
const source = (id: string): SourceRef => ({
  id, revision: 'v1', locator: 'synthetic', currentness: 'current', qualification: 'qualified',
});
const squat = { id: 'a', exerciseId: 'goblet-squat', setTarget: 3, repMin: 6, repMax: 8, targetKg: 6 };
const press = { ...squat, id: 'b', exerciseId: 'floor-press', targetKg: 4 };
const calf = { ...squat, id: 'c', exerciseId: 'calf-raise', targetKg: 0, setTarget: 1 };
const short = { ...squat, setTarget: 1 };

function option(id: string, minutes: number, effort: Effort, items: PlanItem[]): AdaptiveCandidate {
  return { id, effort, source: source(`template-${id}`), plan: { name: id, minutes, items },
    items: items.map(item => ({
      itemId: item.id, exerciseId: item.exerciseId, retired: false, variantId: `variant-${item.exerciseId}`,
      prescriptionKey: prescriptionKey(item), source: source(`capability-${item.exerciseId}`),
      equipment: [item.exerciseId === 'calf-raise' ? 'bodyweight' : 'dumbbells'], contexts: 'any', demands: [],
      purposes: ['strength', item.exerciseId === 'floor-press' ? 'push' : 'legs'],
    })) };
}

function fixture() {
  const context = { accountId: 'synthetic', profile: { revision: 1, goals: ['strength'],
    trainingBackground: 'regular' as const, injuryHistory: '' },
    preferences: { revision: 2, sessionMinutes: 40, trainingDaysPerWeek: 2, equipment: ['dumbbells', 'bodyweight'] } };
  const confirmation = { accountId: context.accountId, profileRevision: 1, preferencesRevision: 2 };
  const normalized = normalizeContext(context, confirmation);
  assert.equal(normalized.status, 'valid');
  const binding = { context: normalized.contextKey, rules: 'r1', catalog: 'c1', preflight: 's1' };
  const usual = option('usual', 40, 'steady', [squat, press]);
  const baseline: CandidatePlan = { id: 'today', source: source('baseline'), minutes: 40,
    items: usual.items.map(item => ({ ...item, id: item.itemId })) };
  const constraints: NonNullable<AdaptiveSnapshot['constraints']> = {
    binding, current: binding, facts: [], requiredFactIds: [], rules: [], locks: [], preferences: [], baseline,
    preflight: { complete: true, source: source('screen'), trainingState: 'self_directed', regions: [],
      restrictionCoverage: { complete: true, instructions: [], ruleIds: [] } },
    limits: { maxMinutes: 40, equipment: ['dumbbells', 'bodyweight'], context: 'home' },
    purposes: { required: ['strength'], preferred: ['push'] },
  };
  const catalog = { planId: 'today', planRevision: 3, revision: binding.catalog, exercises: catalogSeed,
    options: [usual, option('standing', 10, 'lighter', [calf]), option('short', 15, 'lighter', [short]),
      option('both', 20, 'lighter', [short, { ...press, setTarget: 1 }]),
      option('more', 40, 'progress', [{ ...squat, setTarget: 4 }, press])] };
  const snapshot = { now, contextId: 'current', context, confirmation, activeWorkout: false,
    plan: { ...usual.plan, id: 'today', revision: 3, archived: false, createdAt: earlier, updatedAt: earlier },
    feedback: null, constraints, catalog } satisfies AdaptiveSnapshot;
  return snapshot;
}

function request(...facts: AdaptiveFact[]): AdaptiveRequest {
  return { planId: 'today', expectedRevision: 3, turns: [{ id: 'start', at: earlier, source: 'user',
    facts: [{ id: 'check', kind: 'symptoms', value: 'none' }, ...facts] }] };
}
function reply(input: AdaptiveRequest, facts: AdaptiveFact[], source: 'user' | 'suggestion' = 'user'): AdaptiveRequest {
  return { ...input, turns: [...input.turns, { id: `reply-${input.turns.length}`, at: now, facts, source }] };
}
const lighter: AdaptiveFact = { id: 'effort', kind: 'effort', value: 'lighter' };

test('A shorter lunch break changes only the time answer. Rank retained goals ahead of a shorter alternative.', () => {
  const snapshot = fixture();
  const start = request({ id: 'goal', kind: 'goal', value: 'strength' },
    { id: 'tools', kind: 'equipment', value: ['dumbbells'] }, { id: 'time', kind: 'minutes', value: 15 }, lighter);
  const first = proposeAdaptivePlan(start, snapshot);
  assert.equal(first.status, 'proposed');
  assert.equal(first.recommended.id, 'short');
  assert.deepEqual(first.recommended.comparison.lostPurposes, ['push']);
  assert.ok(first.excluded.find(row => row.optionId === 'both')?.codes.includes('time_exceeded'));
  const revised = reply(start, [{ id: 'longer', corrects: 'time', kind: 'minutes', value: 20 }]);
  const original = structuredClone({ revised, snapshot });
  const proposal = proposeAdaptivePlan(revised, snapshot);
  assert.equal(proposal.status, 'proposed');
  assert.equal(proposal.recommended.id, 'both');
  assert.deepEqual(proposal.alternatives.map(item => item.id), ['short']);
  assert.equal(proposal.recommended.comparison.minutesDelta, -20);
  assert.deepEqual(proposal.recommended.comparison.changedItemIds, ['a', 'b']);
  for (const id of ['goal', 'longer', 'tools', 'effort', 'screen', 'capability-floor-press']) {
    assert.ok(proposal.recommended.evidenceIds.includes(id));
  }
  assert.ok(!proposal.evidenceIds.includes('time'));
  assert.ok(proposal.excluded.find(row => row.optionId === 'standing')?.codes.includes('equipment_missing'));
  assert.deepEqual(proposeAdaptivePlan(revised, snapshot), proposal);
  assert.deepEqual({ revised, snapshot }, original);
});

test('A travel change narrows equipment, honors exclusions and cannot expand a hard time limit', () => {
  const snapshot = fixture();
  const input = request(lighter, { id: 'available', kind: 'equipment', value: ['bodyweight'] },
    { id: 'time', kind: 'minutes', value: 60 });
  const travel = proposeAdaptivePlan(input, snapshot);
  assert.equal(travel.status, 'proposed');
  assert.equal(travel.recommended.id, 'standing');
  assert.match(travel.limitations.join(' '), /40 minutes/);
  const avoid = reply(input, [{ id: 'skip', kind: 'avoidExercises', value: ['calf-raise'] }]);
  const held = proposeAdaptivePlan(avoid, snapshot);
  assert.equal(held.status, 'infeasible');
  assert.ok(held.codes.includes('avoided_exercise'));
  const goal = proposeAdaptivePlan(reply(input, [{ id: 'priority', kind: 'goal', value: 'push' }]), snapshot);
  assert.equal(goal.status, 'infeasible');
  assert.ok(goal.codes.includes('required_purpose_missing'));
});

test('A time-only request can surface a lighter option but never breaks a confirmed exclusion', () => {
  const snapshot = fixture();
  const { constraints } = snapshot;
  const input = request({ id: 'break', kind: 'minutes', value: 20 });
  const accepted = { ...source('reported'), qualification: 'accepted_instruction' as const };
  const restricted: AdaptiveSnapshot = { ...snapshot, constraints: { ...constraints,
    facts: [{ id: 'skip-press', revision: '1', kind: 'user_exclusion', region: 'none', side: 'none',
      resolution: 'confirmed', source: accepted }],
    rules: [{ id: 'avoid-press', revision: '1', origin: 'user_exclusion', source: accepted,
      factIds: ['skip-press'], variantIds: ['variant-floor-press'], effect: { kind: 'exclude' } }],
    preflight: { ...constraints.preflight, restrictionCoverage: { complete: true, ruleIds: ['avoid-press'],
      instructions: [{ factId: 'skip-press', disposition: 'mapped', ruleIds: ['avoid-press'] }] } },
  } };
  const result = proposeAdaptivePlan(input, restricted);
  assert.equal(result.status, 'proposed');
  assert.equal(result.recommended.id, 'short');
  assert.ok(result.recommended.evidenceIds.includes('skip-press'));
  assert.ok(result.excluded.find(row => row.optionId === 'both')?.codes.includes('explicit_exclusion'));
  assert.deepEqual(result.alternatives.map(item => item.id), ['standing']);
});

test('Conflicts, stale answers, wrong targets and inferred edits require an explicit answer', () => {
  const input = request({ id: 'time', kind: 'minutes', value: 30 });
  const snapshot = fixture();
  const guessed = reply(input, [{ id: 'guess', kind: 'equipment', value: ['dumbbells'] }], 'suggestion');
  for (const [candidate, field] of [
    [reply(input, [{ id: 'more', kind: 'minutes', value: 40 }]), 'minutes'],
    [reply(input, [{ id: 'change', kind: 'goal', value: 'push', corrects: 'time' }]), 'correction'],
    [reply(input, [{ id: 'change', kind: 'minutes', value: 40, corrects: 'time' }], 'suggestion'), 'correction'],
    [guessed, 'equipment'],
  ] as const) {
    const held = proposeAdaptivePlan(candidate, snapshot);
    assert.equal(held.status, 'clarify');
    assert.equal(held.field, field);
  }
  const confirmed = reply(guessed, [{ id: 'answer', kind: 'equipment', value: ['dumbbells'], corrects: 'guess' }]);
  assert.equal(proposeAdaptivePlan(confirmed, snapshot).status, 'proposed');
  assert.equal(proposeAdaptivePlan(input, { ...snapshot, now: '2026-06-06T17:00:00Z' }).status, 'clarify');
  assert.equal(proposeAdaptivePlan(input, { ...snapshot, confirmation: null }).status, 'clarify');
  assert.equal(proposeAdaptivePlan(input, { ...snapshot, confirmation: { ...snapshot.confirmation, profileRevision: 0 } }).status, 'clarify');
  assert.equal(adaptiveRequestSchema.safeParse({ ...input, preflight: { complete: true } }).success, false);
  assert.equal(adaptiveRequestSchema.safeParse({ ...input, turns: Array(33).fill(input.turns[0]) }).success, false);
});

test('Safety outranks requested changes, stale revisions, retractions and model suggestions before catalog access', () => {
  const snapshot = fixture();
  let reads = 0;
  Object.defineProperty(snapshot, 'catalog', { get() { reads++; throw new Error('unexpected catalog read'); } });
  const warnings: Array<[Symptom, string]> = [
    ['new_or_unusual', 'clinical_review'], ['worsening', 'clinical_review'],
    ['dark_urine_after_exertion', 'emergency'], ['weakness_preventing_usual_tasks', 'urgent'],
    ['sudden_neurological_change', 'emergency'], ['chest_pain_or_pressure', 'emergency'],
    ['severe_breathlessness', 'emergency'], ['fainted_during_exercise', 'emergency'],
    ['head_injury_on_anticoagulant', 'emergency'], ['painful_one_sided_leg_swelling', 'urgent'],
    ['dark_urine_with_severe_weakness', 'emergency'],
    ['hot_swollen_joint', 'urgent'], ['traumatic_loss_of_arm_lift', 'emergency'],
    ['unexpectedly_severe_muscle_pain', 'emergency'], ['loss_of_function', 'urgent'],
    ['near_fainting_now', 'urgent'], ['near_fainting_recurrent_or_persistent', 'emergency'],
    ['new_leg_radiation', 'same_day'], ['fall_with_unsteadiness', 'urgent'],
  ];
  for (const [value, route] of warnings) {
    const warning = reply(request(lighter), [{ id: 'new', kind: 'symptoms', value }], 'suggestion');
    const later = reply(warning, [{ id: 'retract', kind: 'symptoms', value: 'none', corrects: 'new' }]);
    const held = proposeAdaptivePlan({ ...later, expectedRevision: 2 }, snapshot);
    assert.equal(held.status, 'interrupt');
    assert.equal(held.route, route);
    assert.equal(held.applied, false);
    assert.ok(held.evidenceIds.includes('new'));
    assert.ok(!('recommended' in held));
    if (route === 'emergency') assert.match(held.message, /emergency services now/);
  }
  const unknown = reply(request(), [{ id: 'new', kind: 'symptoms', value: 'uncertain' }]);
  const clarify = proposeAdaptivePlan(unknown, snapshot);
  assert.equal(clarify.status, 'clarify');
  assert.equal(clarify.field, 'symptoms');
  assert.match(clarify.question, /when did it start/);
  assert.equal(reads, 0);
});

test('Joint heat and swelling need care now and loss of arm lift after injury needs the emergency department', () => {
  for (const [value, route, source, precaution, destination] of [
    ['hot_swollen_joint', 'urgent', 'joint-pain', /hot, swollen joint/, /services now if you have chills.*medical care immediately/],
    ['traumatic_loss_of_arm_lift', 'emergency', 'shoulder-pain', /injured arm/, /services now if the arm.*emergency department now/],
  ] as const) {
    const held = proposeAdaptivePlan(reply(request(), [{ id: 'injury', kind: 'symptoms', value }]), fixture());
    assert.equal(held.status, 'interrupt');
    assert.equal(held.route, route);
    assert.match(held.message, /Stop exercising/);
    assert.match(held.message, precaution);
    assert.match(held.message, destination);
    assert.ok(held.references.includes(`https://www.nhs.uk/symptoms/${source}/`));
  }
});

test('Feeling faint calls for a safe position now. Recurrence or worsening removes any waiting interval.', () => {
  const snapshot = fixture();
  const input = reply(request(), [
    { id: 'joint', kind: 'symptoms', value: 'hot_swollen_joint' },
    { id: 'faint', kind: 'symptoms', value: 'near_fainting_now' },
  ]);
  const first = proposeAdaptivePlan(input, snapshot);
  assert.equal(first.status, 'interrupt');
  assert.equal(first.route, 'urgent');
  assert.match(first.message, /Sit or lie down now.*help/);
  assert.match(first.message, /emergency services now if you faint, symptoms worsen or return/);
  assert.match(first.message, /do not improve within 1–2 minutes/);
  assert.match(first.message, /hot, swollen joint/);
  assert.ok(first.references.includes('https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines'));
  for (const value of ['near_fainting_recurrent_or_persistent', 'worsening', 'chest_pain_or_pressure'] as const) {
    const changed = reply(input, [{ id: 'change', kind: 'symptoms', value, corrects: 'faint' }]);
    const denied = reply(changed, [{ id: 'denial', kind: 'symptoms', value: 'none', corrects: 'change' }]);
    const held = proposeAdaptivePlan(denied, snapshot);
    assert.equal(held.status, 'interrupt');
    assert.equal(held.route, 'emergency');
    assert.match(held.message, /Call local emergency services now.*Sit or lie down/);
    assert.doesNotMatch(held.message, /minutes|today|if you faint|before resuming/);
    assert.equal(held.question, undefined);
    assert.ok(held.evidenceIds.includes('change') && held.evidenceIds.includes('faint'));
  }
});

test('Reports across turns retain emergency signs without suppressing a concurrent emergency call', () => {
  const snapshot = fixture();
  const first = request({ id: 'a', kind: 'symptoms', value: 'dark_urine_after_exertion' });
  const together = reply(first, [{ id: 'b', kind: 'symptoms', value: 'weakness_preventing_usual_tasks' }]);
  const head = request({ id: 'c', kind: 'symptoms', value: 'head_injury_on_anticoagulant' });
  const leg = request({ id: 'd', kind: 'symptoms', value: 'painful_one_sided_leg_swelling' });
  for (const input of [together, head]) {
    const result = proposeAdaptivePlan(input, snapshot);
    assert.equal(result.status, 'interrupt');
    assert.equal(result.route, 'emergency');
    assert.match(result.message, /emergency department now/);
    assert.match(result.message, /Do not drive/);
    assert.doesNotMatch(result.message, /wait|resum|1–2 minutes/);
    if (input === head) assert.match(result.message, /blood thinner/);
    else assert.ok(['a', 'b'].every(id => result.evidenceIds.includes(id)));
  }
  const check = proposeAdaptivePlan(leg, snapshot);
  assert.equal(check.status, 'interrupt');
  assert.equal(check.route, 'urgent');
  assert.match(check.message, /services now if you have chest pain or any shortness of breath.*medical care immediately/);
  for (const input of [together, head, leg]) {
    const more = reply(input, [{ id: 'worse', kind: 'symptoms', value: 'chest_pain_or_pressure' }]);
    const result = proposeAdaptivePlan(more, snapshot);
    assert.equal(result.status, 'interrupt');
    assert.equal(result.route, 'emergency');
    assert.match(result.message, /Call local emergency services now\./);
    assert.doesNotMatch(result.message, /take you|today| if /);
    assert.equal(result.applied, false);
  }
});

test('Two direct reports two minutes apart cannot restart the first-aid interval', () => {
  const snapshot = fixture();
  const start = request({ id: 'first', kind: 'symptoms', value: 'near_fainting_now' });
  start.turns[0]!.at = '2026-06-05T15:58:00Z';
  const again: AdaptiveFact = { id: 'still', kind: 'symptoms', value: 'near_fainting_now', corrects: 'first' };
  for (const input of [start, reply(start, [again], 'suggestion')]) {
    const single = proposeAdaptivePlan(input, snapshot);
    assert.equal(single.status, 'interrupt');
    assert.equal(single.route, 'urgent');
  }
  const repeated = proposeAdaptivePlan(reply(start, [again]), snapshot);
  assert.equal(repeated.status, 'interrupt');
  assert.equal(repeated.route, 'emergency');
  assert.match(repeated.message, /emergency services now/);
  assert.doesNotMatch(repeated.message, /minutes/);
});

test('New leg pain and an unsteady fall block a previous progression and retain both sets of warning signs', () => {
  const snapshot = fixture();
  const input = request({ id: 'easy', kind: 'lastEffort', value: 'easy' },
    { id: 'harder', kind: 'effort', value: 'progress' });
  const offer = proposeAdaptivePlan(input, snapshot);
  assert.equal(offer.status, 'proposed');
  const changed = reply(input, [
    { id: 'leg', kind: 'symptoms', value: 'new_leg_radiation', corrects: 'check' },
    { id: 'fall', kind: 'symptoms', value: 'fall_with_unsteadiness' },
  ]);
  const held = decideAdaptivePlan(changed,
    { choice: 'select', optionId: offer.recommended.id, proposalId: offer.proposalId }, snapshot);
  assert.equal(held.status, 'interrupt');
  assert.equal(held.route, 'urgent');
  assert.match(held.message, /emergency services now if the unsteadiness started suddenly.*cannot get up/);
  assert.match(held.message, /bladder, bowel or sexual changes.*groin or bottom/);
  assert.match(held.message, /medical care immediately.*falls and balance assessment/);
  assert.ok(held.references.some(link => link.includes('/ng249/')));
  assert.ok(held.references.some(link => link.includes('/ng127/')));
  assert.equal(new Set(held.references).size, held.references.length);
  assert.ok(!('option' in held) && !('alternatives' in held));
  const escalated = reply(changed, [{ id: 'red-flag', kind: 'symptoms',
    value: 'back_pain_with_new_saddle_or_bladder_bowel_changes', corrects: 'leg' }]);
  const emergency = proposeAdaptivePlan(escalated, snapshot);
  assert.equal(emergency.status, 'interrupt');
  assert.equal(emergency.route, 'emergency');
  assert.doesNotMatch(emergency.message, /before resuming|if |today/);
});

function feedback(signal: FeedbackSignal): Pick<AdaptiveSnapshot, 'feedback' | 'feedbackTimes'> {
  const scope = { kind: 'plan' as const, contextId: 'current', planId: 'today' };
  const recordId = 'workout';
  return { feedback: {
    ledgerRevision: 3, projectionRevision: 4,
    records: [{ recordId, status: 'active', confirmed: true, revision: 3,
      content: { scope, sourceRefs: [{ sourceId: 'report', revision: '1', locator: 'synthetic', qualification: 'user' }],
        qualifications: ['user'], payload: { kind: 'feedback', signals: [signal] } } }],
    sources: [{ recordId, state: 'current', binding: { scope, selection: null, witness: { contextId: 'current',
      profileRevision: 1, preferencesRevision: 2, targetPlan: { id: 'today', revision: 3, archived: false },
      sessionSource: null } } }],
  }, feedbackTimes: [{ recordId, revision: 3, at: earlier }] };
}

test('Feedback and preflight emergencies override a current urgent stop without a second countdown', () => {
  const snapshot = fixture();
  const { constraints } = snapshot;
  const input = reply(request(), [{ id: 'faint', kind: 'symptoms', value: 'near_fainting_now' }]);
  const alert = feedback({ dimension: 'sensation', state: 'reported',
    value: 'near_fainting_recurrent_or_persistent', unit: null, scale: null });
  const fromFeedback = proposeAdaptivePlan(input, { ...snapshot, ...alert, feedbackTimes: [] });
  const fromScreen = proposeAdaptivePlan(input, { ...snapshot, constraints: { ...constraints,
    preflight: { ...constraints.preflight, regions: [{ region: 'head', side: 'none', route: 'emergency' }] } } });
  for (const held of [fromFeedback, fromScreen]) {
    assert.equal(held.status, 'interrupt');
    assert.equal(held.route, 'emergency');
    assert.match(held.message, /emergency services now/);
    assert.doesNotMatch(held.message, /minutes/);
    assert.ok(held.evidenceIds.includes('faint'));
  }
  assert.ok(fromFeedback.evidenceIds.includes('feedback:workout@3'));
});

test('Only current, confirmed and recent feedback affects effort. Unsupported sensations remain unresolved.', () => {
  const input = request();
  const snapshot = { ...fixture(), ...feedback({ dimension: 'effort', state: 'reported', value: 'hard',
    unit: null, scale: 'own words' }) };
  const suggested = proposeAdaptivePlan(input, snapshot);
  assert.equal(suggested.status, 'proposed');
  assert.equal(suggested.recommended.effort, 'lighter');
  assert.ok(suggested.evidenceIds.includes('feedback:workout@3'));
  const view = snapshot.feedback!;
  const sourceRow = view.sources[0]!;
  const record = view.records[0]!;
  for (const partial of [
    { feedbackTimes: [] },
    { feedbackTimes: [{ recordId: 'workout', revision: 2, at: earlier }] },
    { feedbackTimes: [{ recordId: 'workout', revision: 3, at: '2026-05-01T15:00:00Z' }] },
    { feedback: { ...view, sources: [{ ...sourceRow, state: 'changed' as const }] } },
    { feedback: { ...view, records: [{ ...record, confirmed: false }] } },
    { feedback: { ...view, records: [{ ...record, status: 'withdrawn' as const }] } },
    { contextId: 'elsewhere' },
  ]) {
    const proposal = proposeAdaptivePlan(input, { ...snapshot, ...partial });
    assert.equal(proposal.status, 'proposed');
    assert.equal(proposal.recommended.effort, 'steady');
    assert.ok(!proposal.evidenceIds.includes('feedback:workout@3'));
  }
  const sensation = feedback({ dimension: 'sensation', state: 'reported', value: 'unclassified', unit: null, scale: null });
  assert.equal(proposeAdaptivePlan(input, { ...snapshot, ...sensation }).status, 'clarify');
  const alert = feedback({ dimension: 'weakness', state: 'reported', value: 'sudden_neurological_change', unit: null, scale: null });
  alert.feedback!.records[0]!.confirmed = false;
  assert.equal(proposeAdaptivePlan(input, { ...snapshot, ...alert }).status, 'interrupt');
});

test('Progression requires an explicit goal and supporting effort, with no escalation from easy feedback alone', () => {
  const snapshot = fixture();
  const easy = request({ id: 'easy', kind: 'lastEffort', value: 'easy' });
  const ordinary = proposeAdaptivePlan(easy, snapshot);
  assert.equal(ordinary.status, 'proposed');
  assert.equal(ordinary.recommended.effort, 'steady');
  const progress: AdaptiveFact = { id: 'harder', kind: 'effort', value: 'progress' };
  const advanced = proposeAdaptivePlan(reply(easy, [progress]), snapshot);
  assert.equal(advanced.status, 'proposed');
  assert.equal(advanced.recommended.id, 'more');
  assert.equal(proposeAdaptivePlan(request(progress), snapshot).status, 'clarify');
  const sore = reply(easy, [{ id: 'today', kind: 'symptoms', value: 'familiar_stable_soreness', corrects: 'check' }, progress]);
  assert.equal(proposeAdaptivePlan(sore, snapshot).status, 'clarify');
});

test('Stale preflight, incomplete restriction coverage, item locks and catalog proof drift fail closed', () => {
  const snapshot = fixture();
  const { constraints, catalog } = snapshot;
  const input = request(lighter);
  const preflight = constraints.preflight;
  const rerouted = proposeAdaptivePlan(input, { ...snapshot, constraints: { ...constraints,
    preflight: { ...preflight, trainingState: 'urgent' } } });
  assert.equal(rerouted.status, 'interrupt');
  assert.equal(rerouted.route, 'emergency');
  const locked = proposeAdaptivePlan(input, { ...snapshot, constraints: { ...constraints, locks: [{
    itemId: squat.id, variantId: 'variant-goblet-squat', prescriptionKey: prescriptionKey(squat),
  }] } });
  assert.equal(locked.status, 'infeasible');
  assert.ok(locked.codes.includes('lock_conflict'));
  const drift = option('changed', 15, 'lighter', [{ ...short }]);
  drift.plan.items[0]!.targetKg++;
  const attempts: AdaptiveSnapshot[] = [
    { ...snapshot, constraints: { ...constraints, current: { ...constraints.current, preflight: 'new' } } },
    { ...snapshot, constraints: { ...constraints, preflight: { ...preflight,
      restrictionCoverage: { complete: false, ruleIds: [], instructions: [] } } } },
    { ...snapshot, constraints: { ...constraints, baseline: null } },
    { ...snapshot, catalog: { ...catalog, options: [drift] } },
    { ...snapshot, catalog: { ...catalog, exercises: catalog.exercises.map(row => ({ ...row, retired: true })) } },
    { ...snapshot, catalog: { ...catalog, revision: 'stale' } },
    { ...snapshot, catalog: null },
    { ...snapshot, activeWorkout: true },
  ];
  for (const changed of attempts) assert.equal(proposeAdaptivePlan(input, changed).status, 'unavailable');
});

test('Decisions recheck the exact displayed offer, reject hidden or stale selections and never apply a plan', () => {
  const snapshot = fixture();
  const input = request(lighter);
  const proposal = proposeAdaptivePlan(input, snapshot);
  assert.equal(proposal.status, 'proposed');
  const choice = { choice: 'select' as const, optionId: 'short', proposalId: proposal.proposalId };
  const selected = decideAdaptivePlan(input, choice, snapshot);
  assert.equal(selected.status, 'selected');
  assert.equal(selected.applied, false);
  assert.equal(selected.option.id, 'short');
  assert.equal(decideAdaptivePlan(input, { choice: 'decline', proposalId: choice.proposalId }, snapshot).status, 'declined');
  assert.equal(decideAdaptivePlan(input, { ...choice, optionId: 'more' }, snapshot).status, 'unavailable');
  assert.equal(decideAdaptivePlan(input, choice, { ...snapshot, plan: { ...snapshot.plan, revision: 4 } }).status, 'unavailable');
  const changed = reply(input, [{ id: 'time', kind: 'minutes', value: 25 }]);
  assert.equal(decideAdaptivePlan(changed, choice, snapshot).status, 'unavailable');
  const updated = snapshot.catalog.options.map(option => ({ ...option, source: { ...option.source, revision: 'v2' } }));
  const revised = decideAdaptivePlan(input, choice, { ...snapshot, catalog: { ...snapshot.catalog, options: updated } });
  assert.equal(revised.status, 'unavailable');
  assert.deepEqual(revised.codes, ['proposal_changed']);
  const urgent = reply(input, [{ id: 'now', kind: 'symptoms', value: 'chest_pain_or_pressure' }]);
  assert.equal(decideAdaptivePlan(urgent, choice, snapshot).status, 'interrupt');
  assert.deepEqual(snapshot, fixture());
});

test('An effort label never outranks the current plan. Heavier or longer options cannot be called steady or lighter.', () => {
  const offer = (effort: Effort, change: Partial<PlanItem>) => {
    const snapshot = fixture();
    const next = option('next', 40, effort, [{ ...squat, ...change }, press]);
    return proposeAdaptivePlan(
      effort === 'progress' ? request({ id: 'effort', kind: 'effort', value: 'progress' }, { id: 'last', kind: 'lastEffort', value: 'easy' })
        : effort === 'lighter' ? request(lighter) : request(),
      { ...snapshot, catalog: { ...snapshot.catalog, options: [next] } });
  };
  const refused = (effort: Effort, change: Partial<PlanItem>, code: string) => {
    const result = offer(effort, change);
    assert.ok(result.status === 'infeasible', `${effort} ${JSON.stringify(change)}`);
    assert.deepEqual(result.excluded, [{ optionId: 'next', codes: [code] }]);
  };
  for (const effort of ['steady', 'lighter'] as const) {
    refused(effort, { targetKg: 30, setTarget: 6 }, 'effort_label_mismatch');
    refused(effort, { targetKg: 7 }, 'effort_label_mismatch');
    refused(effort, { setTarget: 4 }, 'effort_label_mismatch');
    refused(effort, { repMax: 12 }, 'effort_label_mismatch');
    refused(effort, { targetKg: 5, repMax: 12 }, 'effort_label_mismatch');
    assert.equal(offer(effort, {}).status, 'proposed');
    assert.equal(offer(effort, { targetKg: 5, repMax: 9 }).status, 'proposed');
  }
  refused('progress', { targetKg: 30 }, 'load_jump');
  refused('progress', { setTarget: 5 }, 'load_jump');
  refused('progress', { repMax: 100 }, 'load_jump');
  refused('progress', { targetKg: 0 }, 'load_jump');
  refused('steady', { targetKg: 0, repMax: 100 }, 'effort_label_mismatch');
  refused('progress', { targetKg: 7, setTarget: 4 }, 'load_jump');
  for (const step of [{ targetKg: 8 }, { setTarget: 4 }, { repMax: 10 }]) assert.equal(offer('progress', step).status, 'proposed');
});
