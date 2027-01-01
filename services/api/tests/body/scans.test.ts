import assert from 'node:assert/strict';
import test from 'node:test';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createServer, type FormServer, type ServerConfig } from '../../src/server.js';
import { migrations } from '../../src/storage.js';
import type { SuppressionLedger } from '../../src/lifecycle/types.js';
import { bodyCapabilities } from '../../src/body/index.js';
import { bodyScanSaveRequestSchema } from '../../src/body/schemas.js';
import { bodyScanTablesPresent, createBodyScans } from '../../src/body/scans.js';
import { fixture as accountFixture } from '../integration/account-modules/fixture.js';
import Database from 'better-sqlite3';
import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import { copyMigratedTemplate } from '../template-db.js';

const baseURL = 'http://127.0.0.1:47834';
const emails = ['scan-one@synthetic.invalid', 'scan-two@synthetic.invalid'];
const scans = '/v1/body/scans';
const ledger: SuppressionLedger = {
  currentSequence: () => 0, lookup: () => null, reconcileRestore: () => 0,
  recordDisable: () => { throw new Error('Synthetic fixture does not issue disable records'); },
};

const range = (value: number, low: number, high: number) => ({ value, low, high });
const scan = (changes: Record<string, unknown> = {}) => ({
  schema: 'form.body-scan/v1', method: 'projected_2d_v1', confidence: 'medium',
  minimumConfidence: 0.8, disagreement: 0.03,
  ranges: {
    torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.5, 1.31, 1.69),
    upperArmToForearm: range(1.1, 0.96, 1.24), armSpanToHeight: range(1.01, 0.88, 1.14),
  },
  femurToTibiaRatio: 1.02,
  capture: { motion: 'measured', maxTiltDeg: 1.2, shortEdgePx: 3024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  consentedAt: '2026-12-15T10:00:00.000Z',
  ...changes,
});

const lengths = (changes: Record<string, unknown> = {}) => ({
  method: 'height_scaled_pose_v1', heightCm: 178, armSpan: { cm: 181.4, errorCm: 3.1 }, hipToAnkle: { cm: 84.2, errorCm: 1.9 },
  rounds: 2, shotsPerView: 10, depth: 'none', correction: { version: 'pose-2026-12', testedOn: 'public_data' }, ...changes,
});

type Request = { method?: string; token?: string; body?: unknown; key?: string; contentType?: string; raw?: string };
function client(backend: FormServer) {
  const request = async (path: string, { method = 'GET', token, body, key, contentType = 'application/json', raw }: Request = {}) => {
    const response = await backend.handleRequest(new Request(baseURL + path, {
      method,
      headers: { origin: baseURL, 'content-type': contentType, ...(key ? { 'idempotency-key': key } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}) },
      ...(raw !== undefined ? { body: raw } : body === undefined ? {} : { body: JSON.stringify(body) }),
    }), '192.0.2.34');
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  const signup = async (email: string) => {
    const response = await backend.handleRequest(new Request(baseURL + '/api/auth/sign-up/email', {
      method: 'POST', headers: { origin: baseURL, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Synthetic scan member', email, password: 'Synthetic-body-scan-password-1234' }),
    }), '192.0.2.34');
    assert.equal(response.status, 200, await response.clone().text());
    const token = response.headers.get('set-auth-token'); assert.ok(token);
    assert.equal((await request('/v1/me', { token })).status, 200);
    return token;
  };
  return { request, signup, backend };
}

async function fixture(run: (f: ReturnType<typeof client>) => Promise<void>, overrides: Partial<ServerConfig> = {}) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'body-scans-')); chmodSync(root, 0o700);
  let backend: FormServer | undefined;
  try {
    const dbPath = join(root, 'synthetic.sqlite');
    copyMigratedTemplate(dbPath, 'body-server-7', migrations);
    if (overrides.lifecycle) {
      const seed = new Database(dbPath);
      try { seed.pragma('foreign_keys = ON'); seed.exec(lifecycleMigration.sql); } finally { seed.close(); }
    }
    backend = await createServer({ dbPath, baseURL, secret: 'synthetic-body-scan-secret-more-than-32-characters',
      registration: { mode: 'allowlist', emails }, ...overrides });
    await run(client(backend));
  } finally {
    try { if (backend?.db.open) await backend.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
}

test('capabilities advertise derived scan persistence and never photo upload', () => {
  const enabled = bodyCapabilities(false, false, true), disabled = bodyCapabilities();
  assert.equal(enabled.derivedScanPersistence, true);
  assert.equal(disabled.derivedScanPersistence, false);
  for (const caps of [enabled, disabled]) {
    assert.equal(caps.photoUpload.status, 'unavailable');
    assert.equal(caps.strictNoSave.serverRequestsAllowed, false);
  }
});

const scanTables = (f: { backend: FormServer }) => (f.backend.db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'body_scan_*' ORDER BY name").all() as { name: string }[])
  .map(row => row.name);

test('scan handles created before the first save see, delete and erase each other’s rows', t => {
  const { db, one, two, close } = accountFixture(); t.after(close);
  const a = createBodyScans(db, () => new Date('2026-10-10T12:00:00Z')), b = createBodyScans(db);
  const eraser = createBodyScans(db), remover = createBodyScans(db);
  assert.deepEqual(b.list(one), { items: [] });
  const first = a.save(one, scan(), 'first'), last = a.save(one, scan(), 'last');
  const foreign = a.save(two, scan(), 'foreign');
  const queries = t.mock.method(db, 'prepare');
  assert.deepEqual(b.list(one), { items: [last, first] });
  assert.equal(queries.mock.calls.filter(call => /FROM body_scan_results/i.test(call.arguments[0])).length, 1);
  assert.deepEqual(b.latest(one), { scan: last });
  assert.deepEqual(remover.delete(one, first.id, 'delete'), { deleted: true, id: first.id });
  assert.equal(eraser.erase(one.accountId), 4);
  assert.deepEqual(a.list(one), { items: [] });
  assert.deepEqual(b.latest(two), { scan: foreign });
});

test('disabled and rolled-back first scan saves leave no tables or stale handle state', t => {
  const { db, one, two, close } = accountFixture(); t.after(close);
  const handle = createBodyScans(db);
  db.prepare("UPDATE account_lifecycle SET state='disabled',epoch=1,disabled_at_ms=1,suppression_seq=1 WHERE account_id=?").run(one.accountId);
  assert.throws(() => handle.save(one, scan(), 'disabled'), { code: 'account_disabled' });
  assert.equal(bodyScanTablesPresent(db), false);
  assert.throws(db.transaction(() => {
    handle.save(two, scan(), 'save');
    throw new Error('rollback');
  }), /rollback/);
  assert.equal(bodyScanTablesPresent(db), false);
  assert.deepEqual(handle.latest(two), { scan: null });
  const saved = handle.save(two, scan(), 'save');
  assert.deepEqual(handle.latest(two), { scan: saved });
});

test('save, read latest, list and delete round-trip with idempotent keys', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  // Reads, refused writes and deletes before the first save leave the schema untouched.
  assert.deepEqual((await f.request(scans, { token })).body, { items: [] });
  assert.equal((await f.request(`${scans}/00000000-0000-4000-8000-000000000000`, { method: 'DELETE', token, key: 'scan-delete-0' })).status, 404);
  assert.equal((await f.request(scans, { method: 'POST', token, body: scan({ photo: 'x' }), key: 'scan-photo' })).status, 422);
  assert.deepEqual(scanTables(f), []);
  const capabilities = await f.request('/v1/body/capabilities', { token });
  assert.equal(capabilities.body.derivedScanPersistence, true);
  assert.equal(capabilities.body.photoUpload.status, 'unavailable');
  assert.deepEqual((await f.request(`${scans}/latest`, { token })).body, { scan: null });

  const first = await f.request(scans, { method: 'POST', token, body: scan(), key: 'scan-save-1' });
  assert.equal(first.status, 201);
  assert.deepEqual(scanTables(f), ['body_scan_receipts', 'body_scan_results']);
  assert.match(first.body.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual({ ...first.body, id: undefined, createdAt: undefined }, { ...scan(), id: undefined, createdAt: undefined });
  const replay = await f.request(scans, { method: 'POST', token, body: scan(), key: 'scan-save-1' });
  assert.equal(replay.status, 201);
  assert.equal(replay.body.id, first.body.id);
  const conflict = await f.request(scans, { method: 'POST', token, body: scan({ femurToTibiaRatio: 1.1 }), key: 'scan-save-1' });
  assert.equal(conflict.status, 409);

  const second = await f.request(scans, { method: 'POST', token, key: 'scan-save-2',
    body: scan({ consentedAt: '2026-12-15T11:00:00.000Z', femurToTibiaRatio: 1.2 }) });
  assert.equal(second.status, 201);
  assert.equal((await f.request(`${scans}/latest`, { token })).body.scan.id, second.body.id);
  assert.deepEqual((await f.request(scans, { token })).body.items.map((item: { id: string }) => item.id), [second.body.id, first.body.id]);

  const removed = await f.request(`${scans}/${second.body.id}`, { method: 'DELETE', token, key: 'scan-delete-2' });
  assert.deepEqual(removed.body, { deleted: true, id: second.body.id });
  assert.equal((await f.request(`${scans}/${second.body.id}`, { method: 'DELETE', token, key: 'scan-delete-2' })).status, 200);
  assert.equal((await f.request(`${scans}/${second.body.id}`, { method: 'DELETE', token, key: 'scan-delete-3' })).status, 404);
  assert.equal((await f.request(`${scans}/latest`, { token })).body.scan.id, first.body.id);
  assert.equal((f.backend.db.prepare('SELECT count(*) AS n FROM body_scan_results').get() as { n: number }).n, 1);
}));

test('accounts are isolated for read, list and delete', () => fixture(async f => {
  const one = await f.signup(emails[0]!), two = await f.signup(emails[1]!);
  const saved = await f.request(scans, { method: 'POST', token: one, body: scan(), key: 'scan-save' });
  assert.equal(saved.status, 201);
  assert.deepEqual((await f.request(`${scans}/latest`, { token: two })).body, { scan: null });
  assert.deepEqual((await f.request(scans, { token: two })).body, { items: [] });
  assert.equal((await f.request(`${scans}/${saved.body.id}`, { method: 'DELETE', token: two, key: 'scan-delete' })).status, 404);
  // The same key in another account is a separate command.
  assert.equal((await f.request(scans, { method: 'POST', token: two, body: scan(), key: 'scan-save' })).status, 201);
  assert.equal((await f.request(`${scans}/latest`, { token: one })).body.scan.id, saved.body.id);
  assert.equal((await f.request(scans)).status, 401);
}));

test('raw photo payloads and malformed results are refused without storing anything', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const post = (body: unknown, key: string) => f.request(scans, { method: 'POST', token, body, key });
  const photo = 'A'.repeat(200);
  for (const [body, code] of [
    [scan({ photo }), 'body_scan_photo_forbidden'],
    [scan({ imageBase64: 'abc' }), 'body_scan_photo_forbidden'],
    [scan({ capture: { ...scan().capture, frameUri: 'file:///tmp/x.jpg' } }), 'body_scan_photo_forbidden'],
    [scan({ joints: { nose: { x: 0.5, y: 0.1 } } }), 'body_scan_photo_forbidden'],
    [scan({ consentedAt: photo }), 'body_scan_photo_forbidden'],
    [scan({ extra: true }), 'body_scan_invalid_input'],
    [scan({ disagreement: 0.101 }), 'body_scan_invalid_input'],
    [scan({ minimumConfidence: 0.29 }), 'body_scan_invalid_input'],
    [scan({ confidence: 'high' }), 'body_scan_invalid_input'],
    [scan({ lengths: lengths({ photo }) }), 'body_scan_photo_forbidden'],
    [scan({ lengths: lengths({ framesPerView: 10 }) }), 'body_scan_photo_forbidden'],
    [scan({ lengths: lengths({ percentile: 60 }) }), 'body_scan_invalid_input'],
    [scan({ ranges: { ...scan().ranges, torsoToLeg: range(0.7, 0.55, 0.68) } }), 'body_scan_invalid_input'],
    [scan({ capture: { ...scan().capture, zoomFactor: 2 } }), 'body_scan_invalid_input'],
    [scan({ capture: { ...scan().capture, motion: 'unavailable' } }), 'body_scan_invalid_input'],
  ] as const) {
    const response = await post(body, 'scan-' + code + JSON.stringify(body).length);
    assert.equal(response.status, 422, JSON.stringify(body));
    assert.equal(response.body.error.code, code);
  }
  const large = await f.request(scans, { method: 'POST', token, key: 'scan-large', raw: JSON.stringify(scan({ note: 'x'.repeat(8192) })) });
  assert.equal(large.status, 413);
  const multipart = await f.request(scans, { method: 'POST', token, key: 'scan-multipart', contentType: 'multipart/form-data; boundary=x',
    raw: '--x\r\nContent-Disposition: form-data; name="photo"; filename="a.jpg"\r\n\r\nAAAA\r\n--x--' });
  assert.equal(multipart.status, 415);
  assert.equal((await post(scan(), '')).status, 400);
  // Nothing was ever kept, so the scan tables were never created.
  assert.deepEqual(scanTables(f), []);
}));

test('lifecycle compositions hold scan persistence until erasure is qualified', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const capabilities = await f.request('/v1/body/capabilities', { token });
  assert.equal(capabilities.body.derivedScanPersistence, false);
  const response = await f.request(scans, { method: 'POST', token, body: scan(), key: 'scan-save' });
  assert.equal(response.status, 501);
  assert.equal(response.body.error.code, 'body_scan_persistence_unavailable');
  assert.deepEqual(scanTables(f), []);
}, { lifecycle: { ledger } }));

test('lengths are kept exactly as sent, and a scan without them still saves', () => fixture(async f => {
  const token = await f.signup(emails[0]!);
  const sent = scan({ minimumConfidence: 0.43, disagreement: 0.053, lengths: lengths() });
  const saved = await f.request(scans, { method: 'POST', token, body: sent, key: 'scan-lengths' });
  assert.equal(saved.status, 201);
  assert.deepEqual({ ...saved.body, id: undefined, createdAt: undefined }, { ...sent, id: undefined, createdAt: undefined });
  assert.deepEqual((await f.request(`${scans}/latest`, { token })).body.scan, saved.body);
  const plain = await f.request(scans, { method: 'POST', token, body: scan(), key: 'scan-plain' });
  assert.equal(plain.status, 201);
  assert.equal('lengths' in plain.body, false);
}));

test('the largest scan with every length fits the stored size', () => {
  const long = 1 / 3, length = (cm: number) => ({ cm: cm + long, errorCm: long });
  const parsed = bodyScanSaveRequestSchema.parse(scan({ lengths: lengths({ heightCm: 178 + long, armSpan: length(181),
    insideLeg: length(80), hipToAnkle: length(84), correction: { version: 'v'.repeat(32), testedOn: 'people_with_iphones' } }) }));
  assert.ok(JSON.stringify(parsed).length < 2048);
});

test('lengths outside a believable body, or without any length, are refused', () => {
  const accepts = (changes: Record<string, unknown>) => bodyScanSaveRequestSchema.safeParse(scan({ lengths: lengths(changes) })).success;
  const at = (cm: number, errorCm = 2) => ({ cm, errorCm });
  for (const [id, low, high] of [['armSpan', 100, 260], ['insideLeg', 40, 130], ['hipToAnkle', 40, 130]] as const) {
    assert.deepEqual([low - 0.1, low, high, high + 0.1].map(cm => accepts({ [id]: at(cm) })), [false, true, true, false], id);
  }
  assert.equal(accepts({ armSpan: undefined }), true);
  for (const changes of [
    { armSpan: undefined, hipToAnkle: undefined }, { armSpan: at(180, 0) }, { armSpan: at(180, 10.1) }, { armSpan: { cm: 180 } },
    { heightCm: 49 }, { heightCm: 261 }, { rounds: 0 }, { rounds: 4 }, { rounds: 1.5 }, { shotsPerView: 0 }, { shotsPerView: 61 },
    { depth: 'guess' }, { method: 'other' }, { correction: { version: 'has space', testedOn: 'public_data' } },
    { correction: { version: 'v1', testedOn: 'nobody' } },
  ]) assert.equal(accepts(changes), false, JSON.stringify(changes));
});

test('the save schema accepts measured and unmeasured leveling consistently', () => {
  assert.equal(bodyScanSaveRequestSchema.safeParse(scan()).success, true);
  assert.equal(bodyScanSaveRequestSchema.safeParse(scan({
    capture: { ...scan().capture, motion: 'unavailable', maxTiltDeg: null } })).success, true);
  assert.equal(bodyScanSaveRequestSchema.safeParse(scan({ confidence: 'high', minimumConfidence: 0.9, disagreement: 0.015 })).success, true);
  assert.equal(bodyScanSaveRequestSchema.safeParse(scan({ confidence: 'high', minimumConfidence: 0.9, disagreement: 0.015,
    capture: { ...scan().capture, motion: 'unavailable', maxTiltDeg: null } })).success, false);
});
