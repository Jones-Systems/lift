import assert from 'node:assert/strict';
import test from 'node:test';
import { createMovementGroupStats } from '../../src/training-stats/groups.js';
import { MOVEMENT_GROUPS, PATTERN_GROUPS, TYPICAL_WEEKLY_SETS, movementPatternOf } from '../../src/training-stats/movement-groups.js';
import { withFixture } from './fixture.js';

const now = () => Date.parse('2026-11-04T12:00:00.000Z');
const zone = 'America/New_York';

test('the map and the typical range are the documented general-fitness defaults', () => {
  assert.deepEqual(PATTERN_GROUPS, { squat: ['quads', 'glutes'], press: ['chest', 'shoulders', 'triceps'], row: ['back', 'biceps'],
    hinge: ['hamstrings', 'glutes', 'back'], calf: ['calves'] });
  assert.deepEqual(TYPICAL_WEEKLY_SETS, { min: 10, max: 20 });
  assert.deepEqual(new Set(Object.values(PATTERN_GROUPS).flat()), new Set(MOVEMENT_GROUPS));
  assert.equal(movementPatternOf({ provenance: { sourceItemId: 'squat' } }), 'squat');
  assert.equal(movementPatternOf({ movementPattern: 'row', provenance: { sourceItemId: 'squat' } }), 'row');
  for (const value of [null, {}, { movementPattern: 'carry' }, { provenance: { sourceItemId: 'toString' } }]) assert.equal(movementPatternOf(value), null);
});

test('counts match a hand-worked week; each confirmed set counts once per mapped group', () => withFixture(f => {
  const one = f.account('one'), groups = createMovementGroupStats(f.db, { now });
  const s = f.session(one, '2026-11-02T04:00:00.000Z', null); // left open across both week edges
  for (let i = 0; i < 4; i++) s.set('goblet-squat', `2026-11-02T14:0${i}:00.000Z`, 10, 20); // quads 4, glutes 4
  for (let i = 0; i < 3; i++) s.set('dumbbell-hinge', `2026-11-03T14:0${i}:00.000Z`, 8, 30); // hamstrings 3, glutes 3, back 3
  for (let i = 0; i < 2; i++) s.set('supported-row', `2026-11-04T14:0${i}:00.000Z`, 10, 20); // back 2, biceps 2
  s.set('floor-press', '2026-11-05T14:00:00.000Z', 10, 20); // chest, shoulders, triceps 1
  s.set('floor-press', '2026-11-05T14:01:00.000Z', 10, 20, 'voided');
  s.set('calf-raise', '2026-11-09T04:30:00.000Z', 15, 0); // Sunday 8 November 23:30 EST: still this week
  s.set('calf-raise', '2026-11-09T05:30:00.000Z', 15, 0); // Monday 9 November: next week
  s.set('goblet-squat', '2026-11-02T04:30:00.000Z', 10, 20); // Sunday 1 November 23:30 EST: last week
  const result = groups.week(one, { zone });
  assert.equal(result.week, '2026-11-02');
  assert.equal(result.basis, 'movement_pattern_default');
  assert.deepEqual(result.typicalRange, { min: 10, max: 20 });
  assert.deepEqual(result.items.map(x => [x.group, x.confirmedSets]), [
    ['quads', 4], ['glutes', 7], ['hamstrings', 3], ['chest', 1], ['shoulders', 1], ['triceps', 1], ['back', 5], ['biceps', 2], ['calves', 1]]);
  assert.deepEqual(result.unmapped, []);
  assert.deepEqual(groups.week(one, { zone, week: '2026-10-26' }).items.filter(x => x.confirmedSets).map(x => [x.group, x.confirmedSets]), [['quads', 1], ['glutes', 1]]);
  assert.deepEqual(groups.week(one, { zone, week: '2026-11-09' }).items.find(x => x.group === 'calves')!.confirmedSets, 1);
}));

test('status and heatmap intensity follow the typical range, which is configurable', () => withFixture(f => {
  const one = f.account('one');
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  for (let i = 0; i < 25; i++) s.set('goblet-squat', new Date(Date.parse('2026-11-02T14:00:00.000Z') + i * 60_000).toISOString(), 10, 20);
  for (let i = 0; i < 12; i++) s.set('supported-row', new Date(Date.parse('2026-11-03T14:00:00.000Z') + i * 60_000).toISOString(), 10, 20);
  const byGroup = (items: { group: string; status: string; intensity: number }[]) => Object.fromEntries(items.map(x => [x.group, [x.status, x.intensity]]));
  const defaults = byGroup(createMovementGroupStats(f.db, { now }).week(one, { zone }).items);
  assert.deepEqual([defaults.quads, defaults.back, defaults.calves], [['above', 1], ['within', 0.6], ['below', 0]]);
  const custom = createMovementGroupStats(f.db, { now, typicalRange: { min: 12, max: 30 } }).week(one, { zone });
  assert.deepEqual(custom.typicalRange, { min: 12, max: 30 });
  assert.deepEqual([byGroup(custom.items).quads, byGroup(custom.items).back], [['within', 0.83], ['within', 0.4]]);
  for (const typicalRange of [{ min: 5, max: 4 }, { min: -1, max: 4 }, { min: 1.5, max: 4 }, { min: 0, max: 0 }])
    assert.throws(() => createMovementGroupStats(f.db, { typicalRange }));
}));

test('a movement with no mapped pattern is counted under unmapped, never dropped', () => withFixture(f => {
  const one = f.account('one'), groups = createMovementGroupStats(f.db, { now });
  f.db.prepare('INSERT INTO exercises(id,data) VALUES(?,?)').run('invented-carry', JSON.stringify({ id: 'invented-carry', name: 'Invented carry' }));
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  f.db.prepare('INSERT INTO session_occurrences(account_id,session_id,id,item_id,exercise_id,position,target) VALUES(?,?,?,?,?,?,?)')
    .run(one, s.id, `${s.id}-invented-carry`, 'item-invented-carry', 'invented-carry', 9, '{}');
  s.set('invented-carry', '2026-11-03T14:00:00.000Z', 1, 20);
  s.set('invented-carry', '2026-11-03T14:01:00.000Z', 1, 20);
  s.set('goblet-squat', '2026-11-03T14:02:00.000Z', 10, 20);
  const result = groups.week(one, { zone });
  assert.deepEqual(result.unmapped, [{ exerciseId: 'invented-carry', confirmedSets: 2 }]);
  assert.equal(result.items.reduce((sum, x) => sum + x.confirmedSets, 0), 2, 'one squat set counts for quads and glutes');
}));
