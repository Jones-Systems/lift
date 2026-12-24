import assert from 'node:assert/strict';
import test from 'node:test';
import { Domain } from '../../src/domain.js';
import { createMovementGroupStats } from '../../src/training-stats/groups.js';
import { createTrainingStatsService } from '../../src/training-stats/service.js';
import { withFixture } from './fixture.js';

const LB = 0.45359237;
/** The app sends pounds as kilograms rounded to a gram, and shows loads to the nearest half unit. */
const fromLb = (value: number) => Math.round(value * LB * 1000) / 1000;
const showLb = (value: number) => Math.round(value / LB * 2) / 2;

test('editing or removing a set through the real write path changes every statistic on the next read', () => withFixture(f => {
  const one = f.account('one'), domain = new Domain(f.db), stats = createTrainingStatsService(f.db);
  const plan = domain.createPlan(one, { name: 'Synthetic plan', minutes: 20,
    items: [{ id: 'squat', exerciseId: 'goblet-squat', setTarget: 3, repMin: 5, repMax: 10, targetKg: 20 }] });
  const session = domain.startSession(one, plan.id, plan.revision), occurrenceId = session.occurrences[0]!.id;
  let revision = session.revision;
  const add = (setNumber: number, reps: number, weightKg: number) => {
    const result = domain.createSet(one, session.id, { occurrenceId, setNumber, reps, weightKg, status: 'confirmed', expectedRevision: revision });
    revision = result.sessionRevision; return result.set;
  };
  const read = () => {
    const week = stats.series(one, { bucket: 'week', zone: 'UTC', count: 1 });
    const lift = stats.exerciseSeries(one, 'goblet-squat', { zone: 'UTC', limit: 5 });
    return { sets: week.allTime.confirmedSets, volume: week.allTime.volumeKg,
      weights: stats.records(one, { zone: 'UTC', limit: 50 }).items.filter(x => x.kind === 'weight').map(x => [x.weightKg, x.previousKg]),
      top: lift.items[0]?.topWeightKg ?? null, quads: createMovementGroupStats(f.db).week(one, { zone: 'UTC' }).items[0]!.confirmedSets };
  };
  add(1, 10, 20);
  const typo = add(2, 5, 200);
  assert.deepEqual(read(), { sets: 2, volume: 1200, weights: [[200, 20], [20, null]], top: 200, quads: 2 });
  // The typo is corrected: the false record goes, and the true one takes its place.
  const fixed = domain.patchSet(one, session.id, typo.id, { expectedRevision: typo.revision, reps: 5, weightKg: 22, status: 'confirmed' });
  assert.deepEqual(read(), { sets: 2, volume: 310, weights: [[22, 20], [20, null]], top: 22, quads: 2 });
  domain.voidSet(one, session.id, typo.id, fixed.set.revision);
  assert.deepEqual(read(), { sets: 1, volume: 200, weights: [[20, null]], top: 20, quads: 1 });
}));

test('removing the set behind a records cursor is refused as invalid_cursor, so the app can reload the list', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db);
  const s = f.session(one, '2026-11-03T12:00:00.000Z');
  s.set('goblet-squat', '2026-11-03T12:01:00.000Z', 5, 20);
  const second = s.set('goblet-squat', '2026-11-03T12:02:00.000Z', 5, 25);
  const page = stats.records(one, { zone: 'UTC', limit: 2 });
  assert.ok(page.nextBefore);
  f.db.prepare("UPDATE performed_sets SET status='voided' WHERE id=?").run(second);
  assert.throws(() => stats.records(one, { zone: 'UTC', limit: 2, before: page.nextBefore! }), { code: 'invalid_cursor' });
}));

test('bodyweight sets add sets and reps, never load, volume or a record', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now: () => Date.parse('2026-11-04T12:00:00.000Z') });
  const s = f.session(one, '2026-11-03T12:00:00.000Z');
  s.set('calf-raise', '2026-11-03T12:01:00.000Z', 15, 0);
  s.set('calf-raise', '2026-11-03T12:02:00.000Z', 20, 0);
  assert.deepEqual(stats.series(one, { bucket: 'week', zone: 'UTC', count: 1 }).allTime, { completedSessions: 1, confirmedSets: 2, repetitions: 35, volumeKg: 0 });
  assert.deepEqual(stats.records(one, { zone: 'UTC', limit: 5 }).items, []);
  const [point] = stats.exerciseSeries(one, 'calf-raise', { zone: 'UTC', limit: 5 }).items;
  assert.deepEqual([point!.topWeightKg, point!.topReps, point!.e1rmKg, point!.volumeKg, point!.isWeightRecord, point!.isE1rmRecord], [0, 20, null, 0, false, false]);
  // Adding weight later starts the load records from that set, not from zero.
  s.set('calf-raise', '2026-11-03T12:03:00.000Z', 10, 10);
  assert.deepEqual(stats.records(one, { zone: 'UTC', limit: 5 }).items.map(x => [x.kind, x.weightKg, x.previousKg]), [['e1rm', 10, null], ['weight', 10, null]]);
}));

test('pounds survive the trip through kilograms: loads, volume and repeated weights read back exactly', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now: () => Date.parse('2026-11-04T12:00:00.000Z') });
  const s = f.session(one, '2026-11-03T12:00:00.000Z');
  for (let i = 0; i < 5; i++) s.set('goblet-squat', `2026-11-03T12:0${i}:00.000Z`, 5, fromLb(135));
  s.set('goblet-squat', '2026-11-03T12:06:00.000Z', 1, fromLb(137.5));
  const items = stats.records(one, { zone: 'UTC', limit: 10 }).items;
  assert.deepEqual(items.filter(x => x.kind === 'weight').map(x => [showLb(x.weightKg), x.previousKg === null ? null : showLb(x.previousKg)]), [[137.5, 135], [135, null]],
    'the same pound weight five times is one record');
  assert.equal(showLb(items.find(x => x.kind === 'e1rm')!.e1rmKg!), 157.5); // 135 × (1 + 5/30)
  assert.equal(showLb(stats.series(one, { bucket: 'week', zone: 'UTC', count: 1 }).allTime.volumeKg!), 135 * 25 + 137.5);
  for (let lb = 1; lb <= 1100; lb++) assert.equal(showLb(fromLb(lb)), lb);
}));

test('one instant lands in the right week from UTC-10 to UTC+14, and a week can span two years', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now: () => Date.parse('2026-01-02T12:00:00.000Z') });
  const at = '2025-12-28T18:35:00.000Z'; // Sunday in Honolulu and UTC; already Monday 29 December in Kolkata and Kiritimati
  f.session(one, at, at).set('goblet-squat', at, 5, 20);
  const weeks = (zone: string) => stats.series(one, { bucket: 'week', zone, count: 2 }).items.map(x => [x.start, x.completedSessions, x.confirmedSets]);
  for (const zone of ['Pacific/Honolulu', 'UTC']) assert.deepEqual(weeks(zone), [['2025-12-22', 1, 1], ['2025-12-29', 0, 0]], zone);
  for (const zone of ['Asia/Kolkata', 'Pacific/Kiritimati']) assert.deepEqual(weeks(zone), [['2025-12-22', 0, 0], ['2025-12-29', 1, 1]], zone);
  assert.deepEqual(stats.series(one, { bucket: 'week', zone: 'UTC', count: 1 }).streak, { weeks: 1, activeThisWeek: false });
  assert.deepEqual(stats.series(one, { bucket: 'year', zone: 'Asia/Kolkata', count: 2 }).items.map(x => [x.start, x.confirmedSets]), [['2025-01-01', 1], ['2026-01-01', 0]]);
}));
