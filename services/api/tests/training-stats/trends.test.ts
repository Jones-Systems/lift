import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { createServer, type FormServer } from '../../src/server.js';
import type { Sqlite } from '../../src/storage.js';
import { trendsQuery } from '../../src/training-stats/schemas.js';
import { readTrends } from '../../src/training-stats/trends.js';
import { createFixture, withFixture } from './fixture.js';

const query = (value: Record<string, string> = {}) => trendsQuery({ zone: 'America/New_York', ...value });

test('a set removed on another device while the figures are being read changes all of them or none', () => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'trends-')), path = join(root, 'trends.sqlite');
  const f = createFixture({ path }), other = new Database(path);
  try {
    f.db.pragma('journal_mode = WAL');
    const one = f.account('one'), s = f.session(one, '2026-11-03T14:00:00.000Z', null), now = () => Date.parse('2026-11-04T12:00:00.000Z');
    const ids = Array.from({ length: 15 }, (_, i) => s.set('goblet-squat', `2026-11-03T14:${10 + i}:00.000Z`, 8, 40 + i)); // 40 to 54 kg
    const figures = (db: Sqlite) => { const x = readTrends(db, one, query(), { now }); return [x.records.items[0]!.weightKg, x.exercise!.items[0]!.heaviest!.weightKg,
      x.series.items.at(-1)!.confirmedSets, x.series.allTime.confirmedSets, x.groups.items[0]!.confirmedSets, x.exercises[0]!.confirmedSets]; };
    let reads = 0; figures(new Proxy(f.db, { get: (target, key) => { if (key === 'prepare') reads++; const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value; } }));
    assert.ok(reads > 6);
    for (let edit = 2; edit <= reads; edit++) {
      const before = figures(f.db); let n = 0;
      const during = new Proxy(f.db, { get: (target, key) => {
        if (key === 'prepare' && ++n === edit) other.prepare("UPDATE performed_sets SET status='voided' WHERE id=?").run(ids.at(-1));
        const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
      } });
      const answer = figures(during), after = figures(f.db);
      assert.deepEqual([after[0], after[1], after[2]], [53, 53, 14], 'the next answer has the change everywhere');
      assert.deepEqual(answer, answer[0] === before[0] ? before : after, `removed before read ${edit}`);
      other.prepare("UPDATE performed_sets SET status='confirmed' WHERE id=?").run(ids.at(-1));
    }
  } finally { other.close(); f.close(); rmSync(root, { recursive: true, force: true }); }
});

test('today, the streak and the muscle-group week are the same on every range and follow one clock reading', () => withFixture(f => {
  const one = f.account('one'); f.session(one, '2026-12-15T15:00:00.000Z').set('goblet-squat', '2026-12-15T15:01:00.000Z', 5, 20);
  const read = (bucket: string, at: string) => { const x = readTrends(f.db, one, query({ bucket }), { now: () => Date.parse(at) }); return [x.today, x.series.streak, x.groups.week]; };
  for (const bucket of ['week', 'month', 'year']) {
    assert.deepEqual(read(bucket, '2026-12-28T04:59:30.000Z'), ['2026-12-27', { weeks: 1, activeThisWeek: false }, '2026-12-21'], bucket);
    assert.deepEqual(read(bucket, '2026-12-28T05:00:30.000Z'), ['2026-12-28', { weeks: 0, activeThisWeek: false }, '2026-12-28'], bucket);
  }
  let ticks = 0; // midnight passes while reading
  const x = readTrends(f.db, one, query(), { now: () => Date.parse(ticks++ ? '2026-12-28T05:00:30.000Z' : '2026-12-28T04:59:59.000Z') });
  assert.deepEqual([x.today, x.series.items.at(-1)!.start, x.groups.week], ['2026-12-27', '2026-12-21', '2026-12-21']);
}));

test('the chosen movement stays while it has a set, and an empty account gets empty figures', () => withFixture(f => {
  const one = f.account('one'), two = f.account('two'), s = f.session(one, '2026-11-03T14:00:00.000Z');
  s.set('goblet-squat', '2026-11-03T14:01:00.000Z', 5, 20); s.set('goblet-squat', '2026-11-03T14:02:00.000Z', 5, 20);
  const row = s.set('supported-row', '2026-11-03T14:03:00.000Z', 5, 20), read = () => readTrends(f.db, one, query({ exercise: 'supported-row' }));
  assert.deepEqual(read().exercises, [{ exerciseId: 'goblet-squat', confirmedSets: 2 }, { exerciseId: 'supported-row', confirmedSets: 1 }]);
  assert.equal(read().exercise!.exerciseId, 'supported-row');
  f.db.prepare("UPDATE performed_sets SET status='voided' WHERE id=?").run(row);
  assert.equal(read().exercise!.exerciseId, 'goblet-squat');
  const empty = readTrends(f.db, two, query());
  assert.deepEqual([empty.exercise, empty.exercises, empty.records.items, empty.records.hasMore, empty.series.allTime.confirmedSets], [null, [], [], false, 0]);
}));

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
      const response = await active.handleRequest(new Request(origin + path, { method: body === undefined ? 'GET' : path === '/v1/me/progress-favorites' ? 'PUT' : 'POST',
        headers: { origin, 'content-type': 'application/json', 'idempotency-key': key, ...(token ? { authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), '192.0.2.50');
      const text = await response.text();
      return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
    });
  } finally {
    try { await server?.close(); } finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); }
  }
}

test('the server mounts the route for an unentitled account and rejects bad queries with 422', () => withServer(async request => {
  assert.equal((await request('/v1/stats/trends?zone=UTC')).status, 401);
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

  const trends = await request('/v1/stats/trends?bucket=month&zone=UTC&count=2&exercise=calf-raise', token);
  assert.equal(trends.status, 200, JSON.stringify(trends.body)); assert.equal(trends.headers.get('cache-control'), 'no-store');
  assert.deepEqual(Object.keys(trends.body).sort(), ['exercise', 'exercises', 'favorites', 'groups', 'records', 'series', 'today', 'zone']);
  assert.deepEqual([trends.body.series.bucket, trends.body.series.items.length], ['month', 2]);
  assert.deepEqual({ ...trends.body.series.items[1], start: undefined }, { start: undefined, completedSessions: 1, confirmedSets: 1, repetitions: 5, volumeKg: 120 });
  assert.deepEqual(trends.body.series.streak, { weeks: 1, activeThisWeek: true });
  assert.deepEqual(trends.body.records.items.map((x: { kind: string; weightKg: number; e1rmKg: number; previousKg: null }) => [x.kind, x.weightKg, x.e1rmKg, x.previousKg]),
    [['e1rm', 24, 28, null], ['weight', 24, 28, null]]);
  assert.equal(trends.body.exercise.exerciseId, 'goblet-squat', 'a movement never logged falls back to the most logged one');
  assert.deepEqual(trends.body.groups.items.filter((x: { confirmedSets: number }) => x.confirmedSets > 0).map((x: { group: string }) => x.group), ['quads', 'glutes']);
  const path = '/v1/me/progress-favorites';
  assert.deepEqual(trends.body.favorites, { revision: 0, order: [] });
  const input = { expectedRevision: 0, order: ['goblet-squat'] };
  assert.equal((await request(path, undefined, input)).status, 401);
  assert.equal((await request(path, token, { ...input, order: ['goblet-squat', 'goblet-squat'] })).status, 422);
  assert.equal((await request(path, token, { ...input, order: ['missing'] })).status, 404);
  const saved = await request(path, token, input);
  assert.deepEqual(saved.body, { revision: 1, order: input.order });
  assert.equal((await request(path, token, { expectedRevision: 0, order: [] })).status, 409);
  assert.deepEqual((await request('/v1/stats/trends?zone=UTC', token)).body.favorites, saved.body);
  assert.deepEqual((await request(path, token, { expectedRevision: 1, order: [] })).body, { revision: 2, order: [] });
  // The existing endpoint keeps its shape.
  const legacy = await request('/v1/stats', token);
  assert.deepEqual(Object.keys(legacy.body).sort(), ['byExercise', 'completedSessions', 'confirmedSets', 'includesActiveConfirmedSets', 'repetitions', 'units', 'volumeKg']);

  for (const query of ['', '?zone=', '?zone=Mars/Olympus']) {
    const reply = await request(`/v1/stats/trends${query}`, token);
    assert.equal(reply.status, 422, query); assert.equal(reply.body.error.code, 'invalid_zone', query);
  }
  for (const query of ['bucket=day', 'count=0', 'count=105', 'count=1.5', 'records=0', 'records=501', 'exercise=%25'])
    assert.equal((await request(`/v1/stats/trends?zone=UTC&${query}`, token)).status, 422, query);
}));
