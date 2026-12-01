import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACK_POLICY, normalizePlanningEquipment, produceFallbackCandidate,
} from '../../../src/planning/first-plan/index.ts';

// Synthetic and public-runnable: no private registration is needed. With a null registration the fallback producer
// reports `fallback_registration_unavailable` only after the equipment gate passes, so that code means "equipment qualified".
function attempt(equipment) {
  return produceFallbackCandidate({
    context: {
      accountId: 'account-a',
      profile: { revision: 4, goals: ['strength'], trainingBackground: 'returning', injuryHistory: '' },
      preferences: { revision: 2, equipment, sessionMinutes: 25, trainingDaysPerWeek: 2 },
    },
    confirmation: { accountId: 'account-a', profileRevision: 4, preferencesRevision: 2 },
    policy: { qualification: 'qualified', source: structuredClone(FALLBACK_POLICY.source) },
    registration: null,
  });
}
const code = result => result.gaps[0].code;

test('normalizes onboarding equipment keys without removing stored keys', () => {
  assert.deepEqual(normalizePlanningEquipment(['bodyweight', 'machines']), ['bodyweight', 'machines', 'machine', 'wall']);
  assert.deepEqual(normalizePlanningEquipment(['bodyweight']), ['bodyweight', 'wall']);
  assert.deepEqual(normalizePlanningEquipment(['machines']), ['machines', 'machine']);
  assert.deepEqual(normalizePlanningEquipment(['dumbbells', 'barbell', 'bands']), ['dumbbells', 'barbell', 'bands']);
  assert.deepEqual(normalizePlanningEquipment(['bodyweight', 'wall', 'machine', 'machines', 'bodyweight']),
    ['bodyweight', 'wall', 'machine', 'machines']);
  assert.deepEqual(normalizePlanningEquipment([]), []);
  const stored = Object.freeze(['bodyweight', 'machines']);
  normalizePlanningEquipment(stored);
  assert.deepEqual(stored, ['bodyweight', 'machines']);
});

test('onboarding-shaped lists with body weight and machines pass the fallback equipment gate', () => {
  for (const equipment of [
    ['bodyweight', 'machines'], ['machines', 'bodyweight', 'dumbbells', 'barbell', 'bands'],
    ['bodyweight', 'wall', 'machine'], ['bodyweight', 'machine'], ['bodyweight', 'wall', 'machines'],
  ]) assert.equal(code(attempt(equipment)), 'fallback_registration_unavailable', JSON.stringify(equipment));
});

test('lists missing body weight or machines still fail the fallback equipment gate', () => {
  for (const equipment of [
    ['bodyweight'], ['machines'], ['dumbbells', 'barbell', 'bands'], ['dumbbells', 'machines'],
    ['wall', 'bodyweight'], ['wall', 'machine'], ['wall'], ['machine'], [],
  ]) assert.equal(code(attempt(equipment)), 'fallback_equipment_unavailable', JSON.stringify(equipment));
});
