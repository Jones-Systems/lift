import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { createServer, type FormServer, type ServerConfig } from '../src/server.js';
import { openAccountDeletion } from '../src/lifecycle/deletion-composition.js';
import { tombstoneEmail } from '../src/lifecycle/account-deletion.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import type { Sqlite } from '../src/storage.js';

// Made-up accounts on a temporary database, composed exactly as the FORM_ACCOUNT_DELETION setting composes a server.
const base = 'http://127.0.0.1:47833';
const secret = 'synthetic-account-deletion-secret-over-32-chars';
const password = 'synthetic-account-deletion-password-1';
const first = { email: 'quillfeather@synthetic.invalid', name: 'Quillfeather Marrowby' };
const second = { email: 'bystander@synthetic.invalid', name: 'Untouched Bystander' };
type Reply = { status: number; value: any; headers: Headers };
type Person = { token: string; accountId: string; authUserId: string };
type Event = { requestId: string | null; code: string };

const range = (value: number, low: number, high: number) => ({ value, low, high });
const scan = { schema: 'form.body-scan/v1', method: 'projected_2d_v1', confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
  ranges: { torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.5, 1.31, 1.69), upperArmToForearm: range(1.1, 0.96, 1.24), armSpanToHeight: range(1.01, 0.88, 1.14) },
  femurToTibiaRatio: 1.02, capture: { motion: 'measured', maxTiltDeg: 1.2, shortEdgePx: 3024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  consentedAt: '2026-12-15T10:00:00.000Z' };
const rep = (repIndex: number) => ({ repIndex, bottomKneeAngleDeg: 78, bottomThighAngleDeg: -4, torsoLeanDeg: 38, eccentricSec: 2.1, pauseSec: 0.3,
  concentricSec: 1.1, horizontalDriftPct: 2.4, horizontalDriftCm: 3.1, meanVelocityMs: 0.52, status: 'pass' });
const formCheck = { schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: 'High-bar squat', workoutSessionId: 'session-1', exerciseOccurrenceId: 'occurrence-1',
  setId: 'set-1', setRevision: 2, bodyScanId: '0b6f8a2e-1c1d-4c55-9f00-000000000001', captureMode: 'post_clip',
  captureProtocol: { cameraView: 'side', fps: 30, trackerMode: 'pose_and_plate', plateCalibrated: true, plateDiameterMm: 450, protocolFingerprint: 'side-30-plate-450-v1' },
  summary: { repCount: 2, validFrameRatio: 0.96, avgBottomKneeAngleDeg: 78, avgBottomThighAngleDeg: -4, avgTorsoLeanDeg: 38, avgEccentricSec: 2.1,
    avgConcentricSec: 1.1, maxHorizontalDriftPct: 3.2, maxHorizontalDriftCm: 4.1, meanConcentricVelocityMs: 0.52, velocityLossPct: 6 },
  reps: [rep(1), rep(2)], barPathSummary: [{ x: 0.5, y: 0.1, phase: 'eccentric', repIndex: 1 }, { x: 0.51, y: 0.8, phase: 'eccentric', repIndex: 1 },
    { x: 0.5, y: 0.1, phase: 'concentric', repIndex: 1 }],
  critique: { strengths: ['Consistent depth'], issues: [], proportionAdjusted: true },
  capability: { depthConsistency: 80, tempoControl: 70, barPathEfficiency: 75, romScore: 88, overallScore: 72 } };

const tables = (db: Sqlite) => (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all() as { name: string }[]).map(row => row.name);
/** Every row, in every table, that contains any of the given strings in any column. */
function mentions(db: Sqlite, ...needles: string[]): Record<string, unknown[]> {
  const found: Record<string, unknown[]> = {};
  for (const table of tables(db)) {
    const rows = (db.prepare(`SELECT * FROM "${table}" ORDER BY rowid`).all() as Record<string, unknown>[])
      .filter(row => Object.values(row).some(value => typeof value === 'string' && needles.some(needle => value.includes(needle))));
    if (rows.length) found[table] = rows;
  }
  return found;
}

async function fixture(t: TestContext, options: { deletion?: boolean; server?: Partial<ServerConfig> } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'form-account-deletion-')); chmodSync(root, 0o700);
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed-accounts.sqlite');
  mkdirSync(join(root, 'data'), { mode: 0o700 });
  const events: Event[] = [];
  let backend: FormServer | undefined, closeLedger: (() => void) | undefined;
  const stop = async () => { if (backend?.db.open) await backend.close(); backend = undefined; closeLedger?.(); closeLedger = undefined; };
  t.after(async () => { await stop(); rmSync(root, { recursive: true, force: true }); });
  const start = async (deletion: false | { acceptRequests: boolean } = options.deletion === false ? false : { acceptRequests: true }) => {
    await stop();
    const composed = deletion ? openAccountDeletion({ ledgerPath, ...deletion }, dbPath) : undefined;
    closeLedger = composed?.close;
    backend = await createServer({ dbPath, baseURL: base, secret, registration: { mode: 'allowlist', emails: [first.email, second.email] }, starterFirstPlan: true,
      ...composed?.server, ...(composed ? { accountDeletion: { ...composed.server.accountDeletion!, report: event => events.push(event) } } : {}), ...options.server });
    return backend;
  };
  await start();
  const send = (path: string, init: RequestInit) => backend!.handleRequest(new Request(base + path, init), '192.0.2.40');
  const request = async (path: string, token?: string, method = 'GET', value?: unknown, key?: string, authorization?: string): Promise<Reply> => {
    const response = await send(path, { method, headers: { origin: base, ...(token ? { authorization: `Bearer ${token}` } : authorization ? { authorization } : {}),
      ...(value === undefined ? {} : { 'content-type': 'application/json' }), ...(key ? { 'idempotency-key': key } : {}) },
      ...(value === undefined ? {} : { body: JSON.stringify(value) }) });
    const text = await response.text();
    return { status: response.status, value: text ? JSON.parse(text) : null, headers: response.headers };
  };
  const ok = async (reply: Promise<Reply>) => { const value = await reply; assert.ok(value.status < 300, JSON.stringify(value.value)); return value.value; };
  const join_ = async (person: { email: string; name: string }): Promise<Person> => {
    const reply = await request('/api/auth/sign-up/email', undefined, 'POST', { ...person, password });
    assert.equal(reply.status, 200, JSON.stringify(reply.value));
    const token = reply.headers.get('set-auth-token')!, { accountId } = await ok(request('/v1/me', token));
    const { authUserId } = backend!.db.prepare('SELECT auth_user_id authUserId FROM form_accounts WHERE id=?').get(accountId) as { authUserId: string };
    return { token, accountId, authUserId };
  };
  /** A plan, a finished workout with a set, a scan, a form check, a voice note, a phone challenge and codes in flight. */
  const fill = async (person: Person, email: string) => {
    const { db } = backend!, { token, accountId, authUserId } = person;
    const { items: [exercise] } = await ok(request('/v1/exercises', token)) as { items: { id: string }[] };
    const plan = await ok(request('/v1/plans', token, 'POST', { name: `Private plan of ${email}`, minutes: 30,
      items: [{ id: 'item-1', exerciseId: exercise!.id, setTarget: 3, repMin: 8, repMax: 12, targetKg: 40 }] }, 'plan'));
    const workout = await ok(request('/v1/workout-sessions', token, 'POST', { planId: plan.id, expectedPlanRevision: plan.revision }, 'workout'));
    await ok(request(`/v1/workout-sessions/${workout.id}/sets`, token, 'POST',
      { occurrenceId: workout.occurrences[0].id, setNumber: 1, expectedRevision: workout.revision, reps: 8, weightKg: 40, status: 'confirmed' }, 'set'));
    await ok(request('/v1/body/scans', token, 'POST', scan, 'scan'));
    await ok(request('/v1/movement-assessments', token, 'POST', formCheck, 'check'));
    const now = Date.now(), code = db.prepare('INSERT INTO verification VALUES(?,?,?,?,?,?)');
    for (const identifier of [`forget-password-otp-${email}`, `email-verification-otp-${email}`, `change-email-otp-${email}-new.${email}`])
      code.run(randomUUID(), identifier, 'hashed:0', now + 600_000, now, now);
    db.prepare("INSERT INTO phone_challenges VALUES(?,?,?,?,'pending',NULL,?,?,?,1,0,NULL,?)")
      .run(randomUUID(), '+12025550111', randomUUID(), randomUUID(), now, now + 300_000, now, authUserId);
    db.prepare('INSERT INTO rateLimit VALUES(?,?,1,?)').run(randomUUID(), `form:email-change-password:${authUserId}`, now);
    db.prepare('INSERT INTO transcription_attempts VALUES(?,?,?,?,?,?,NULL,?,?)').run(accountId, randomUUID(), randomUUID(), 'hash', 'succeeded', `voice note ${email}`, 'now', 'now');
  };
  const erase = async (person: Person) => {
    const requestId = randomUUID(), statusSecret = randomBytes(32).toString('base64url');
    const intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
    await ok(request('/v1/me/deletion-requests', person.token, 'POST', { ...intent, requestId, statusSecret }, 'delete'));
    const { grant } = await ok(request('/v1/me/account-action-grants', person.token, 'POST', { purpose: 'account_delete', password }));
    const confirmed = await request(`/v1/me/deletion-requests/${requestId}/confirm`, person.token, 'POST', { ...intent, grant });
    return { requestId, confirmed, status: async () => ok(request('/v1/account-deletion/status', undefined, 'POST', { requestId }, undefined, `DeletionReceipt ${statusSecret}`)) };
  };
  return { root, dbPath, ledgerPath, events, start, stop, request, ok, join: join_, fill, erase, send, get db() { return backend!.db; } };
}
type Fixture = Awaited<ReturnType<typeof fixture>>;

/** What may still carry the deleted account's ID: the empty identity row, its closed markers and the deletion record. */
function assertErased(f: Fixture, person: Person) {
  assert.deepEqual(mentions(f.db, 'quillfeather', 'Quillfeather'), {}, 'no name or email in any table');
  const left = mentions(f.db, person.accountId, person.authUserId);
  assert.deepEqual(Object.keys(left).filter(table => !['usage_suppressions', 'bug_intake_suppression'].includes(table)),
    ['account_deletion_requests', 'account_lifecycle', 'form_accounts', 'user']);
  const [user] = left.user as Record<string, unknown>[];
  assert.deepEqual({ ...user, createdAt: 0, updatedAt: 0 }, { id: person.authUserId, name: '', email: tombstoneEmail(person.authUserId), emailVerified: 0,
    image: null, createdAt: 0, updatedAt: 0, phoneNumber: null, phoneNumberVerified: null });
  assert.deepEqual(f.db.pragma('foreign_key_check'), []);
}

test('with the setting on, an account deletes itself completely and leaves every other account untouched', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  await f.fill(one, first.email); await f.fill(two, second.email);
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.equal(settings.capabilities.accountDeletion.supported, true);
  assert.equal(settings.policies.privacy.accountDataDeletion, 'available');
  assert.equal(settings.stagedAccountLifecycle.wholeAccountDeletionComplete, true);
  assert.deepEqual((await f.ok(f.request('/v1/capabilities'))).runtimeModules.accountDeletion, { supported: true, purge: true, complete: true });
  assert.equal((await f.ok(f.request('/v1/body/capabilities', one.token))).accountDeletion.status, 'available');
  // The setting opens deletion only, not the unfinished account export.
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_export', password })).status, 501);
  assert.equal((await f.request('/v1/me/account-export', one.token, 'POST', { grant: 'g'.repeat(43) })).status, 501);
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password: 'wrong-password-1' })).status, 403);
  for (const table of ['plans', 'workout_sessions', 'performed_sets', 'body_scan_results', 'movement_assessments', 'transcription_attempts', 'session', 'user'])
    assert.ok(mentions(f.db, one.accountId, one.authUserId)[table], `seeded ${table}`);

  const others = () => mentions(f.db, two.accountId, two.authUserId, second.email);
  const before = others(), ledgerless = Object.keys(before).length;
  assert.ok(ledgerless > 12);
  const { confirmed, status } = await f.erase(one);
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.value.phase, 'complete'); assert.equal(confirmed.value.complete, true); assert.equal(confirmed.value.localPurged, true);
  assert.deepEqual(others(), before);
  assertErased(f, one);
  assert.deepEqual(Object.fromEntries(confirmed.value.steps.map((step: { category: string; status: string }) => [step.category, step.status])), {
    activity: 'complete', auth_identity: 'complete', backups: 'retained', bodyScans: 'complete', bugIntake: 'complete', community: 'not_applicable',
    form_training_history: 'complete', movementAssessments: 'complete', phone_challenges: 'complete', providers: 'not_applicable', purchase_proofs: 'not_applicable', usage_limits: 'complete' });
  assert.deepEqual(await status(), confirmed.value);
  assert.deepEqual(f.events, []);
  // Neither the database file nor its log still holds the removed text.
  for (const file of [f.dbPath, `${f.dbPath}-wal`]) if (existsSync(file)) assert.equal(readFileSync(file).includes('uillfeather'), false, file);

  assert.equal((await f.request('/v1/me', one.token)).status, 401);
  assert.notEqual((await f.request('/api/auth/sign-in/email', undefined, 'POST', { email: first.email, password })).status, 200);
  assert.equal((await f.request('/v1/me', two.token)).status, 200);
  assert.equal((await f.ok(f.request('/v1/body/scans', two.token))).items.length, 1);
  assert.equal((await f.ok(f.request('/v1/movement-assessments', two.token))).items.length, 1);

  await f.start();
  assert.equal((await status()).complete, true); assertErased(f, one);
  // The address is free again, and a new account shares nothing with the deleted one.
  const again = await f.join(first);
  assert.notEqual(again.accountId, one.accountId);
  assert.deepEqual((await f.ok(f.request('/v1/plans', again.token))).items, []);
});

const crashes = [
  ['after the ledger closed the account but before the database recorded it', `BEFORE UPDATE OF phase ON account_deletion_requests WHEN NEW.phase='disabled_pending_purge'`],
  ['after confirmation, at the first removal', 'BEFORE DELETE ON command_receipts'],
  ['part-way through the removal of saved results', 'BEFORE DELETE ON movement_assessments'],
  ['at the end of the removal', `BEFORE UPDATE OF phase ON account_deletion_requests WHEN NEW.phase='pending_external'`],
  ['while the identity is erased', 'BEFORE DELETE ON "user"'],
  ['at the completion record', `BEFORE UPDATE OF phase ON account_deletion_requests WHEN NEW.phase='complete'`],
] as const;
for (const [name, point] of crashes) test(`a deletion interrupted ${name} finishes after a restart`, async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  await f.fill(one, first.email); await f.fill(two, second.email);
  f.db.exec(`CREATE TRIGGER synthetic_crash ${point} BEGIN SELECT RAISE(ABORT,'synthetic_crash'); END`);
  const others = () => mentions(f.db, two.accountId, two.authUserId, second.email), before = others();
  const { confirmed, status, requestId } = await f.erase(one);
  assert.equal(confirmed.status, name.startsWith('after the ledger') ? 503 : 200);
  const waiting = await status();
  assert.equal(waiting.complete, false); assert.equal(waiting.disabled, true);
  assert.ok(f.events.some(event => event.code === 'account_deletion_interrupted'), 'the operator is told');
  assert.doesNotMatch(JSON.stringify(f.events), /quillfeather/i);
  assert.equal((await f.request('/v1/me', one.token)).status === 200, false, 'the account stays closed meanwhile');
  assert.ok(mentions(f.db, first.email).user, 'the interruption really happened before the identity was erased');
  // A restart that still fails must neither stop the server nor lose the request.
  // The one exception is an account that cannot be closed again: serving it would reopen it, so the server refuses to start.
  if (name.startsWith('after the ledger')) await assert.rejects(f.start(), /synthetic_crash/);
  else { await f.start(); assert.equal((await status()).complete, false); }
  await f.stop();
  const repair = new Database(f.dbPath); try { repair.exec('DROP TRIGGER synthetic_crash'); } finally { repair.close(); }
  await f.start();
  assert.equal((await status()).complete, true, requestId);
  assertErased(f, one); assert.deepEqual(others(), before);
});

test('one request that cannot finish does not hold back another', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  await f.fill(one, first.email); await f.fill(two, second.email);
  f.db.exec(`CREATE TRIGGER synthetic_block BEFORE DELETE ON plans WHEN OLD.account_id='${one.accountId}' BEGIN SELECT RAISE(ABORT,'synthetic_block'); END`);
  f.db.exec(`CREATE TRIGGER synthetic_crash BEFORE DELETE ON "user" WHEN OLD.id='${two.authUserId}' BEGIN SELECT RAISE(ABORT,'synthetic_crash'); END`);
  const blocked = await f.erase(one), interrupted = await f.erase(two);
  assert.equal((await interrupted.status()).complete, false);
  f.db.exec('DROP TRIGGER synthetic_crash');
  await f.start();
  assert.equal((await blocked.status()).complete, false); assert.equal((await interrupted.status()).complete, true);
  assert.ok(f.events.some(event => event.requestId === blocked.requestId));
});

test('an account with Community rows stays pending there while everything else is removed', async t => {
  const f = await fixture(t);
  const one = await f.join(first); await f.fill(one, first.email);
  f.db.prepare('INSERT INTO community_board_quota_events VALUES(?,?,?,?)').run(randomUUID(), one.accountId, 'submit', '2026-12-01T00:00:00.000Z');
  const { confirmed, status, requestId } = await f.erase(one);
  assert.equal(confirmed.value.phase, 'pending_external'); assert.equal(confirmed.value.complete, false);
  assert.deepEqual(confirmed.value.steps.filter((step: { status: string }) => step.status === 'pending').map((step: { category: string }) => step.category), ['community']);
  assert.deepEqual(mentions(f.db, 'uillfeather'), {});
  assert.ok(mentions(f.db, one.accountId).community_board_quota_events, 'Community rows are left to their own rules');
  assert.deepEqual(f.events, [{ requestId, code: 'account_deletion_waiting:community' }]);
  await f.start(); assert.equal((await status()).complete, false);
  f.db.prepare('DELETE FROM community_board_quota_events').run();
  await f.start(); assert.equal((await status()).complete, true); assertErased(f, one);
});

test('a table nobody covered stops completion instead of being missed', async t => {
  const f = await fixture(t);
  const one = await f.join(first);
  f.db.exec('CREATE TABLE synthetic_new_feature(account_id TEXT)');
  f.db.prepare('INSERT INTO synthetic_new_feature VALUES(?)').run(one.accountId);
  const { confirmed, requestId } = await f.erase(one);
  assert.equal(confirmed.value.complete, false);
  assert.deepEqual(f.events, [{ requestId, code: 'account_deletion_residual_rows' }]);
});

test('an upload that was still arriving when the account closed is refused', async t => {
  const f = await fixture(t);
  const one = await f.join(first);
  const slow = (path: string, value: unknown) => {
    let release!: () => void; const gate = new Promise<void>(resolve => { release = resolve; });
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    const stream = new ReadableStream<Uint8Array>({ async start(controller) {
      controller.enqueue(bytes.slice(0, 10)); await gate; controller.enqueue(bytes.slice(10)); controller.close(); } });
    const reply = Promise.resolve(f.send(path, { method: 'POST', body: stream, duplex: 'half', headers: { origin: base, authorization: `Bearer ${one.token}`,
      'content-type': 'application/json', 'idempotency-key': 'late' } } as RequestInit));
    return { release, reply };
  };
  const uploads = [slow('/v1/body/scans', scan), slow('/v1/movement-assessments', formCheck)];
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  for (const upload of uploads) { upload.release(); assert.equal((await upload.reply).status, 401); }
  assertErased(f, one);
});

test('only accounts whose sole sign-in is a password are offered deletion', async t => {
  const f = await fixture(t);
  const one = await f.join(first), now = Date.now();
  const link = () => f.db.prepare("INSERT INTO account(id,accountId,providerId,userId,createdAt,updatedAt) VALUES('linked','subject','apple',?,?,?)").run(one.authUserId, now, now);
  const refused = async () => {
    const settings = await f.ok(f.request('/v1/me/settings', one.token));
    assert.deepEqual(settings.capabilities.accountDeletion, { supported: false, status: 'unavailable', reason: 'passwordRequired' });
    assert.equal(settings.stagedAccountLifecycle.initiation, false); assert.equal(settings.stagedAccountLifecycle.wholeAccountDeletionComplete, false);
    assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password })).status, 501);
    assert.equal((await f.request('/v1/me/deletion-requests', one.token, 'POST', { requestId: randomUUID(), policyVersion: lifecyclePolicy,
      confirmation: 'delete_whole_account', statusSecret: 's'.repeat(43) }, 'delete')).status, 501);
  };
  link(); await refused();
  f.db.prepare("DELETE FROM account WHERE userId=? AND providerId='credential'").run(one.authUserId); await refused();
  assert.equal(f.db.prepare('SELECT count(*) n FROM account_deletion_requests').pluck().get(), 0);
});

test('without the setting nothing changes', async t => {
  const f = await fixture(t, { deletion: false });
  const one = await f.join(first);
  assert.equal(existsSync(f.ledgerPath), false);
  assert.equal(f.db.prepare('SELECT max(version) FROM form_migrations').pluck().get(), 7);
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.deepEqual(settings.capabilities.accountDeletion, { supported: false, status: 'unavailable', reason: 'retentionCleanupNotImplemented' });
  assert.equal(settings.stagedAccountLifecycle.status, 'unavailable'); assert.equal(settings.policies.privacy.accountDataDeletion, 'unavailable');
  assert.deepEqual((await f.ok(f.request('/v1/capabilities'))).runtimeModules.accountDeletion, { supported: false, purge: false, complete: false });
  for (const path of ['/v1/me/deletion-requests', '/v1/me/account-action-grants', '/v1/account-deletion/status', '/v1/me/account-export'])
    assert.equal((await f.request(path, one.token, 'POST', {})).status, 501, path);
  await f.ok(f.request('/v1/body/scans', one.token, 'POST', scan, 'scan'));
});

test('turning the setting on later covers results saved before it, and pausing it still finishes confirmed requests', async t => {
  const f = await fixture(t, { deletion: false });
  const one = await f.join(first), two = await f.join(second);
  await f.fill(one, first.email); await f.fill(two, second.email);
  await f.start({ acceptRequests: true });
  f.db.exec(`CREATE TRIGGER synthetic_crash BEFORE DELETE ON "user" BEGIN SELECT RAISE(ABORT,'synthetic_crash'); END`);
  const { status } = await f.erase(one);
  f.db.exec('DROP TRIGGER synthetic_crash');
  await f.start({ acceptRequests: false });
  assert.equal((await status()).complete, true); assertErased(f, one);
  const settings = await f.ok(f.request('/v1/me/settings', two.token));
  assert.equal(settings.capabilities.accountDeletion.supported, false); assert.equal(settings.stagedAccountLifecycle.initiation, false);
  assert.deepEqual((await f.ok(f.request('/v1/capabilities'))).runtimeModules.accountDeletion, { supported: false, purge: true, complete: true });
  assert.equal((await f.request('/v1/me/account-action-grants', two.token, 'POST', { purpose: 'account_delete', password })).status, 501);
});

test('the ledger is created once, kept private, and never silently replaced or rolled back', async t => {
  const f = await fixture(t);
  assert.equal(statSync(f.ledgerPath).mode & 0o777, 0o600); assert.equal(statSync(join(f.root, 'ledger')).mode & 0o777, 0o700);
  assert.deepEqual(readdirSync(join(f.root, 'ledger')), ['closed-accounts.sqlite']);
  const one = await f.join(first);
  const empty = readFileSync(f.ledgerPath);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  await f.stop();
  const { renameSync, writeFileSync } = await import('node:fs'), kept = `${f.ledgerPath}.kept`;
  renameSync(f.ledgerPath, kept);
  await assert.rejects(f.start(), /ledger is missing/); assert.equal(existsSync(f.ledgerPath), false);
  writeFileSync(f.ledgerPath, empty, { mode: 0o600 });
  await assert.rejects(f.start(), /does not match this database/);
  renameSync(kept, f.ledgerPath); await f.start(); assertErased(f, one);
  const ledger = new Database(f.ledgerPath, { readonly: true });
  try { assert.doesNotMatch(JSON.stringify(ledger.prepare('SELECT * FROM suppression_records').all()), /synthetic\.invalid|uillfeather/); } finally { ledger.close(); }
});

test('the startup setting is strict, stays apart from the database and refuses runtime modules', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-account-deletion-setting-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url)), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  const check = (value?: unknown, extra: Record<string, string> = {}) => new Promise<boolean | null>(resolve => {
    execFile(process.execPath, [cli, '--check-config'], { encoding: 'utf8', timeout: 15_000, env: {
      FORM_DATABASE_PATH: join(root, 'data', 'main.sqlite'), BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base,
      ...(value === undefined ? {} : { FORM_ACCOUNT_DELETION: JSON.stringify(value) }), ...extra } },
    (error, stdout) => resolve(error ? null : JSON.parse(stdout).accountDeletionConfigured as boolean));
  });
  assert.equal(await check(), false);
  assert.equal(await check({ ledgerPath }, { FORM_STARTER_FIRST_PLAN: 'true' }), true);
  assert.equal(await check({ ledgerPath, acceptRequests: false }), true);
  for (const value of [true, {}, { ledgerPath: 'closed.sqlite' }, { ledgerPath, extra: 1 }, { ledgerPath: join(root, 'data', 'closed.sqlite') },
    { ledgerPath: join(root, 'data', 'backups', 'closed.sqlite') }, { ledgerPath: fileURLToPath(new URL('./closed.sqlite', import.meta.url)) }])
    assert.equal(await check(value), null, JSON.stringify(value));
  assert.equal(await check({ ledgerPath }, { FORM_RUNTIME_MODULES: JSON.stringify({ version: 1, mode: 'private-modules', authorityDirectory: join(root, 'authority'),
    authorityId: randomUUID(), ownerUid: 1000, publicLifecycle: 'disabled', communityLimiter: 'bounded-single-process-v1' }) }), null);
  assert.deepEqual(readdirSync(root), [], 'checking the setting creates nothing');
});
