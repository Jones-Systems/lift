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
  const brief = (x: typeof result.items[number]) => [x.date, x.status, x.confirmedSets, x.heaviest && [x.heaviest.weightKg, x.heaviest.reps, x.heaviest.isRecord],
    x.e1rm && [x.e1rm.e1rmKg, x.e1rm.reps, x.e1rm.isRecord], x.volumeKg, x.mostReps!.reps];
  assert.deepEqual(result.items.map(brief), [
    ['2026-10-01', 'completed', 2, [25, 6, true], [30, 6, true], 350, 10],
    ['2026-10-08', 'completed', 1, [22.5, 4, false], [25.5, 4, false], 90, 4],
    ['2026-11-03', 'active', 2, [25.5, 15, true], null, 757.5, 15],
  ]);
  assert.deepEqual(result.items.map(x => x.sessionId), [a.id, b.id, active.id]);
  assert.deepEqual(stats.exerciseSeries(one, 'floor-press', { zone, limit: 2 }).items.map(x => x.date), ['2026-10-08', '2026-11-03'], 'limit keeps the newest');
  assert.deepEqual(stats.exerciseSeries(one, 'calf-raise', { zone, limit: 60 }).items, []);
  assert.throws(() => stats.exerciseSeries(one, 'unknown-movement', { zone, limit: 60 }), { status: 404 });
}));

test('a heavier set that lowers the estimated maximum is a weight record only', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  f.session(one, '2026-10-20T14:00:00.000Z').set('goblet-squat', '2026-10-20T14:01:00.000Z', 12, 20); // estimate 28
  f.session(one, '2026-10-27T14:00:00.000Z').set('goblet-squat', '2026-10-27T14:01:00.000Z', 3, 24); // estimate 26.4
  f.session(one, '2026-11-02T14:00:00.000Z').set('goblet-squat', '2026-11-02T14:01:00.000Z', 12, 22); // estimate 30.8
  assert.deepEqual(stats.exerciseSeries(one, 'goblet-squat', { zone, limit: 5 }).items.map(x => [x.heaviest!.weightKg, x.heaviest!.isRecord, x.e1rm!.e1rmKg, x.e1rm!.isRecord]),
    [[20, true, 28, true], [24, true, 26.4, false], [22, false, 30.8, true]]);
}));

test('a record belongs to the winning set and its day, not to every later set in the same workout', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const a = f.session(one, '2026-11-01T15:00:00.000Z', null), b = f.session(one, '2026-11-02T15:00:00.000Z');
  a.set('goblet-squat', '2026-11-01T15:01:00.000Z', 5, 20);
  const forty = b.set('goblet-squat', '2026-11-02T15:01:00.000Z', 5, 40);
  const thirty = a.set('goblet-squat', '2026-11-03T15:01:00.000Z', 5, 30); // resumed two days later, below the 40 kg set
  assert.deepEqual(stats.records(one, { zone, limit: 10 }).items.filter(x => x.kind === 'weight').map(x => x.weightKg), [40, 20]);
  const items = stats.exerciseSeries(one, 'goblet-squat', { zone, limit: 5 }).items;
  assert.deepEqual(items.map(x => [x.heaviest!.setId, x.heaviest!.date, x.heaviest!.isRecord, x.e1rm!.setId, x.e1rm!.isRecord]),
    [[thirty, '2026-11-03', false, thirty, false], [forty, '2026-11-02', true, forty, true]]);
}));

test('bodyweight sets keep their best repetitions beside loaded sets and are never a load of zero', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  f.session(one, '2026-10-20T14:00:00.000Z').set('calf-raise', '2026-10-20T14:01:00.000Z', 8, 10);
  f.session(one, '2026-10-27T14:00:00.000Z').set('calf-raise', '2026-10-27T14:01:00.000Z', 15, 0);
  const both = f.session(one, '2026-11-02T14:00:00.000Z');
  both.set('calf-raise', '2026-11-02T14:01:00.000Z', 6, 12); both.set('calf-raise', '2026-11-02T14:02:00.000Z', 18, 0);
  assert.deepEqual(stats.exerciseSeries(one, 'calf-raise', { zone, limit: 5 }).items.map(x => [x.heaviest?.weightKg ?? null, x.e1rm?.weightKg ?? null, x.volumeKg, x.mostReps!.reps, x.mostReps!.measuredLoad]),
    [[10, 10, 80, 8, true], [null, null, null, 15, false], [12, 12, 72, 18, false]]);
}));

test('the first set to reach a weight holds it; the e1RM is the best set, not the heaviest', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  const first = s.set('supported-row', '2026-11-02T14:01:00.000Z', 3, 30);
  s.set('supported-row', '2026-11-02T14:02:00.000Z', 5, 30);
  s.set('supported-row', '2026-11-02T14:03:00.000Z', 12, 27.5); // e1RM 38.5 beats 30 × 5 = 35
  const [point] = stats.exerciseSeries(one, 'supported-row', { zone, limit: 1 }).items;
  assert.deepEqual([point!.heaviest!.setId, point!.heaviest!.isRecord, point!.e1rm!.e1rmKg, point!.e1rm!.weightKg], [first, true, 38.5, 27.5]);
}));

test('a session with only unknown-load source sets has null load figures and coverage', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.sourceSet('dumbbell-hinge', '2026-11-02T14:01:00.000Z', 8);
  const ten = s.sourceSet('dumbbell-hinge', '2026-11-02T14:02:00.000Z', 10);
  const [point] = stats.exerciseSeries(one, 'dumbbell-hinge', { zone, limit: 5 }).items;
  assert.deepEqual({ ...point, sessionId: undefined }, { date: '2026-11-02', sessionId: undefined, status: 'completed', confirmedSets: 2,
    heaviest: null, e1rm: null, volumeKg: null, mostReps: { setId: ten, date: '2026-11-02', reps: 10, measuredLoad: false }, coverage: { repetitionSets: 2, loadSets: 0, practiceSets: 0 } });
}, { sourceSets: true }));
