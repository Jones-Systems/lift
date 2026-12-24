import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrainingStatsService } from '../../src/training-stats/service.js';
import { withFixture } from './fixture.js';

const now = () => Date.parse('2026-11-04T12:00:00.000Z');
const zone = 'America/New_York';

test('one point per finished or active session with a confirmed set, oldest first', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const a = f.session(one, '2026-10-01T23:30:00.000Z'); // 1 October 19:30 EDT
  a.set('floor-press', '2026-10-01T23:31:00.000Z', 10, 20);
  a.set('floor-press', '2026-10-01T23:32:00.000Z', 6, 25);
  a.set('goblet-squat', '2026-10-01T23:33:00.000Z', 10, 40); // another movement
  const b = f.session(one, '2026-10-08T14:00:00.000Z');
  b.set('floor-press', '2026-10-08T14:01:00.000Z', 4, 22.5); // lighter: not a record
  const empty = f.session(one, '2026-10-12T14:00:00.000Z');
  empty.set('floor-press', '2026-10-12T14:01:00.000Z', 8, 30, 'draft'); // no confirmed set: no point
  const active = f.session(one, '2026-11-03T14:00:00.000Z', null);
  active.set('floor-press', '2026-11-03T14:01:00.000Z', 15, 25);
  active.set('floor-press', '2026-11-03T14:02:00.000Z', 15, 25.5);
  const result = stats.exerciseSeries(one, 'floor-press', { zone, limit: 60 });
  assert.equal(result.exerciseId, 'floor-press');
  assert.deepEqual(result.items.map(x => ({ ...x, sessionId: undefined })), [
    { date: '2026-10-01', sessionId: undefined, status: 'completed', confirmedSets: 2, topWeightKg: 25, topReps: 6, e1rmKg: 30, volumeKg: 350, isRecord: true },
    { date: '2026-10-08', sessionId: undefined, status: 'completed', confirmedSets: 1, topWeightKg: 22.5, topReps: 4, e1rmKg: 25.5, volumeKg: 90, isRecord: false },
    { date: '2026-11-03', sessionId: undefined, status: 'active', confirmedSets: 2, topWeightKg: 25.5, topReps: 15, e1rmKg: null, volumeKg: 757.5, isRecord: true },
  ]);
  assert.deepEqual(result.items.map(x => x.sessionId), [a.id, b.id, active.id]);
  assert.deepEqual(stats.exerciseSeries(one, 'floor-press', { zone, limit: 2 }).items.map(x => x.date), ['2026-10-08', '2026-11-03'], 'limit keeps the newest');
  assert.deepEqual(stats.exerciseSeries(one, 'calf-raise', { zone, limit: 60 }).items, []);
  assert.throws(() => stats.exerciseSeries(one, 'unknown-movement', { zone, limit: 60 }), { status: 404 });
}));

test('the top set breaks weight ties by repetitions; the e1RM is the best set, not the top set', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.set('supported-row', '2026-11-02T14:01:00.000Z', 3, 30);
  s.set('supported-row', '2026-11-02T14:02:00.000Z', 5, 30);
  s.set('supported-row', '2026-11-02T14:03:00.000Z', 12, 27.5); // e1RM 38.5 beats 30 × 5 = 35
  const [point] = stats.exerciseSeries(one, 'supported-row', { zone, limit: 1 }).items;
  assert.deepEqual([point!.topWeightKg, point!.topReps, point!.e1rmKg], [30, 5, 38.5]);
}));

test('a session with only unknown-load source sets has null load figures and coverage', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.sourceSet('dumbbell-hinge', '2026-11-02T14:01:00.000Z', 8);
  s.sourceSet('dumbbell-hinge', '2026-11-02T14:02:00.000Z', 10);
  const [point] = stats.exerciseSeries(one, 'dumbbell-hinge', { zone, limit: 5 }).items;
  assert.deepEqual({ ...point, sessionId: undefined }, { date: '2026-11-02', sessionId: undefined, status: 'completed', confirmedSets: 2,
    topWeightKg: null, topReps: 10, e1rmKg: null, volumeKg: null, isRecord: false, coverage: { repetitionSets: 2, loadSets: 0, practiceSets: 0 } });
}, { sourceSets: true }));
