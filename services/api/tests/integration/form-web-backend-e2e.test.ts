import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { CoachEditResult, CoachHistory, CoachTurn } from '../../src/coach/index.js';
import { CUSTOM_EXERCISE_REF_ID, type CustomExercise } from '../../src/custom-exercises/index.js';
import type { Domain } from '../../src/domain.js';
import { openAccountDeletion, setUpAccountDeletion } from '../../src/lifecycle/deletion-composition.js';
import { lifecyclePolicy } from '../../src/lifecycle/service.js';
import { createServer, type FormServer } from '../../src/server.js';
import { openToRead } from '../../src/storage.js';
import { inFolder } from '../../src/storage-operator.js';
import type { TrendsResponse } from '../../src/training-stats/schemas.js';
import type { UiCustomizationView } from '../../src/ui-customization/index.js';

const baseURL = 'https://form.synthetic.invalid', password = 'synthetic-cookie-test-password';
const emails = ['first@synthetic.invalid', 'second@synthetic.invalid'];
const custom = '/v1/me/custom-exercises', ui = '/v1/me/ui-customization';

async function authenticate(server: FormServer, email: string, action: 'sign-up' | 'sign-in') {
  const send = (path: string, method: string, cookie: string, body?: unknown) =>
    server.handleRequest(new Request(baseURL + path, {
      method, headers: { origin: baseURL, cookie, 'content-type': 'application/json', 'idempotency-key': randomUUID() },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }), '192.0.2.1');
  const response = await send('/api/auth/' + action + '/email', 'POST', '', {
    ...(action === 'sign-up' ? { name: 'Member' } : {}), email, password,
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  assert.ok(cookie);
  return async function request<T>(path: string, body?: unknown, status = 200, method = body === undefined ? 'GET' : 'POST') {
    const result = await send(path, method, cookie, body);
    assert.equal(result.status, status, method + ' ' + path);
    return await result.json() as T;
  };
}

type ExportData = {
  manifest: { omissions: { reason: string }[]; categories: { category: string; status: string }[] };
  records: { category: string; value: Record<string, unknown> }[];
};

test('cookie sessions isolate custom training, Coach edits, UI settings and their account export across a restart', async t => {
  mkdirSync('.scratch', { recursive: true });
  const root = mkdtempSync(resolve('.scratch/form-web-'));
  let storage: ReturnType<typeof openAccountDeletion> | undefined, server: FormServer | undefined;
  t.after(async () => {
    try { await server?.close(); }
    finally {
      try { storage?.close(); }
      finally { rmSync(root, { recursive: true, force: true }); }
    }
  });
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  const config = { dbPath, baseURL, secret: 'synthetic-form-web-backend-over-32-chars', registration: { mode: 'allowlist' as const, emails } };
  const setup = setUpAccountDeletion({ ledgerPath }, dbPath, 'first-time');
  storage = openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath);
  // Exercise the two switches separately across a restart, using the same database and ledger.
  const { accountDeletion, ...lifecycle } = storage.server;
  server = await createServer({ ...config, ...lifecycle, publicStagedLifecycleEnabled: true });
  assert.equal(server.lifecycle!.adapters.filter(adapter => adapter.category === 'coach').length, 1);
  assert.equal(server.db.prepare("SELECT 1 FROM sqlite_master WHERE name='coach_turns'").get(), undefined);
  const a = await authenticate(server, emails[0]!, 'sign-up'), b = await authenticate(server, emails[1]!, 'sign-up');
  const exercise = await a<CustomExercise>(custom, { name: 'Band incline press', loadLabel: 'Band resistance', cues: ['Slow return'] }, 201);
  const catalog = '/v1/exercises';
  assert.equal((await a<{ name: string }>(catalog + '/' + exercise.id)).name, exercise.name);
  assert.ok((await a<{ items: { id: string }[] }>(catalog)).items.some(item => item.id === exercise.id));
  const item = { id: 'press', exerciseId: exercise.id, setTarget: 4, repMin: 6, repMax: 10, targetKg: 20 };
  const plan = await a<ReturnType<Domain['createPlan']>>('/v1/plans', { name: 'Band day', minutes: 40, items: [item] }, 201);
  const session = await a<ReturnType<Domain['startSession']>>('/v1/workout-sessions', { planId: plan.id, expectedPlanRevision: plan.revision }, 201);
  const workout = '/v1/workout-sessions/' + session.id;
  assert.equal(session.occurrences[0]!.exerciseId, exercise.id);
  let expectedRevision = session.revision;
  for (const setNumber of [1, 2]) {
    const logged = await a<ReturnType<Domain['createSet']>>(workout + '/sets', {
      occurrenceId: session.occurrences[0]!.id, setNumber, expectedRevision, reps: 8, weightKg: 20, status: 'confirmed',
    }, 201);
    expectedRevision = logged.sessionRevision;
  }
  await a(workout + '/complete', { expectedRevision });
  const stats = await a<ReturnType<Domain['stats']>>('/v1/stats');
  assert.equal(stats.completedSessions, 1);
  assert.deepEqual(stats.byExercise, [{ exerciseId: exercise.id, confirmedSets: 2, repetitions: 16, volumeKg: 320, maxWeightKg: 20 }]);
  const trendsPath = '/v1/stats/trends?zone=UTC&exercise=' + exercise.id;
  const trends = await a<TrendsResponse>(trendsPath);
  assert.equal(trends.exercise?.exerciseId, exercise.id);
  assert.equal(trends.exercise.items[0]?.volumeKg, 320);

  const planPath = '/v1/plans/' + plan.id, edits = planPath + '/edits';
  const ask = { message: 'Shorten today to 20 minutes', planId: plan.id };
  const turn = await a<CoachTurn>('/v1/coach/turn', ask);
  assert.ok(turn.proposal);
  assert.ok(turn.proposal.changed.some(change => change.includes(exercise.name)));
  assert.deepEqual(await a(planPath), plan);
  const { proposalId, expectedPlanRevision, operations } = turn.proposal;
  const edit = { proposalId, expectedRevision: expectedPlanRevision, operations };
  const applied = await a<CoachEditResult>(edits, edit);
  assert.ok('minutes' in applied.plan);
  assert.equal(applied.plan.minutes, 20);
  assert.deepEqual(applied.plan.items, [{ ...item, setTarget: 2 }]);
  assert.deepEqual(await a(planPath), applied.plan);
  const undoPath = edits + '/' + applied.changeId + '/undo', undo = { expectedRevision: applied.toRevision };
  const restored = await a<CoachEditResult>(undoPath, undo);
  assert.ok('minutes' in restored.plan);
  assert.equal(restored.plan.revision, 3);
  assert.equal(restored.plan.minutes, plan.minutes);
  assert.deepEqual(restored.plan.items, plan.items);
  assert.deepEqual(await a(planPath), restored.plan);
  const history = await a<CoachHistory>('/v1/coach/history');
  assert.deepEqual(history.items, [turn]);
  assert.equal(history.changes[0]?.changeId, applied.changeId);
  assert.ok(history.changes[0]?.undoneAt);

  const initial = await a<UiCustomizationView>(ui);
  const preferences = structuredClone(initial.config);
  preferences.navigation.items[0]!.label = 'My day';
  preferences.theme.fontScale = 'large';
  const saved = await a<UiCustomizationView>(ui, { expectedRevision: initial.revision, config: preferences }, 200, 'PUT');
  assert.equal(saved.revision, 1);
  assert.deepEqual(saved.config, preferences);
  assert.deepEqual(await a(ui), saved);

  for (const path of [catalog + '/' + exercise.id, custom + '/' + exercise.id, custom + '?sessionId=' + session.id, planPath, workout, trendsPath])
    await b(path, undefined, 404);
  await b('/v1/coach/turn', ask, 404);
  await b(edits, edit, 404);
  await b(undoPath, undo, 404);
  assert.deepEqual(await b(ui), initial);
  assert.deepEqual(await b(custom), { items: [] });
  assert.deepEqual(await b('/v1/coach/history'), { items: [], changes: [], nextBefore: null });
  assert.ok(!(await b<{ items: { id: string }[] }>(catalog)).items.some(entry => entry.id === exercise.id));
  const other = await b<CustomExercise>(custom, { name: 'Second account only' }, 201);

  const { grant } = await a<{ grant: string }>('/v1/me/account-action-grants', { purpose: 'account_export', password }, 201);
  const output = await a<ExportData>('/v1/me/account-export', { grant });
  const values = (category: string) => output.records.filter(record => record.category === category).map(record => record.value);
  assert.deepEqual(output.manifest.omissions.filter(row => row.reason === 'document_kind_requires_safe_projection'), []);
  for (const category of ['documents', 'documentRevisions', 'coach', 'operationHistory'])
    assert.equal(output.manifest.categories.find(row => row.category === category)?.status, 'complete');
  for (const category of ['documents', 'documentRevisions']) {
    const docs = new Map(values(category).map(row => [row.kind, row.data]));
    assert.deepEqual(docs.get('ui-customization'), preferences);
    assert.ok(docs.has('custom-exercise:' + exercise.id));
    assert.ok(docs.has('custom-item:' + plan.id + ':' + item.id));
    assert.ok(docs.has('custom-session:' + session.id));
  }
  for (const category of ['planItemIdentities', 'sessionOccurrences']) assert.equal(values(category)[0]?.exerciseId, exercise.id);
  const receipts = new Map(values('operationHistory').map(row => [row.operation, row.result]));
  assert.deepEqual(receipts.get('ui-customization.put'), saved);
  assert.deepEqual(receipts.get('custom-exercise.create'), exercise);
  for (const [operation, result] of [['plan.coach_edit', applied], ['plan.coach_undo', restored]] as const) {
    const { plan: planSnapshot, ...lineage } = result;
    assert.deepEqual(receipts.get(operation), { ...lineage, planSnapshot });
  }
  assert.ok(values('coach').some(value => value.turnId === turn.turnId));
  assert.ok(values('coach').some(value => value.changeId === applied.changeId && value.undoneAt));
  for (const excluded of [CUSTOM_EXERCISE_REF_ID, other.id, other.name]) assert.ok(!JSON.stringify(output).includes(excluded));
  assert.deepEqual(server.db.pragma('foreign_key_check'), []);
  await server.close();

  const reopened = await createServer({ ...config, ...lifecycle, accountDeletion, requireFormPlus: true });
  try {
    assert.equal(reopened.lifecycle!.adapters.filter(adapter => adapter.category === 'coach').length, 1);
    assert.deepEqual(reopened.db.pragma('foreign_key_check'), []);
    const request = await authenticate(reopened, emails[0]!, 'sign-in');
    const { accountId } = await request<{ accountId: string }>('/v1/me');
    await t.test('storage check and backup preserve the web data', async () => {
      const cli = fileURLToPath(new URL('../../src/storage-cli.js', import.meta.url));
      const backup = join(root, 'backup');
      for (const [action, ...args] of [['check', dbPath, ledgerPath], ['backup', dbPath, backup, ledgerPath]] as const) {
        const report = execFileSync(process.execPath, [cli, action, ...args], { encoding: 'utf8', timeout: 15_000 });
        assert.deepEqual(JSON.parse(report), { action, verified: true, ledger: setup.ledger, closedAccounts: 0 });
      }
      const copy = openToRead(inFolder(backup).database);
      try {
        assert.deepEqual(copy.pragma('foreign_key_check'), []);
        assert.equal(copy.prepare('SELECT exercise_id FROM plan_item_ids WHERE account_id=? AND plan_id=? AND id=?')
          .pluck().get(accountId, plan.id, item.id), CUSTOM_EXERCISE_REF_ID);
        for (const table of ['documents', 'document_revisions']) {
          const kinds = copy.prepare(`SELECT kind FROM ${table} WHERE account_id=?`).pluck().all(accountId);
          assert.ok(kinds.includes('ui-customization') && kinds.includes('custom-exercise:' + exercise.id));
        }
        assert.deepEqual(copy.prepare('SELECT turn_id FROM coach_turns WHERE account_id=?').pluck().all(accountId), [turn.turnId]);
        assert.deepEqual(copy.prepare('SELECT action FROM coach_plan_edits WHERE account_id=? ORDER BY seq')
          .pluck().all(accountId), ['apply', 'undo']);
      } finally { copy.close(); }
    });

    await t.test('an unsubscribed member can list workouts for native deletion and purge only their own data', async t => {
      assert.deepEqual((await request<{ active: string[] }>('/v1/entitlements')).active, []);
      const listing = '/v1/history?limit=50';
      const locked = { error: 'subscription_required', entitlement: 'form_plus' };
      assert.deepEqual(await request('/v1/plans', undefined, 402), locked);
      assert.deepEqual(await request(listing, undefined, 402), locked);
      const purge = t.mock.method(reopened.lifecycle!, 'purgeLocal');
      const requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
      await request('/v1/me/deletion-requests', { requestId, ...intent, statusSecret: randomBytes(32).toString('base64url') }, 201);
      assert.deepEqual(await request(listing), { items: [{ id: session.id, status: 'completed' }], nextBefore: null });
      for (const [method, paths] of Object.entries({
        GET: ['/v1/history', '/v1/history?limit=20', '/v1/workouts', workout, '/v1/plans', planPath,
          '/v1/stats', trendsPath, '/v1/trends', '/v1/training-stats', '/v1/schedule', '/v1/coach/history',
          custom, custom + '/' + exercise.id, ui],
        POST: ['/v1/history', '/v1/workouts', '/v1/workout-sessions', workout + '/sets', workout + '/complete',
          '/v1/plans', '/v1/coach/turn', custom, ui + '/reset'],
        PATCH: [workout + '/sets/1', '/v1/plans', planPath, custom + '/' + exercise.id, ui],
        PUT: ['/v1/schedule', '/v1/schedule/template', ui],
      })) {
        for (const path of paths)
          assert.deepEqual(await request(path, method === 'GET' ? undefined : {}, 402, method), locked, method + ' ' + path);
      }
      const { grant } = await request<{ grant: string }>('/v1/me/account-action-grants', { purpose: 'account_delete', password }, 201);
      const receipt = await request<{ disabled: boolean; localPurged: boolean; complete: boolean }>(
        `/v1/me/deletion-requests/${requestId}/confirm`, { ...intent, grant });
      assert.equal(purge.mock.callCount(), 1);
      assert.equal(receipt.disabled, true);
      assert.equal(receipt.localPurged, true);
      assert.equal(receipt.complete, true);
      await request('/v1/me', undefined, 401);
      for (const table of ['documents', 'document_revisions', 'coach_turns', 'coach_plan_edits'])
        assert.equal(reopened.db.prepare(`SELECT count(*) FROM ${table} WHERE account_id=?`).pluck().get(accountId), 0, table);
      assert.ok(reopened.db.prepare('SELECT 1 FROM documents WHERE kind=?').get('custom-exercise:' + other.id));
      assert.deepEqual(reopened.db.pragma('foreign_key_check'), []);
    });
  } finally { await reopened.close(); }
});

test('free release serves the site and takes a new email account from its first plan through deletion', async t => {
  mkdirSync('.scratch', { recursive: true });
  const root = mkdtempSync(resolve('.scratch/form-free-'));
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  let storage: ReturnType<typeof openAccountDeletion> | undefined, server: FormServer | undefined;
  t.after(async () => {
    try { await server?.close(); }
    finally {
      try { storage?.close(); }
      finally { rmSync(root, { recursive: true, force: true }); }
    }
  });
  setUpAccountDeletion({ ledgerPath }, dbPath, 'first-time');
  storage = openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath);
  const config = { dbPath, baseURL, secret: 'synthetic-form-free-release-over-32-chars', registration: { mode: 'open' as const },
    starterFirstPlan: true, ...storage.server };
  const lookup = (path: string) => path === '/' ? { body: new Blob(['Home']), immutable: false } : undefined;
  const webRoot = { freeRelease: true as const, lookup };
  await assert.rejects(createServer({ ...config, webRoot, freeRelease: true, requireFormPlus: true }), /FORM_REQUIRE_SUBSCRIPTION/);
  await assert.rejects(createServer({ ...config, webRoot: { lookup }, freeRelease: true }), /FORM_WEB_ROOT/);
  server = await createServer({ ...config, webRoot, freeRelease: true });
  assert.equal(await (await server.handleRequest(new Request(baseURL + '/'), '192.0.2.1')).text(), 'Home');
  const request = await authenticate(server, emails[0]!, 'sign-up');
  assert.deepEqual((await request<{ active: string[] }>('/v1/entitlements')).active, []);
  for (const path of ['/v1/me/plus-preview', '/v1/body/scans', '/v1/coach/history']) await request(path, undefined, 404);
  await request('/v1/promo-redemptions', {}, 404);
  const draft = await request<{ revision: number }>('/v1/me/onboarding', {
    expectedRevision: 0, step: 'review',
    answers: { age: 18, trainingBackground: 'regular', goals: ['stronger'],
      injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' }) },
    preferences: { equipment: ['dumbbells', 'bands'], trainingDaysPerWeek: 3, sessionMinutes: 35 },
  }, 200, 'PATCH');
  await request('/v1/me/onboarding/complete', { expectedRevision: draft.revision });
  const { plan } = await request<{ plan: { id: string; revision: number } }>('/v1/plans/first',
    { profileRevision: 1, preferencesRevision: 1, workouts: 'rotation-v1' }, 201);
  const session = await request<ReturnType<Domain['startSession']>>('/v1/workout-sessions',
    { planId: plan.id, expectedPlanRevision: plan.revision }, 201);
  const workout = '/v1/workout-sessions/' + session.id;
  const logged = await request<ReturnType<Domain['createSet']>>(workout + '/sets', {
    occurrenceId: session.occurrences[0]!.id, setNumber: 1, expectedRevision: session.revision, reps: 8, weightKg: 20, status: 'confirmed',
  }, 201);
  await request(workout + '/complete', { expectedRevision: logged.sessionRevision });
  assert.equal((await request<{ items: { id: string }[] }>('/v1/history')).items[0]?.id, session.id);
  assert.equal((await request<ReturnType<Domain['stats']>>('/v1/stats')).completedSessions, 1);
  const requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
  await request('/v1/me/deletion-requests', { requestId, ...intent, statusSecret: randomBytes(32).toString('base64url') }, 201);
  const { grant } = await request<{ grant: string }>('/v1/me/account-action-grants', { purpose: 'account_delete', password }, 201);
  const receipt = await request<{ complete: boolean }>(`/v1/me/deletion-requests/${requestId}/confirm`, { ...intent, grant });
  assert.equal(receipt.complete, true);
  await request('/v1/me', undefined, 401);

  await server.close();
  server = await createServer({ ...config, webRoot: { lookup }, requireFormPlus: false, freeRelease: false });
  const other = await authenticate(server, emails[1]!, 'sign-up');
  await other('/v1/plans', undefined, 402);
});
