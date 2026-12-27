import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { createServer, type FormServer, type ServerConfig } from '../../src/server.js';
import { migrations } from '../../src/storage.js';
import type { SuppressionLedger } from '../../src/lifecycle/types.js';
import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import {
  movementAssessmentInputSchema, MOVEMENT_ASSESSMENT_SCHEMA_VERSION, type UnscoredReviewRecord, type UnscoredReviewV2,
} from '../../src/movement-assessments/schemas.js';
import { buildMovementCapabilities, trendOf, type RollupRow } from '../../src/movement-assessments/capabilities.js';
import { containsMedia } from '../../src/movement-assessments/media-guard.js';
import { buildAccountExport } from '../../src/lifecycle/export.js';
import { copyMigratedTemplate } from '../template-db.js';
import { decodeMovementAssessment as decodeInstalled } from './installed-app-decoder.js';

const baseURL = 'http://127.0.0.1:47835';
const emails = ['movement-one@synthetic.invalid', 'movement-two@synthetic.invalid'];
const path = '/v1/movement-assessments';
const ledger: SuppressionLedger = {
  currentSequence: () => 0, lookup: () => null, reconcileRestore: () => 0,
  recordDisable: () => { throw new Error('Synthetic fixture does not issue disable records'); },
};

const calibrated = (changes: Record<string, unknown> = {}) => ({
  cameraView: 'side', fps: 30, trackerMode: 'pose_and_plate', plateCalibrated: true, plateDiameterMm: 450,
  protocolFingerprint: 'side-30-plate-450-v1', ...changes,
});
const uncalibrated = (changes: Record<string, unknown> = {}) => ({
  cameraView: 'side', fps: 30, trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null,
  protocolFingerprint: 'side-30-pose-v1', ...changes,
});
const rep = (index: number, changes: Record<string, unknown> = {}) => ({
  repIndex: index, bottomKneeAngleDeg: 78, bottomThighAngleDeg: -4, torsoLeanDeg: 38, eccentricSec: 2.1, pauseSec: 0.3,
  concentricSec: 1.1, horizontalDriftPct: 2.4, horizontalDriftCm: 3.1, meanVelocityMs: 0.52, status: 'pass', ...changes,
});
const issue = (code: string, changes: Record<string, unknown> = {}) => ({
  code, severity: 'medium', title: code.replace(/_/g, ' '), cue: 'Brace and keep the bar over mid-foot.', reps: [1], ...changes,
});
/** A calibrated post-clip squat. `overall` drives the headline score, `issues` the fault list. */
function assessment(changes: Record<string, unknown> = {}, overall = 72, issues: string[] = []) {
  return {
    schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: 'High-bar squat', workoutSessionId: 'session-1',
    exerciseOccurrenceId: 'occurrence-1', setId: 'set-1', setRevision: 2, bodyScanId: '0b6f8a2e-1c1d-4c55-9f00-000000000001',
    captureMode: 'post_clip', captureProtocol: calibrated(),
    summary: {
      repCount: 2, validFrameRatio: 0.96, avgBottomKneeAngleDeg: 78, avgBottomThighAngleDeg: -4, avgTorsoLeanDeg: 38,
      avgEccentricSec: 2.1, avgConcentricSec: 1.1, maxHorizontalDriftPct: 3.2, maxHorizontalDriftCm: 4.1,
      meanConcentricVelocityMs: 0.52, velocityLossPct: 6,
    },
    reps: [rep(1), rep(2, { status: 'warn' })],
    barPathSummary: [
      { x: 0.5, y: 0.1, phase: 'eccentric', repIndex: 1 }, { x: 0.51, y: 0.8, phase: 'eccentric', repIndex: 1 },
      { x: 0.5, y: 0.1, phase: 'concentric', repIndex: 1 },
    ],
    critique: { strengths: ['Consistent depth'], issues: issues.map(code => issue(code)), proportionAdjusted: true },
    capability: { depthConsistency: 80, tempoControl: 70, barPathEfficiency: 75, romScore: 88, overallScore: overall },
    ...changes,
  };
}

type Request = { method?: string; token?: string; body?: unknown; key?: string; contentType?: string; raw?: string };
function client(backend: FormServer) {
  const request = async (target: string, { method = 'GET', token, body, key, contentType = 'application/json', raw }: Request = {}) => {
    const response = await backend.handleRequest(new Request(baseURL + target, {
      method,
      headers: { origin: baseURL, 'content-type': contentType, ...(key ? { 'idempotency-key': key } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(raw !== undefined ? { body: raw } : body === undefined ? {} : { body: JSON.stringify(body) }),
    }), '192.0.2.35');
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const signup = async (email: string) => {
    const response = await backend.handleRequest(new Request(baseURL + '/api/auth/sign-up/email', {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Synthetic movement member', email, password: 'Synthetic-movement-password-1234' }),
    }), '192.0.2.35');
    assert.equal(response.status, 200, await response.clone().text());
    const token = response.headers.get('set-auth-token'); assert.ok(token);
    assert.equal((await request('/v1/me', { token })).status, 200);
    return token;
  };
  return { request, signup, backend };
}

async function fixture(run: (f: ReturnType<typeof client>) => Promise<void>, overrides: Partial<ServerConfig> = {}) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'movement-assessments-')); chmodSync(root, 0o700);
  let backend: FormServer | undefined;
  try {
    const dbPath = join(root, 'synthetic.sqlite');
    copyMigratedTemplate(dbPath, 'body-server-7', migrations);
    if (overrides.lifecycle) {
      const seed = new Database(dbPath);
      try { seed.pragma('foreign_keys = ON'); seed.exec(lifecycleMigration.sql); } finally { seed.close(); }
    }
    backend = await createServer({ dbPath, baseURL, secret: 'synthetic-movement-secret-more-than-32-characters',
      registration: { mode: 'allowlist', emails }, ...overrides });
    await run(client(backend));
  } finally {
    try { if (backend?.db.open) await backend.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
}

const tables = (f: { backend: FormServer }) => (f.backend.db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'movement_assessment*' ORDER BY name").all() as { name: string }[])
  .map(row => row.name);
let keyCounter = 0;
const save = (f: ReturnType<typeof client>, token: string, body: unknown, key = `movement-save-${++keyCounter}`) =>
  f.request(path, { method: 'POST', token, body, key });

test('a plain server gains no movement tables until the first save', () => fixture(async f => {
  assert.deepEqual(tables(f), []);
  const token = await f.signup(emails[0]!);
  assert.deepEqual(tables(f), []);
  // Reads, refused writes and deletes before the first save leave the schema untouched and read as empty.
  assert.deepEqual((await f.request(path, { token })).body, { items: [] });
  const empty = await f.request(`${path}/capabilities`, { token });
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.exercises, []);
  assert.equal(empty.body.schema, 'form.movement-capabilities/v1');
  assert.equal((await f.request(`${path}/00000000-0000-4000-8000-000000000000`, { token })).status, 404);
  assert.equal((await f.request(`${path}/00000000-0000-4000-8000-000000000000`, { method: 'DELETE', token, key: 'movement-delete-0' })).status, 404);
  assert.equal((await save(f, token, assessment({ photo: 'x' }))).status, 422);
  assert.deepEqual(tables(f), []);
}));

test('save, read, list, filter and delete round-trip with idempotent keys', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const first = await save(f, token, assessment(), 'movement-save-a');
  assert.equal(first.status, 201);
  assert.deepEqual(tables(f), ['movement_assessment_receipts', 'movement_assessments']);
  assert.match(first.body.id, /^[0-9a-f-]{36}$/);
  assert.match(first.body.accountId, /^[0-9a-f-]{36}$/);
  assert.equal(first.body.schemaVersion, MOVEMENT_ASSESSMENT_SCHEMA_VERSION);
  assert.match(first.body.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  const { id, accountId, createdAt, ...echoed } = first.body;
  assert.ok(id && accountId && createdAt);
  assert.deepEqual(echoed, assessment());

  const replay = await save(f, token, assessment(), 'movement-save-a');
  assert.equal(replay.status, 201);
  assert.equal(replay.body.id, first.body.id);
  assert.equal((await save(f, token, assessment({ exerciseLabel: 'Changed' }), 'movement-save-a')).status, 409);
  assert.equal((f.backend.db.prepare('SELECT count(*) AS n FROM movement_assessments').get() as { n: number }).n, 1);

  const second = await save(f, token, assessment({ exerciseKind: 'deadlift', workoutSessionId: 'session-2', captureMode: 'live' }));
  assert.equal(second.status, 201);
  const third = await save(f, token, assessment({ exerciseKind: 'squat', workoutSessionId: 'session-2' }));
  assert.equal(third.status, 201);

  assert.deepEqual((await f.request(path, { token })).body.items.map((item: { id: string }) => item.id), [third.body.id, second.body.id, first.body.id]);
  const ids = async (query: string) => (await f.request(`${path}?${query}`, { token })).body.items.map((item: { id: string }) => item.id);
  assert.deepEqual(await ids('exerciseKind=deadlift'), [second.body.id]);
  assert.deepEqual(await ids('workoutSessionId=session-2'), [third.body.id, second.body.id]);
  assert.deepEqual(await ids('exerciseKind=squat&workoutSessionId=session-2'), [third.body.id]);
  assert.deepEqual(await ids('limit=1'), [third.body.id]);
  for (const bad of ['limit=0', 'limit=201', 'exerciseKind=curl', 'ownerId=x', 'limit=1&limit=2']) {
    const response = await f.request(`${path}?${bad}`, { token });
    assert.equal(response.status, 422, bad);
    assert.equal(response.body.error.code, 'movement_assessment_invalid_input');
  }

  const fetched = await f.request(`${path}/${first.body.id}`, { token });
  assert.equal(fetched.status, 200);
  assert.deepEqual(fetched.body, first.body);
  assert.equal((await f.request(`${path}/not-a-uuid`, { token })).status, 404);

  assert.deepEqual((await f.request(`${path}/${third.body.id}`, { method: 'DELETE', token, key: 'movement-delete-3' })).body,
    { deleted: true, id: third.body.id });
  assert.equal((await f.request(`${path}/${third.body.id}`, { method: 'DELETE', token, key: 'movement-delete-3' })).status, 200);
  assert.equal((await f.request(`${path}/${third.body.id}`, { method: 'DELETE', token, key: 'movement-delete-4' })).status, 404);
  assert.equal((await f.request(`${path}/${third.body.id}`, { token })).status, 404);
  assert.equal((await f.request(`${path}/${first.body.id}`, { method: 'DELETE', token })).status, 400);
  assert.equal((f.backend.db.prepare('SELECT count(*) AS n FROM movement_assessments').get() as { n: number }).n, 2);
}));

test('a filmed squat can retry without shape under the same key and reopen the exact receipt', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const key = 'filmed-squat';
  const refused = await save(f, token, assessment({ captureProtocol: calibrated({ aspectRatio: 1.7778 }) }), key);
  assert.equal(refused.status, 422);
  assert.equal(refused.body.error.code, 'movement_assessment_invalid_input');
  assert.deepEqual(tables(f), [], 'the first attempt must not reserve the key or keep a result');
  const retry = await save(f, token, assessment(), key);
  assert.equal(retry.status, 201);
  const { id, accountId, createdAt, ...echo } = retry.body;
  assert.ok(id && accountId && createdAt);
  assert.deepEqual(echo, assessment());
  assert.deepEqual(decodeInstalled(retry.body), retry.body);
  assert.deepEqual((await save(f, token, assessment(), key)).body, retry.body);
  assert.deepEqual((await f.request(`${path}/${id}`, { token })).body, retry.body);
  assert.deepEqual((await f.request(path, { token })).body, { items: [retry.body] });
}));

test('rollback to the pre-review API leaves a 53-rep press and mixed history readable on Dec 23', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const db = f.backend.db;
  // The previous API (9d3aef95) writes seven positional values, even on an upgraded database.
  db.exec(`CREATE TABLE movement_assessments (
    id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
    exercise_kind TEXT NOT NULL, workout_session_id TEXT, protocol_fingerprint TEXT NOT NULL,
    assessment TEXT NOT NULL CHECK(json_valid(assessment) AND length(assessment) <= 49152), created_at TEXT NOT NULL);
    CREATE TABLE movement_assessment_receipts (
    account_id TEXT NOT NULL REFERENCES form_accounts(id), key TEXT NOT NULL, intent_hash TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN('save','delete')), assessment_id TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY(account_id, key));`);
  const owner = (await f.request('/v1/me', { token })).body.accountId;
  const oldSave = (id: string) => {
    const input = assessment(), createdAt = '2026-12-23T10:00:00.000Z';
    db.prepare('INSERT INTO movement_assessments VALUES(?,?,?,?,?,?,?)')
      .run(id, owner, input.exerciseKind, input.workoutSessionId, input.captureProtocol.protocolFingerprint, JSON.stringify(input), createdAt);
    return { id, accountId: owner, createdAt, ...input };
  };
  const old = oldSave('0b6f8a2e-1c1d-4c55-9f00-000000000001');
  assert.deepEqual((await f.request(`${path}?include=review`, { token })).body.items, [old]);
  const press = assessment({ exerciseKind: 'bench_press', captureProtocol: calibrated({ aspectRatio: 1.7778 }),
    summary: { ...assessment().summary, repCount: 50, totalRepCount: 53, avgBottomElbowAngleDeg: 90 },
    reps: Array.from({ length: 50 }, (_, i) => rep(i + 1, { bottomElbowAngleDeg: i % 2 ? 100 : 80 })) });
  const saved = await f.request(`${path}?include=review`, { method: 'POST', token, body: press, key: 'review' });
  assert.equal(saved.status, 201);
  assert.deepEqual(tables(f), ['movement_assessment_receipts', 'movement_assessments']);
  const { id, accountId, createdAt } = saved.body;
  const expected = { ...press, id, accountId, createdAt, captureProtocol: calibrated(),
    summary: { ...assessment().summary, repCount: 50 }, reps: Array.from({ length: 50 }, (_, i) => rep(i + 1)) };

  // Frozen read, list and recordOf from movement-assessments/assessments.ts at 9d3aef95.
  // Those routes return the stored JSON directly, without today's response projection.
  type Row = { id: string; account_id: string; assessment: string; created_at: string };
  const recordOf = (row: Row) => ({ id: row.id, accountId: row.account_id, createdAt: row.created_at, ...JSON.parse(row.assessment) });
  const one = db.prepare('SELECT id, account_id, assessment, created_at FROM movement_assessments WHERE account_id=? AND id=?')
    .get(accountId, id) as Row;
  const rows = db.prepare('SELECT id, account_id, assessment, created_at FROM movement_assessments WHERE account_id=? ORDER BY created_at DESC, rowid DESC LIMIT ?')
    .all(accountId, 50) as Row[];
  assert.deepEqual(decodeInstalled(recordOf(one)), expected);
  assert.deepEqual(rows.map(recordOf).map(decodeInstalled), [expected, old]);
  assert.deepEqual((await f.request(`${path}/${id}?include=review`, { token })).body, { ...press, id, accountId, createdAt });
  const rolledBack = oldSave('0b6f8a2e-1c1d-4c55-9f00-000000000002');
  for (const item of [old, rolledBack]) {
    assert.deepEqual(db.prepare('SELECT protocol_fingerprint, review_json FROM movement_assessments WHERE id=?').get(item.id),
      { protocol_fingerprint: item.captureProtocol.protocolFingerprint, review_json: null });
  }
  assert.deepEqual((await f.request(`${path}?include=review`, { token })).body, { items: [saved.body, rolledBack, old] });
}));

test('the installed app can read newer checks and its save and delete replies stay exact', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const legacy = assessment({ exerciseKind: 'bench_press' });
  const oldSave = await save(f, token, legacy, 'original');
  const { id, accountId, createdAt, ...echo } = oldSave.body;
  assert.ok(id && accountId && createdAt);
  assert.deepEqual(echo, legacy);
  assert.deepEqual(decodeInstalled(oldSave.body), oldSave.body);
  assert.deepEqual((await save(f, token, legacy, 'original')).body, oldSave.body);

  const detailed = { ...legacy, captureProtocol: calibrated({ aspectRatio: 1.7778 }),
    summary: { ...legacy.summary, repCount: 50, totalRepCount: 53, avgBottomElbowAngleDeg: 90 },
    reps: Array.from({ length: 50 }, (_, i) => rep(i + 1, { bottomElbowAngleDeg: i % 2 ? 180 : 0 })),
    critique: { ...legacy.critique, strengths: Array(8).fill('Steady') } };
  const command = { method: 'POST', token, body: detailed, key: 'long-press' };
  const saved = await f.request(`${path}?include=review`, command);
  assert.equal(saved.status, 201);
  const { id: newId, createdAt: newDate } = saved.body;
  assert.deepEqual(saved.body, { ...detailed, id: newId, accountId, createdAt: newDate });
  assert.throws(() => decodeInstalled(saved.body), { code: 'invalid_response' });
  const expected = { ...legacy, id: newId, createdAt: newDate, accountId, summary: { ...legacy.summary, repCount: 50 },
    reps: Array.from({ length: 50 }, (_, i) => rep(i + 1)), critique: detailed.critique };
  assert.throws(() => decodeInstalled({ ...expected, summary: detailed.summary }), { code: 'invalid_response' });
  assert.throws(() => decodeInstalled({ ...expected, reps: detailed.reps }), { code: 'invalid_response' });
  const replay = await f.request(path, command);
  assert.equal(replay.status, 422);
  assert.equal(replay.body.error.code, 'movement_assessment_invalid_input');
  const read = await f.request(`${path}/${newId}`, { token });
  assert.deepEqual(read.body, expected);
  assert.deepEqual(decodeInstalled(read.body), expected);
  const list = await f.request(path, { token });
  assert.deepEqual(list.body, { items: [expected, oldSave.body] });
  assert.deepEqual(list.body.items.map(decodeInstalled), list.body.items);
  assert.deepEqual((await f.request(`${path}/${newId}?include=review`, { token })).body, saved.body);
  assert.deepEqual((await f.request(`${path}?include=review&limit=1`, { token })).body, { items: [saved.body] });
  assert.deepEqual((await f.request(`${path}?include=review`, command)).body, saved.body);
  assert.equal((await f.request(`${path}?include=review`, { ...command, body: { ...detailed, summary: { ...detailed.summary, totalRepCount: 54 } } })).status, 409);
  const changedAngle = { ...detailed, reps: [rep(1, { bottomElbowAngleDeg: 1 }), ...detailed.reps.slice(1)] };
  assert.equal((await f.request(`${path}?include=review`, { ...command, body: changedAngle })).status, 409);
  assert.deepEqual((await f.request(`${path}/${id}`, { method: 'DELETE', token, key: 'remove' })).body, { deleted: true, id });
  assert.deepEqual((await f.request(`${path}/${newId}`, { method: 'DELETE', token, key: 'remove-press' })).body, { deleted: true, id: newId });
  assert.deepEqual(f.backend.db.prepare('SELECT id, review_json FROM movement_assessments').all(), []);
  assert.equal((await f.request(`${path}?include=review`, command)).status, 404);
}));

test('elbow angles are optional, nulls are absent in storage and on the wire, and review opt-in is exact', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const body = assessment({ exerciseKind: 'overhead_press', summary: { ...assessment().summary, avgBottomElbowAngleDeg: null },
    reps: [rep(1, { bottomElbowAngleDeg: null }), rep(2, { status: 'warn' })] });
  const post = { method: 'POST', token, body, key: 'nulls' };
  for (const query of ['include=other', 'include=review&include=review', 'include=review&x=1']) {
    assert.equal((await f.request(`${path}?${query}`, post)).status, 422);
    assert.equal((await f.request(`${path}?${query}`, { token })).status, 422);
  }
  const saved = await f.request(`${path}?include=review`, post);
  assert.equal(saved.status, 201);
  assert.deepEqual(decodeInstalled(saved.body), saved.body);
  const row = f.backend.db.prepare('SELECT assessment FROM movement_assessments WHERE id=?').get(saved.body.id) as { assessment: string };
  assert.deepEqual(JSON.parse(row.assessment), assessment({ exerciseKind: 'overhead_press' }));
  assert.deepEqual((await f.request(path, { ...post, body: JSON.parse(row.assessment) })).body, saved.body);
  assert.equal((await f.request(`${path}/${saved.body.id}?include=other`, { token })).status, 422);
  const measured = { ...body, summary: { ...body.summary, avgBottomElbowAngleDeg: 82.5 },
    reps: [rep(1, { bottomElbowAngleDeg: 80 }), rep(2, { bottomElbowAngleDeg: 85 })] };
  const legacyReply = await save(f, token, measured);
  assert.equal(legacyReply.status, 201);
  assert.deepEqual(decodeInstalled(legacyReply.body), legacyReply.body);
  const reopened = await f.request(`${path}/${legacyReply.body.id}?include=review`, { token });
  assert.deepEqual(reopened.body, { ...legacyReply.body, ...measured });
}));

test('the shape of the clip is optional, comes back as saved and never splits a comparison', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const older = await save(f, token, assessment({ exerciseKind: 'bench_press' }));
  assert.equal(older.status, 201);
  assert.equal(Object.hasOwn(older.body.captureProtocol, 'aspectRatio'), false);
  const landscape = assessment({ exerciseKind: 'bench_press', captureProtocol: calibrated({ aspectRatio: 1.7778 }) });
  const command = { method: 'POST', token, body: landscape, key: 'landscape' };
  const saved = await f.request(`${path}?include=review`, command);
  assert.equal(saved.status, 201);
  assert.equal(saved.body.captureProtocol.aspectRatio, 1.7778);
  assert.deepEqual((await f.request(`${path}?include=review`, command)).body, saved.body);
  assert.deepEqual((await f.request(`${path}/${saved.body.id}?include=review`, { token })).body, saved.body);
  assert.deepEqual((await f.request(`${path}?include=review`, { token })).body.items, [saved.body, older.body]);
  assert.deepEqual(decodeInstalled((await f.request(`${path}/${saved.body.id}`, { token })).body).captureProtocol, calibrated());
  const [bench] = (await f.request(`${path}/capabilities`, { token })).body.exercises;
  assert.equal(bench.comparability.status, 'single_protocol');
  assert.equal(bench.cohorts[0].assessmentCount, 2);
  assert.equal(Object.hasOwn(bench.cohorts[0], 'aspectRatio'), false);
  for (const aspectRatio of [0, -1, 0.05, 20, '1.7778', null]) {
    const refused = await save(f, token, assessment({ captureProtocol: calibrated({ aspectRatio }) }));
    assert.equal(refused.status, 422, String(aspectRatio));
    assert.equal(refused.body.error.code, 'movement_assessment_invalid_input');
  }
}));

test('accounts are isolated for read, list, capabilities and delete', () => fixture(async f => {
  const one = await f.signup(emails[0]!), two = await f.signup(emails[1]!);
  const saved = await save(f, one, assessment(), 'movement-shared-key');
  assert.equal(saved.status, 201);
  assert.deepEqual((await f.request(path, { token: two })).body, { items: [] });
  assert.equal((await f.request(`${path}/${saved.body.id}`, { token: two })).status, 404);
  assert.deepEqual((await f.request(`${path}/capabilities`, { token: two })).body.exercises, []);
  assert.equal((await f.request(`${path}/${saved.body.id}`, { method: 'DELETE', token: two, key: 'movement-delete' })).status, 404);
  assert.equal((await f.request(`${path}/${saved.body.id}`, { token: one })).status, 200, 'the owner still has it');
  // The same key in another account is a separate command.
  assert.equal((await save(f, two, assessment(), 'movement-shared-key')).status, 201);
  assert.equal((await f.request(path, { token: one })).body.items.length, 1);
  assert.equal((await f.request(path)).status, 401);
  assert.equal((await f.request(`${path}/capabilities`)).status, 401);
  assert.equal((await f.request(path, { method: 'POST', body: assessment(), key: 'movement-anon' })).status, 401);
}));

test('raw media and identity fields are refused without storing anything', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const blob = 'A'.repeat(400);
  const refusals: Array<[string, Record<string, unknown>]> = [
    ['video', assessment({ video: 'file:///tmp/clip.mov' })],
    ['videoBase64', assessment({ videoBase64: 'abc' })],
    ['frames', assessment({ frames: [] })],
    ['frameData', assessment({ frameData: 'abc' })],
    ['image', assessment({ image: 'abc' })],
    ['photo', assessment({ photo: 'abc' })],
    ['rawMedia', assessment({ rawMedia: {} })],
    ['blob', assessment({ blob: 'abc' })],
    ['dataUrl', assessment({ dataUrl: 'data:video/mp4;base64,AAAA' })],
    ['nested key', assessment({ captureProtocol: calibrated({ frameUri: 'file:///tmp/x.jpg' }) })],
    ['nested rep landmarks', assessment({ reps: [rep(1, { landmarks: [] })] })],
    ['keypoints', assessment({ keypoints: { nose: { x: 0.5, y: 0.1 } } })],
    ['long string', assessment({ critique: { strengths: [blob], issues: [], proportionAdjusted: false } })],
    ['data url string', assessment({ exerciseLabel: 'data:image/png;base64,AAAA' })],
    ['oversized array', assessment({ critique: { strengths: Array.from({ length: 300 }, () => 'ok'), issues: [], proportionAdjusted: false } })],
  ];
  for (const [name, body] of refusals) {
    const response = await save(f, token, body);
    assert.equal(response.status, 422, name);
    assert.equal(response.body.error.code, 'movement_assessment_media_forbidden', name);
  }
  for (const field of ['accountId', 'userId', 'email', 'id', 'createdAt']) {
    const response = await save(f, token, assessment({ [field]: 'someone-else' }));
    assert.equal(response.status, 422, field);
    assert.equal(response.body.error.code, 'movement_assessment_owner_identity_forbidden', field);
  }
  const large = await f.request(path, { method: 'POST', token, key: 'movement-large', raw: JSON.stringify(assessment({ note: 'x'.repeat(65536) })) });
  assert.equal(large.status, 413);
  assert.equal(large.body.error.code, 'movement_assessment_media_forbidden');
  const multipart = await f.request(path, { method: 'POST', token, key: 'movement-multipart', contentType: 'multipart/form-data; boundary=x',
    raw: '--x\r\nContent-Disposition: form-data; name="video"; filename="a.mov"\r\n\r\nAAAA\r\n--x--' });
  assert.equal(multipart.status, 415);
  assert.equal((await f.request(path, { method: 'POST', token, key: 'movement-bad-json', raw: '{nope' })).status, 422);
  assert.equal((await save(f, token, assessment(), '')).status, 400);
  assert.deepEqual(tables(f), [], 'nothing was ever kept, so the tables were never created');
}));

test('uncalibrated captures cannot carry centimetre or metre-per-second values', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const dry = assessment({
    captureProtocol: uncalibrated(),
    summary: { ...assessment().summary, maxHorizontalDriftCm: null, meanConcentricVelocityMs: null },
    reps: [rep(1, { horizontalDriftCm: null, meanVelocityMs: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })],
  });
  for (const [name, body] of [
    ['summary cm', { ...dry, summary: { ...dry.summary, maxHorizontalDriftCm: 3 } }],
    ['summary m/s', { ...dry, summary: { ...dry.summary, meanConcentricVelocityMs: 0.4 } }],
    ['rep cm', { ...dry, reps: [rep(1, { meanVelocityMs: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })] }],
    ['rep m/s', { ...dry, reps: [rep(1, { horizontalDriftCm: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })] }],
  ] as const) {
    const response = await save(f, token, body);
    assert.equal(response.status, 422, name);
    assert.equal(response.body.error.code, 'movement_assessment_uncalibrated_metric', name);
  }
  assert.deepEqual(tables(f), []);
  // Unitless percentages remain valid without calibration, and calibrated captures keep their physical units.
  assert.equal((await save(f, token, dry)).status, 201);
  assert.equal((await save(f, token, assessment())).status, 201);
  // A calibration claim must be backed by a plate diameter, and an uncalibrated one cannot name a diameter.
  for (const protocol of [calibrated({ plateDiameterMm: null }), uncalibrated({ plateDiameterMm: 450 })]) {
    const response = await save(f, token, { ...dry, captureProtocol: protocol });
    assert.equal(response.status, 422);
    assert.equal(response.body.error.code, 'movement_assessment_invalid_input');
  }
}));

test('malformed assessments are refused as invalid input', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const summary = assessment().summary;
  for (const [name, body] of [
    ['extra field', assessment({ extra: true })],
    ['wrong version', assessment({ schemaVersion: 2 })],
    ['unknown exercise', assessment({ exerciseKind: 'curl' })],
    ['unknown capture mode', assessment({ captureMode: 'upload' })],
    ['unknown camera view', assessment({ captureProtocol: calibrated({ cameraView: 'front' }) })],
    ['empty fingerprint', assessment({ captureProtocol: calibrated({ protocolFingerprint: 'x' }) })],
    ['score above 100', assessment({ capability: { ...assessment().capability, overallScore: 101 } })],
    ['missing overall score', assessment({ capability: { depthConsistency: 80, tempoControl: 70, barPathEfficiency: 75, romScore: 88 } })],
    ['no reps counted', assessment({ summary: { ...summary, repCount: 0 } })],
    ['frame ratio above 1', assessment({ summary: { ...summary, validFrameRatio: 1.2 } })],
    ['duplicate rep', assessment({ reps: [rep(1), rep(1)] })],
    ['rep beyond count', assessment({ reps: [rep(1), rep(3)] })],
    ['bar path point outside the frame', assessment({ barPathSummary: [{ x: 1.5, y: 0.2, phase: 'eccentric', repIndex: 1 }] })],
    ['bar path for an uncounted rep', assessment({ barPathSummary: [{ x: 0.5, y: 0.2, phase: 'eccentric', repIndex: 9 }] })],
    ['over 120 bar path points', assessment({ barPathSummary: Array.from({ length: 121 }, () => ({ x: 0.5, y: 0.5, phase: 'concentric', repIndex: 1 })) })],
    ['revision without a set', (({ setId, ...rest }) => rest)(assessment())],
    ['duplicate fault code', assessment({}, 72, ['knee_cave', 'knee_cave'])],
    ['bad fault code', assessment({ critique: { strengths: [], issues: [issue('Knee Cave')], proportionAdjusted: false } })],
    ['fault rep beyond count', assessment({ critique: { strengths: [], issues: [issue('knee_cave', { reps: [7] })], proportionAdjusted: false } })],
  ] as const) {
    const response = await save(f, token, body);
    assert.equal(response.status, 422, name);
    assert.equal(response.body.error.code, 'movement_assessment_invalid_input', name);
  }
  assert.equal((await save(f, token, assessment({ barPathSummary: Array.from({ length: 120 }, () => ({ x: 0.5, y: 0.5, phase: 'concentric', repIndex: 1 })) }))).status, 201);
}));

test('capabilities retain history facts and withhold legacy comparisons, faults and calibrated velocity', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const scores = [60, 64, 70, 78];
  const faults = [['knee_cave', 'heel_rise'], ['knee_cave'], ['knee_cave', 'torso_lean'], ['torso_lean', 'bar_drift']];
  const velocity = [0.4, 0.44, 0.5, 0.58];
  for (const [index, overall] of scores.entries()) {
    const body = assessment({
      summary: { ...assessment().summary, avgEccentricSec: 2 + index * 0.5, maxHorizontalDriftPct: 6 - index, meanConcentricVelocityMs: velocity[index] },
      capability: { depthConsistency: 70 + index * 2, tempoControl: 60, barPathEfficiency: null, romScore: 88, overallScore: overall },
    }, overall, faults[index]);
    assert.equal((await save(f, token, body)).status, 201);
  }
  const response = await f.request(`${path}/capabilities`, { token });
  assert.equal(response.status, 200);
  assert.equal(response.body.window.assessmentCount, 4);
  assert.equal(response.body.window.truncated, false);
  assert.equal(response.body.exercises.length, 1);
  const squat = response.body.exercises[0];
  assert.equal(squat.exerciseKind, 'squat');
  assert.equal(squat.comparability.status, 'single_protocol');
  assert.equal(squat.comparability.excludedAssessmentCount, 0);
  assert.equal(squat.cohorts.length, 1);
  const cohort = squat.cohorts[0];
  assert.equal(cohort.isCurrent, true);
  assert.equal(cohort.protocolFingerprint, 'side-30-plate-450-v1');
  assert.equal(cohort.assessmentCount, 4);
  assert.deepEqual(cohort.captureModes, { post_clip: 4, live: 0 });

  const unavailable = { status: 'no_data', sampleCount: 0, latest: null, baseline: null,
    deltaFromBaseline: null, recentDelta: null, direction: null, assessment: null };
  assert.deepEqual(Object.keys(cohort.metrics).sort(), [
    'avgEccentricSec', 'barPathEfficiency', 'depthConsistency', 'maxHorizontalDriftPct', 'overallScore', 'tempoControl',
  ]);
  for (const metric of Object.values(cohort.metrics)) assert.deepEqual(metric, unavailable);
  assert.deepEqual(cohort.velocity, unavailable);
  assert.deepEqual(cohort.faults, { counts: { recurring: 0, resolved: 0, new: 0 }, recurring: [], resolved: [], new: [] });

  // The exercise filter scopes the rollup; another account sees nothing.
  assert.equal((await f.request(`${path}/capabilities?exerciseKind=deadlift`, { token })).body.exercises.length, 0);
  assert.equal((await f.request(`${path}/capabilities?exerciseKind=squat`, { token })).body.exercises.length, 1);
  assert.equal((await f.request(`${path}/capabilities?x=1`, { token })).status, 422);
}));

test('a fault the newest checks could not measure is never reported as resolved', () => {
  const row = (index: number, issues: string[], capability: Record<string, number | null> = {}, velocityLossPct: number | null = 6): RollupRow => {
    const body = assessment({}, 72, issues) as unknown as Omit<RollupRow, 'id' | 'createdAt'>;
    return { ...body, id: `row-${index}`, createdAt: `2026-12-0${index}T09:00:00.000Z`,
      summary: { ...body.summary, velocityLossPct }, capability: { ...body.capability, ...capability } };
  };
  const faults = (rows: RollupRow[]) => buildMovementCapabilities(rows, new Date('2026-12-15T12:00:00Z'), 500, false).exercises[0]!.cohorts[0]!.faults;
  const old = ['depth', 'eccentric_tempo', 'bar_over_midfoot', 'velocity_loss'];
  const hidden = { depthConsistency: null, romScore: null, barPathEfficiency: null };
  for (const rows of [
    [row(1, [...old, 'heel_lift']), row(2, []), row(3, [])],
    [row(1, old), row(2, [], hidden, null), row(3, [], hidden, null)],
    [row(1, old), row(2, []), row(3, [], { romScore: null })],
  ]) {
    assert.deepEqual(faults(rows), { counts: { recurring: 0, resolved: 0, new: 0 }, recurring: [], resolved: [], new: [] });
  }
});

test('a protocol change is reported as a separate cohort, never compared with the old one', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  for (const overall of [50, 55]) assert.equal((await save(f, token, assessment({}, overall))).status, 201);
  const dry = (overall: number) => assessment({
    captureProtocol: uncalibrated(), capability: { ...assessment().capability, overallScore: overall },
    summary: { ...assessment().summary, maxHorizontalDriftCm: null, meanConcentricVelocityMs: null },
    reps: [rep(1, { horizontalDriftCm: null, meanVelocityMs: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })],
  });
  for (const overall of [90, 92]) assert.equal((await save(f, token, dry(overall))).status, 201);
  // A different exercise under the first protocol has its own single-protocol rollup.
  assert.equal((await save(f, token, assessment({ exerciseKind: 'deadlift' }, 80))).status, 201);

  const rollup = await f.request(`${path}/capabilities`, { token });
  const squat = rollup.body.exercises.find((item: { exerciseKind: string }) => item.exerciseKind === 'squat');
  assert.deepEqual(squat.comparability, { status: 'protocol_changed', currentProtocolFingerprint: 'side-30-pose-v1',
    comparableAssessmentCount: 2, excludedAssessmentCount: 2 });
  assert.deepEqual(squat.cohorts.map((cohort: { protocolFingerprint: string; isCurrent: boolean }) => [cohort.protocolFingerprint, cohort.isCurrent]),
    [['side-30-pose-v1', true], ['side-30-plate-450-v1', false]]);
  const [current, previous] = squat.cohorts;
  assert.equal(current.metrics.overallScore.status, 'no_data');
  assert.equal(current.metrics.overallScore.latest, null);
  assert.equal(previous.metrics.overallScore.baseline, null);
  assert.equal(previous.metrics.overallScore.recentDelta, null);
  assert.deepEqual(current.velocity, { status: 'uncalibrated', sampleCount: 0 });
  assert.equal(previous.velocity.status, 'no_data');
  const deadlift = rollup.body.exercises.find((item: { exerciseKind: string }) => item.exerciseKind === 'deadlift');
  assert.equal(deadlift.comparability.status, 'single_protocol');
  assert.equal(deadlift.cohorts[0].metrics.overallScore.status, 'no_data');
  const mixed = await f.request(`${path}/capabilities?include=unscored`, { token });
  assert.equal(mixed.body.exercises.find((item: { exerciseKind: string }) => item.exerciseKind === 'squat').protocolChanged, true);
  assert.equal(mixed.body.exercises.find((item: { exerciseKind: string }) => item.exerciseKind === 'deadlift').protocolChanged, false);
}));

test('lifecycle compositions hold movement persistence until erasure is qualified', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  for (const response of [
    await save(f, token, assessment()), await f.request(path, { token }), await f.request(`${path}/capabilities`, { token }),
    await f.request(`${path}/00000000-0000-4000-8000-000000000000`, { token }),
  ]) {
    assert.equal(response.status, 501);
    assert.equal(response.body.error.code, 'movement_assessment_persistence_unavailable');
  }
  assert.deepEqual(tables(f), []);
}, { lifecycle: { ledger } }));

test('press angles, detailed reps, total count and strengths have separate bounds', () => {
  const valid = assessment({ exerciseKind: 'overhead_press' });
  const summary = { ...valid.summary, repCount: 50, totalRepCount: 51 };
  const accepts = (fields: Record<string, unknown>) => movementAssessmentInputSchema.safeParse({ ...valid, ...fields }).success;
  for (const angle of [0, 180, 93.5, null, -0.1, 180.1, Infinity, NaN, '90']) {
    const allowed = angle === null || (typeof angle === 'number' && angle >= 0 && angle <= 180);
    assert.equal(accepts({ summary: { ...summary, avgBottomElbowAngleDeg: angle } }), allowed, String(angle));
    assert.equal(accepts({ reps: [rep(1, { bottomElbowAngleDeg: angle })] }), allowed, String(angle));
  }
  for (const totalRepCount of [49, 50, 51.5, Number.MAX_SAFE_INTEGER + 1, '53', null]) {
    assert.equal(accepts({ summary: { ...summary, totalRepCount } }), false, String(totalRepCount));
  }
  assert.equal(accepts({ summary: { ...summary, repCount: 49 } }), false);
  assert.equal(accepts({ summary: { ...summary, repCount: 51 } }), false);
  assert.equal(accepts({ summary, reps: [rep(51)] }), false);
  assert.equal(accepts({ exerciseKind: 'deadlift', reps: [rep(1, { bottomElbowAngleDeg: 90 })] }), false);
  assert.equal(accepts({ exerciseKind: 'squat', summary: { ...summary, avgBottomElbowAngleDeg: 90 } }), false);
  assert.equal(accepts({ critique: { ...valid.critique, strengths: Array(9).fill('Steady') } }), false);
});

test('the schema accepts only the versioned derived contract', () => {
  assert.equal(movementAssessmentInputSchema.safeParse(assessment()).success, true);
  assert.equal(movementAssessmentInputSchema.safeParse(assessment({ exerciseLabel: undefined, workoutSessionId: undefined,
    exerciseOccurrenceId: undefined, setId: undefined, setRevision: undefined, bodyScanId: undefined, barPathSummary: undefined })).success, true);
  assert.equal(movementAssessmentInputSchema.safeParse({ ...assessment(), schemaVersion: 2 }).success, false);
  for (const kind of ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press']) {
    assert.equal(movementAssessmentInputSchema.safeParse(assessment({ exerciseKind: kind })).success, true, kind);
  }
});

test('the media guard allows every field of a valid assessment and nothing media-like', () => {
  assert.equal(containsMedia(assessment()), false, 'validFrameRatio is a number, not frame content');
  assert.equal(containsMedia({ summary: { validFrameRatio: 0.9 } }), false);
  assert.equal(containsMedia({ frame: 1 }), true);
  assert.equal(containsMedia({ a: { b: { c: { d: { e: { f: { g: 1 } } } } } } }), true);
  assert.equal(containsMedia('plain'), false);
  assert.equal(containsMedia(null), false);
});

function row(id: string, minute: number, changes: Partial<RollupRow> = {}, overall = 70, codes: string[] = []): RollupRow {
  const input = assessment({}, overall, codes);
  return { id, exerciseKind: 'squat', createdAt: `2026-12-15T10:${String(minute).padStart(2, '0')}:00.000Z`, captureMode: 'post_clip',
    captureProtocol: input.captureProtocol as RollupRow['captureProtocol'], summary: input.summary as RollupRow['summary'],
    capability: input.capability as RollupRow['capability'], critique: input.critique as RollupRow['critique'], ...changes };
}

test('trends use a baseline that excludes the latest value and a recent window against the one before it', () => {
  const rows = (values: number[]) => values.map((value, index) => row(`r${index}`, index, { capability: { ...row('x', 0).capability, overallScore: value } }));
  const overall = { id: 'overallScore', polarity: 'higher_better', band: 2, read: (r: RollupRow) => r.capability.overallScore } as const;
  assert.equal(trendOf([], overall).status, 'no_data');
  assert.equal(trendOf(rows([50]), overall).status, 'insufficient_history');
  assert.deepEqual(trendOf(rows([50, 56]), overall), { status: 'trend', sampleCount: 2, latest: 56, baseline: 50, deltaFromBaseline: 6,
    recentDelta: 6, direction: 'up', assessment: 'improving' });
  assert.equal(trendOf(rows([80, 70, 60, 50, 40]), overall).assessment, 'declining');
  assert.equal(trendOf(rows([70, 71, 70, 71]), overall).assessment, 'steady');
});

test('the rollup is empty-safe and orders the exercise with the newest assessment first', () => {
  const empty = buildMovementCapabilities([], new Date('2026-12-15T12:00:00.000Z'), 500, false);
  assert.deepEqual(empty.exercises, []);
  assert.equal(empty.generatedAt, '2026-12-15T12:00:00.000Z');
  const mixed = buildMovementCapabilities([
    row('a', 1), row('b', 2, { exerciseKind: 'deadlift' }), row('c', 3),
  ], new Date('2026-12-15T12:00:00.000Z'), 500, true);
  assert.deepEqual(mixed.exercises.map(item => item.exerciseKind), ['squat', 'deadlift']);
  assert.equal(mixed.window.truncated, true);
});

const unscored = (confirmedRepCount: number | null = null): UnscoredReviewV2 =>
  ({ schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', captureMode: 'live', confirmedRepCount });

test('negotiated unscored saves are exact and idempotent, with an optional confirmed count', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const target = `${path}?include=unscored`;
  for (const count of [null, 8, Number.MAX_SAFE_INTEGER]) {
    const input = unscored(count);
    const args = { method: 'POST', token, key: `unscored-${count}`, body: input };
    const saved = await f.request(target, args);
    assert.equal(saved.status, 201);
    const { id, accountId, createdAt, ...result } = saved.body.record;
    assert.deepEqual(result, input);
    assert.ok(id && accountId && createdAt);
    assert.deepEqual(saved.body, { saveKey: args.key, record: { ...input, id, accountId, createdAt } });
    assert.deepEqual(f.backend.db.prepare('SELECT assessment_id FROM movement_assessment_receipts WHERE account_id=? AND key=?')
      .get(accountId, saved.body.saveKey), { assessment_id: id });
    assert.deepEqual(await f.request(target, args), saved);
    assert.equal((await f.request(target, { ...args, body: unscored(6) })).status, 409);
    assert.deepEqual((await f.request(`${path}/${id}?include=unscored`, { token })).body, saved.body.record);
    assert.equal((await f.request(`${path}/${id}`, { token })).status, 404);
    assert.equal((await f.request(`${path}/${id}?include=review`, { token })).status, 404);
    assert.equal((await f.request(`${path}/${id}`, { token, method: 'DELETE', key: 'legacy-delete' })).status, 404);
  }
  for (const score of [0, -1, 2.5, '3', 2 ** 53, undefined]) {
    assert.equal((await f.request(target, { method: 'POST', token, key: 'bad-count', body: { ...unscored(), confirmedRepCount: score } })).status, 422);
  }
  for (const field of [{ overallScore: 0 }, { reps: [] }, { status: 'pass' }, { video: 'x' }, { cue: 'old cue' }, { accountId: 'other' }]) {
    assert.equal((await f.request(target, { method: 'POST', token, key: 'bad-field', body: { ...unscored(), ...field } })).status, 422);
  }
  assert.equal((await save(f, token, unscored())).status, 422);
  assert.equal((await f.request(target, { method: 'POST', token, key: 'no-v1', body: assessment() })).status, 422);
  assert.equal((await f.request(`${path}/capabilities?include=unscored`, { token })).body.unscoredSave, true);
}));

test('unscored documents stay out of installed and rolled-back reads before pagination and remain in export and deletion', () => fixture(async f => {
  const token = await f.signup(emails[0]!), other = await f.signup(emails[1]!);
  const legacy = await save(f, token, assessment());
  assert.equal(legacy.status, 201);
  const before = f.backend.db.prepare('SELECT assessment FROM movement_assessments WHERE id=?').get(legacy.body.id);
  const saved = await f.request(`${path}?include=unscored`, { method: 'POST', token, key: 'new', body: unscored(4) });
  assert.equal(saved.status, 201);
  const added = saved.body.record;
  for (const suffix of ['', '&include=review']) {
    const page = await f.request(`${path}?limit=1${suffix}`, { token });
    assert.deepEqual(page.body.items, [legacy.body]);
    assert.deepEqual(decodeInstalled(page.body.items[0]), legacy.body);
  }
  const db = f.backend.db, account = added.accountId;
  // The pre-v2 binary queries the assessment table without a format predicate.
  assert.deepEqual(db.prepare('SELECT id FROM movement_assessments WHERE account_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1')
    .get(account), { id: legacy.body.id });
  assert.deepEqual((await f.request(`${path}?include=unscored&limit=1`, { token })).body.items, [added]);
  assert.deepEqual((await f.request(`${path}?include=unscored&limit=2`, { token })).body.items, [added, legacy.body]);
  assert.deepEqual((await f.request(`${path}?include=unscored`, { token: other })).body.items, []);
  const legacyCapabilities = await f.request(`${path}/capabilities`, { token });
  assert.equal(legacyCapabilities.body.window.assessmentCount, 1);
  assert.equal(legacyCapabilities.body.exercises[0].cohorts[0].metrics.overallScore.latest, null);
  const history = await f.request(`${path}/capabilities?include=unscored`, { token });
  assert.deepEqual(history.body.exercises, [{ exerciseKind: 'squat', assessmentCount: 2, latestAt: added.createdAt, protocolChanged: false }]);
  const owner = db.prepare('SELECT id AS accountId,auth_user_id AS authUserId FROM form_accounts WHERE id=?').get(account) as
    { accountId: string; authUserId: string };
  const exportCheck = () => JSON.parse(buildAccountExport(db, { ...owner, sessionId: 'synthetic', epoch: 0 }, () => {}).json)
    .records.filter((row: { category: string; value: { kind?: string } }) => row.category === 'documents' && row.value.kind?.startsWith('movement-review/v2/'));
  assert.deepEqual(exportCheck(), [{ category: 'documents', value: { kind: `movement-review/v2/${added.id}`, revision: 1, data: added } }]);
  const detail = `${path}/${added.id}?include=unscored`;
  const remove = { method: 'DELETE', token, key: 'remove' };
  assert.equal((await f.request(detail, { ...remove, token: other })).status, 404);
  assert.equal((await f.request(detail, remove)).status, 200);
  assert.equal((await f.request(detail, remove)).status, 200);
  assert.equal((await f.request(detail, { token })).status, 404);
  assert.equal((await f.request(`${path}?include=unscored`, { method: 'POST', token, key: 'new', body: unscored(4) })).status, 404);
  assert.deepEqual(exportCheck(), []);
  assert.deepEqual(db.prepare('SELECT assessment FROM movement_assessments WHERE id=?').get(legacy.body.id), before);
}));

test('unscored saves validate linked workouts and set revisions without logging a workout rep', () => fixture(async f => {
  const token = await f.signup(emails[0]!), other = await f.signup(emails[1]!);
  const post = (url: string, key: string, body: unknown, owner = token, method = 'POST') =>
    f.request(url, { method, key, token: owner, body });
  const plan = await post('/v1/plans', 'plan', { name: 'Synthetic routine', minutes: 30,
    items: [{ id: 'squat', exerciseId: 'goblet-squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 12 }] });
  assert.equal(plan.status, 201);
  const started = await post('/v1/workout-sessions', 'start', { planId: plan.body.id, expectedPlanRevision: plan.body.revision });
  assert.equal(started.status, 201);
  const session = started.body, occurrenceId = session.occurrences[0].id;
  const workout = `/v1/workout-sessions/${session.id}`;
  const logged = await post(`${workout}/sets`, 'log', { occurrenceId, setNumber: 1, expectedRevision: session.revision,
    reps: 8, weightKg: 12, status: 'confirmed' });
  assert.equal(logged.status, 201);
  const set = logged.body.set;
  const edited = await post(`${workout}/sets/${set.id}`, 'edit', { expectedRevision: set.revision,
    reps: 9, weightKg: 12, status: 'confirmed' }, token, 'PATCH');
  assert.equal(edited.status, 200);
  const target = `${path}?include=unscored`;
  const input = { ...unscored(6), workoutSessionId: session.id, exerciseOccurrenceId: occurrenceId, setId: set.id, setRevision: set.revision };
  assert.equal((await post(target, 'other', input, other)).status, 422);
  for (const change of [{ workoutSessionId: 'missing' }, { exerciseOccurrenceId: 'wrong' }, { setId: 'missing' }, { setRevision: 999 }]) {
    assert.equal((await post(target, 'validate', { ...input, ...change })).status, 422);
  }
  const kept = await post(target, 'linked', input);
  assert.equal(kept.status, 201);
  assert.deepEqual((await f.request(`${target}&workoutSessionId=${session.id}`, { token })).body.items, [kept.body.record]);
  assert.equal(kept.body.record.setRevision, set.revision);
  assert.equal(kept.body.record.confirmedRepCount, 6);
  assert.equal((await f.request(workout, { token })).body.sets[0].reps, 9);
}));

type AppRequest = (target: string, method?: 'GET' | 'POST' | 'DELETE', body?: unknown, key?: string) => Promise<unknown>;
type UnscoredClient = {
  listMovementAssessments(filters: { limit: number; exerciseKind?: 'squat' }, resolution: 'afterMerge'): Promise<{ items: UnscoredReviewRecord[] }>;
  saveMovementAssessment(input: UnscoredReviewV2, key: string): Promise<UnscoredReviewRecord>;
  deleteMovementAssessment(id: string, key: string, expected: UnscoredReviewRecord): Promise<void>;
};

for (const count of [200, 201, 202]) {
  test(`the app and API bind a lost-reply retry to its save with ${count} older checks`, () => fixture(async f => {
    const require = createRequire(import.meta.url);
    const { loader } = require(resolve('../../apps/form/src/integration/tests/fixtures/authenticated-runtime.cjs'));
    const load = loader();
    const { ApiError } = load('api/transport.ts');
    const { createMovementAssessmentStore } = load('api/movementAssessments.ts') as {
      createMovementAssessmentStore(request: AppRequest, isCurrent: () => boolean, accountId: string): UnscoredClient;
    };
    const token = await f.signup(emails[0]!);
    const target = `${path}?include=unscored`, input = { ...unscored(5), captureMode: 'post_clip' } as const;
    const older = await f.request(target, { method: 'POST', token, key: 'older-save', body: input });
    assert.equal(older.status, 201);
    for (let i = 1; i < count; i++) {
      const row = await f.request(target, { method: 'POST', token, key: `history-${i}`, body: input });
      assert.equal(row.status, 201);
    }

    const posts: Request[] = [], deleted: string[] = [];
    const committed: { saveKey: string; record: UnscoredReviewRecord }[] = [];
    const store = createMovementAssessmentStore(async (target, method = 'GET', body, key) => {
      const request: Request = { method, token, body, ...(key ? { key } : {}) };
      const reply = await f.request(target, request);
      assert.equal(reply.status, method === 'POST' ? 201 : 200);
      if (method === 'DELETE') deleted.push(target);
      if (method !== 'POST') return reply.body;
      posts.push(request);
      committed.push(reply.body);
      if (posts.length === 1) throw new ApiError(502, 'unconfirmed', 'Lost response', true);
      return count === 202 ? reply.body : older.body;
    }, () => true, older.body.record.accountId);

    const newest = await store.listMovementAssessments({ limit: 50 }, 'afterMerge');
    assert.equal(newest.items.length, 50);
    const lift = await store.listMovementAssessments({ limit: 200, exerciseKind: 'squat' }, 'afterMerge');
    assert.equal(lift.items.length, 200);
    assert.equal(lift.items.some(item => item.id === older.body.record.id), count === 200);
    await assert.rejects(store.saveMovementAssessment(input, 'current-save'), { effectUnknown: true });
    if (count === 202) {
      const kept = await store.saveMovementAssessment(input, 'current-save');
      assert.deepEqual(kept, committed[0]!.record);
      await store.deleteMovementAssessment(kept.id, 'delete-current', kept);
    } else {
      await assert.rejects(store.saveMovementAssessment(input, 'current-save'), { code: 'invalid_response', effectUnknown: true });
    }
    assert.equal(posts.length, 2);
    assert.deepEqual(posts[0], posts[1]);
    assert.deepEqual(committed[0], committed[1]);
    const fresh = committed[0]!;
    assert.equal(fresh.saveKey, 'current-save');
    assert.notEqual(fresh.record.id, older.body.record.id);
    const freshPath = `${path}/${fresh.record.id}?include=unscored`;
    assert.deepEqual(deleted, count === 202 ? [freshPath] : []);
    assert.equal((await f.request(freshPath, { token })).status, count === 202 ? 404 : 200);
    assert.deepEqual(await f.request(`${path}/${older.body.record.id}?include=unscored`, { token }),
      { status: 200, body: older.body.record });
  }));
}
