import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogSeed } from '../../src/catalog.js';
import { planTemplates, type PlanTemplate } from '../../src/plan-templates/index.js';
import { movementProblems } from './movements.js';
import * as s from '../../src/schemas.js';

test('every template names existing, unretired seed movements', () => {
  assert.deepEqual(movementProblems(planTemplates, catalogSeed), []);
});

test('the movement check fails for a missing or retired movement', () => {
  const broken: PlanTemplate[] = [{
    id: 'broken', name: 'Broken', level: 'new', daysPerWeek: 2, minutes: 20, equipment: [],
    sessions: [{ name: 'One', items: [
      { exerciseId: 'not-in-the-catalog', setTarget: 2, repMin: 8, repMax: 10 },
      { exerciseId: 'goblet-squat', setTarget: 2, repMin: 8, repMax: 10 },
    ] }],
  }];
  assert.deepEqual(movementProblems(broken, catalogSeed), ['broken/One: not-in-the-catalog is missing']);
  const retired = catalogSeed.map(exercise => exercise.id === 'goblet-squat' ? { ...exercise, retired: true } : exercise);
  assert.deepEqual(movementProblems(broken, retired), [
    'broken/One: not-in-the-catalog is missing', 'broken/One: goblet-squat is retired',
  ]);
});

test('there are three templates with unique ids and invented names', () => {
  assert.equal(planTemplates.length, 3);
  assert.equal(new Set(planTemplates.map(x => x.id)).size, 3);
  assert.equal(new Set(planTemplates.map(x => x.name)).size, 3);
  assert.deepEqual(planTemplates.map(x => x.level).sort(), ['new', 'regular', 'returning']);
  for (const template of planTemplates) {
    assert.ok(Number.isInteger(template.daysPerWeek) && template.daysPerWeek >= 1 && template.daysPerWeek <= 7, template.id);
    assert.ok(template.equipment.length > 0, template.id);
    assert.ok(template.sessions.length > 0, template.id);
    assert.equal(new Set(template.sessions.map(x => x.name)).size, template.sessions.length, `${template.id} session names are unique`);
  }
});

test('every session can be created as a plan by the existing plan schema', () => {
  for (const template of planTemplates) for (const session of template.sessions) {
    const fields = {
      name: session.name, minutes: template.minutes,
      items: session.items.map((item, index) => ({ id: `item-${index + 1}`, ...item, targetKg: 0 })),
    };
    const parsed = s.planFields.safeParse(fields);
    assert.ok(parsed.success, `${template.id}/${session.name}: ${parsed.success ? '' : JSON.stringify(parsed.error.issues)}`);
  }
});

test('template data is frozen so a request cannot change what the next request sees', () => {
  assert.ok(Object.isFrozen(planTemplates));
  for (const template of planTemplates) {
    assert.ok(Object.isFrozen(template) && Object.isFrozen(template.equipment) && Object.isFrozen(template.sessions), template.id);
    for (const session of template.sessions) {
      assert.ok(Object.isFrozen(session) && Object.isFrozen(session.items), template.id);
      for (const item of session.items) assert.ok(Object.isFrozen(item), template.id);
    }
  }
});
