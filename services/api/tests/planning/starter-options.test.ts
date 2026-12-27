import assert from 'node:assert/strict';
import test from 'node:test';
import { exerciseSeed } from '../../src/catalog.js';
import { starterWeek, type WeekAnswers } from '../../src/integration/first-plan/weekly.js';
import { normalizeContext, prescriptionKey } from '../../src/planning/first-plan/normalization.js';
import { decideAdaptivePlan, proposeAdaptivePlan, type AdaptiveCandidate, type AdaptiveFact, type AdaptiveRequest, type AdaptiveSnapshot } from '../../src/planning/adaptive/index.js';
import { starterChange, type StarterPerson, type TodayAnswers } from '../../src/planning/adaptive/starter-options.js';
import type { SourceRef } from '../../src/planning/constraints/index.js';
import type { PlanFields } from '../../src/schemas.js';

const clear = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' });
const someone = (more: Partial<WeekAnswers> = {}): StarterPerson => ({ goals: ['stronger'], background: 'regular', equipment: ['dumbbells', 'machines', 'bodyweight'],
  minutes: 45, days: 3, injuryHistory: clear, ...more });
function due(person: StarterPerson, place = 0): PlanFields {
  const week = starterWeek(person), workout = week[place]!;
  return { ...workout, items: workout.items.map(item => ({ id: `starter-w${place + 1}of${week.length}-${item.exerciseId}`, ...item, targetKg: 0 })) };
}
const total = (plan: PlanFields) => plan.items.reduce((sum, item) => sum + item.setTarget, 0);
const fine: TodayAnswers = { symptoms: 'none' };
const offered = (person: StarterPerson, today: TodayAnswers, place = 0): PlanFields => {
  const result = starterChange(due(person, place), person, today);
  assert.equal(result.reason, 'changed', JSON.stringify([today, result]));
  return result.option!.plan;
};

test('an easier day has fewer sets, never more, and never touches weights or reps', () => {
  const person = someone(), plan = due(person), usual = total(plan);
  for (const today of [{ ...fine, effort: 'lighter' }, { ...fine, lastEffort: 'too_hard' }, { symptoms: 'familiar_stable_soreness', effort: 'lighter' }] as TodayAnswers[]) {
    const result = starterChange(plan, person, today), next = offered(person, today);
    assert.equal(result.easierDay, true);
    assert.ok(total(next) < usual && total(next) >= 3);
    for (const item of next.items) {
      const before = plan.items.find(row => row.exerciseId === item.exerciseId)!;
      assert.ok(item.setTarget <= before.setTarget && item.repMin === before.repMin && item.repMax === before.repMax && item.targetKg === 0);
    }
  }
  // Familiar soreness or one hard session is not by itself a reason to do less. The day still counts as an easier one.
  for (const today of [{ symptoms: 'familiar_stable_soreness' }, { ...fine, lastEffort: 'hard' }] as TodayAnswers[]) assert.deepEqual(starterChange(plan, person, today), { option: null, reason: 'no_change_needed', easierDay: true });
});

test('time, missing equipment and left-out movements are respected and the main parts of the day stay', () => {
  const person = someone();
  assert.ok(offered(person, { ...fine, minutes: 20 }).minutes <= 20);
  const travelling = offered(person, { ...fine, equipment: ['bodyweight'] });
  const ids = travelling.items.map(item => item.exerciseId);
  assert.ok(ids.every(id => /^Bodyweight/.test(exerciseSeed.find(row => row.id === id)!.loadLabel)), ids.join());
  assert.ok(ids.some(id => /squat/.test(id)) && ids.includes('starter-push-up') && ids.includes('starter-prone-pull'));
  const row = due(person).items.find(item => /row/.test(item.exerciseId))!.exerciseId;
  const without = offered(person, { ...fine, avoidExercises: [row] }).items.map(item => item.exerciseId);
  assert.ok(!without.includes(row) && without.some(id => /row|pull/.test(id)));
  // A sore person may be leaving out what hurts, so nothing takes its place.
  assert.ok(!offered(person, { symptoms: 'familiar_stable_soreness', avoidExercises: [row] }).items.some(item => /row|pull/.test(item.exerciseId)));
  // Harder floor versions are only for people who already train regularly.
  for (const background of ['new', 'returning'] as const) {
    const other = someone({ background, days: 2 });
    assert.ok(!offered(other, { ...fine, equipment: ['bodyweight'] }).items.some(item => /pike|single-leg/.test(item.exerciseId)));
  }
  // On an easier day even a regular lifter does not get a harder version.
  const floor = someone({ equipment: ['bodyweight'] }), squat: TodayAnswers = { ...fine, avoidExercises: ['starter-squat'] };
  if (due(floor).items.some(item => item.exerciseId === 'starter-squat')) assert.ok(!offered(floor, { ...squat, effort: 'lighter' }).items.some(item => item.exerciseId === 'starter-split-squat'));
  assert.equal(starterChange(due(person), person, { ...fine, minutes: 9 }).reason, 'too_short');
});

test('only no or null with no injury details allows a starter change', () => {
  const person = someone(), plan = due(person);
  for (const worsening of [null, 'no', 'yes', 'unsure', false]) {
    const injuryHistory = JSON.stringify({ format: 'form.injury.v1', areas: [], worsening, note: '' });
    const result = starterChange(plan, { ...person, injuryHistory }, { ...fine, effort: 'lighter' });
    assert.equal(result.reason, worsening === null || worsening === 'no' ? 'changed' : 'needs_review');
  }
});

test('nothing is offered on a hold, an unclear answer or any workout the app did not write for this person', () => {
  const person = someone(), plan = due(person), lighter: TodayAnswers = { ...fine, effort: 'lighter' };
  const reason = (who: StarterPerson, today: TodayAnswers, from = plan) => { const result = starterChange(from, who, today); assert.equal(result.option, null); return result.reason; };
  for (const symptoms of ['uncertain', 'worsening', 'chest_pain_or_pressure', 'new_or_unusual'] as const) assert.equal(reason(person, { symptoms, effort: 'lighter' }), 'symptom_answer_needed');
  for (const injuryHistory of ['', 'knee', '{}', JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: null, note: '' }),
    JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: 'sore back' }), clear.replace('"areas"', '"areas":["knee"],"areas"')]) assert.equal(reason({ ...person, injuryHistory }, lighter), 'needs_review');
  assert.equal(reason({ ...person, trainingContext: 'after surgery' }, lighter), 'needs_review');
  assert.equal(reason({ ...person, goals: ['stronger', 'less-pain'] }, lighter), 'needs_review');
  const [first, ...rest] = plan.items;
  for (const items of [rest, [{ ...first!, targetKg: 20 }, ...rest], [{ ...first!, setTarget: first!.setTarget + 1 }, ...rest], [{ ...first!, id: 'mine' }, ...rest], [...rest, first!]])
    assert.equal(reason(person, lighter, { ...plan, items }), 'not_the_starter_workout');
  assert.equal(reason({ ...person, minutes: 60 }, lighter), 'not_the_starter_workout');
  assert.equal(reason(person, { ...fine, effort: 'progress' }), 'unclear_effort');
  assert.equal(reason(person, { ...fine, effort: 'steady', lastEffort: 'too_hard' }), 'unclear_effort');
  // Asking for more changes nothing here: the next-time line decides weights and reps.
  assert.equal(reason(person, { ...fine, effort: 'progress', lastEffort: 'easy' }), 'no_change_needed');
  assert.equal(reason(person, fine), 'no_change_needed');
});

// Made-up qualified evidence. Nothing in the app supplies it for a starter workout, so this shows acceptance, not a route.
const source = (id: string): SourceRef => ({ id, revision: 'v1', locator: 'synthetic', currentness: 'current', qualification: 'qualified' });
function snapshotFor(person: StarterPerson, plan: PlanFields, option: AdaptiveCandidate): AdaptiveSnapshot {
  const context = { accountId: 'synthetic', profile: { revision: 1, goals: [...person.goals], trainingBackground: person.background, injuryHistory: clear },
    preferences: { revision: 2, sessionMinutes: person.minutes, trainingDaysPerWeek: person.days, equipment: [...person.equipment] } };
  const confirmation = { accountId: 'synthetic', profileRevision: 1, preferencesRevision: 2 }, normalized = normalizeContext(context, confirmation);
  assert.equal(normalized.status, 'valid');
  const binding = { context: normalized.contextKey, rules: 'r1', catalog: 'c1', preflight: 's1' }, usual = candidate(person, 'usual', 'steady', plan);
  return { now: '2026-06-05T16:00:00Z', contextId: 'current', context, confirmation, activeWorkout: false, feedback: null,
    plan: { ...plan, id: 'today', revision: 1, archived: false, createdAt: '2026-06-01T15:00:00Z', updatedAt: '2026-06-01T15:00:00Z' },
    constraints: { binding, current: binding, facts: [], requiredFactIds: [], rules: [], locks: [], preferences: [],
      baseline: { id: 'today', source: source('baseline'), minutes: plan.minutes, items: usual.items.map(item => ({ ...item, id: item.itemId })) },
      preflight: { complete: true, source: source('screen'), trainingState: 'self_directed', regions: [], restrictionCoverage: { complete: true, instructions: [], ruleIds: [] } },
      limits: { maxMinutes: person.minutes, equipment: [...person.equipment, 'machine', 'wall'], context: 'home' }, purposes: { required: [person.goals[0]!], preferred: [] } },
    catalog: { planId: 'today', planRevision: 1, revision: 'c1', exercises: exerciseSeed, options: [option] } };
}
function candidate(person: StarterPerson, id: string, effort: AdaptiveCandidate['effort'], plan: PlanFields): AdaptiveCandidate {
  const needs = (label: string) => /Machine/.test(label) ? ['machines'] : /umbbell/.test(label) ? ['dumbbells'] : /^Band/.test(label) ? ['bands'] : /bar\b/.test(label) ? ['barbell'] : ['bodyweight'];
  return { id, effort, source: source(id), plan, items: plan.items.map(item => ({ itemId: item.id, exerciseId: item.exerciseId, retired: false, variantId: `variant-${item.exerciseId}`,
    prescriptionKey: prescriptionKey(item), source: source(item.exerciseId), equipment: needs(exerciseSeed.find(row => row.id === item.exerciseId)!.loadLabel), contexts: 'any' as const,
    purposes: [...person.goals], demands: [] })) };
}

test('the planner accepts every kind of change under its own checks, and still stops a warning sign', () => {
  const week: Partial<WeekAnswers>[] = [{}, { background: 'new', equipment: ['bands', 'bodyweight'], days: 2 }, { background: 'returning', days: 4 }, { goals: ['independent'], background: 'new', minutes: 35 }];
  const days: TodayAnswers[] = [{ ...fine, effort: 'lighter' }, { ...fine, lastEffort: 'too_hard' }, { symptoms: 'familiar_stable_soreness', effort: 'lighter' }, { ...fine, minutes: 20 }, { ...fine, equipment: ['bodyweight'] },
    { symptoms: 'familiar_stable_soreness', minutes: 20, equipment: ['bodyweight'] }];
  for (const more of week) for (const today of days) {
    const person = someone(more), plan = due(person), change = starterChange(plan, person, today);
    assert.ok(change.option, change.reason);
    const facts = (value: TodayAnswers) => Object.entries(value).map(([kind, answer]) => ({ id: kind, kind, value: answer }) as AdaptiveFact);
    const request: AdaptiveRequest = { planId: 'today', expectedRevision: 1, turns: [{ id: 't', at: '2026-06-05T15:00:00Z', source: 'user', facts: facts(today) }] };
    const snapshot = snapshotFor(person, plan, candidate(person, 'today-version', change.option.effort, change.option.plan)), proposal = proposeAdaptivePlan(request, snapshot);
    assert.equal(proposal.status, 'proposed', JSON.stringify([more, today, proposal]));
    const decision = decideAdaptivePlan(request, { choice: 'select', proposalId: proposal.proposalId, optionId: 'today-version' }, snapshot);
    assert.equal(decision.status, 'selected');
    const stopped = proposeAdaptivePlan({ ...request, turns: [{ ...request.turns[0]!, facts: facts({ ...today, symptoms: 'chest_pain_or_pressure' }) }] }, snapshot);
    assert.equal(stopped.status, 'interrupt');
  }
});

test('saved returning workouts match either exact set schedule, including the single-plan format', () => {
  const person = someone({ goals: ['build-muscle'], background: 'returning', minutes: 20, days: 4 });
  const current = due(person);
  assert.equal(current.minutes, 17);
  assert.equal(starterChange(current, person, fine).reason, 'no_change_needed');
  const saved = { ...current, minutes: 20, items: current.items.map((item, i) => i === 0 ? { ...item, setTarget: 2 } : item) };
  assert.equal(starterChange(saved, person, fine).reason, 'no_change_needed');
  assert.equal(starterChange({ ...saved, minutes: 17 }, person, fine).reason, 'not_the_starter_workout');

  const single = { ...person, minutes: 35 };
  const full = due({ ...single, days: 3 });
  const items = full.items.map(item => ({ ...item, id: 'starter-' + item.exerciseId, setTarget: 2 }));
  assert.equal(starterChange({ ...full, minutes: 35, items }, single, fine).reason, 'no_change_needed');
});
