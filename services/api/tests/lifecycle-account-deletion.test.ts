import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { generateKeyPairSync, sign, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import fs, { chmodSync, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { withClosedConsole } from '../src/safe-output.js';
import { createServer, type FormServer, type ServerConfig } from '../src/server.js';
import { openAccountDeletion, setUpAccountDeletion } from '../src/lifecycle/deletion-composition.js';
import { witnessPath } from '../src/configuration.js';
import { assertActive, bindSuppressionAuthority } from '../src/lifecycle/guards.js';
import { ExistingSuppressionLedger } from '../src/lifecycle/ledger.js';
import { createBodyScans } from '../src/body/scans.js';
import { createMovementAssessments } from '../src/movement-assessments/assessments.js';
import { phoneEmail } from '../src/phone/challenges.js';
import { tombstoneEmail } from '../src/lifecycle/account-deletion.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import { ACCOUNT_EXPORT_PART_BYTES, buildAccountExport } from '../src/lifecycle/export.js';
import type { LifecycleBindings } from '../src/lifecycle/types.js';
import { createWearableLifecycleAdapter } from '../src/wearables/persistence/index.js';
import { backupAndVerify, type Sqlite } from '../src/storage.js';
import { backupWithLedger, checkStorage, inFolder, restoreToFolder } from '../src/storage-operator.js';
import { wearablePersistenceSql, wearableTables } from '../src/wearables/persistence/schema.js';
import { providerAuthStateSql } from '../src/wearables/direct-provider-transport/auth-store-schema.js';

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

async function fixture(t: TestContext, options: { deletion?: boolean; ownReport?: boolean; healthExport?: boolean; communityDeletion?: boolean; server?: Partial<ServerConfig> } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'form-account-deletion-')); chmodSync(root, 0o700);
  let dbPath = join(root, 'data', 'main.sqlite'); const ledgerPath = join(root, 'ledger', 'closed-accounts.sqlite');
  mkdirSync(join(root, 'data'), { mode: 0o700 });
  const events: Event[] = [];
  let backend: FormServer | undefined, closeLedger: (() => void) | undefined, setUp = false;
  const stop = async () => { if (backend?.db.open) await backend.close(); backend = undefined; closeLedger?.(); closeLedger = undefined; };
  t.after(async () => { await stop(); rmSync(root, { recursive: true, force: true }); });
  const start = async (deletion: false | { acceptRequests: boolean } = options.deletion === false ? false : { acceptRequests: true }) => {
    await stop();
    if (deletion && !setUp) { const { created, closedAccounts } = setUpAccountDeletion({ ledgerPath }, dbPath, 'first-time'); assert.deepEqual({ created, closedAccounts }, { created: true, closedAccounts: 0 }); setUp = true; }
    const composed = deletion ? openAccountDeletion({ ledgerPath, ...deletion }, dbPath) : undefined;
    closeLedger = composed?.close;
    backend = await createServer({ dbPath, baseURL: base, secret, registration: { mode: 'allowlist', emails: [first.email, second.email] }, starterFirstPlan: true,
      ...composed?.server, ...(composed && !options.ownReport ? { accountDeletion: { ...composed.server.accountDeletion,
        ...(options.communityDeletion ? { community: true } : {}), report: event => events.push(event) } } : {}), ...options.server,
      ...(composed && options.healthExport ? { lifecycle: { ...composed.server.lifecycle!, createAdapters: healthExport } } : {}) });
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
  /** Copies the stopped server's database, and puts such a copy back as an operator would. */
  const backup = async (name: string) => { const path = join(root, name), db = new Database(dbPath, { readonly: true }); try { await db.backup(path); } finally { db.close(); } return path; };
  const restore = (path: string) => { for (const suffix of ['-wal', '-shm']) rmSync(dbPath + suffix, { force: true }); copyFileSync(path, dbPath); };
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
  return { root, get dbPath() { return dbPath; }, /** Points the server at another database, as FORM_DATABASE_PATH does. */ moveTo: (path: string) => { dbPath = path; }, ledgerPath, events, start, stop, backup, restore, request, ok, join: join_, fill, erase, send, get db() { return backend!.db; }, get server() { return backend!; },
    identity: async () => { const ledger = new Database(ledgerPath, { readonly: true }); try { return ledger.prepare('SELECT identity FROM suppression_authority').pluck().get() as string; } finally { ledger.close(); } } };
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
  const beforeReview = tables(f.db);
  const filmed = await f.ok(f.request('/v1/movement-assessments?include=review', one.token, 'POST',
    { ...formCheck, captureProtocol: { ...formCheck.captureProtocol, aspectRatio: 1.7778 } }, 'filmed-check'));
  assert.deepEqual(tables(f.db), beforeReview, 'the previous API refuses all account deletions if it finds any new table');
  assert.equal(f.db.prepare("SELECT json_extract(review_json, '$.aspectRatio') FROM movement_assessments WHERE id=?").pluck().get(filmed.id), 1.7778);
  for (const { token } of [one, two]) {
    const { items: [plan] } = await f.ok(f.request('/v1/plans', token));
    const { proposal } = await f.ok(f.request('/v1/coach/turn', token, 'POST', { planId: plan.id, message: 'Shorten today to 20 minutes' }));
    const { session } = await f.ok(f.request('/v1/workout-sessions/active', token));
    await f.ok(f.request(`/v1/workout-sessions/${session.id}/complete`, token, 'POST',
      { expectedRevision: session.revision }, 'finish-before-edit'));
    await f.ok(f.request(`/v1/plans/${plan.id}/edits`, token, 'POST', {
      expectedRevision: proposal.expectedPlanRevision, proposalId: proposal.proposalId, operations: proposal.operations,
    }, 'coach-edit'));
  }
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.equal(settings.capabilities.accountDeletion.supported, true);
  assert.equal(settings.policies.privacy.accountDataDeletion, 'available');
  assert.equal(settings.stagedAccountLifecycle.wholeAccountDeletionComplete, true);
  assert.deepEqual((await f.ok(f.request('/v1/capabilities'))).runtimeModules.accountDeletion, { supported: true, purge: true, complete: true });
  assert.equal((await f.ok(f.request('/v1/body/capabilities', one.token))).accountDeletion.status, 'available');
  // The setting opens deletion only, not the unfinished account export.
  assert.equal(settings.stagedAccountLifecycle.export, false);
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_export', password })).status, 501);
  assert.equal((await f.request('/v1/me/account-export', one.token, 'POST', { grant: 'g'.repeat(43) })).status, 501);
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password: 'wrong-password-1' })).status, 403);
  for (const table of ['plans', 'workout_sessions', 'performed_sets', 'coach_turns', 'coach_plan_edits', 'body_scan_results',
    'movement_assessments', 'transcription_attempts', 'session', 'user'])
    assert.ok(mentions(f.db, one.accountId, one.authUserId)[table], `seeded ${table}`);

  const others = () => mentions(f.db, two.accountId, two.authUserId, second.email);
  const before = others(), ledgerless = Object.keys(before).length;
  assert.ok(ledgerless > 12);
  const { confirmed, status } = await f.erase(one);
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.value.phase, 'complete'); assert.equal(confirmed.value.complete, true); assert.equal(confirmed.value.localPurged, true);
  assert.deepEqual(others(), before);
  assertErased(f, one);
  assert.equal(f.db.prepare('SELECT review_json FROM movement_assessments WHERE id=?').get(filmed.id), undefined);
  assert.deepEqual(Object.fromEntries(confirmed.value.steps.map((step: { category: string; status: string }) => [step.category, step.status])), {
    activity: 'complete', auth_identity: 'complete', backups: 'retained', bodyScans: 'complete', bugIntake: 'complete', coach: 'complete', community: 'not_applicable',
    form_training_history: 'complete', movementAssessments: 'complete', phone_challenges: 'complete', providers: 'not_applicable', purchase_proofs: 'not_applicable', usage_limits: 'complete' });
  assert.deepEqual(await status(), confirmed.value);
  assert.deepEqual(f.events, []);
  // Password-check counts named the person's session. Counts per network address are shared and stay.
  assert.equal(f.db.prepare("SELECT count(*) FROM rateLimit WHERE key LIKE 'form-action:%'").pluck().get(), 0);
  assert.ok(f.db.prepare("SELECT 1 FROM rateLimit WHERE key LIKE '192.0.2.40%'").get());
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

test('a saved review stays out of staged export and does not block another account from deleting itself', async t => {
  const f = await fixture(t, { server: { publicStagedLifecycleEnabled: true } });
  const one = await f.join(first), two = await f.join(second);
  const review = await f.ok(f.request('/v1/movement-assessments?include=review', one.token, 'POST',
    { ...formCheck, exerciseKind: 'bench_press', reps: [{ ...rep(1), bottomElbowAngleDeg: 95 }, rep(2)] }, 'press'));
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_export', password }));
  const file = await f.ok(f.request('/v1/me/account-export', one.token, 'POST', { grant }));
  assert.ok(file.manifest.omissions.some((entry: { category: string }) => entry.category === 'movementAssessments'));
  assert.doesNotMatch(JSON.stringify(file), /bottomElbowAngleDeg|review_json/);
  assert.equal((await f.erase(two)).confirmed.value.complete, true);
  assert.deepEqual(await f.ok(f.request(`/v1/movement-assessments/${review.id}?include=review`, one.token)), review);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  assertErased(f, one);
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
  assert.ok(f.events.some(event => event.code === (name.startsWith('after the ledger') ? 'account_deletion_restore_incomplete' : 'account_deletion_interrupted')), 'the operator is told');
  assert.doesNotMatch(JSON.stringify(f.events), /quillfeather/i);
  assert.equal((await f.request('/v1/me', one.token)).status === 200, false, 'the account stays closed meanwhile');
  // Finishing is recorded last, after the name and email are gone and the database log is empty.
  assert.equal(!!mentions(f.db, first.email).user, name !== 'at the completion record');
  // A restart that still fails must neither stop the server nor lose the request.
  await f.start(); assert.equal((await status()).complete, false);
  assert.notEqual((await f.request('/v1/me', one.token)).status, 200); assert.equal((await f.request('/v1/me', two.token)).status, 200);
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

/** One group owned by the first person, with a second member and a post by each. */
function seedCommunity(db: Sqlite, owner: Person, member: Person) {
  const at = '2026-12-01T00:00:00.000Z', later = '2027-12-01T00:00:00.000Z';
  db.prepare("INSERT INTO community_groups VALUES('group','Shared group',?,'active',1,1,?,NULL)").run(owner.accountId, at);
  for (const [person, role] of [[owner, 'owner'], [member, 'member']] as const) {
    db.prepare("INSERT INTO community_members VALUES('group',?,?,?,?,'active',1,1,?,NULL)").run(person.accountId, `member-${role}`, `The ${role}`, role, at);
    db.prepare("INSERT INTO community_posts VALUES(?,'group',1,?,1,1,'win',NULL,?,'published','community-v1',?,?)").run(`post-${role}`, person.accountId, `Words by the ${role}`, at, later);
  }
}
const community = (db: Sqlite) => Object.fromEntries(tables(db).filter(name => name.startsWith('community_')).map(name => [name, db.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all()]));

test('Plus preview requires an eligible signed-in account and an explicit Skip, even on replay after restart', async t => {
  const server: Partial<ServerConfig> = {};
  const f = await fixture(t, { server }), one = await f.join(first), two = await f.join(second);
  const path = '/v1/me/plus-preview', { accountId, token } = one;
  const status = (person: Person) => f.ok(f.request(path, person.token));
  const skip = (person: Person, key = 'skip') => f.request(path, person.token, 'POST', { accountId: person.accountId }, key);
  const entitlements = (person: Person) => f.ok(f.request('/v1/entitlements', person.token));
  const off = { accountId, eligible: false, skipped: false }, ready = { ...off, eligible: true }, accepted = { ...ready, skipped: true };
  assert.equal((await f.request(path)).status, 401);
  assert.equal((await f.request(path, undefined, 'POST', { accountId }, 'skip')).status, 401);
  assert.deepEqual(await status(one), off);
  assert.equal((await skip(one)).status, 403);
  server.plusPreviewAccountIds = [accountId];
  await f.start();
  assert.deepEqual(await status(one), ready);
  assert.deepEqual(await status(two), { ...off, accountId: two.accountId });
  assert.equal((await skip(two)).status, 403);
  assert.equal((await f.request(path, two.token, 'POST', { accountId }, 'skip')).status, 403);
  assert.equal((await f.request(path, token, 'POST', { accountId: two.accountId }, 'skip')).status, 403);
  for (const invalid of [{}, { accountId, skipped: true }, { accountId, code: 'SYNTHETIC' }, { accountId: first.email }])
    assert.equal((await f.request(path, token, 'POST', invalid, 'skip')).status, 422);
  assert.equal((await f.send(path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': 'skip' },
    body: `{"accountId":"${two.accountId}","accountId":"${accountId}"}` })).status, 400);
  assert.equal((await f.request(path, token, 'POST', { accountId })).value.error.code, 'idempotency_key_required');
  assert.deepEqual((await entitlements(one)).grants, []);
  const initial = await skip(one);
  assert.equal(initial.status, 200);
  assert.deepEqual(initial.value, accepted);
  assert.deepEqual(await status(one), accepted);
  const { grants, active } = await entitlements(one);
  assert.deepEqual(active, ['form_plus']);
  const [{ id, grantedAt }] = grants;
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.equal(new Date(grantedAt).toISOString(), grantedAt);
  assert.deepEqual(grants, [{ id, grantedAt, entitlement: 'form_plus', active: true, source: 'preview', environment: 'zero_charge', expiresAt: null }]);
  assert.deepEqual((await entitlements(two)).active, []);
  for (const table of ['promos', 'entitlement_grants', 'apple_purchase_transactions', 'apple_purchase_grants'])
    assert.equal(f.db.prepare(`SELECT count(*) FROM ${table}`).pluck().get(), 0, table);
  assert.throws(() => f.server.domain.patchDocument(accountId, 'plus-preview', { expectedRevision: 0 }), { code: 'plus_preview_command_required' });
  await f.start();
  assert.deepEqual(await status(one), accepted);
  assert.deepEqual(await f.ok(skip(one)), accepted);
  assert.deepEqual(await f.ok(skip(one, 'other-device')), accepted);
  assert.deepEqual((await entitlements(one)).grants, grants);
  assert.equal((await f.request(path, token, 'POST', { accountId: two.accountId }, 'skip')).status, 403);
  delete server.plusPreviewAccountIds;
  await f.start();
  assert.deepEqual(await status(one), off);
  assert.equal((await skip(one)).status, 403);
  assert.deepEqual((await entitlements(one)).active, []);
  assert.deepEqual((await entitlements(one)).grants, []);
  server.plusPreviewAccountIds = [accountId];
  await f.start();
  assert.deepEqual((await entitlements(one)).grants, grants);
});

test('Plus preview keeps other grants intact and follows the account through export and deletion', async t => {
  const server: Partial<ServerConfig> = { publicStagedLifecycleEnabled: true,
    promos: [{ code: 'SYNTHETIC', entitlement: 'form_plus', days: 7, maxRedemptions: 1, expiresAt: '2099-01-01T00:00:00Z' }] };
  const f = await fixture(t, { server }), one = await f.join(first), two = await f.join(second);
  const { accountId, token } = one, path = '/v1/me/plus-preview';
  const { grant: promo } = await f.ok(f.request('/v1/promo-redemptions', token, 'POST', { code: 'SYNTHETIC' }, 'promo'));
  server.plusPreviewAccountIds = [accountId, two.accountId];
  await f.start();
  const accepted = await f.ok(f.request(path, token, 'POST', { accountId }, 'skip'));
  const { grants, active } = f.server.domain.entitlements(accountId);
  assert.deepEqual(active, ['form_plus']);
  assert.deepEqual(grants[0], { ...promo, active: true });
  const { id, grantedAt } = grants[1]!;
  server.plusPreviewAccountIds = [two.accountId];
  await f.start();
  assert.deepEqual(f.server.domain.entitlements(accountId).grants, [{ ...promo, active: true }]);
  assert.deepEqual(await f.ok(f.request(path, two.token)), { accountId: two.accountId, eligible: true, skipped: false });
  assert.deepEqual(await f.ok(f.request(path, two.token, 'POST', { accountId: two.accountId }, 'skip')), { ...accepted, accountId: two.accountId });
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', token, 'POST', { purpose: 'account_export', password }));
  const file = await f.ok(f.request('/v1/me/account-export', token, 'POST', { grant }));
  assert.ok(!JSON.stringify(file).includes(two.accountId));
  const records: { category: string; value: { kind?: string; operation?: string; data?: unknown; result?: unknown } }[] = file.records;
  for (const category of ['documents', 'documentRevisions'])
    assert.deepEqual(records.filter(r => r.category === category && r.value.kind === 'plus-preview').map(r => r.value.data), [{ id, grantedAt }]);
  assert.deepEqual(records.find(r => r.category === 'operationHistory' && r.value.operation === 'plus-preview.skip')?.value.result, accepted);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  assertErased(f, one);
  assert.deepEqual(mentions(f.db, id), {});
  assert.deepEqual(f.server.domain.entitlements(two.accountId).active, ['form_plus']);
});

test('a Community hold prevents deletion but still allows a fresh password export', async t => {
  const f = await fixture(t, { server: { publicStagedLifecycleEnabled: true } });
  const one = await f.join(first), two = await f.join(second);
  seedCommunity(f.db, one, two);
  const shared = community(f.db);
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.equal(settings.capabilities.accountDeletion.reason, 'communityHeld');
  assert.equal(settings.stagedAccountLifecycle.export, true);
  const grants = '/v1/me/account-action-grants';
  assert.equal((await f.request(grants, one.token, 'POST', { purpose: 'account_delete', password })).status, 501);
  assert.equal((await f.request(grants, one.token, 'POST', { purpose: 'account_export', password: 'wrong' })).status, 403);
  const { grant } = await f.ok(f.request(grants, one.token, 'POST', { purpose: 'account_export', password }));
  const file = await f.ok(f.request('/v1/me/account-export', one.token, 'POST', { grant }));
  assert.equal(file.manifest.scope.accountId, one.accountId);
  assert.ok(file.manifest.omissions.some((entry: { category: string }) => entry.category === 'community'));
  assert.doesNotMatch(JSON.stringify(file), /Words by the|Shared group|bystander@/);
  assert.deepEqual(community(f.db), shared);
});

test('export and deletion run together until confirmation closes access between parts one and two', async t => {
  const f = await fixture(t, { server: { publicStagedLifecycleEnabled: true } });
  const { accountId, token } = await f.join(first);
  const settings = await f.ok(f.request('/v1/me/settings', token));
  assert.equal(settings.capabilities.accountDeletion.supported, true);
  assert.equal(settings.stagedAccountLifecycle.export, true);
  const requestId = randomUUID(), statusSecret = randomBytes(32).toString('base64url');
  const intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  const started = await f.ok(f.request('/v1/me/deletion-requests', token, 'POST', { ...intent, requestId, statusSecret }, 'delete'));
  assert.equal(started.phase, 'awaiting_reauthentication');
  const grantFor = (purpose: string) => f.request('/v1/me/account-action-grants', token, 'POST', { purpose, password });
  const download = (body: object) => f.request('/v1/me/account-export', token, 'POST', body);
  const status = () => f.ok(f.request('/v1/account-deletion/status', undefined, 'POST', { requestId }, undefined, `DeletionReceipt ${statusSecret}`));
  const { grant } = await f.ok(grantFor('account_export'));
  const unused = await f.ok(grantFor('account_export'));
  const insert = f.db.prepare("INSERT INTO command_receipts VALUES(?,'set.create',?,'hash',201,?,?)");
  const text = 'x'.repeat(ACCOUNT_EXPORT_PART_BYTES / 64);
  f.db.transaction(() => {
    for (let i = 0; i < 65; i++) insert.run(accountId, `key-${i}`, JSON.stringify({ id: i, text }), started.requestedAt);
  })();
  const part = await f.ok(download({ grant }));
  const { next } = part.records.find((r: { category: string; value: { next?: unknown } }) =>
    r.category === 'operationHistory' && r.value.next).value;
  assert.ok(next.after > 0);
  assert.equal((await status()).phase, 'awaiting_reauthentication');

  // Keep the records in place so the next part must fail even before a single row is purged.
  f.db.exec("CREATE TRIGGER pause_purge BEFORE DELETE ON command_receipts BEGIN SELECT RAISE(ABORT,'pause'); END");
  const deletion = await f.ok(grantFor('account_delete'));
  // The server has authenticated part two when it asks for the body. Confirm before supplying the cursor.
  const bytes = new TextEncoder().encode(JSON.stringify({ grant, next }));
  const body = new ReadableStream<Uint8Array>({ async pull(controller) {
    await f.ok(f.request(`/v1/me/deletion-requests/${requestId}/confirm`, token, 'POST', { ...intent, grant: deletion.grant }));
    controller.enqueue(bytes); controller.close();
  } }, { highWaterMark: 0 });
  const continuation = await f.send('/v1/me/account-export', { method: 'POST', body, duplex: 'half',
    headers: { origin: base, authorization: `Bearer ${token}`, 'content-type': 'application/json', 'content-length': String(bytes.length) } } as RequestInit);
  assert.equal(continuation.status, 401);
  assert.equal((await continuation.json() as { error: { code: string } }).error.code, 'account_session_invalid');
  assert.equal(continuation.headers.has('content-disposition'), false);
  const statusOnly = async (phase: string) => {
    assert.equal((await status()).phase, phase);
    assert.equal((await download({ grant, next })).status, 401);
    assert.equal((await download({ grant: unused.grant })).status, 401);
    assert.equal((await grantFor('account_export')).status, 401);
    assert.equal((await f.request('/v1/me', token)).status, 401);
  };
  await statusOnly('disabled_pending_purge');
  // The synchronous executor skips this intermediate wire state. Model it on the already closed account.
  const phase = f.db.prepare('UPDATE account_deletion_requests SET phase=? WHERE id=?');
  phase.run('purging', requestId);
  await statusOnly('purging');
  phase.run('disabled_pending_purge', requestId);
  f.db.exec(`DROP TRIGGER pause_purge;
    CREATE TRIGGER pause_completion BEFORE UPDATE OF phase ON account_deletion_requests
    WHEN NEW.phase='complete' BEGIN SELECT RAISE(ABORT,'pause'); END`);
  f.server.accountDeletion!.finish(requestId);
  await statusOnly('pending_external');
  f.db.exec('DROP TRIGGER pause_completion');
  f.server.accountDeletion!.finish(requestId);
  await statusOnly('complete');
});

test('an account with Community data is held before anything closes, so nobody else loses a post or a group', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  await f.fill(one, first.email);
  const intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' } as const, requestId = randomUUID();
  await f.ok(f.request('/v1/me/deletion-requests', one.token, 'POST', { ...intent, requestId, statusSecret: 's'.repeat(43) }, 'delete'));
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password }));
  // The person joins Community after asking and before confirming.
  seedCommunity(f.db, one, two);
  const shared = community(f.db), personal = mentions(f.db, one.accountId, one.authUserId, first.email);
  assert.equal((await f.request(`/v1/me/deletion-requests/${requestId}/confirm`, one.token, 'POST', { ...intent, grant })).status, 501);
  // The check inside the closing transaction holds by itself, without the route's.
  const { sessionId } = f.db.prepare('SELECT id sessionId FROM session WHERE userId=?').get(one.authUserId) as { sessionId: string };
  assert.throws(() => f.server.lifecycle!.confirm({ ...one, sessionId, epoch: 0 }, requestId, { ...intent, grant }), { code: 'account_deletion_unavailable' });
  assert.deepEqual(community(f.db), shared); assert.deepEqual(mentions(f.db, one.accountId, one.authUserId, first.email), personal);
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.deepEqual(settings.capabilities.accountDeletion, { supported: false, status: 'unavailable', reason: 'communityHeld' });
  // Being a member of someone else's group counts too.
  assert.equal((await f.ok(f.request('/v1/me/settings', two.token))).capabilities.accountDeletion.reason, 'communityHeld');
  await f.start(); assert.deepEqual(community(f.db), shared); assert.equal((await f.request('/v1/me', one.token)).status, 200);
});

test('a restored backup with Community data keeps the account closed and leaves every shared row alone', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  await f.stop();
  const copy = await f.backup('before-request.sqlite'), edited = new Database(copy);
  let shared; try { seedCommunity(edited, one, two); shared = community(edited); } finally { edited.close(); }
  await f.start(); assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  f.restore(copy); await f.start();
  assert.equal((await f.request('/v1/me', one.token)).status, 401); assert.equal((await f.request('/v1/me', two.token)).status, 200);
  assert.deepEqual(community(f.db), shared);
  assert.deepEqual(f.events.map(event => event.code), ['account_deletion_waiting:community']);
});

test('the command that finishes a deletion fails while something still waits, and makes no database of its own', async t => {
  const f = await fixture(t), one = await f.join(first), two = await f.join(second); await f.stop();
  const copy = await f.backup('before-request.sqlite'); editCopy(copy, db => seedCommunity(db, one, two));
  await f.start(); const { requestId } = await f.erase(one); await f.stop(); f.restore(copy); await f.start(); await f.stop();
  const finish = (extra: Record<string, string>) => new Promise<{ code: number; stdout: string; stderr: string }>(resolve => execFile(process.execPath, [fileURLToPath(new URL('../src/cli.js', import.meta.url)), '--finish-account-deletion', requestId],
    { encoding: 'utf8', timeout: 30_000, env: { FORM_DATABASE_PATH: f.dbPath, BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, ...extra } }, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr })));
  const on = { FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: f.ledgerPath }) }, waiting = await finish(on);
  assert.equal(JSON.parse(waiting.stdout).finished, false); assert.equal(waiting.code, 1);
  // Without the setting, or with a path where no database is, there is nothing to finish.
  const elsewhere = join(f.root, 'elsewhere', 'main.sqlite'), off = await finish({ FORM_DATABASE_PATH: elsewhere });
  assert.equal(off.code, 1); assert.match(off.stderr, /Set FORM_ACCOUNT_DELETION first/); assert.equal(existsSync(join(f.root, 'elsewhere')), false);
  rmSync(f.dbPath); for (const suffix of ['-wal', '-shm']) rmSync(f.dbPath + suffix, { force: true });
  const missing = await finish(on); assert.equal(missing.code, 1); assert.match(missing.stderr, /no database/); assert.equal(existsSync(f.dbPath), false);
});

/** Changes a stopped copy of a database behind the server's back, as if it had been made at another moment. */
function editCopy(path: string, change: (db: Sqlite) => void) {
  const db = new Database(path);
  try {
    const triggers = db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger'").all() as { name: string; sql: string }[];
    db.pragma('foreign_keys = OFF'); for (const { name } of triggers) db.exec(`DROP TRIGGER "${name}"`);
    change(db); for (const { sql } of triggers) db.exec(sql);
    assert.deepEqual(db.pragma('foreign_key_check'), []); db.pragma('wal_checkpoint(TRUNCATE)');
  } finally { db.close(); }
}
const rename = (db: Sqlite, from: string, to: string) => {
  db.prepare('UPDATE form_accounts SET id=? WHERE id=?').run(to, from);
  for (const table of tables(db)) if ((db.pragma(`table_info(${table})`) as { name: string }[]).some(column => column.name === 'account_id')) db.prepare(`UPDATE ${table} SET account_id=? WHERE account_id=?`).run(to, from);
};

test('a closed person stays closed under another account ID, and a new sign-up with the same address does not', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second); await f.fill(one, first.email); await f.stop();
  // Restored from before first use, the same sign-in gets a new account ID the next time the person opens the app.
  const otherId = randomUUID(), renamed = await f.backup('renamed.sqlite'); editCopy(renamed, db => rename(db, one.accountId, otherId));
  await f.start(); const { requestId, confirmed } = await f.erase(one); assert.equal(confirmed.value.complete, true); await f.stop();

  f.restore(renamed); await f.start();
  assert.equal((await f.request('/v1/me', one.token)).status, 401); assertErased(f, { ...one, accountId: otherId });
  assert.equal(f.db.prepare('SELECT phase FROM account_deletion_requests WHERE id=?').pluck().get(requestId), 'complete'); assert.deepEqual(f.events, []);
  // The address is free again. The new person is somebody else to the ledger, also after a restart.
  const again = await f.join(first); assert.notEqual(again.authUserId, one.authUserId);
  await f.start(); assert.equal((await f.request('/v1/me', again.token)).status, 200); assert.equal((await f.request('/v1/me', two.token)).status, 200);
  assert.equal((await f.erase(again)).confirmed.value.complete, true); assertErased(f, again);
});

test('what another service may still hold keeps a restored request waiting until the operator has dealt with it', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second); f.db.exec(wearablePersistenceSql); f.db.exec(providerAuthStateSql); await f.start();
  await f.fill(one, first.email); await f.stop();
  const seeds: Record<string, (db: Sqlite) => void> = {
    wearables: db => { connect(db, one, 'oura'); connect(db, one, 'healthkit');
      db.prepare('INSERT INTO wearable_provider_auth_state VALUES(?,?,1,?)').run('key', one.accountId, JSON.stringify({ schema: 1, key: 'key', scope: { accountId: one.accountId }, revision: 1 })); },
    bugIntake: db => { db.prepare("INSERT INTO bug_intake_reports VALUES(?,'report','hash','{}','now','dispatch_unknown',NULL,NULL)").run(one.accountId); },
    usage_limits: db => { db.prepare("INSERT INTO usage_accounts VALUES(?,'policy')").run(one.accountId); db.prepare("INSERT INTO usage_periods VALUES(?,'period',0,1)").run(one.accountId);
      db.prepare("INSERT INTO usage_reservations VALUES('reservation',?,'period',?,'session',0,'coach','key','hash','subject','print','policy','dispatching',1,NULL,NULL)").run(one.accountId, one.authUserId); } };
  const copies = new Map<string, string>();
  for (const [category, seed] of Object.entries(seeds)) { const copy = await f.backup(`${category}.sqlite`); editCopy(copy, seed); copies.set(category, copy); }
  await f.start(); const { requestId, confirmed } = await f.erase(one); assert.equal(confirmed.value.complete, true);
  assert.throws(() => f.server.accountDeletion!.settleElsewhere(randomUUID()), /No confirmed deletion/);
  for (const [category, copy] of copies) {
    await f.stop(); f.restore(copy);
    // Twice, because a restart must neither fail nor forget it.
    for (let start = 0; start < 2; start++) {
      f.events.length = 0; await f.start();
      assert.equal((await f.request('/v1/me', one.token)).status, 401, category); assert.equal((await f.request('/v1/me', two.token)).status, 200, category);
      assert.deepEqual(f.events, [{ requestId, code: `account_deletion_waiting:${category}` }]);
    }
    assert.equal(f.db.prepare('SELECT phase FROM account_deletion_requests WHERE id=?').pluck().get(requestId), 'pending_external');
    if (category === 'wearables') { assert.deepEqual(f.db.prepare("SELECT json_extract(data,'$.provider') FROM wearable_connections WHERE account_id=?").pluck().all(one.accountId), ['oura']);
      assert.equal(mentions(f.db, one.accountId).wearable_measures, undefined, 'the health records themselves are gone'); }
    assert.deepEqual(f.server.accountDeletion!.settleElsewhere(requestId), { settled: [category], finished: true }); assertErased(f, one);
  }
  // With another person's sign-in on the closed account, these rows are theirs, and the command removes nothing.
  await f.stop(); const crossed = await f.backup('crossed.sqlite'); editCopy(crossed, db => { const set = db.prepare('UPDATE form_accounts SET auth_user_id=? WHERE id=?');
    set.run('parked', one.accountId); set.run(one.authUserId, two.accountId); set.run(two.authUserId, one.accountId); seeds.bugIntake!(db);
    db.prepare("UPDATE account_lifecycle SET state='active',disabled_at_ms=NULL,suppression_seq=NULL WHERE account_id=?").run(one.accountId); });
  f.restore(crossed); await f.start(); assert.throws(() => f.server.accountDeletion!.settleElsewhere(requestId), /No confirmed deletion/);
  assert.equal(f.db.prepare('SELECT count(*) FROM bug_intake_reports').pluck().get(), 1);
});

test('one account that cannot be brought in line never stops the server for everybody else', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second); await f.fill(one, first.email); await f.stop();
  const copy = await f.backup('before.sqlite'); editCopy(copy, db => db.exec("CREATE TRIGGER synthetic_refusal BEFORE INSERT ON account_deletion_requests BEGIN SELECT RAISE(ABORT,'synthetic_refusal'); END"));
  await f.start(); const { requestId, confirmed } = await f.erase(one); assert.equal(confirmed.value.complete, true); await f.stop();
  f.restore(copy); await f.start();
  assert.deepEqual(f.events, [{ requestId, code: 'account_deletion_restore_incomplete' }]);
  assert.equal((await f.request('/v1/me', two.token)).status, 200); assert.notEqual((await f.request('/v1/me', one.token)).status, 200);
  assert.notEqual((await f.request('/api/auth/sign-in/email', undefined, 'POST', { email: first.email, password })).status, 200);
  f.db.exec('DROP TRIGGER synthetic_refusal'); await f.start(); assertErased(f, one);
});

/** Runs the operator's storage command as a separate process, as an operator would. */
const storageCommand = (...args: string[]) => new Promise<{ code: number; said: string; value: any }>(resolve => execFile(process.execPath, [fileURLToPath(new URL('../src/storage-cli.js', import.meta.url)), ...args],
  { encoding: 'utf8', timeout: 30_000 }, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, said: stderr, value: stdout ? JSON.parse(stdout) : null })));
/** Runs an effect just after each copy SQLite makes. */
async function afterEachCopy<T>(effect: (copies: number) => void, during: () => Promise<T>): Promise<T> {
  const real = Database.prototype.backup; let copies = 0;
  Database.prototype.backup = async function (this: Sqlite, ...args: Parameters<typeof real>) { const result = await real.apply(this, args); effect(++copies); return result; } as typeof real;
  try { return await during(); } finally { Database.prototype.backup = real; }
}

test('a database with deletion on is checked and backed up with its ledger, while the server runs', async t => {
  const f = await fixture(t), one = await f.join(first), ledger = await f.identity(), folder = join(f.root, 'kept', 'monday'), copy = inFolder(folder);
  assert.equal(f.db.prepare('SELECT max(version) FROM form_migrations').pluck().get(), 16);
  assert.match((await storageCommand('check', f.dbPath)).said, /needs its ledger too/);
  assert.deepEqual((await storageCommand('check', f.dbPath, f.ledgerPath)).value, { action: 'check', verified: true, ledger, closedAccounts: 0 });
  assert.match((await storageCommand('backup', f.dbPath, folder)).said, /needs its ledger too/); assert.equal(existsSync(folder), false);
  assert.deepEqual((await storageCommand('backup', f.dbPath, folder, f.ledgerPath)).value, { action: 'backup', verified: true, ledger, closedAccounts: 0 });
  assert.deepEqual(readdirSync(join(f.root, 'kept')), ['monday'], 'nothing unfinished is left');
  assert.deepEqual((readdirSync(folder, { recursive: true }) as string[]).sort(), ['database.sqlite', 'ledger', 'ledger/closed-accounts.sqlite']);
  for (const path of [folder, copy.database, copy.ledger]) assert.equal(statSync(path).mode & 0o077, 0);
  // The two belong together: a copy without its ledger, or with one that is too old for it, is not a good backup.
  assert.match((await storageCommand('check', copy.database)).said, /needs its ledger too/);
  assert.equal((await storageCommand('check', copy.database, copy.ledger)).code, 0);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  assert.deepEqual(await backupWithLedger(f.dbPath, join(f.root, 'later'), f.ledgerPath), { ledger, closedAccounts: 1 });
  assert.throws(() => checkStorage(inFolder(join(f.root, 'later')).database, copy.ledger), /does not match this database/);
  assert.throws(() => checkStorage(f.dbPath, copy.ledger), /old copy/);
  assert.match((await storageCommand('backup', f.dbPath, folder, f.ledgerPath)).said, /new folder/); assert.equal(checkStorage(copy.database, copy.ledger)!.closedAccounts, 0);
});

test('a backup is never half there and never replaces another one that appears at the same moment', async t => {
  const f = await fixture(t), folder = join(f.root, 'kept', 'monday'), file = join(f.root, 'kept', 'plain.sqlite');
  // The disk fails after the database was copied and before the ledger is.
  await assert.rejects(afterEachCopy(copies => { if (copies === 2) throw new Error('synthetic disk failure'); }, () => backupWithLedger(f.dbPath, folder, f.ledgerPath)), /synthetic disk failure/);
  assert.deepEqual(readdirSync(join(f.root, 'kept')), []);
  await assert.rejects(afterEachCopy(copies => { if (copies === 2) { mkdirSync(folder); writeFileSync(join(folder, 'other'), 'theirs'); } }, () => backupWithLedger(f.dbPath, folder, f.ledgerPath)), /EEXIST|ENOTEMPTY/);
  assert.equal(readFileSync(join(folder, 'other'), 'utf8'), 'theirs');
  await assert.rejects(afterEachCopy(() => writeFileSync(file, 'theirs'), () => backupAndVerify(f.db, file)), /EEXIST/);
  assert.equal(readFileSync(file, 'utf8'), 'theirs'); assert.deepEqual(readdirSync(join(f.root, 'kept')).sort(), ['monday', 'plain.sqlite']);
});

test('a database that lost something the server needs is not called good, with deletion on or off', async t => {
  for (const deletion of [true, false]) {
    const f = await fixture(t, { deletion }); await f.join(first); await f.stop();
    const args = deletion ? [f.ledgerPath] : []; assert.equal((await storageCommand('check', f.dbPath, ...args)).code, 0);
    const damage: [RegExp, (db: Sqlite) => void][] = [
      [/verification is missing or changed/, db => db.exec('DROP TABLE verification')],
      [/immutable_plan_history is missing or changed/, db => db.exec('DROP TRIGGER immutable_plan_history')],
      [/modified migration history/, db => db.exec("UPDATE form_migrations SET checksum='x' WHERE version=3")],
      [/modified migration history/, db => db.exec('DELETE FROM form_migrations WHERE version=2')],
      [/not a Form database/, db => db.exec('DROP TABLE form_migrations')],
    ];
    for (const [reason, change] of damage) {
      const copy = await f.backup(`damaged-${randomUUID()}.sqlite`), db = new Database(copy); try { db.pragma('foreign_keys = OFF'); change(db); } finally { db.close(); }
      assert.match((await storageCommand('check', copy, ...args)).said, reason);
      const name = join(f.root, 'kept'); assert.match((await storageCommand('backup', copy, name, ...args)).said, reason); assert.equal(existsSync(name), false);
    }
  }
});

/** Every file under a folder with its exact bytes. */
const everyFile = (root: string) => new Map((readdirSync(root, { recursive: true }) as string[]).filter(name => statSync(join(root, name)).isFile()).map(name => [name, readFileSync(join(root, name)).toString('base64')]));

test('a restore makes a new folder that the server can use at once, and changes nothing that exists', async t => {
  const f = await fixture(t, { deletion: false }), one = await f.join(first), two = await f.join(second); await f.fill(one, first.email); await f.stop();
  const early = await f.backup('early.sqlite'); assert.equal(checkStorage(early), null, 'made by a server that never had deletion on');
  await f.start({ acceptRequests: true }); await f.stop(); const kept = join(f.root, 'kept'); await backupWithLedger(f.dbPath, kept, f.ledgerPath); const late = inFolder(kept).database;
  await f.start({ acceptRequests: true }); assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  const ledger = await f.identity(), previous = f.dbPath; checkStorage(previous, f.ledgerPath); const before = everyFile(f.root);
  for (const [name, backup] of [['from-early', early], ['from-late', late]] as const) {
    const folder = join(f.root, name), { value, said } = await storageCommand('restore', backup, folder, f.ledgerPath, '--previous', previous);
    assert.deepEqual(value, { action: 'restore', verified: true, database: join(folder, 'database.sqlite'), ledger, closedAccounts: 1 }, said);
    // No copies of the closed account's data from upgrading it, here or in the ordinary backups.
    assert.deepEqual(readdirSync(folder).sort(), ['database.sqlite', 'database.sqlite.deletion-ledger.json']);
    assert.deepEqual(new Map([...everyFile(f.root)].filter(([path]) => !path.startsWith(name))), before);
    f.moveTo(value.database); await f.start({ acceptRequests: true });
    assert.deepEqual(f.server.migrationBackups, []); assert.notEqual((await f.request('/v1/me', one.token)).status, 200); assertErased(f, one);
    assert.equal((await f.request('/v1/me', two.token)).status, 200); await f.stop();
    rmSync(folder, { recursive: true }); assert.deepEqual(everyFile(f.root), before);
  }
});

test('a restore refuses a ledger that is older than what the previous database knows, and says so when it cannot look', async t => {
  const f = await fixture(t), one = await f.join(first), kept = join(f.root, 'kept'), folder = join(f.root, 'new'), copy = inFolder(kept), ledger = await f.identity();
  await backupWithLedger(f.dbPath, kept, f.ledgerPath); assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  const restore = (...how: string[]) => storageCommand('restore', copy.database, folder, copy.ledger, ...how);
  assert.match((await restore('--previous', f.dbPath)).said, /old copy: it lists 0 closed accounts and 1 are known/);
  // Also when only the database itself still knows it.
  const note = witnessPath(f.dbPath); renameSync(note, `${note}.away`); assert.match((await restore('--previous', f.dbPath)).said, /does not match this database/); renameSync(`${note}.away`, note);
  const broken = join(f.root, 'broken.sqlite'); writeFileSync(broken, 'not a database'); assert.match((await restore('--previous', broken)).said, /previous database cannot be read/);
  assert.match((await restore('--previous', join(f.root, 'nothing'))).said, /say --previous-gone/);
  for (const how of [[], ['--previous'], ['--previous-gone', f.dbPath], ['--force']]) assert.match((await restore(...how)).said, /Usage/);
  assert.equal(existsSync(folder), false);
  const gone = await restore('--previous-gone'); assert.equal(gone.code, 0, gone.said); assert.equal(gone.value.closedAccounts, 0);
  assert.match(gone.said, new RegExp(`^Not checked, because the previous database is gone: whether an account was closed that this ledger does not list\\..*${ledger} lists 0 closed accounts\\.`));
});

test('a file that says nothing about account deletion is never taken for the previous database, nor called good with a ledger', async t => {
  const f = await fixture(t, { deletion: false }), one = await f.join(first); await f.stop(); const early = await f.backup('early.sqlite');
  await f.start({ acceptRequests: true }); const kept = join(f.root, 'kept'), copy = inFolder(kept); await backupWithLedger(f.dbPath, kept, f.ledgerPath);
  assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  // The operator names an old copy by mistake. Neither it nor the old ledger can show that an account was closed since.
  const folder = join(f.root, 'new'), restored = await storageCommand('restore', copy.database, folder, copy.ledger, '--previous', early);
  assert.equal(restored.code, 1); assert.match(restored.said, /records nothing about account deletion/); assert.equal(existsSync(folder), false);
  const checked = await storageCommand('check', early, f.ledgerPath);
  assert.equal(checked.code, 1); assert.equal(checked.value, null); assert.match(checked.said, /records no ledger/); assert.equal((await storageCommand('check', early)).code, 0);
});

test('an older backup named as the previous database shows only what it knew itself', async t => {
  const f = await fixture(t), one = await f.join(first), ledger = await f.identity(), early = join(f.root, 'early'), kept = join(f.root, 'kept');
  await backupWithLedger(f.dbPath, early, f.ledgerPath); await backupWithLedger(f.dbPath, kept, f.ledgerPath);
  assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  const restore = (name: string, previous: string) => storageCommand('restore', inFolder(kept).database, join(f.root, name), inFolder(kept).ledger, '--previous', previous);
  // Both old copies agree with the old ledger. The closure since then is only known where nobody looked.
  const copy = await restore('from-copy', inFolder(early).database); assert.equal(copy.code, 0, copy.said); assert.equal(copy.value.closedAccounts, 0);
  assert.match(copy.said, new RegExp(`^Not checked, because there is no note beside the previous database, so it can be an older copy: whether an account was closed that this ledger does not list\\..*${ledger} lists 0 closed accounts\\.`));
  assert.match((await restore('from-used', f.dbPath)).said, /old copy: it lists 0 closed accounts and 1 are known/);
  const checked = await storageCommand('restore', inFolder(kept).database, join(f.root, 'checked'), f.ledgerPath, '--previous', f.dbPath);
  assert.equal(checked.code, 0); assert.equal(checked.said, '');
});

test('a backup and a restore can be made in a folder that is reached through a link', async t => {
  const f = await fixture(t); await f.join(first); const disk = join(f.root, 'disk'), link = join(f.root, 'link'); mkdirSync(disk); symlinkSync(disk, link);
  const saved = await storageCommand('backup', f.dbPath, join(link, 'monday'), f.ledgerPath); assert.equal(saved.code, 0, saved.said); await f.stop();
  const restored = await storageCommand('restore', join(disk, 'monday', 'database.sqlite'), join(link, 'new', 'place'), f.ledgerPath, '--previous', f.dbPath);
  assert.equal(restored.code, 0, restored.said); assert.equal(restored.value.database, join(disk, 'new', 'place', 'database.sqlite'), 'the server accepts only the real path');
  f.moveTo(restored.value.database); await f.start(); await f.stop();
  const plain = await fixture(t, { deletion: false }), single = await storageCommand('backup', plain.dbPath, join(link, 'plain.sqlite')); assert.equal(single.code, 0, single.said);
  assert.deepEqual(readdirSync(disk).sort(), ['monday', 'new', 'plain.sqlite']);
  // The link does not lead around the ledger's own folder.
  symlinkSync(join(f.root, 'ledger'), join(f.root, 'aside'));
  assert.match((await storageCommand('restore', join(disk, 'monday', 'database.sqlite'), join(f.root, 'aside', 'new'), f.ledgerPath, '--previous', f.dbPath)).said, /outside the ledger/);
});

test('the note of a damaged previous database still shows that a ledger is too old', async t => {
  const f = await fixture(t), one = await f.join(first), kept = join(f.root, 'kept'), copy = inFolder(kept); await backupWithLedger(f.dbPath, kept, f.ledgerPath);
  assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop(); for (const suffix of ['', '-wal', '-shm']) rmSync(f.dbPath + suffix, { force: true }); writeFileSync(f.dbPath, 'damaged');
  const restore = (ledger: string) => storageCommand('restore', copy.database, join(f.root, 'new'), ledger, '--previous', f.dbPath);
  assert.match((await restore(copy.ledger)).said, /old copy: it lists 0 closed accounts and 1 are known/);
  assert.match((await restore(f.ledgerPath)).said, /previous database cannot be read/);
});

test('a backup that is stopped halfway leaves nobody\'s data behind', async t => {
  // Stands still after each copy, as a large database would.
  const slow = `data:text/javascript,${encodeURIComponent(`import{createRequire}from'node:module';const D=createRequire(${JSON.stringify(import.meta.url)})('better-sqlite3'),real=D.prototype.backup;
    D.prototype.backup=async function(...input){await real.apply(this,input);process.stdout.write('copied');await new Promise(done=>setTimeout(done,20000));};`)}`;
  for (const [deletion, signal] of [[true, 'SIGTERM'], [false, 'SIGINT'], [true, 'SIGHUP']] as const) {
    const f = await fixture(t, { deletion }), place = join(f.root, 'kept'); await f.join(first); mkdirSync(place);
    const child = spawn(process.execPath, ['--import', slow, fileURLToPath(new URL('../src/storage-cli.js', import.meta.url)), 'backup', f.dbPath, join(place, 'monday'), ...(deletion ? [f.ledgerPath] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
    const ended = once(child, 'exit'); await once(child.stdout, 'data');
    const [room] = readdirSync(place); assert.match(room!, /^\.unfinished-/); assert.ok(everyFile(place).size);
    child.kill(signal); assert.deepEqual(await ended, [null, signal]); assert.deepEqual(readdirSync(place), []);
  }
});

test('a restore refuses names that exist, files that are the same one, and a backup that is not good', async t => {
  const f = await fixture(t); await f.join(first); const kept = join(f.root, 'kept'), copy = inFolder(kept), folder = join(f.root, 'new');
  await backupWithLedger(f.dbPath, kept, f.ledgerPath); await f.stop(); checkStorage(f.dbPath, f.ledgerPath);
  const twin = join(f.root, 'twin.sqlite'); linkSync(f.dbPath, twin); mkdirSync(join(f.root, 'empty'), { mode: 0o700 });
  const bad = join(f.root, 'bad.sqlite'); copyFileSync(copy.database, bad); const db = new Database(bad); try { db.exec('DROP TABLE verification'); } finally { db.close(); }
  const used = join(f.root, 'used.sqlite'); copyFileSync(copy.database, used); writeFileSync(`${used}-wal`, 'rows that are not in the file yet');
  const before = everyFile(f.root), refuse = async (reason: RegExp, ...args: Parameters<typeof restoreToFolder>) => { await assert.rejects(restoreToFolder(...args), reason); assert.deepEqual(everyFile(f.root), before); assert.equal(existsSync(folder), false); };
  // The database in use, the ledger, another folder, even an empty one.
  for (const taken of [f.dbPath, f.ledgerPath, kept, join(f.root, 'empty')]) await refuse(/new folder/, copy.database, taken, f.ledgerPath, f.dbPath);
  await refuse(/outside the ledger/, copy.database, join(f.root, 'ledger', 'new'), f.ledgerPath, f.dbPath);
  await refuse(/different files/, twin, folder, f.ledgerPath, f.dbPath); await refuse(/different files/, f.ledgerPath, folder, f.ledgerPath, null);
  await refuse(/verification is missing/, bad, folder, f.ledgerPath, f.dbPath); await refuse(/was in use/, used, folder, f.ledgerPath, f.dbPath);
});

/** The database file and its log, as anyone who copies the disk would read them. */
const onDisk = (f: Fixture) => Buffer.concat(['', '-wal'].filter(suffix => existsSync(f.dbPath + suffix)).map(suffix => readFileSync(f.dbPath + suffix)));

test('a restore leaves no readable trace in the database file or its log, whenever the backup was made', async t => {
  const f = await fixture(t, { deletion: false });
  const one = await f.join(first), two = await f.join(second), marker = 'uillfeather-earlier-note'.repeat(8);
  // Removed before deletion was ever on, when SQLite still left such rows readable in the file.
  const add = f.db.prepare('INSERT INTO rateLimit VALUES(?,?,1,1)'); for (let index = 0; index < 200; index++) add.run(`gone-${index}`, `${marker}-${index}`);
  f.db.prepare("DELETE FROM rateLimit WHERE id LIKE 'gone-%'").run(); await f.fill(one, first.email); await f.stop();
  const beforeSetting = await f.backup('before-setting.sqlite');
  await f.start({ acceptRequests: true }); assert.equal(onDisk(f).includes(marker), false, 'turning it on clears what was removed earlier'); await f.stop();
  const beforeRequest = await f.backup('before-request.sqlite');
  await f.start({ acceptRequests: true });
  const session = (path: string) => { const db = new Database(path, { readonly: true }); try { return db.prepare('SELECT token FROM session WHERE userId=?').pluck().get(one.authUserId) as string; } finally { db.close(); } };
  const traces = ['uillfeather', session(beforeRequest)];
  assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  for (const copy of [beforeSetting, beforeRequest]) {
    f.restore(copy); for (const trace of traces) assert.ok(onDisk(f).includes(trace), 'the backup really holds it');
    await f.start({ acceptRequests: true });
    for (const when of ['while running', 'after a clean stop']) { for (const trace of traces) assert.equal(onDisk(f).includes(trace), false, `${copy} ${when}`); if (when === 'while running') await f.stop(); }
  }
  await f.start({ acceptRequests: true }); assert.equal((await f.request('/v1/me', two.token)).status, 200);
});

test('the rebuild of the file counts only once it is finished, also for a database that already had deletion on', async t => {
  const f = await fixture(t); await f.join(first); await f.stop(); const marker = 'uillfeather-earlier-note'.repeat(8);
  const rebuilt = () => f.db.prepare("SELECT count(*) FROM sqlite_master WHERE name='account_deletion_rebuilt'").pluck().get();
  // Version 16 with its ledger, from a server that never rebuilt the file.
  editCopy(f.dbPath, db => { db.pragma('secure_delete = OFF'); db.exec('DROP TABLE account_deletion_rebuilt'); const add = db.prepare('INSERT INTO rateLimit VALUES(?,?,1,1)');
    for (let index = 0; index < 200; index++) add.run(`gone-${index}`, `${marker}-${index}`); db.prepare("DELETE FROM rateLimit WHERE id LIKE 'gone-%'").run(); });
  assert.ok(onDisk(f).includes(marker));
  // Something else still reads the old file, so its old pages cannot be replaced yet.
  const reader = new Database(f.dbPath); reader.exec('BEGIN'); reader.prepare('SELECT count(*) FROM form_accounts').get();
  try { await f.start(); assert.ok(f.events.some(event => event.code === 'account_deletion_log_not_cleared')); assert.equal(rebuilt(), 0); assert.ok(onDisk(f).includes(marker)); }
  finally { reader.exec('COMMIT'); reader.close(); }
  await f.start(); assert.equal(rebuilt(), 1); assert.equal(onDisk(f).includes(marker), false);
});

test('setting up never guesses: a recovery needs the ledger the operator wrote down', async t => {
  const f = await fixture(t, { deletion: false });
  const one = await f.join(first); await f.stop();
  const beforeSetting = await f.backup('before-setting.sqlite');
  await f.start({ acceptRequests: true }); const emptyLedger = readFileSync(f.ledgerPath);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  const ledger = await f.identity(), record = { ledger, closedAccounts: 1 };
  await f.stop();
  const fullLedger = readFileSync(f.ledgerPath);

  // Another computer: the backup looks like a database that never used deletion.
  f.restore(beforeSetting); rmSync(witnessPath(f.dbPath)); rmSync(f.ledgerPath);
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, undefined), /Nothing here shows/); assert.equal(existsSync(f.ledgerPath), false);
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, record), /ledger is missing/); assert.equal(existsSync(f.ledgerPath), false);
  await assert.rejects(f.start({ acceptRequests: true }), /not set up/);
  writeFileSync(f.ledgerPath, emptyLedger, { mode: 0o600 }); assert.throws(() => setUpAccountDeletion(f, f.dbPath, record), /old copy: it lists 0 closed accounts and your record says 1/);
  writeFileSync(f.ledgerPath, fullLedger, { mode: 0o600 });
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, undefined), /Nothing here shows/);
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, 'first-time'), /has been used before/);
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, { ledger: randomUUID(), closedAccounts: 1 }), /not the account deletion ledger in your record/);
  assert.equal(existsSync(witnessPath(f.dbPath)), false);
  assert.deepEqual(setUpAccountDeletion(f, f.dbPath, record), { created: false, ...record });
  await f.start({ acceptRequests: true }); assert.notEqual((await f.request('/v1/me', one.token)).status, 200); assertErased(f, one);
});

test('a first set-up belongs to one database, also when it is interrupted', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-first-set-up-')), ledgerPath = join(root, 'ledger', 'closed.sqlite'); t.after(() => rmSync(root, { recursive: true, force: true }));
  const [one, two] = ['one', 'two'].map(name => { const path = join(root, name, 'main.sqlite'); mkdirSync(join(root, name)); const db = new Database(path); db.exec('CREATE TABLE same_copy(id)'); db.close(); return path; }) as [string, string];
  // Stops after the note and before the ledger has its name.
  const real = fs.linkSync; let links = 0; fs.linkSync = ((from: string, to: string) => { if (++links === 2) throw new Error('synthetic stop'); real(from, to); }) as typeof fs.linkSync; syncBuiltinESMExports();
  try { assert.throws(() => setUpAccountDeletion({ ledgerPath }, one, 'first-time'), /synthetic stop/); } finally { fs.linkSync = real; syncBuiltinESMExports(); }
  const { ledger, settingUp } = JSON.parse(readFileSync(witnessPath(one), 'utf8')); assert.equal(settingUp, true); assert.equal(existsSync(ledgerPath), false);
  assert.throws(() => setUpAccountDeletion({ ledgerPath }, one, { ledger, closedAccounts: 0 }), /ledger is missing/);
  assert.deepEqual(setUpAccountDeletion({ ledgerPath }, one, undefined), { created: true, ledger, closedAccounts: 0 });
  // Another copy of the same database finds that empty ledger, and must not take it.
  for (const how of ['first-time', undefined] as const) assert.throws(() => setUpAccountDeletion({ ledgerPath }, two, how), /used before|Nothing here shows/);
  assert.equal(existsSync(witnessPath(two)), false); assert.throws(() => openAccountDeletion({ ledgerPath, acceptRequests: true }, two), /not set up/);
  // Not even when both began before either ledger existed.
  writeFileSync(witnessPath(two), JSON.stringify({ version: 1, ledger: randomUUID(), closedAccounts: 0, settingUp: true }), { mode: 0o600 });
  assert.throws(() => setUpAccountDeletion({ ledgerPath }, two, undefined), /does not match this database/);
  assert.throws(() => openAccountDeletion({ ledgerPath, acceptRequests: true }, two), /interrupted/);
  assert.equal(setUpAccountDeletion({ ledgerPath: join(root, 'ledger-two', 'closed.sqlite') }, two, undefined).created, true, 'with a ledger of its own it goes on');
});

test('the operator is told the ledger and its number at every start and after each closure, once', async t => {
  const f = await fixture(t), one = await f.join(first), ledger = await f.identity(), said: string[] = [], real = process.stderr.write;
  const lines = () => said.splice(0).filter(line => line.startsWith('Account deletion ledger'));
  const line = (count: string) => `Account deletion ledger ${ledger} lists ${count}. Keep this line and a new copy of the ledger somewhere else.\n`;
  process.stderr.write = ((text: string) => { said.push(String(text)); return true; }) as typeof process.stderr.write;
  try {
    await f.start(); assert.deepEqual(lines(), [line('0 closed accounts')]);
    assert.equal((await f.erase(one)).confirmed.value.complete, true); assert.deepEqual(lines(), [line('1 closed account')]);
    // The note has long been current, as after a stop just before the line was printed.
    await f.start(); f.server.accountDeletion!.resume(); assert.deepEqual(lines(), [line('1 closed account')]);
  } finally { process.stderr.write = real; }
});

test('when the ledger and the database disagree about whose account is whose, both people are refused and nothing is erased', async t => {
  const third = { email: 'uninvolved@synthetic.invalid', name: 'Uninvolved Third' }, late = { email: 'latecomer@synthetic.invalid', name: 'Later Arrival' };
  const f = await fixture(t, { server: { registration: { mode: 'allowlist', emails: [first.email, second.email, third.email, late.email] } } });
  const one = await f.join(first), two = await f.join(second), three = await f.join(third);
  await f.fill(one, first.email); await f.fill(two, second.email); await f.stop();
  const copies = { crossed: await f.backup('crossed.sqlite'), taken: await f.backup('taken.sqlite'), listed: await f.backup('listed.sqlite') };
  await f.start(); const four = await f.join(late);
  const requests = [await f.erase(one), await f.erase(four)].map(({ requestId, confirmed }) => { assert.equal(confirmed.value.complete, true); return requestId; }); await f.stop();
  const holds = (db: Sqlite, accountId: string, authUserId: string) => db.prepare('UPDATE form_accounts SET auth_user_id=? WHERE id=?').run(authUserId, accountId);
  const cases = [
    // Each has the other's sign-in.
    { copy: copies.crossed, change: (db: Sqlite) => { holds(db, one.accountId, 'parked'); holds(db, two.accountId, one.authUserId); holds(db, one.accountId, two.authUserId); }, conflicts: [requests[0]] },
    // The closed account belongs to somebody else's sign-in, and the closed person's sign-in has no account.
    { copy: copies.taken, change: (db: Sqlite) => { rename(db, two.accountId, 'spare'); holds(db, one.accountId, 'parked'); holds(db, 'spare', 'parked-too'); holds(db, one.accountId, two.authUserId);
      for (const table of tables(db)) if ((db.pragma(`table_info(${table})`) as { name: string }[]).some(column => column.name === 'account_id')) db.prepare(`DELETE FROM ${table} WHERE account_id='spare'`).run();
      db.prepare("DELETE FROM form_accounts WHERE id='spare'").run(); }, conflicts: [requests[0]] },
    // The closed person has a new account ID, as after a real restore, but the ledger lists that ID for someone else.
    { copy: copies.listed, change: (db: Sqlite) => rename(db, one.accountId, four.accountId), conflicts: requests },
  ];
  for (const { copy, change, conflicts } of cases) {
    editCopy(copy, change); f.restore(copy); f.events.length = 0;
    const everything = (db: Sqlite) => mentions(db, one.accountId, one.authUserId, two.accountId, two.authUserId, four.accountId, first.email, second.email);
    const before = new Database(copy, { readonly: true }); let stored; try { stored = everything(before); } finally { before.close(); }
    assert.ok(stored.documents?.length && stored.plans?.length);
    // Twice, because a restart must neither forget it nor go further.
    for (let start = 0; start < 2; start++) {
      await f.start(); assert.deepEqual(everything(f.db), stored, copy);
      assert.deepEqual(f.events.splice(0), conflicts.map(requestId => ({ requestId, code: 'account_deletion_id_conflict' })));
      const refused = copy === copies.listed ? [{ ...one, ...first }] : [{ ...one, ...first }, { ...two, ...second }];
      for (const { token, email } of refused) {
        assert.notEqual((await f.request('/v1/me', token)).status, 200, copy);
        assert.notEqual((await f.request('/api/auth/sign-in/email', undefined, 'POST', { email, password })).status, 200, copy);
      }
      assert.equal((await f.request('/v1/me', three.token)).status, 200, 'everyone else carries on');
      assert.deepEqual(everything(f.db), stored, copy); await f.stop();
    }
  }
});

test('a table nobody classified turns the offer off, and any reference to an account counts, whatever its name', async t => {
  const f = await fixture(t);
  const one = await f.join(first);
  f.db.exec('CREATE TABLE synthetic_new_feature(note TEXT)');
  assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported, false);
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password })).status, 501);
  f.db.exec('DROP TABLE synthetic_new_feature');
  // A known table whose rows no adapter removes, found only through its foreign key. Nothing may close for it.
  f.db.exec('CREATE TABLE body_manual_measurements(owner_id TEXT REFERENCES form_accounts(id))');
  const insert = f.db.prepare('INSERT INTO body_manual_measurements VALUES(?)'); insert.run(one.accountId);
  assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported, false);
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password })).status, 501);
  f.db.exec('DELETE FROM body_manual_measurements');
  // If such a row still turns up later, the deletion is never reported as finished over it.
  f.db.exec(`CREATE TRIGGER synthetic_late AFTER UPDATE OF phase ON account_deletion_requests WHEN NEW.phase='pending_external' BEGIN INSERT INTO body_manual_measurements VALUES(NEW.account_id); END`);
  const { confirmed, requestId } = await f.erase(one);
  assert.equal(confirmed.value.complete, false);
  assert.deepEqual(f.events, [{ requestId, code: 'account_deletion_residual_rows' }]);
});

test('an upload checked on one server cannot be saved after another server finished the deletion', async t => {
  const f = await fixture(t);
  const one = await f.join(first); await f.fill(one, first.email);
  const { sessionId } = f.db.prepare('SELECT id sessionId FROM session WHERE userId=?').get(one.authUserId) as { sessionId: string };
  const actor = { ...one, sessionId, epoch: 0 }, other = new Database(f.dbPath);
  const ledger = new ExistingSuppressionLedger(f.ledgerPath, (await f.identity()), 0);
  t.after(() => { other.close(); ledger.close(); });
  other.pragma('foreign_keys = ON'); bindSuppressionAuthority(other, ledger);
  const scans = createBodyScans(other), checks = createMovementAssessments(other);
  assertActive(other, actor);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  assert.throws(() => scans.save(actor, scan, 'late'), { code: 'account_session_invalid' });
  assert.throws(() => checks.save(actor, formCheck, 'late'), { code: 'account_session_invalid' });
  assertErased(f, one);
});

test('a request nobody confirmed can be replaced from another device, and needs its own password check', async t => {
  const f = await fixture(t);
  const one = await f.join(first); await f.fill(one, first.email);
  const intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }, abandoned = randomUUID(), secretOne = 's'.repeat(43);
  await f.ok(f.request('/v1/me/deletion-requests', one.token, 'POST', { ...intent, requestId: abandoned, statusSecret: secretOne }, 'first'));
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password }));
  // The first receipt runs out while the person keeps the account.
  f.db.prepare('UPDATE account_deletion_requests SET status_token_expires_at_ms=1').run();
  const requestId = randomUUID();
  const next = await f.ok(f.request('/v1/me/deletion-requests', one.token, 'POST', { ...intent, requestId, statusSecret: 't'.repeat(43) }, 'second'));
  assert.equal(next.requestId, requestId); assert.equal(next.phase, 'awaiting_reauthentication');
  assert.equal((await f.request('/v1/account-deletion/status', undefined, 'POST', { requestId: abandoned }, undefined, `DeletionReceipt ${secretOne}`)).status, 401);
  assert.equal((await f.request(`/v1/me/deletion-requests/${abandoned}/confirm`, one.token, 'POST', { ...intent, grant })).status, 404);
  assert.equal((await f.request(`/v1/me/deletion-requests/${requestId}/confirm`, one.token, 'POST', { ...intent, grant })).status, 403, 'the old password check is over');
  assert.equal((await f.request('/v1/me', one.token)).status, 200);
  assert.equal((await f.erase(one)).confirmed.value.complete, true); assertErased(f, one);
});

test('a backup from before the request, the account or the setting is closed and emptied again at the next start', async t => {
  const f = await fixture(t, { deletion: false });
  const two = await f.join(second); await f.fill(two, second.email); await f.stop();
  const beforeSetting = await f.backup('before-setting.sqlite');
  await f.start({ acceptRequests: true }); await f.stop();
  const beforeAccount = await f.backup('before-account.sqlite');
  await f.start({ acceptRequests: true });
  const one = await f.join(first); await f.fill(one, first.email); await f.stop();
  const beforeRequest = await f.backup('before-request.sqlite');
  // Sign-up was saved, but the account row was not yet.
  const signUpOnly = await f.backup('sign-up-only.sqlite'), partial = new Database(signUpOnly);
  try {
    const guard = partial.prepare("SELECT sql FROM sqlite_master WHERE name='lifecycle_retained'").pluck().get() as string;
    partial.exec('PRAGMA foreign_keys=OFF; DROP TRIGGER lifecycle_retained');
    for (const table of tables(partial)) if ((partial.pragma(`table_info(${table})`) as { name: string }[]).some(column => column.name === 'account_id')) partial.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(one.accountId);
    partial.prepare('DELETE FROM form_accounts WHERE id=?').run(one.accountId);
    partial.prepare('DELETE FROM phone_challenges WHERE auth_user_id=?').run(one.authUserId); partial.exec(guard);
  } finally { partial.close(); }
  await f.start({ acceptRequests: true });
  const { requestId, confirmed } = await f.erase(one); assert.equal(confirmed.value.complete, true); await f.stop();

  f.restore(beforeRequest);
  const restored = new Database(f.dbPath, { readonly: true }); try { assert.ok(mentions(restored, first.email).user); } finally { restored.close(); }
  await f.start({ acceptRequests: true });
  assert.equal(f.db.prepare('SELECT phase FROM account_deletion_requests WHERE id=?').pluck().get(requestId), 'complete');
  assertErased(f, one); assert.equal((await f.request('/v1/me', two.token)).status, 200);

  for (const copy of [beforeAccount, beforeSetting, signUpOnly]) {
    await f.stop(); f.restore(copy); await f.start({ acceptRequests: true });
    assert.deepEqual(mentions(f.db, first.email), {}, copy); assert.notEqual((await f.request('/v1/me', one.token)).status, 200);
    assert.equal((await f.request('/v1/me', two.token)).status, 200);
  }
  assert.deepEqual(f.events, []);
  // The restored server still deletes.
  assert.equal((await f.erase(two)).confirmed.value.complete, true);
});

test('deletion is not reported as finished while a busy reader keeps removed rows in the database log', async t => {
  const f = await fixture(t);
  const one = await f.join(first), reader = new Database(f.dbPath, { readonly: true });
  t.after(() => reader.close());
  reader.exec('BEGIN'); reader.prepare('SELECT count(*) FROM plans').get();
  const { confirmed, status } = await f.erase(one);
  assert.equal(confirmed.value.complete, false); assert.equal(confirmed.value.disabled, true); assert.notEqual(confirmed.value.phase, 'complete');
  assert.equal(confirmed.value.steps.find((step: { category: string }) => step.category === 'auth_identity').status, 'pending');
  assert.ok(readFileSync(`${f.dbPath}-wal`).includes('uillfeather'), 'the log really still holds the name');
  assert.deepEqual(f.events.map(event => event.code), ['account_deletion_log_not_cleared']);
  reader.exec('COMMIT');
  assert.equal((await status()).complete, false);
  await f.start();
  assert.equal(f.events.length, 1); assert.equal((await status()).complete, true); assertErased(f, one);
  for (const file of [f.dbPath, `${f.dbPath}-wal`]) if (existsSync(file)) assert.equal(readFileSync(file).includes('uillfeather'), false, file);
});

test('nothing is removed or reported as finished until the note beside the database counts the closed account', async t => {
  const f = await fixture(t);
  const one = await f.join(first), note = witnessPath(f.dbPath), saved = readFileSync(note); await f.fill(one, first.email);
  // A folder in its place makes every attempt to write the note fail.
  rmSync(note); mkdirSync(note);
  const { requestId, confirmed, status } = await f.erase(one);
  assert.equal(confirmed.value.complete, false); assert.equal(confirmed.value.disabled, true);
  assert.deepEqual(f.events, [{ requestId, code: 'account_deletion_note_not_saved' }]);
  assert.ok(mentions(f.db, first.email).user, 'nothing was removed yet'); assert.equal((await f.request('/v1/me', one.token)).status, 401);
  await f.stop(); rmSync(note, { recursive: true }); writeFileSync(note, saved, { mode: 0o600 });
  await f.start();
  assert.equal((await status()).complete, true); assert.equal(JSON.parse(readFileSync(note, 'utf8')).closedAccounts, 1); assertErased(f, one);
});

test('the operator is told about a waiting deletion even while a sign-in library has the console closed', async t => {
  const f = await fixture(t, { ownReport: true });
  const one = await f.join(first), note = witnessPath(f.dbPath); rmSync(note); mkdirSync(note);
  const lines: string[] = [], write = t.mock.method(process.stderr, 'write', (line: string) => { lines.push(String(line)); return true; });
  let requestId = '';
  try { ({ requestId } = await withClosedConsole(() => {}, () => f.erase(one))); } finally { write.mock.restore(); }
  assert.deepEqual(lines, [`Account deletion needs attention: account_deletion_note_not_saved (request ${requestId})\n`]);
});

test('the note beside the database only moves forward and never changes ledger', async t => {
  const f = await fixture(t); await f.stop();
  const note = witnessPath(f.dbPath), { server, close } = openAccountDeletion({ ledgerPath: f.ledgerPath, acceptRequests: true }, f.dbPath); t.after(close);
  const ahead = JSON.stringify({ ...JSON.parse(readFileSync(note, 'utf8')), closedAccounts: 5 });
  writeFileSync(note, ahead); server.accountDeletion.witnessLedger(); assert.equal(readFileSync(note, 'utf8'), ahead);
  const other = JSON.stringify({ version: 1, ledger: randomUUID(), closedAccounts: 0 });
  writeFileSync(note, other); assert.throws(() => server.accountDeletion.witnessLedger(), /does not match/); assert.equal(readFileSync(note, 'utf8'), other);
});

test('changing an email never touches another person\'s code, and a refused change keeps the account\'s own', async t => {
  const codes = new Map<string, string>();
  const f = await fixture(t, { deletion: false, server: { credentialMail: { status: () => 'verified', dispatch: ({ email, type, otp }) => { codes.set(`${type}:${email}`, otp); } },
    registration: { mode: 'allowlist', emails: [`forget-password-otp-${second.email}`, second.email] } } });
  // This address is spelled exactly like the name under which the other person's reset code is stored.
  const one = await f.join({ email: `forget-password-otp-${second.email}`, name: 'Overlap' }); await f.join(second);
  const held = () => f.db.prepare('SELECT identifier FROM verification ORDER BY identifier').pluck().all() as string[], next = 'marrowby.new@synthetic.invalid';
  for (const email of [`forget-password-otp-${second.email}`, second.email]) await f.ok(f.request('/api/auth/email-otp/request-password-reset', undefined, 'POST', { email }));
  await f.ok(f.request('/api/auth/email-otp/request-email-change', one.token, 'POST', { newEmail: next, currentPassword: password }));
  const own = `forget-password-otp-forget-password-otp-${second.email}`;
  f.db.exec(`CREATE TRIGGER synthetic_refusal BEFORE UPDATE OF email ON "user" BEGIN SELECT RAISE(ABORT,'synthetic_refusal'); END`);
  assert.notEqual((await f.request('/api/auth/email-otp/change-email', one.token, 'POST', { newEmail: next, otp: codes.get(`change-email:${next}`) })).status, 200);
  assert.ok(held().includes(own)); assert.ok(held().includes(`forget-password-otp-${second.email}`));
  f.db.exec('DROP TRIGGER synthetic_refusal');
  await f.ok(f.request('/api/auth/email-otp/request-email-change', one.token, 'POST', { newEmail: next, currentPassword: password }));
  await f.ok(f.request('/api/auth/email-otp/change-email', one.token, 'POST', { newEmail: next, otp: codes.get(`change-email:${next}`) }));
  const changed = await f.request('/api/auth/email-otp/reset-password', undefined, 'POST', { email: second.email, otp: codes.get(`forget-password:${second.email}`), password: 'synthetic-replacement-password-2' });
  assert.equal(changed.status, 200, 'the other person\'s reset code still works');
});

test('a deletion clears exactly the account\'s own codes, and codes for an earlier address go once they expire', async t => {
  const other = `forget-password-otp-${second.email}`, near = 'quillfeather@synthetic.invalid-far.invalid';
  const f = await fixture(t, { server: { registration: { mode: 'allowlist', emails: [first.email, second.email, other, near] } } });
  const one = await f.join({ email: other, name: 'Overlap' }), two = await f.join(first), now = Date.now(); await f.join({ email: near, name: 'Near' });
  const code = f.db.prepare('INSERT INTO verification VALUES(?,?,?,?,?,?)'), held = () => f.db.prepare('SELECT identifier FROM verification ORDER BY identifier').pluck().all() as string[];
  const add = (identifier: string, expires = now + 600_000) => code.run(randomUUID(), identifier, 'hashed:0', expires, now, now);
  const theirs = [`forget-password-otp-${second.email}`, `change-email-otp-${near}-new@synthetic.invalid`].sort();
  for (const name of [...theirs, `forget-password-otp-${other}`, `sign-in-otp-${other}`, `email-verification-otp-${other}`, `change-email-otp-${other}-new@synthetic.invalid`,
    `forget-password-otp-${first.email}`, `change-email-otp-${first.email}-new@synthetic.invalid`]) add(name);
  for (const person of [one, two]) assert.equal((await f.erase(person)).confirmed.value.complete, true);
  assert.deepEqual(held(), theirs);
  add('forget-password-otp-earlier@synthetic.invalid', now - 1); await f.start(); assert.deepEqual(held(), theirs);
});

// Match the descriptor to the expected directory on both macOS and Linux.
const directoryId = ({ dev, ino }: fs.Stats) => `${dev}:${ino}`;

/** Makes saving a directory to disk fail while `broken` says so, as a full or failing disk would. */
function breakDirectorySync(t: TestContext) {
  const real = fs.fsyncSync, state = { broken: false, synced: [] as string[] };
  fs.fsyncSync = (fd: number) => {
    const file = fs.fstatSync(fd);
    if (file.isDirectory()) {
      if (state.broken) throw Object.assign(new Error('synthetic_sync_failure'), { code: 'EIO' });
      state.synced.push(directoryId(file));
    }
    real(fd);
  };
  syncBuiltinESMExports();
  t.after(() => { fs.fsyncSync = real; syncBuiltinESMExports(); });
  return state;
}

test('a note whose directory could not be saved never counts, even after restarts', async t => {
  const f = await fixture(t), disk = breakDirectorySync(t);
  const one = await f.join(first); await f.fill(one, first.email);
  disk.broken = true;
  const { confirmed, status } = await f.erase(one);
  assert.equal(confirmed.value.disabled, true); assert.equal(confirmed.value.complete, false);
  assert.equal(JSON.parse(readFileSync(witnessPath(f.dbPath), 'utf8')).closedAccounts, 1, 'the note itself is already there');
  await f.start(); assert.equal((await status()).complete, false); assert.ok(mentions(f.db, first.email).user, 'nothing is removed yet');
  assert.deepEqual(new Set(f.events.map(event => event.code)), new Set(['account_deletion_note_not_saved']));
  disk.broken = false; disk.synced = [];
  await f.start(); assert.ok(disk.synced.includes(directoryId(statSync(join(f.root, 'data'))))); assert.equal((await status()).complete, true); assertErased(f, one);
});

test('a set-up that failed while saving is repeated in full, and the ledger commits with its strictest setting', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-account-deletion-setup-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const disk = breakDirectorySync(t), ledgerPath = join(root, 'ledger', 'closed.sqlite'), dbPath = join(root, 'data', 'main.sqlite');
  disk.broken = true; assert.throws(() => setUpAccountDeletion({ ledgerPath }, dbPath, 'first-time'), /synthetic_sync_failure/);
  assert.equal(existsSync(ledgerPath), false, 'the note about the new ledger is safe before the ledger is made');
  assert.throws(() => setUpAccountDeletion({ ledgerPath }, dbPath, undefined), /synthetic_sync_failure/); assert.equal(existsSync(ledgerPath), false);
  assert.throws(() => openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath), /interrupted/);
  disk.broken = false; disk.synced.length = 0; setUpAccountDeletion({ ledgerPath }, dbPath, undefined);
  assert.deepEqual(disk.synced, ['data', 'ledger', 'ledger', 'data'].map(name => directoryId(statSync(join(root, name)))));
  openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath).close();
  const ledger = new ExistingSuppressionLedger(ledgerPath, JSON.parse(readFileSync(witnessPath(dbPath), 'utf8')).ledger, 0); t.after(() => ledger.close());
  // 3 is EXTRA: the end of each transaction is saved too. With FULL, a power cut can undo a closure the database already has.
  assert.equal((ledger as unknown as { db: Sqlite }).db.pragma('synchronous', { simple: true }), 3);
});

/** Leaves the file as a crash in the middle of a write does: changed pages, and a journal that has to undo them. */
function interruptWrite(path: string, change: (db: Sqlite) => void) {
  const live = `${path}.live`; copyFileSync(path, live);
  const db = new Database(live);
  try {
    db.pragma('journal_mode = DELETE'); db.pragma('cache_size = 1'); db.exec('BEGIN IMMEDIATE'); change(db);
    copyFileSync(live, path); copyFileSync(`${live}-journal`, `${path}-journal`); db.exec('ROLLBACK');
  } finally { db.close(); rmSync(live); }
  const reader = new Database(path, { readonly: true });
  try { assert.throws(() => reader.prepare('SELECT count(*) FROM sqlite_master').get(), 'the write really was interrupted'); } finally { reader.close(); }
}

test('a server that stopped while writing the ledger or the database starts again and has lost nothing', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second); await f.fill(two, second.email);
  assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  interruptWrite(f.ledgerPath, db => { const add = db.prepare('INSERT INTO suppression_records VALUES(?,?,?,1,?,1)');
    for (let index = 2; index < 3000; index++) add.run(index, `account-${index}`, `user-${index}`, `request-${index}`); });
  await f.start(); assert.equal(existsSync(`${f.ledgerPath}-journal`), false); assertErased(f, one);
  assert.equal((await f.request('/v1/me', two.token)).status, 200); await f.stop();
  interruptWrite(f.ledgerPath, db => { const add = db.prepare('INSERT INTO suppression_records VALUES(?,?,?,1,?,1)');
    for (let index = 2; index < 3000; index++) add.run(index, `account-${index}`, `user-${index}`, `request-${index}`); });
  assert.deepEqual(setUpAccountDeletion(f, f.dbPath, undefined), { created: false, ledger: await f.identity(), closedAccounts: 1 });
  // A ledger that others could write to is refused before anything is opened for writing.
  chmodSync(f.ledgerPath, 0o666); await assert.rejects(f.start(), /can open the account deletion ledger\. Run chmod 600/); chmodSync(f.ledgerPath, 0o600);
  interruptWrite(f.dbPath, db => { const add = db.prepare('INSERT INTO rateLimit VALUES(?,?,1,1)'); for (let index = 0; index < 5000; index++) add.run(`id-${index}`, `key-${index}`); });
  await f.start(); assertErased(f, one); assert.equal((await f.erase(two)).confirmed.value.complete, true);
});

test('a ledger that cannot be written leaves the account open, and the person can try again', async t => {
  const f = await fixture(t);
  const one = await f.join(first); await f.fill(one, first.email); await f.stop();
  const block = (sql: string) => { const ledger = new Database(f.ledgerPath); try { ledger.exec(sql); } finally { ledger.close(); } };
  await f.start(); block(`CREATE TRIGGER synthetic_block BEFORE INSERT ON suppression_records BEGIN SELECT RAISE(ABORT,'synthetic_block'); END`);
  const said: string[] = [], real = process.stderr.write; process.stderr.write = ((text: string) => { said.push(String(text)); return true; }) as typeof process.stderr.write;
  const { requestId, confirmed, status } = await f.erase(one).finally(() => { process.stderr.write = real; });
  assert.equal(confirmed.status, 503); assert.equal(confirmed.value.error.code, 'deletion_effect_unknown');
  assert.deepEqual(said, ['The account deletion ledger cannot be changed, so accounts cannot be deleted now. (SQLITE_CONSTRAINT_TRIGGER)\n']);
  assert.equal((await status()).phase, 'awaiting_reauthentication'); assert.equal((await f.request('/v1/me', one.token)).status, 200);
  block('DROP TRIGGER synthetic_block'); await f.start(); assert.equal((await f.request('/v1/me', one.token)).status, 200);
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password }));
  assert.equal((await f.ok(f.request(`/v1/me/deletion-requests/${requestId}/confirm`, one.token, 'POST', { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', grant }))).complete, true);
  assertErased(f, one);
});

const measure = { id: 'record', metric: 'steps', value: 61, unit: 'count', start: '2026-12-20T00:00:00Z', end: '2026-12-21T00:00:00Z', day: '2026-12-20', zone: 'UTC', aggregation: 'sum',
  source: { bundleId: 'synthetic', name: 'Synthetic', device: null, algorithm: null, originalId: null }, revision: { token: 'r1', order: 1 }, quality: 'complete',
  connectionId: 'healthkit-connection', generation: 1, provider: 'healthkit', importedAt: '2026-12-21T00:00:00Z', digest: 'd', aiEligible: false, provenance: 'unqualified_import', deleted: false };
const connect = (db: Sqlite, person: Person, provider: string) => {
  const { accountId } = person, id = `${provider}-connection`;
  db.prepare('INSERT INTO wearable_connections VALUES(?,?,1,?)').run(accountId, id, JSON.stringify({ id, provider, generation: 1, connected: true }));
  db.prepare('INSERT INTO wearable_measures VALUES(?,?,1,?,?,?)').run(accountId, id, 'record', '2026-12-20', JSON.stringify({ value: 61, aiEligible: false, provenance: 'unqualified_import' }));
  db.prepare("INSERT INTO wearable_cursors VALUES(?,?,1,'steps','cursor')").run(accountId, id);
  db.prepare("INSERT INTO wearable_receipts VALUES(?,?,'hash',?,1,0,'{}')").run(accountId, `${id}-import`, id);
  db.prepare("INSERT INTO wearable_suggestions VALUES(?,?,'{}')").run(accountId, `${id}-suggestion`);
};

/** The health export as a server would supply it. Its own deletion half must never run, so it can't confirm anything. */
const healthExport = (db: Sqlite, lifecycle: LifecycleBindings) => [createWearableLifecycleAdapter({ db, lifecycle, qualifyExport: () => true,
  externalLifecycle: { export: () => ({ category: 'external', status: 'complete' }) } } as never)];

test('a server does not start with an empty database when accounts were closed in the one that is gone', async t => {
  const f = await fixture(t), one = await f.join(first); await f.stop();
  for (const suffix of ['', '-wal', '-shm']) rmSync(f.dbPath + suffix, { force: true });
  await f.start(); const two = await f.join(first); assert.notEqual(two.accountId, one.accountId, 'nobody was closed yet, so this can be a first start');
  assert.equal((await f.erase(two)).confirmed.value.complete, true); await f.stop();
  const gone = join(f.root, 'gone.sqlite'); renameSync(f.dbPath, gone);
  const reason = /database is missing.*1 closed account\b/;
  await assert.rejects(f.start(), reason); assert.throws(() => openAccountDeletion({ ledgerPath: f.ledgerPath, acceptRequests: true }, f.dbPath, true), reason);
  assert.equal(existsSync(f.dbPath), false); renameSync(gone, f.dbPath); await f.start(); assert.equal((await f.request('/v1/me', two.token)).status, 401);
});

test('a server that exports health records also deletes them, with one owner for both', async t => {
  const f = await fixture(t, { healthExport: true });
  const one = await f.join(first), two = await f.join(second);
  // The tables came after the start, so the owner has to be the same one either way.
  f.db.exec(wearablePersistenceSql);
  for (const started of [false, true]) {
    if (started) await f.start();
    assert.equal(f.server.lifecycle!.adapters.filter(adapter => adapter.category === 'wearables').length, 1);
    assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported, true);
  }
  await f.fill(one, first.email); for (const person of [one, two]) { connect(f.db, person, 'healthkit'); f.db.prepare('UPDATE wearable_measures SET data=? WHERE account_id=?').run(JSON.stringify(measure), person.accountId); }
  const { id: sessionId } = f.db.prepare('SELECT id FROM session WHERE userId=?').get(one.authUserId) as { id: string };
  const actor = { accountId: one.accountId, authUserId: one.authUserId, sessionId, epoch: 0 };
  const output = JSON.parse(buildAccountExport(f.db, actor, context => assertActive(f.db, context), f.server.lifecycle!.adapters).json);
  const mine = output.records.filter((item: { category: string }) => item.category === 'wearables');
  assert.deepEqual(mine.map((item: { value: { kind: string; data?: { id: string } } }) => [item.value.kind, item.value.data?.id]), [['measure', 'record'], ['manifest', undefined]]);
  assert.equal(output.manifest.categories.find((item: { category: string }) => item.category === 'wearables').status, 'complete');

  const before = mentions(f.db, two.accountId), { confirmed } = await f.erase(one);
  assert.equal(confirmed.value.complete, true);
  for (const table of wearableTables) assert.equal(f.db.prepare(`SELECT count(*) FROM ${table} WHERE account_id=?`).pluck().get(one.accountId), 0, table);
  assertErased(f, one); assert.deepEqual(mentions(f.db, two.accountId), before); assert.deepEqual(f.events, []);
});

test('Apple Health imports are removed with the account, and nobody else loses theirs', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second);
  f.db.exec(wearablePersistenceSql); await f.start();
  await f.fill(one, first.email); for (const person of [one, two]) connect(f.db, person, 'healthkit');
  const before = mentions(f.db, two.accountId);
  for (const table of wearableTables.filter(name => name !== 'wearable_provider_intents')) assert.equal(mentions(f.db, one.accountId)[table]?.length, 1, table);
  const { confirmed } = await f.erase(one);
  assert.equal(confirmed.value.complete, true); assert.equal(confirmed.value.steps.find((step: { category: string }) => step.category === 'wearables').status, 'complete');
  assertErased(f, one); assert.deepEqual(mentions(f.db, two.accountId), before); assert.deepEqual(f.events, []);
});

test('an account that this server could not finish deleting is told so before anything closes', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second), { accountId } = one;
  // Health tables that appeared after the server started have no adapter yet.
  f.db.exec(wearablePersistenceSql); connect(f.db, one, 'healthkit');
  const blockers: Record<string, () => void> = {
    'health tables without an adapter': () => {},
    'a connection to another provider': () => connect(f.db, one, 'oura'),
    'sign-in details for another provider': () => { f.db.exec(providerAuthStateSql); f.db.prepare('INSERT INTO wearable_provider_auth_state VALUES(?,?,1,?)')
      .run('key', accountId, JSON.stringify({ schema: 1, key: 'key', scope: { accountId }, revision: 1 })); },
    'a bug report that was sent on': () => { f.db.prepare("INSERT INTO bug_intake_reports VALUES(?,'report','hash','{}','now','dispatched',NULL,NULL)").run(accountId); },
    'a coach reply that is still running': () => { f.db.prepare("INSERT INTO usage_accounts VALUES(?,'policy')").run(accountId); f.db.prepare("INSERT INTO usage_periods VALUES(?,'period',0,1)").run(accountId);
      f.db.prepare("INSERT INTO usage_reservations VALUES('reservation',?,'period',?,'session',0,'coach','key','hash','subject','print','policy','dispatching',1,NULL,NULL)").run(accountId, one.authUserId); },
  };
  const clean = () => { for (const table of [...wearableTables].reverse().concat('wearable_connections')) f.db.prepare(`DELETE FROM ${table}`).run();
    f.db.exec("DROP TABLE IF EXISTS wearable_provider_auth_state; DELETE FROM bug_intake_reports; DELETE FROM usage_reservations; DELETE FROM usage_periods; DELETE FROM usage_accounts"); };
  for (const [name, seed] of Object.entries(blockers)) {
    seed();
    assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported, false, name);
    assert.equal((await f.request('/v1/me/deletion-requests', one.token, 'POST', { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', requestId: randomUUID(), statusSecret: 's'.repeat(43) }, 'delete')).status, 501, name);
    assert.equal((await f.ok(f.request('/v1/me/settings', two.token))).capabilities.accountDeletion.supported, true, `${name} holds nobody else`);
    clean(); await f.start(); assert.equal((await f.request('/v1/me', one.token)).status, 200, name);
  }
  assert.equal((await f.erase(one)).confirmed.value.complete, true); assertErased(f, one);
});

test('coaching usage goes with the account, and a turn that fails to close holds up neither the start nor the deletion', async t => {
  const f = await fixture(t);
  const one = await f.join(first), two = await f.join(second), old = Date.now() - 6 * 60_000;
  const add = (person: Person, id: string, state: 'reserved' | 'unknown', createdAt: number) => {
    f.db.prepare("INSERT INTO usage_accounts VALUES(?,'policy') ON CONFLICT DO NOTHING").run(person.accountId);
    f.db.prepare("INSERT INTO usage_periods VALUES(?,'period',0,1) ON CONFLICT DO NOTHING").run(person.accountId);
    f.db.prepare("INSERT INTO usage_counters(account_id,period_id,metric) VALUES(?,'period','coach_messages') ON CONFLICT DO NOTHING").run(person.accountId);
    f.db.prepare(`INSERT INTO usage_reservations VALUES(?,?,'period',?,'session',0,'standard_voice_turn',?,'hash','subject','print','policy',?,?,NULL,NULL)`)
      .run(id, person.accountId, person.authUserId, id, state, createdAt);
    f.db.prepare("INSERT INTO usage_charges(reservation_id,metric,amount) VALUES(?,'coach_messages',1)").run(id);
    f.db.prepare("INSERT INTO usage_dispatches VALUES(?,'transcribe',0,NULL)").run(id);
    f.db.prepare('UPDATE usage_counters SET reserved=reserved+?,unknown=unknown+? WHERE account_id=?').run(state === 'reserved' ? 1 : 0, state === 'unknown' ? 1 : 0, person.accountId);
  };
  const fail = () => f.db.exec("CREATE TRIGGER synthetic_failure BEFORE UPDATE OF state ON usage_reservations BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END");
  const offered = async () => (await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported;
  add(one, 'turn-cut-off', 'unknown', old); add(two, 'turn-of-another', 'reserved', Date.now());
  const others = () => mentions(f.db, two.accountId, 'turn-of-another'), before = others();
  assert.ok(before.usage_reservations && before.usage_charges && before.usage_dispatches && before.usage_counters);
  // The server starts although the old turn cannot be closed, and closes it at a later chance.
  fail(); await f.start(); assert.equal(await offered(), false);
  f.db.exec('DROP TRIGGER synthetic_failure'); await f.start(); assert.equal(await offered(), true);
  assert.equal(f.db.prepare("SELECT state FROM usage_reservations WHERE id='turn-cut-off'").pluck().get(), 'released');

  // This one cannot be closed while the account is being disabled. The deletion still completes.
  add(one, 'turn-reserved', 'reserved', Date.now()); fail();
  const { confirmed } = await f.erase(one);
  assert.equal(confirmed.value.complete, true);
  assertErased(f, one);
  assert.equal(mentions(f.db, 'turn-cut-off', 'turn-reserved').usage_reservations, undefined);
  for (const table of ['usage_charges', 'usage_dispatches']) assert.equal(f.db.prepare(`SELECT count(*) FROM ${table}`).pluck().get(), 1, table);
  assert.deepEqual(others(), before);

  // A failure that lasts into the removal itself only delays it: the next start finishes it.
  add(two, 'turn-late', 'reserved', old);
  const { confirmed: waiting, status } = await f.erase(two);
  assert.equal(waiting.value.complete, false); assert.equal(waiting.value.disabled, true);
  f.db.exec('DROP TRIGGER synthetic_failure'); await f.start();
  assert.equal((await status()).complete, true);
  for (const table of ['usage_accounts', 'usage_periods', 'usage_counters', 'usage_reservations', 'usage_charges', 'usage_dispatches'])
    assert.equal(f.db.prepare(`SELECT count(*) FROM ${table}`).pluck().get(), 0, table);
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

test("a confirmed deletion stays done when someone else's sign-up fails at that moment", async t => {
  const f = await fixture(t), one = await f.join(first);
  const requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  await f.ok(f.request('/v1/me/deletion-requests', one.token, 'POST', { ...intent, requestId, statusSecret: randomBytes(32).toString('base64url') }, 'delete'));
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', password }));
  // The confirmation is authorized first, and its body arrives while the other person's password is being hashed.
  let asked!: () => void, send!: () => void, hashing!: () => void, fail!: () => void;
  const wanted = new Promise<void>(resolve => { asked = resolve; }), started = new Promise<void>(resolve => { hashing = resolve; });
  const text = JSON.stringify({ ...intent, grant });
  const body = new ReadableStream<Uint8Array>({ start(controller) {
    send = () => { controller.enqueue(new TextEncoder().encode(text)); controller.close(); };
  }, pull: () => asked() }, { highWaterMark: 0 });
  const confirming = Promise.resolve(f.send(`/v1/me/deletion-requests/${requestId}/confirm`, { method: 'POST', body, duplex: 'half',
    headers: { origin: base, authorization: `Bearer ${one.token}`, 'content-type': 'application/json', 'content-length': String(text.length) } } as RequestInit));
  await wanted;
  const { password: hasher } = await f.server.auth.$context;
  hasher.hash = () => new Promise<string>((_, reject) => { fail = () => reject(new Error('synthetic sign-up failure')); hashing(); });
  const signup = f.request('/api/auth/sign-up/email', undefined, 'POST', { ...second, password });
  await started; send();
  setTimeout(fail, 200);
  const confirmed = await confirming; assert.equal((await confirmed.json() as { complete: boolean }).complete, true);
  assert.notEqual((await signup).status, 200);
  assertErased(f, one);
  await f.start(); assertErased(f, one);
});

test('a linked identity or a provider without a verifier is never offered deletion', async t => {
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

test('the ledger is set up on purpose, belongs to one database, and is never replaced by an older copy', async t => {
  const f = await fixture(t);
  assert.equal(statSync(f.ledgerPath).mode & 0o777, 0o600); assert.equal(statSync(join(f.root, 'ledger')).mode & 0o777, 0o700);
  assert.equal(statSync(witnessPath(f.dbPath)).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(join(f.root, 'ledger')), ['closed-accounts.sqlite']);
  const one = await f.join(first); await f.stop();
  const oldDatabase = await f.backup('old.sqlite'), emptyLedger = readFileSync(f.ledgerPath), oldNote = readFileSync(witnessPath(f.dbPath));
  await f.start(); assert.equal((await f.erase(one)).confirmed.value.complete, true); await f.stop();
  const newDatabase = await f.backup('new.sqlite'), kept = `${f.ledgerPath}.kept`;

  renameSync(f.ledgerPath, kept);
  await assert.rejects(f.start(), /ledger is missing/); assert.equal(existsSync(f.ledgerPath), false);
  for (const how of [undefined, 'first-time', { ledger: randomUUID(), closedAccounts: 1 }] as const) assert.throws(() => setUpAccountDeletion(f, f.dbPath, how), /ledger is missing/);
  // An old database beside an old ledger agree with each other. Only the note shows that an account was closed since.
  f.restore(oldDatabase); await assert.rejects(f.start(), /ledger is missing/);
  writeFileSync(f.ledgerPath, emptyLedger, { mode: 0o600 });
  await assert.rejects(f.start(), /old copy: it lists 0 closed accounts and 1 are known/);
  assert.throws(() => setUpAccountDeletion(f, f.dbPath, undefined), /old copy/);
  // The database notices an old ledger by itself as well.
  f.restore(newDatabase); writeFileSync(witnessPath(f.dbPath), oldNote); await assert.rejects(f.start(), /does not match this database/);

  // Another installation's ledger is refused, even when both are empty.
  const strangerLedger = join(f.root, 'stranger', 'closed.sqlite'), strangerDb = join(f.root, 'stranger-data', 'main.sqlite');
  setUpAccountDeletion({ ledgerPath: strangerLedger }, strangerDb, 'first-time');
  f.restore(oldDatabase); copyFileSync(strangerLedger, f.ledgerPath); copyFileSync(witnessPath(strangerDb), witnessPath(f.dbPath));
  await assert.rejects(f.start(), /does not match this database/);

  // On another computer the database and ledger arrive without the note, and connecting them is a deliberate step.
  f.restore(newDatabase); renameSync(kept, f.ledgerPath); rmSync(witnessPath(f.dbPath));
  await assert.rejects(f.start(), /is not set up/);
  const ledgerId = await f.identity();
  assert.deepEqual(setUpAccountDeletion(f, f.dbPath, { ledger: ledgerId, closedAccounts: 1 }), { created: false, ledger: ledgerId, closedAccounts: 1 });
  await f.start(); assertErased(f, one);
  const ledger = new Database(f.ledgerPath, { readonly: true });
  try { assert.doesNotMatch(JSON.stringify(ledger.prepare('SELECT * FROM suppression_records').all()), /synthetic\.invalid|uillfeather/); } finally { ledger.close(); }
});

test('the startup setting is strict, stays apart from the database and refuses runtime modules', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-account-deletion-setting-')); t.after(() => rmSync(root, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url)), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  const unready = 'only the set-up is missing';
  const check = (value?: unknown, extra: Record<string, string> = {}) => new Promise<boolean | string | null>(resolve => {
    execFile(process.execPath, [cli, '--check-config'], { encoding: 'utf8', timeout: 15_000, env: {
      FORM_DATABASE_PATH: join(root, 'data', 'main.sqlite'), BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base,
      ...(value === undefined ? {} : { FORM_ACCOUNT_DELETION: JSON.stringify(value) }), ...extra } },
    (error, stdout, stderr) => resolve(!error ? JSON.parse(stdout).accountDeletionConfigured as boolean : /not set up for this database/.test(stderr) ? unready : null));
  });
  assert.equal(await check(), false);
  assert.equal(await check({ ledgerPath }, { FORM_STARTER_FIRST_PLAN: 'true' }), unready);
  assert.equal(await check({ ledgerPath, acceptRequests: false }), unready);
  for (const value of [true, {}, { ledgerPath: 'closed.sqlite' }, { ledgerPath, extra: 1 }, { ledgerPath: join(root, 'data', 'closed.sqlite') },
    { ledgerPath: join(root, 'data', 'backups', 'closed.sqlite') }, { ledgerPath: fileURLToPath(new URL('./closed.sqlite', import.meta.url)) }])
    assert.equal(await check(value), null, JSON.stringify(value));
  assert.equal(await check({ ledgerPath }, { FORM_RUNTIME_MODULES: JSON.stringify({ version: 1, mode: 'private-modules', authorityDirectory: join(root, 'authority'),
    authorityId: randomUUID(), ownerUid: 1000, publicLifecycle: 'disabled', communityLimiter: 'bounded-single-process-v1' }) }), null);
  assert.deepEqual(readdirSync(root), [], 'checking the setting creates nothing');
  const setUp = (extra: Record<string, string>, ...how: string[]) => new Promise<{ failed: boolean; stdout: string; stderr: string }>(resolve => execFile(process.execPath, [cli, '--set-up-account-deletion', ...how],
    { encoding: 'utf8', timeout: 15_000, env: { FORM_DATABASE_PATH: join(root, 'data', 'main.sqlite'), BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, ...extra } },
    (error, stdout, stderr) => resolve({ failed: !!error, stdout, stderr })));
  assert.match((await setUp({})).stderr, /Set FORM_ACCOUNT_DELETION first/); assert.deepEqual(readdirSync(root), []);
  const FORM_ACCOUNT_DELETION = JSON.stringify({ ledgerPath });
  // The operator says which it is: the first time, or a recovery with the ledger that was used before.
  assert.match((await setUp({ FORM_ACCOUNT_DELETION })).stderr, /^Account deletion was not set up: Nothing here shows whether accounts were ever deleted/); assert.deepEqual(readdirSync(root), []);
  for (const how of [['--first'], ['--ledger', randomUUID()], ['--ledger', 'x', '--closed-accounts', '1'], ['--ledger', randomUUID(), '--closed-accounts', '-1']])
    assert.match((await setUp({ FORM_ACCOUNT_DELETION }, ...how)).stderr, /^Usage: cli\.js/);
  const { ledger, ...made } = JSON.parse((await setUp({ FORM_ACCOUNT_DELETION }, '--first-time')).stdout);
  assert.deepEqual(made, { setUp: 'account-deletion', created: true, closedAccounts: 0 });
  assert.deepEqual(JSON.parse((await setUp({ FORM_ACCOUNT_DELETION })).stdout), { setUp: 'account-deletion', created: false, ledger, closedAccounts: 0 });
  // Once set up, leaving the setting out would ignore the ledger. A database from before it was turned on would then reopen closed accounts.
  assert.equal(await check(), null); assert.equal(await check({ ledgerPath }), true);
  const before = readdirSync(root, { recursive: true });
  const started = await new Promise<{ failed: boolean; stderr: string }>(resolve => execFile(process.execPath, [cli], { encoding: 'utf8', timeout: 15_000,
    env: { FORM_DATABASE_PATH: join(root, 'data', 'main.sqlite'), BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, FORM_PORT: '47834' } }, (error, _stdout, stderr) => resolve({ failed: !!error && !error.killed, stderr })));
  assert.equal(started.failed, true); assert.match(started.stderr, /^Form did not start: FORM_ACCOUNT_DELETION must be set, because account deletion was set up/); assert.deepEqual(readdirSync(root, { recursive: true }), before);
  // The operator learns which file to restore. An error from the system gives only its code, never a path.
  const start = () => new Promise<string>(resolve => execFile(process.execPath, [cli], { encoding: 'utf8', timeout: 15_000,
    env: { FORM_DATABASE_PATH: join(root, 'data', 'main.sqlite'), BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, FORM_PORT: '47834', FORM_ACCOUNT_DELETION } }, (_error, _stdout, stderr) => resolve(stderr)));
  renameSync(ledgerPath, `${ledgerPath}.away`);
  const missing = 'The account deletion ledger is missing. Restore it; a new one would reopen closed accounts.';
  assert.equal(await start(), `Form did not start: ${missing}\n`);
  assert.equal((await setUp({ FORM_ACCOUNT_DELETION })).stderr, `Account deletion was not set up: ${missing}\n`);
  writeFileSync(join(root, 'file'), '');
  rmSync(witnessPath(join(root, 'data', 'main.sqlite')));
  assert.equal((await setUp({ FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: join(root, 'file', 'inner', 'closed.sqlite') }) }, '--first-time')).stderr, 'Account deletion was not set up: ENOTDIR\n');
  assert.match((await setUp({ FORM_ACCOUNT_DELETION: '{}' })).stderr, /^Account deletion was not set up: FORM_ACCOUNT_DELETION must be a JSON object with ledgerPath/);
});

async function communityDeletionFixture(t: TestContext, enabled = true) {
  const f = await fixture(t, { communityDeletion: enabled, server: {
    publicStagedLifecycleEnabled: true,
    sourceRequestFactories: { mode: 'source-only', communityModules: 'b2-b4-b5', assertCommunityRateLimit: () => {},
      communityExtension: { textModeration: { policyVersion: 'community-v1', checkText: () => 'allowed' } } },
  } });
  const owner = await f.join(first), member = await f.join(second);
  for (const person of [owner, member]) f.db.prepare("UPDATE documents SET data=json_set(data,'$.age',30) WHERE account_id=? AND kind='profile'").run(person.accountId);
  const post = (person: Person, path: string, body: unknown, key: string = randomUUID()) =>
    f.request('/v1/community' + path, person.token, 'POST', body, key);
  const group = await f.ok(post(owner, '/groups', { name: 'Test group', alias: 'Owner', membershipDisclosureAccepted: true }));
  const path = '/groups/' + group.id;
  const invite = await f.ok(post(owner, path + '/invitations', {}));
  const joined = await f.ok(post(member, '/invitations/join', { token: invite.token, alias: 'Member', membershipDisclosureAccepted: true }));
  const pending = await f.ok(post(owner, path + '/invitations', {}));
  const now = Date.now(), expiry = new Date(now + 30 * 86400000).toISOString();
  for (const [person, text] of [[owner, 'Owner post'], [member, 'Member post']] as const) {
    const id = randomUUID();
    f.db.prepare("INSERT INTO community_posts VALUES(?,?,1,?,1,1,'win',NULL,?,'published','community-v1',?,?)")
      .run(id, group.id, person.accountId, text, new Date(now).toISOString(), expiry);
    f.db.prepare("INSERT INTO community_reactions VALUES(?,?,1,'cheer',1,1,?)").run(id, person.accountId, new Date(now).toISOString());
    if (person === owner) f.db.prepare("INSERT INTO community_reactions VALUES(?,?,1,'thanks',1,1,?)").run(id, member.accountId, new Date(now).toISOString());
  }
  const offer = () => post(owner, path + '/ownership-offer', { memberId: joined.memberId, expectedRevision: group.revision }, 'offer');
  const accept = (person: Person, expectedRevision: number) => post(person, path + '/ownership-offer/accept', { expectedRevision }, 'accept');
  const erase = async () => {
    const result = await f.erase(owner);
    assert.equal(result.confirmed.value.complete, true, JSON.stringify([result.confirmed.value, f.events]));
    assert.equal((await result.status()).complete, true);
    assert.equal((await f.request('/v1/me', owner.token)).status, 401);
    assert.deepEqual(Object.keys(mentions(f.db, owner.accountId, owner.authUserId)).filter(name => name.startsWith('community_')), []);
    assert.deepEqual(f.db.pragma('foreign_key_check'), []);
    assert.deepEqual(f.db.prepare('SELECT text,expires_at FROM community_posts').all(), [{ text: 'Member post', expires_at: expiry }]);
    assert.deepEqual(f.db.prepare('SELECT account_id,reaction,active FROM community_reactions ORDER BY reaction').all(),
      [{ account_id: member.accountId, reaction: 'cheer', active: 1 }, { account_id: member.accountId, reaction: 'thanks', active: 1 }]);
    assert.equal(f.db.prepare('SELECT account_id FROM community_share_settings').pluck().get(), member.accountId);
    assert.equal(f.db.prepare('SELECT 1 FROM community_invitations WHERE id=?').get(pending.id), undefined);
  };
  return { f, owner, member, path, group, offer, accept, erase, post, pending };
}

test('Community deletion keeps an owner-managed group open only after the chosen member accepts', async t => {
  const { f, owner, member, path, offer, accept, erase, post } = await communityDeletionFixture(t);
  const offered = await f.ok(offer());
  assert.deepEqual(await f.ok(offer()), offered);
  assert.equal((await f.ok(f.request('/v1/community' + path, owner.token))).role, 'owner');
  assert.equal((await accept(owner, offered.revision)).status, 404);
  await f.start();
  assert.deepEqual(await f.ok(f.request('/v1/community' + path + '/ownership-offer', member.token)), offered);
  assert.equal((await f.ok(accept(member, offered.revision))).role, 'owner');
  assert.equal((await f.ok(accept(member, offered.revision))).role, 'owner');
  assert.equal((await f.ok(f.request('/v1/community' + path, owner.token))).role, 'member');
  await erase();
  const current = await f.ok(f.request('/v1/community' + path, member.token));
  assert.equal(current.role, 'owner');
  assert.equal(current.members.length, 1);
  assert.equal((await post(member, path + '/invitations', {})).status, 201);
  assert.equal((await f.ok(f.request('/v1/community' + path + '/posts', member.token))).posts[0].text, 'Member post');
});

test('Community deletion never waits for an unanswered offer and rejects late acceptance', async t => {
  const { f, member, offer, accept, erase } = await communityDeletionFixture(t);
  const offered = await f.ok(offer());
  await erase();
  assert.equal(f.db.prepare('SELECT state FROM community_groups').pluck().get(), 'closed');
  assert.equal((await accept(member, offered.revision)).status, 404);
});

test('Community deletion without an offer closes the group and the surviving author can still read and export', async t => {
  const { f, member, path, post, pending, erase } = await communityDeletionFixture(t);
  await erase();
  await f.start();
  assert.equal((await post(member, path + '/invitations', {})).status, 404);
  assert.equal((await post(member, '/invitations/join', { token: pending.token, alias: 'Member', membershipDisclosureAccepted: true })).status, 404);
  assert.equal((await post(member, path + '/posts', { kind: 'win', text: 'New win', policyVersion: 'community-v1', audiencePreviewAccepted: true })).status, 404);
  assert.equal((await f.ok(f.request('/v1/community' + path + '/posts', member.token))).posts[0].text, 'Member post');
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', member.token, 'POST', { purpose: 'account_export', password }));
  const file = await f.ok(f.request('/v1/me/account-export', member.token, 'POST', { grant }));
  assert.match(JSON.stringify(file), /Member post/);
  assert.doesNotMatch(JSON.stringify(file), /Owner post/);
});

test('Community deletion leaves a matched group open without appointing a new manager', async t => {
  const { f, member, path, group, erase } = await communityDeletionFixture(t);
  f.db.prepare("INSERT INTO community_group_policy VALUES(?,'matched','accountability',12,1,'community-v1',NULL)").run(group.id);
  await erase();
  assert.equal((await f.ok(f.request('/v1/community' + path, member.token))).role, 'member');
  assert.equal((await f.ok(f.request('/v1/community' + path + '/policy', member.token))).kind, 'matched');
});

test('Community deletion closes the owned group despite 1,001 historical memberships', async t => {
  const { f, owner, member, group, path, post } = await communityDeletionFixture(t);
  const at = new Date().toISOString();
  const closed = f.db.prepare("INSERT INTO community_groups VALUES(?,'History',?,'closed',2,1,?,?)");
  const left = f.db.prepare("INSERT INTO community_members VALUES(?,?,?,'','member','left',2,2,?,?)");
  f.db.transaction(() => {
    for (let i = 0; i < 1001; i++) {
      const id = randomUUID();
      closed.run(id, member.accountId, at, at);
      left.run(id, owner.accountId, randomUUID(), at, at);
    }
  }).immediate();
  assert.equal((await f.ok(f.request('/v1/me/settings', owner.token))).capabilities.accountDeletion.supported, true);
  const { status } = await f.erase(owner);
  assert.equal((await f.request('/v1/me', owner.token)).status, 401);
  assert.deepEqual(f.db.prepare('SELECT state,owner_account_id FROM community_groups WHERE id=?').get(group.id),
    { state: 'closed', owner_account_id: '' });
  assert.equal((await post(member, path + '/posts', { kind: 'win', text: 'New', policyVersion: 'community-v1', audiencePreviewAccepted: true })).status, 404);
  assert.equal((await status()).complete, true);
  assert.equal(f.db.prepare('SELECT 1 FROM community_members WHERE account_id=?').get(owner.accountId), undefined);
  assert.equal(f.db.prepare('SELECT count(*) FROM community_groups WHERE owner_account_id=?').pluck().get(member.accountId), 1001);
});

test('Community deletion routes stay off with the ordinary account deletion setting', async t => {
  const { f, owner, offer } = await communityDeletionFixture(t, false);
  assert.equal((await offer()).status, 404);
  assert.equal((await f.ok(f.request('/v1/me/settings', owner.token))).capabilities.accountDeletion.reason, 'communityHeld');
});

test('Community deletion retries an interrupted purge without losing the surviving author’s data', async t => {
  const { f, owner, member, path, offer } = await communityDeletionFixture(t);
  await f.ok(offer());
  f.db.exec("CREATE TEMP TRIGGER interrupt_community BEFORE DELETE ON community_members BEGIN SELECT RAISE(ABORT,'interrupted'); END");
  const { status } = await f.erase(owner);
  const waiting = await status();
  assert.equal(waiting.complete, false);
  assert.equal(waiting.disabled, true);
  assert.deepEqual(f.db.prepare('SELECT state,text FROM community_posts WHERE author_account_id=?').get(owner.accountId), { state: 'hidden', text: null });
  const read = async () => (await f.ok(f.request('/v1/community' + path + '/posts', member.token))).posts;
  const posts = await read();
  assert.equal(posts[0].text, 'Member post');
  await f.start();
  assert.equal((await status()).complete, true);
  assert.deepEqual(await read(), posts);
  assert.deepEqual(Object.keys(mentions(f.db, owner.accountId)).filter(name => name.startsWith('community_')), []);
});

test('account export and erasure include both customization schemas, history and receipt families', async t => {
  const f = await fixture(t, { server: { publicStagedLifecycleEnabled: true } });
  const one = await f.join(first), path = '/v1/me/ui-customization';
  const { v1, v2 } = JSON.parse(readFileSync('tests/fixtures/ui-customization-v2.json', 'utf8'));
  const put = await f.ok(f.request(path, one.token, 'PUT', { expectedRevision: 0, config: v1 }, 'layout'));
  const updated = await f.ok(f.request(path + '?version=2', one.token, 'PUT', { expectedRevision: 1, config: v2 }, 'layout'));
  const { grant } = await f.ok(f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_export', password }));
  const file = await f.ok(f.request('/v1/me/account-export', one.token, 'POST', { grant }));
  const values = (category: string) => file.records.filter((r: { category: string }) => r.category === category)
    .map((r: { value: Record<string, unknown> }) => r.value) as Record<string, unknown>[];
  assert.deepEqual(values('documents').find(r => r.kind === 'ui-customization')?.data, v2);
  for (const [revision, config] of [[1, v1], [2, v2]])
    assert.deepEqual(values('documentRevisions').find(r => r.kind === 'ui-customization' && r.revision === revision)?.data, config);
  for (const [operation, result] of [['ui-customization.put', put], ['ui-customization.v2.put', updated]])
    assert.deepEqual(values('operationHistory').find(r => r.operation === operation)?.result, result);
  assert.equal((await f.erase(one)).confirmed.value.complete, true);
  assertErased(f, one);
});

test('deletion requires a new, matching Google proof even on a signed-in account', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('unexpected provider request'));
  const f = await fixture(t, { server: { socialProviders: { google: { clientId: 'synthetic-client', clientSecret: secret } } } });
  const one = await f.join(first);
  f.db.prepare("UPDATE account SET accountId='subject',providerId='google',password=NULL WHERE userId=?").run(one.authUserId);
  const settings = await f.ok(f.request('/v1/me/settings', one.token));
  assert.equal(settings.capabilities.accountDeletion.reauthentication, 'google');
  assert.equal(settings.stagedAccountLifecycle.oauthActionReauthentication, true);
  assert.equal(settings.stagedAccountLifecycle.passwordActionReauthentication, false);
  const requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  await f.ok(f.request('/v1/me/deletion-requests', one.token, 'POST', { ...intent, requestId, statusSecret: 's'.repeat(43) }, 'delete'));
  const { nonce } = await f.ok(f.request(`/v1/me/deletion-requests/${requestId}/challenge`, one.token, 'POST', { method: 'google' }));
  assert.match(nonce, /^[A-Za-z0-9_-]{43}$/);
  const proof = { method: 'google', nonce, token: 'invalid.test.proof' };
  assert.equal((await f.request('/v1/me/account-action-grants', one.token, 'POST', { purpose: 'account_delete', requestId, proof })).status, 403);
  assert.equal((await f.request('/v1/me', one.token)).status, 200);
});

async function beginDeletion(f: Fixture, one: Person, method: string) {
  const requestId = randomUUID(), statusSecret = randomBytes(32).toString('base64url');
  const intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  const send = (path: string, body: unknown, key?: string) => f.request(path, one.token, 'POST', body, key);
  const start = () => send('/v1/me/deletion-requests', { ...intent, requestId, statusSecret }, requestId);
  const receipt = await f.ok(start());
  assert.equal(receipt.reauthentication, method);
  assert.deepEqual(await f.ok(start()), receipt);
  return { requestId, challenge: () => f.ok(send(`/v1/me/deletion-requests/${requestId}/challenge`, { method })),
    grant: (proof: unknown) => send('/v1/me/account-action-grants', { purpose: 'account_delete', requestId, proof }),
    confirm: (grant: string) => send(`/v1/me/deletion-requests/${requestId}/confirm?receipt=sign-in-v1`, { ...intent, grant }),
    status: (legacy = false) => f.ok(f.request('/v1/account-deletion/status' + (legacy ? '' : '?receipt=sign-in-v1'), undefined, 'POST',
      { requestId }, undefined, `DeletionReceipt ${statusSecret}`)) };
}

// Keep the maintained provider verifier and sign synthetic claims locally. No call may reach a provider.
for (const method of ['apple', 'google', 'facebook'] as const) test(`${method} deletion binds a fresh proof to the request and original identity`, async t => {
  const clientId = '123456', sub = 'synthetic-provider-subject';
  let exchanged = '', exchanges = 0, attempts = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(method, 'apple');
    const body = new URLSearchParams(String(init.body));
    assert.equal(init.redirect, 'error');
    if (url === 'https://appleid.apple.com/auth/token') {
      assert.equal(body.get('code'), 'synthetic-authorization-code');
      exchanges++;
      return Response.json({ id_token: exchanged, refresh_token: 'synthetic-verified-refresh' });
    }
    assert.equal(url, 'https://appleid.apple.com/auth/revoke');
    assert.equal(body.get('token'), 'synthetic-verified-refresh');
    attempts++;
    return new Response(null, { status: attempts === 1 ? 503 : 200 });
  });

  const f = await fixture(t, { server: { socialProviders: { [method]: { clientId, clientSecret: secret,
    ...(method === 'facebook' ? { limitedLogin: true } : {}) } } } });
  const one = await f.join(first);
  const otherSession = await f.request('/api/auth/sign-in/email', undefined, 'POST', { email: first.email, password });
  const otherToken = otherSession.headers.get('set-auth-token');
  assert.ok(otherToken);
  f.db.prepare(`UPDATE account SET accountId=?,providerId=?,password=NULL,refreshToken='untrusted-old-value' WHERE userId=?`)
    .run(sub, method, one.authUserId);
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const verifier = (await f.server.auth.$context).socialProviders.find(p => p.id === method)!.idToken!;
  assert.ok('jwks' in verifier);
  Object.assign(verifier, { jwks: async () => publicKey });
  const issuer = Array.isArray(verifier.issuer) ? verifier.issuer[0] : verifier.issuer;
  const encode = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = (nonce: string, subject = sub) => {
    const iat = Math.floor(Date.now() / 1000);
    const text = encode({ alg: 'RS256', kid: 'test' }) + '.' + encode({ sub: subject, aud: clientId, iss: issuer, nonce,
      email: first.email, email_verified: true, jti: randomUUID(), iat, exp: iat + 300 });
    return text + '.' + sign('sha256', Buffer.from(text), privateKey).toString('base64url');
  };
  const flow = await beginDeletion(f, one, method);
  const beforeGrant = method === 'apple' ? await f.backup('before-grant') : undefined;
  const firstChallenge = await flow.challenge();
  const bad = { method, nonce: firstChallenge.nonce, token: token(firstChallenge.nonce, 'someone-else') };
  assert.equal((await flow.grant(bad)).status, 403);
  assert.equal((await flow.grant({ ...bad, token: token(firstChallenge.nonce) })).status, 403, 'failed attempt spent its nonce');
  const { nonce } = await flow.challenge();
  exchanged = token(nonce);
  const proof = { method, nonce, token: exchanged, ...(method === 'apple' ? { authorizationCode: 'synthetic-authorization-code' } : {}) };
  const wrongSession = await f.request('/v1/me/account-action-grants', otherToken, 'POST',
    { purpose: 'account_delete', requestId: flow.requestId, proof });
  assert.equal(wrongSession.status, 403);
  const grant = await f.ok(flow.grant(proof));
  assert.equal(grant.method, method);
  const otherConfirmation = await f.request(`/v1/me/deletion-requests/${flow.requestId}/confirm`, otherToken, 'POST',
    { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account', grant: grant.grant });
  assert.equal(otherConfirmation.status, 403);
  assert.equal((await flow.grant(proof)).status, 403);
  assert.equal((await f.request('/v1/me/account-export', one.token, 'POST', { grant: grant.grant })).status, 501);
  assert.equal(attempts, 0);
  f.db.prepare("UPDATE account SET accountId='different' WHERE userId=?").run(one.authUserId);
  assert.equal((await flow.confirm(grant.grant)).status, 403);
  assert.equal((await flow.status()).disabled, false);
  f.db.prepare('UPDATE account SET accountId=? WHERE userId=?').run(sub, one.authUserId);
  const done = await f.ok(flow.confirm(grant.grant));
  assert.equal(done.complete, true);
  assert.equal(done.billingCancellation, 'not_performed');
  assert.equal((await flow.confirm(grant.grant)).status, 401);
  assertErased(f, one);
  assert.deepEqual(mentions(f.db, sub, 'untrusted-old-value', 'synthetic-authorization-code', 'synthetic-verified-refresh'), {});
  if (method === 'apple') {
    assert.equal(done.appleRevocation, 'pending');
    assert.equal('appleRevocation' in (await flow.status(true)), false);
    const waitFor = async (outcome: string) => {
      for (let i = 0; i < 100; i++) {
        if (f.db.prepare('SELECT outcome FROM account_deletion_apple').pluck().get() === outcome) return;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.fail('Missing recorded Apple outcome: ' + outcome);
    };
    await waitFor('provider_error');
    assert.equal((await flow.status()).complete, true);
    f.db.prepare('UPDATE account_deletion_apple SET next_at_ms=0').run();
    await f.start({ acceptRequests: false });
    await waitFor('apple_ack');
    assert.equal((await flow.status()).appleRevocation, 'acknowledged');
    assert.equal(f.db.prepare('SELECT sealed FROM account_deletion_apple').pluck().get(), null);
    await f.start();
    assert.equal(exchanges, 1); assert.equal(attempts, 2);
    await f.stop(); f.restore(beforeGrant!); await f.start();
    assertErased(f, one);
    const restored = await flow.status();
    assert.equal(restored.complete, true);
    assert.equal(restored.appleRevocation, 'unavailable');
    assert.equal(f.db.prepare('SELECT verification_method FROM account_deletion_requests').pluck().get(), null);
    assert.equal(exchanges, 1); assert.equal(attempts, 2);
  } else { assert.equal(done.appleRevocation, undefined); assert.equal(exchanges, 0); }
});

test('phone deletion sends only to the verified number and consumes a new managed code', async t => {
  const number = '+12025550101', sid = 'VE' + '4'.repeat(32);
  const phone = { allowCloudRequests: true as const, allowedPhones: [number], accountSid: 'AC' + '1'.repeat(32),
    serviceSid: 'VA' + '2'.repeat(32), apiKeySid: 'SK' + '3'.repeat(32), apiKeySecret: secret };
  // TwilioVerify binds its transport in the constructor. Install the stub before constructing either client.
  let sends = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const body = new URLSearchParams(String(init.body));
    if (url.endsWith('/Verifications')) { assert.equal(body.get('To'), number); sends++; }
    else { assert.ok(url.endsWith('/VerificationCheck')); assert.equal(body.get('VerificationSid'), sid); }
    return Response.json({ sid, to: number, status: body.get('Code') === '123456' ? 'approved' : 'pending',
      account_sid: phone.accountSid, service_sid: phone.serviceSid });
  });
  const f = await fixture(t, { server: { phone } });
  const one = await f.join(first);
  f.db.prepare('DELETE FROM account WHERE userId=?').run(one.authUserId);
  f.db.prepare('UPDATE "user" SET phoneNumber=?,phoneNumberVerified=1,email=? WHERE id=?').run(number, phoneEmail(number), one.authUserId);
  assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.supported, false);
  const now = Date.now() - 700_000;
  f.db.prepare("INSERT INTO phone_challenges VALUES(?,?,?,?,'consumed',?,?,?,?,1,1,?,?)")
    .run(randomUUID(), number, 'synthetic', randomUUID(), sid, now, now + 600_000, now, now, one.authUserId);
  const flow = await beginDeletion(f, one, 'phone');
  const { challengeId } = await flow.challenge();
  assert.equal((await flow.challenge()).challengeId, challengeId);
  assert.equal(sends, 1);
  const resend = () => f.request(`/v1/me/deletion-requests/${flow.requestId}/challenge`, one.token, 'POST', { method: 'phone', resend: challengeId });
  assert.equal((await resend()).status, 429);
  f.db.prepare('UPDATE phone_challenges SET last_send_at=last_send_at-31000 WHERE id=?').run(challengeId);
  assert.equal((await f.ok(resend())).challengeId, challengeId);
  assert.equal(sends, 2);
  const proof = { method: 'phone', challengeId, code: '123456' };
  assert.equal((await flow.grant({ ...proof, code: '000000' })).status, 403);
  const grant = await f.ok(flow.grant(proof));
  assert.equal(grant.method, 'phone');
  assert.ok((await flow.grant(proof)).status >= 400);
  assert.equal((await f.ok(flow.confirm(grant.grant))).complete, true);
  assertErased(f, one);
  assert.deepEqual(mentions(f.db, number, phoneEmail(number)), {});
});

test('active Apple access is disclosed before deletion and purchase records survive without a cancellation claim', async t => {
  const f = await fixture(t, { server: { applePurchases: { bundleId: 'invalid.synthetic', products: [
    { productId: 'plus', type: 'Auto-Renewable Subscription', entitlement: 'form_plus' }] } } });
  const one = await f.join(first), now = Date.now();
  f.db.prepare("INSERT INTO apple_purchase_owners VALUES('1',?,'invalid.synthetic','Sandbox',?)").run(one.accountId, now);
  f.db.prepare(`INSERT INTO apple_purchase_transactions VALUES('1','1',?,'plus','Auto-Renewable Subscription',?,?,?,?,NULL,0,'proof','synthetic',?)`)
    .run(one.accountId, one.accountId, now, now, now + 600_000, now);
  f.db.prepare("INSERT INTO apple_purchase_grants VALUES('1',?,'grant','form_plus',?)").run(one.accountId, now);
  assert.equal((await f.ok(f.request('/v1/me/settings', one.token))).capabilities.accountDeletion.activeAppleSubscription, true);
  const { confirmed } = await f.erase(one);
  assert.equal(confirmed.value.complete, true); assert.equal(confirmed.value.billingCancellation, 'not_performed');
  assert.equal(f.db.prepare('SELECT count(*) FROM apple_purchase_grants').pluck().get(), 0);
  assert.equal(f.db.prepare('SELECT count(*) FROM apple_purchase_transactions').pluck().get(), 1);
});
