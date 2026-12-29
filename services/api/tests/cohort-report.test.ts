import { withSignupCode } from './signup-fixture.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { activityMigration } from '../src/activity/migration.js';
import { cohortReport, formatReport, openReportDatabase } from '../src/cohort-report-cli.js';
import { communityMigration } from '../src/community/migration.js';
import { ExistingSuppressionLedger, suppressionLedgerSchema } from '../src/lifecycle/ledger.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import type { LifecycleAdapter } from '../src/lifecycle/types.js';
import { createServer, type FormServer, type ServerConfig } from '../src/server.js';
import { openStorage, type Sqlite } from '../src/storage.js';

const cli = fileURLToPath(new URL('../src/cohort-report-cli.js', import.meta.url));
const runCli = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
const password = 'synthetic-cohort-password-12345';
const base = 'http://127.0.0.1:47832';

function scratch(t: TestContext): string {
  const root = mkdtempSync(join(tmpdir(), 'cohort-report-'));
  chmodSync(root, 0o700);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

async function serve(t: TestContext, dbPath: string, config: Partial<ServerConfig> = {}): Promise<FormServer> {
  const server = await createServer({ dbPath, baseURL: base, secret: randomBytes(32).toString('base64url'),
    registration: { mode: 'allowlist', emails: ['one@synthetic.invalid', 'two@synthetic.invalid'] }, ...config });
  t.after(async () => { if (server.db.open) await server.close(); });
  return server;
}

function client(server: FormServer) {
  return async (path: string, token?: string, value?: unknown, method = value === undefined ? 'GET' : 'POST') => {
    const headers: Record<string, string> = { origin: base, 'idempotency-key': randomUUID() };
    if (token) headers.authorization = `Bearer ${token}`;
    if (value !== undefined) headers['content-type'] = 'application/json';
    const response = await server.handleRequest(new Request(base + path,
      { method, headers, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }), '127.0.0.1');
    const text = await response.text();
    assert.ok(response.ok, `${method} ${path} ${response.status} ${text}`);
    return { body: text ? JSON.parse(text) : null, headers: response.headers };
  };
}

const signUp = async (server: FormServer, name: string) => (await client(server)('/api/auth/sign-up/email', undefined,
  await withSignupCode(server, { name: `Made Up ${name}`, email: `${name}@synthetic.invalid`, password }))).headers.get('set-auth-token')!;

test('counts what the running server wrote, leaving the database unchanged and naming no one', async t => {
  const dbPath = join(scratch(t), 'form.sqlite');
  const server = await serve(t, dbPath);
  const request = client(server);
  const one = await signUp(server, 'one');
  await signUp(server, 'two'); // Signs up and never opens the app, so has no Form account row.
  const me = (await request('/v1/me', one)).body;
  const onboarding = (await request('/v1/me/onboarding', one, { expectedRevision: me.onboarding.revision, step: 'injuries',
    answers: { injuryHistory: 'made-up sore shoulder', weightKg: 83.5 } }, 'PATCH')).body;
  await request('/v1/me/onboarding/complete', one, { expectedRevision: onboarding.revision });
  const plan = (await request('/v1/plans', one, { name: 'Made-up plan', minutes: 20,
    items: [{ id: 'made-up-item', exerciseId: 'goblet-squat', setTarget: 1, repMin: 8, repMax: 12, targetKg: 12.5 }] })).body;
  const start = async () => (await request('/v1/workout-sessions', one, { planId: plan.id, expectedPlanRevision: plan.revision })).body;
  const finished = await start();
  const set = (await request(`/v1/workout-sessions/${finished.id}/sets`, one, { occurrenceId: finished.occurrences[0].id,
    setNumber: 1, reps: 9, weightKg: 12.5, status: 'confirmed', expectedRevision: finished.revision })).body;
  await request(`/v1/workout-sessions/${finished.id}/complete`, one, { expectedRevision: set.sessionRevision });
  await start(); // Left unfinished: it is not a second workout.

  const before = readFileSync(dbPath);
  const result = runCli(dbPath);
  assert.equal(result.stderr, '');
  assert.equal(result.status, 0);
  assert.equal(result.stdout.replace(/as of \S+/, 'as of NOW'), [
    'Cohort report as of NOW',
    'Weeks start Monday 00:00 UTC. The last two columns are yes / no / still open.',
    '',
    'Sign-up week  Accounts  Onboarded  Plan  Workout  2nd in 7 days  Active week 2',
    'Total                2          1     1        1      0 / 0 / 1      0 / 0 / 2',
    '',
    'Weeks counted only in the total, to keep small groups private: 1 (accounts: 2)',
    'Deleted accounts left out: 0',
    '',
  ].join('\n'));
  assert.deepEqual(readFileSync(dbPath), before);

  const db = openReportDatabase(dbPath);
  t.after(() => db.close());
  assert.throws(() => db.exec('DELETE FROM workout_sessions'), { code: 'SQLITE_READONLY' });
});

const emptyAdapter = (category: string): LifecycleAdapter => ({ category,
  inventory: () => ({ category, status: 'complete', count: 0 }), export: () => ({ category, status: 'complete', count: 0 }),
  suppress: () => ({ status: 'complete' }), purge: () => ({ status: 'pending', reason: 'synthetic_no_purge' }),
  verifySuppressed: () => ({ status: 'complete' }) });

test('leaves out an account deleted through the server', async t => {
  const root = scratch(t), authorityPath = join(root, 'authority.sqlite');
  const provision = new Database(authorityPath);
  provision.exec(suppressionLedgerSchema);
  provision.prepare('INSERT INTO suppression_authority VALUES(?,0)').run('synthetic-cohort-authority');
  provision.close();
  chmodSync(authorityPath, 0o600);
  const ledger = new ExistingSuppressionLedger(authorityPath, 'synthetic-cohort-authority', 0);
  t.after(() => ledger.close());
  const dbPath = join(root, 'form.sqlite');
  const server = await serve(t, dbPath, { publicStagedLifecycleEnabled: true,
    moduleMigrations: { activity: activityMigration, community: communityMigration },
    lifecycle: { ledger, adapters: [emptyAdapter('activity'), emptyAdapter('community')] } });
  const request = client(server);
  const one = await signUp(server, 'one'), two = await signUp(server, 'two');
  await request('/v1/me', one);
  await request('/v1/me', two);
  const requestId = randomUUID();
  await request('/v1/me/deletion-requests', one, { requestId, policyVersion: lifecyclePolicy,
    confirmation: 'delete_whole_account', statusSecret: randomBytes(32).toString('base64url') });
  const db = openReportDatabase(dbPath);
  t.after(() => db.close());
  // Asking is not deleting: the account still counts until the password step disables it.
  assert.equal(cohortReport(db, new Date()).total.accounts, 2);
  const { grant } = (await request('/v1/me/account-action-grants', one, { purpose: 'account_delete', password })).body;
  await request(`/v1/me/deletion-requests/${requestId}/confirm`, one,
    { grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' });
  const report = cohortReport(db, new Date());
  assert.equal(report.total.accounts, 1);
  assert.equal(report.deletedAccounts, 1);
});

const at = (iso: string) => new Date(`2026-${iso}Z`).toISOString();

/** A made-up account written straight into the real schema, so every date is exact. */
function person(db: Sqlite, id: string, signedUp: string, has: { onboarded?: boolean; plan?: boolean; finished?: string[];
  unfinished?: string[] } = {}): void {
  db.prepare('INSERT INTO "user" (id,name,email,emailVerified,createdAt,updatedAt) VALUES (?,?,?,0,?,?)')
    .run(`auth-${id}`, `Name ${id}`, `${id}@synthetic.invalid`, at(signedUp), at(signedUp));
  db.prepare('INSERT INTO form_accounts VALUES (?,?,?)').run(id, `auth-${id}`, at(signedUp));
  db.prepare("INSERT INTO documents VALUES (?,'onboarding',0,?)")
    .run(id, JSON.stringify({ status: has.onboarded ? 'completed' : 'draft' }));
  const sessions = [...(has.finished ?? []).map(time => ({ status: 'completed', time })),
    ...(has.unfinished ?? []).map(time => ({ status: 'active', time }))];
  if (!has.plan && !sessions.length) return;
  db.prepare("INSERT INTO plans VALUES (?,'plan',1,0,'{}',?,?)").run(id, at(signedUp), at(signedUp));
  db.prepare("INSERT INTO plan_revisions VALUES (?,'plan',1,'{}',?)").run(id, at(signedUp));
  for (const [index, { status, time }] of sessions.entries())
    db.prepare("INSERT INTO workout_sessions VALUES (?,?,'plan',1,1,'{}',?,?,?)")
      .run(id, `session-${index}`, status, at(time), status === 'completed' ? at(time) : null);
}

test('weekly rows, time limits and small groups', async t => {
  const dbPath = join(scratch(t), 'form.sqlite');
  const { db } = await openStorage(dbPath);
  t.after(() => db.close());

  // Week of Monday 5 October 2026: six accounts, every window long closed.
  person(db, 'a', '10-05T00:00:00.000', { onboarded: true, finished: ['10-06T10:00:00.000', '10-13T10:00:00.000'] }); // 2nd exactly 7 days later
  person(db, 'b', '10-05T12:00:00.000', { finished: ['10-06T10:00:00.000', '10-13T10:00:00.001'] }); // 2nd 1 ms late, in week 2
  person(db, 'c', '10-06T00:00:00.000', { onboarded: true, finished: ['10-13T00:00:00.000'] }); // week 2 starts at exactly 7 days
  person(db, 'd', '10-06T00:00:00.000', { onboarded: true, finished: ['10-20T00:00:00.000'] }); // exactly 14 days: week 3
  person(db, 'e', '10-07T00:00:00.000', { plan: true, unfinished: ['10-08T00:00:00.000', '10-15T00:00:00.000'] });
  person(db, 'f', '10-11T23:59:59.999'); // Sunday night still belongs to this week
  // Week of 12 October: one account. It is hidden, and takes another week with it so it cannot be worked out.
  person(db, 'g', '10-12T00:00:00.000', { onboarded: true });
  // Week of 19 October: five accounts, the smallest week that could be printed.
  for (const id of ['h', 'i', 'j', 'k', 'l']) person(db, id, '10-19T00:00:00.000', { onboarded: true });

  assert.equal(formatReport(cohortReport(db, new Date(at('12-01T00:00:00.000')))), [
    'Cohort report as of 2026-12-01T00:00:00.000Z',
    'Weeks start Monday 00:00 UTC. The last two columns are yes / no / still open.',
    '',
    'Sign-up week  Accounts  Onboarded  Plan  Workout  2nd in 7 days  Active week 2',
    '2026-10-05           6          3     5        4      1 / 3 / 0      3 / 3 / 0',
    'Total               12          9     5        4      1 / 3 / 0      3 / 9 / 0',
    '',
    'Weeks counted only in the total, to keep small groups private: 2 (accounts: 6)',
    'Deleted accounts left out: 0',
    '',
  ].join('\n'));
});

test('a window that has not closed is open, not a no', async t => {
  const { db } = await openStorage(join(scratch(t), 'form.sqlite'));
  t.after(() => db.close());
  person(db, 'a', '10-05T00:00:00.000', { finished: ['10-06T10:00:00.000'] });
  const seen = (iso: string) => {
    const { secondWorkout, weekTwo } = cohortReport(db, new Date(at(iso))).total;
    return [secondWorkout, weekTwo];
  };
  const open = { yes: 0, no: 0, open: 1 }, no = { yes: 0, no: 1, open: 0 };
  assert.deepEqual(seen('10-13T10:00:00.000'), [open, open]);
  assert.deepEqual(seen('10-13T10:00:00.001'), [no, open]);
  assert.deepEqual(seen('10-18T23:59:59.999'), [no, open]);
  assert.deepEqual(seen('10-19T00:00:00.000'), [no, no]);
});

test('refuses anything but an existing database at a real absolute path, without creating one', t => {
  const root = scratch(t), dbPath = join(root, 'form.sqlite'), link = join(root, 'link.sqlite');
  new Database(dbPath).close();
  symlinkSync(dbPath, link);
  for (const path of ['form.sqlite', join(root, 'missing.sqlite'), link, root])
    assert.throws(() => openReportDatabase(path), /absolute regular non-symlink database/);
  assert.equal(runCli(join(root, 'missing.sqlite')).status, 1);
  assert.throws(() => readFileSync(join(root, 'missing.sqlite')), { code: 'ENOENT' });
  const usage = runCli();
  assert.equal(usage.status, 1);
  assert.match(usage.stderr, /Usage: cohort-report-cli\.js/);
  const other = runCli(dbPath);
  assert.equal(other.status, 1);
  assert.equal(other.stdout, '');
  assert.equal(other.stderr, 'Cohort report failed: SQLITE_ERROR\n');
});
