import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrainingStatsService, weeklyStreak } from '../../src/training-stats/service.js';
import { withFixture } from './fixture.js';

// Wednesday 4 November 2026, noon UTC. New York left daylight saving time on Sunday 1 November.
const now = () => Date.parse('2026-11-04T12:00:00.000Z');
const zone = 'America/New_York';
const zeros = { completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0 };

test('empty buckets are present with zeros, oldest first, ending with the current week', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const series = stats.series(one, { bucket: 'week', zone, count: 4 });
  assert.deepEqual(series.items, ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'].map(start => ({ start, ...zeros })));
  assert.deepEqual(series.streak, { weeks: 0, activeThisWeek: false });
  assert.deepEqual(series.allTime, zeros);
  assert.deepEqual(series.units, { load: 'kg', volume: 'kg-repetitions' });
}));

test('weeks run Monday to Sunday in the zone, across a week edge and both clock changes', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T04:00:00.000Z');
  s.set('goblet-squat', '2026-11-02T04:30:00.000Z', 10, 20); // Sunday 23:30 EST: the week of 26 October
  s.set('goblet-squat', '2026-11-02T05:10:00.000Z', 8, 22.5); // Monday 00:10 EST: this week
  const spring = f.session(one, '2026-03-09T03:00:00.000Z');
  spring.set('floor-press', '2026-03-09T03:30:00.000Z', 5, 30); // Sunday 23:30 EDT, after the March change
  const items = stats.series(one, { bucket: 'week', zone, count: 40 }).items;
  const at = (start: string) => items.find(item => item.start === start)!;
  // The session finished at Sunday 23:00 EST, so it also belongs to the week of 26 October.
  assert.deepEqual(at('2026-10-26'), { start: '2026-10-26', completedSessions: 1, confirmedSets: 1, repetitions: 10, volumeKg: 200 });
  assert.deepEqual(at('2026-11-02'), { start: '2026-11-02', completedSessions: 0, confirmedSets: 1, repetitions: 8, volumeKg: 180 });
  assert.equal(at('2026-03-02').confirmedSets, 1);
  assert.equal(at('2026-03-09').confirmedSets, 0);
  assert.ok(items.every(item => /^\d{4}-\d\d-\d\d$/.test(item.start) && new Date(`${item.start}T12:00:00Z`).getUTCDay() === 1));
  // The same instants in UTC both fall on Monday 2 November.
  assert.deepEqual(stats.series(one, { bucket: 'week', zone: 'UTC', count: 1 }).items[0]!.confirmedSets, 2);
}));

test('month and year buckets use civil dates in the zone', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-01T03:00:00.000Z');
  s.set('supported-row', '2026-11-01T03:30:00.000Z', 10, 15); // 31 October 23:30 EDT
  s.set('supported-row', '2025-12-31T12:00:00.000Z', 10, 10);
  assert.deepEqual(stats.series(one, { bucket: 'month', zone, count: 3 }).items.map(x => [x.start, x.confirmedSets]),
    [['2026-09-01', 0], ['2026-10-01', 1], ['2026-11-01', 0]]);
  assert.deepEqual(stats.series(one, { bucket: 'month', zone: 'UTC', count: 1 }).items.map(x => [x.start, x.confirmedSets]), [['2026-11-01', 1]]);
  const years = stats.series(one, { bucket: 'year', zone, count: 2 });
  assert.deepEqual(years.items.map(x => [x.start, x.confirmedSets, x.volumeKg]), [['2025-01-01', 1, 100], ['2026-01-01', 1, 150]]);
  assert.deepEqual(stats.series(one, { bucket: 'month', zone, count: 1 }).items.length, 1);
}));

test('only confirmed sets count; draft and voided sets never do, and accounts stay separate', () => withFixture(f => {
  const one = f.account('one'), two = f.account('two'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-03T12:00:00.000Z', null);
  s.set('goblet-squat', '2026-11-03T12:01:00.000Z', 10, 20);
  s.set('goblet-squat', '2026-11-03T12:02:00.000Z', 10, 20, 'draft');
  s.set('goblet-squat', '2026-11-03T12:03:00.000Z', 10, 20, 'voided');
  f.session(two, '2026-11-03T12:00:00.000Z').set('goblet-squat', '2026-11-03T12:01:00.000Z', 1, 100);
  const series = stats.series(one, { bucket: 'week', zone, count: 1 });
  assert.deepEqual(series.items, [{ start: '2026-11-02', completedSessions: 0, confirmedSets: 1, repetitions: 10, volumeKg: 200 }]);
  assert.deepEqual(series.allTime, { completedSessions: 0, confirmedSets: 1, repetitions: 10, volumeKg: 200 });
  assert.deepEqual(series.streak, { weeks: 0, activeThisWeek: false }, 'an active session is not a finished workout');
}));

test('streak counts consecutive weeks with a finished workout; the current week never breaks it', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  for (const at of ['2026-10-05T15:00:00.000Z', '2026-10-13T15:00:00.000Z', '2026-10-24T15:00:00.000Z', '2026-10-27T15:00:00.000Z'])
    f.session(one, at);
  // One finished workout in each of the weeks of 5, 12, 19 and 26 October; none yet this week.
  assert.deepEqual(stats.series(one, { bucket: 'week', zone, count: 1 }).streak, { weeks: 4, activeThisWeek: false });
  f.session(one, '2026-11-03T15:00:00.000Z');
  assert.deepEqual(stats.series(one, { bucket: 'week', zone, count: 1 }).streak, { weeks: 5, activeThisWeek: true });
  assert.deepEqual(weeklyStreak([{ date: '2026-10-19' }, { date: '2026-11-02' }], '2026-11-04'), { weeks: 1, activeThisWeek: true }, 'a gap breaks it');
  assert.deepEqual(weeklyStreak([{ date: '2026-10-19' }], '2026-11-04'), { weeks: 0, activeThisWeek: false }, 'a whole missed week breaks it');
  assert.deepEqual(weeklyStreak([{ date: '2026-11-01' }], '2026-11-08'), { weeks: 1, activeThisWeek: false }, 'last week still counts on Sunday');
}));

test('a moved session never breaks the streak: completions count in the week they were finished', () => withFixture(f => {
  const one = f.account('one');
  // Planned Saturday 31 October, moved to and finished on Tuesday 3 November; the week of 19 October was trained too.
  f.session(one, '2026-10-21T15:00:00.000Z');
  f.session(one, '2026-11-03T15:00:00.000Z');
  assert.deepEqual(createTrainingStatsService(f.db, { now }).series(one, { bucket: 'week', zone, count: 1 }).streak, { weeks: 1, activeThisWeek: true });
}));

test('source sets with unknown load give null load figures and a coverage block', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-03T12:00:00.000Z');
  s.set('goblet-squat', '2026-11-03T12:01:00.000Z', 10, 20);
  s.sourceSet('calf-raise', '2026-11-03T12:02:00.000Z', 12);
  const week = stats.series(one, { bucket: 'week', zone, count: 2 });
  assert.deepEqual(week.items[1], { start: '2026-11-02', completedSessions: 1, confirmedSets: 2, repetitions: 22, volumeKg: null,
    coverage: { repetitionSets: 2, loadSets: 1, practiceSets: 0 } });
  assert.deepEqual(week.items[0], { start: '2026-10-26', ...zeros }, 'buckets without source sets keep the plain shape');
  s.sourceSet('calf-raise', '2026-11-03T12:03:00.000Z', null);
  assert.deepEqual(stats.series(one, { bucket: 'week', zone, count: 1 }).allTime, { completedSessions: 1, confirmedSets: 3, repetitions: null, volumeKg: null,
    coverage: { repetitionSets: 2, loadSets: 1, practiceSets: 1 } });
}, { sourceSets: true }));
