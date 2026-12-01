import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer, type FormServer } from '../../src/server.js';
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

test('a moved session never breaks the streak: completions count where finished, and credits honour the original week', () => withFixture(f => {
  const one = f.account('one');
  // Planned Saturday 31 October, moved to and finished on Tuesday 3 November; the week of 19 October was trained too.
  f.session(one, '2026-10-21T15:00:00.000Z');
  f.session(one, '2026-11-03T15:00:00.000Z');
  assert.deepEqual(createTrainingStatsService(f.db, { now }).series(one, { bucket: 'week', zone, count: 1 }).streak, { weeks: 1, activeThisWeek: true });
  const seen: [string, string][] = [];
  const credited = createTrainingStatsService(f.db, { now, streakCredits: (accountId, z) => { seen.push([accountId, z]); return ['2026-10-31']; } });
  assert.deepEqual(credited.series(one, { bucket: 'week', zone, count: 1 }).streak, { weeks: 3, activeThisWeek: true });
  assert.deepEqual(seen, [[one, zone]]);
  assert.throws(() => createTrainingStatsService(f.db, { now, streakCredits: () => ['31/10/2026'] }).series(one, { bucket: 'week', zone, count: 1 }), { code: 'invalid_activity_date' });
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

// Actual server: authentication, the mount under /v1/stats, query validation and no entitlement check.
const origin = 'http://127.0.0.1:47851';
type Reply = { status: number; headers: Headers; body: any };
async function withServer(run: (request: (path: string, token?: string, body?: unknown, key?: string) => Promise<Reply>) => Promise<void>) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'training-stats-'));
  let server: FormServer | undefined;
  try {
    server = await createServer({ dbPath: join(root, 'server.sqlite'), baseURL: origin, secret: 'synthetic-training-stats-secret-over-32-chars',
      registration: { mode: 'allowlist', emails: ['stats@synthetic.invalid'] } });
    const active = server;
    await run(async (path, token, body, key = 'synthetic') => {
      const response = await active.handleRequest(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST',
        headers: { origin, 'content-type': 'application/json', 'idempotency-key': key, ...(token ? { authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), '192.0.2.50');
      const text = await response.text();
      return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    });
  } finally {
    try { await server?.close(); } finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); }
  }
}

test('the server mounts the routes for an unentitled account and rejects bad queries with 422', () => withServer(async request => {
  assert.equal((await request('/v1/stats/series?zone=UTC')).status, 401);
  const signup = await request('/api/auth/sign-up/email', undefined, { name: 'Synthetic', email: 'stats@synthetic.invalid', password: 'Synthetic-stats-password-12345' });
  assert.equal(signup.status, 200, JSON.stringify(signup.body));
  const token = signup.headers.get('set-auth-token')!; assert.ok(token);
  const entitlements = await request('/v1/entitlements', token);
  assert.equal(entitlements.status, 200); assert.deepEqual(entitlements.body.active, [], 'the account holds no entitlement');
  // Log one confirmed set through the real API.
  const plan = await request('/v1/plans', token, { name: 'Synthetic plan', minutes: 20,
    items: [{ id: 'squat', exerciseId: 'goblet-squat', setTarget: 2, repMin: 8, repMax: 10, targetKg: 20 }] }, 'plan');
  assert.equal(plan.status, 201, JSON.stringify(plan.body));
  const session = await request('/v1/workout-sessions', token, { planId: plan.body.id, expectedPlanRevision: plan.body.revision }, 'session');
  assert.equal(session.status, 201, JSON.stringify(session.body));
  const occurrenceId = session.body.occurrences[0].id;
  const set = await request(`/v1/workout-sessions/${session.body.id}/sets`, token,
    { occurrenceId, setNumber: 1, reps: 5, weightKg: 24, status: 'confirmed', expectedRevision: session.body.revision }, 'set');
  assert.equal(set.status, 201, JSON.stringify(set.body));
  const done = await request(`/v1/workout-sessions/${session.body.id}/complete`, token, { expectedRevision: set.body.sessionRevision }, 'complete');
  assert.equal(done.status, 200, JSON.stringify(done.body));

  const series = await request('/v1/stats/series?bucket=week&zone=UTC&count=2', token);
  assert.equal(series.status, 200, JSON.stringify(series.body));
  assert.equal(series.body.items.length, 2);
  assert.deepEqual({ ...series.body.items[1], start: undefined }, { start: undefined, completedSessions: 1, confirmedSets: 1, repetitions: 5, volumeKg: 120 });
  assert.deepEqual(series.body.streak, { weeks: 1, activeThisWeek: true });
  const records = await request('/v1/stats/records?zone=UTC', token);
  assert.equal(records.status, 200);
  assert.deepEqual(records.body.items.map((x: { kind: string; weightKg: number; e1rmKg: number; previousKg: null }) => [x.kind, x.weightKg, x.e1rmKg, x.previousKg]),
    [['e1rm', 24, 28, null], ['weight', 24, 28, null]]);
  const lift = await request('/v1/stats/exercises/goblet-squat/series?zone=UTC', token);
  assert.equal(lift.status, 200);
  assert.deepEqual(lift.body.items.map((x: { topWeightKg: number; topReps: number; e1rmKg: number; isRecord: boolean }) => [x.topWeightKg, x.topReps, x.e1rmKg, x.isRecord]), [[24, 5, 28, true]]);
  const groups = await request('/v1/stats/groups?zone=UTC', token);
  assert.equal(groups.status, 200);
  assert.deepEqual(groups.body.items.filter((x: { confirmedSets: number }) => x.confirmedSets > 0).map((x: { group: string }) => x.group), ['quads', 'glutes']);
  // The existing endpoint keeps its shape.
  const legacy = await request('/v1/stats', token);
  assert.deepEqual(Object.keys(legacy.body).sort(), ['byExercise', 'completedSessions', 'confirmedSets', 'includesActiveConfirmedSets', 'repetitions', 'units', 'volumeKg']);

  for (const path of ['/v1/stats/series', '/v1/stats/series?zone=Mars/Olympus', '/v1/stats/series?zone=', '/v1/stats/records?zone=Not_A_Zone',
    '/v1/stats/exercises/goblet-squat/series?zone=Nowhere/City', '/v1/stats/groups?zone=Bad/Zone']) {
    const reply = await request(path, token);
    assert.equal(reply.status, 422, path); assert.equal(reply.body.error.code, 'invalid_zone', path);
  }
  for (const path of ['/v1/stats/series?zone=UTC&bucket=day', '/v1/stats/series?zone=UTC&count=0', '/v1/stats/series?zone=UTC&count=105',
    '/v1/stats/series?zone=UTC&count=1.5', '/v1/stats/records?zone=UTC&limit=51', '/v1/stats/exercises/goblet-squat/series?zone=UTC&limit=61',
    '/v1/stats/records?zone=UTC&before=not-a-cursor', '/v1/stats/groups?zone=UTC&week=2026-11-03', '/v1/stats/groups?zone=UTC&week=2026-02-30']) {
    assert.equal((await request(path, token)).status, 422, path);
  }
  assert.equal((await request('/v1/stats/exercises/unknown-movement/series?zone=UTC', token)).status, 404);
}));
