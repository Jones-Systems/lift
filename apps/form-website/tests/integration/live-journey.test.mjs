import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createServer } from '../../../../services/api/src/server.ts';
import { parseWebRootConfiguration } from '../../../../services/api/src/web/index.ts';
import { buildLiveSite } from '../../live/build.mjs';
import { navigation } from '../../live/browser/app-shell.mjs';
import { hasFormPlus, redeem } from '../../live/browser/auth-billing.mjs';
import { computePlanDiff } from '../../live/browser/coach/index.mjs';
import { createSession } from '../../live/browser/session.mjs';
import { StudioModel } from '../../live/browser/studio/model.mjs';
import { createStudioSync } from '../../live/browser/studio/studio.mjs';
import { historyPath, schedulePath } from '../../live/browser/training/calendar.mjs';
import { catalog, customCommand } from '../../live/browser/training/exercises.mjs';
import { visibleBlocks } from '../../live/browser/training/home.mjs';
import { newItem, planCommand } from '../../live/browser/training/plans.mjs';
import { trendsPath } from '../../live/browser/training/reports.mjs';
import { acceptSet, setCommand } from '../../live/browser/training/workouts.mjs';
import { createTransport } from '../../live/browser/transport.mjs';

const baseURL = 'https://live.synthetic.invalid';
const email = 'member@synthetic.invalid';
const promo = {
  code: 'TEST_PLUS', entitlement: 'form_plus', days: 7, maxRedemptions: 1,
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
};

// Only emulate the browser cookie jar. The real web host, auth middleware and SQLite
// application all receive the requests built by the same-origin website transport.
function browser(server) {
  const cookies = new Map();
  async function fetchImpl(path, init) {
    assert.equal(init.credentials, 'include');
    const headers = new Headers(init.headers);
    assert.equal(headers.has('authorization'), false);
    headers.set('origin', baseURL);
    headers.set('cookie', [...cookies.values()].join('; '));
    const response = await server.handleRequest(new Request(baseURL + path, { ...init, headers }), '127.0.0.1');
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const name = pair.split('=')[0];
      if (/;\s*max-age=0\b/i.test(cookie)) cookies.delete(name);
      else cookies.set(name, pair);
    }
    return response;
  }
  const api = createTransport({ fetchImpl });
  const command = ([path, method, body, idempotencyKey]) => api(path, { method, body, idempotencyKey });
  return { api, command, session: createSession(api) };
}

async function checkHost(server) {
  const visit = path => server.handleRequest(new Request(baseURL + path), '127.0.0.1');
  for (const [path, mic] of [['/', ''], ['/app/', 'self'], ['/studio/', 'self']]) {
    const page = await visit(path);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /^text\/html/);
    assert.match(await page.text(), /^<!doctype html>/i);
    const csp = page.headers.get('content-security-policy');
    for (const rule of ["script-src 'self'", "worker-src 'self'", "frame-ancestors 'none'", "object-src 'none'"])
      assert.ok(csp.split('; ').includes(rule), rule);
    assert.equal(page.headers.get('x-frame-options'), 'DENY');
    assert.ok(page.headers.get('permissions-policy').split(', ').includes('microphone=(' + mic + ')'));
  }
  assert.equal((await visit('/live-manifest.json')).status, 404);
  for (const path of ['/blog/', '/blog/compose/', '/blog/before-your-first-strength-plan/', '/login/',
    '/signup/', '/pricing/', '/account/', '/privacy/', '/terms/', '/health']) assert.equal((await visit(path)).status, 200, path);
  assert.equal((await visit('/v1/plans')).status, 401);
}

async function train({ api, command }) {
  const created = await command(customCommand(null, { name: 'Band press', defaultSets: 4, cues: ['Slow return'] }));
  const exercise = await command(customCommand(created, { name: 'Band incline press' }));
  const library = await catalog(api);
  assert.deepEqual(library.filter(item => item.id === exercise.id), [exercise]);
  const item = { ...newItem(exercise), targetKg: 20 };
  const draft = { name: 'Band day', minutes: 30, items: [item] };
  const first = await command(planCommand(null, draft));
  const plan = await command(planCommand(first, { ...draft, minutes: 40 }));
  assert.deepEqual((await api.get('/v1/plans')).items, [plan]);
  const { started, session } = await api.post('/v1/workout-sessions', {
    planId: plan.id, expectedPlanRevision: plan.revision, ifNoneActive: true,
  });
  assert.equal(started, true);
  const occurrence = session.occurrences[0];
  assert.equal(occurrence.exerciseId, exercise.id);
  const workout = '/v1/workout-sessions/' + session.id;
  async function record(reps, existing) {
    const values = reps === null ? null : { reps, weightKg: 20 };
    const receipt = await command(setCommand(session, occurrence.id, values, false, existing));
    assert.equal(receipt.set.status, values ? 'confirmed' : 'voided');
    acceptSet(session, receipt);
    return receipt.set;
  }
  const corrected = await record(7);
  await record(8, corrected);
  await record(8);
  const extra = await record(1);
  await record(null, extra);
  const completed = await api.post(workout + '/complete', { expectedRevision: session.revision });
  assert.equal(completed.status, 'completed');
  assert.deepEqual((await api.get(historyPath())).items, [completed]);
  const day = completed.startedAt.slice(0, 10);
  assert.ok(Array.isArray((await api.get(schedulePath(day, day, 'UTC'))).days));
  const stats = await api.get('/v1/stats');
  assert.equal(stats.completedSessions, 1);
  assert.deepEqual(stats.byExercise, [
    { exerciseId: exercise.id, confirmedSets: 2, repetitions: 16, volumeKg: 320, maxWeightKg: 20 },
  ]);
  const trends = await api.get(trendsPath('UTC', 'weekly', exercise.id));
  assert.equal(trends.exercise.exerciseId, exercise.id);
  assert.equal(trends.exercise.items[0].volumeKg, 320);
  return { plan, exercise };
}

async function coach(api, plan) {
  const path = '/v1/plans/' + plan.id;
  const turn = await api.post('/v1/coach/turn', {
    message: 'Shorten today to 20 minutes', inputMode: 'text', planId: plan.id,
  });
  assert.equal(computePlanDiff(plan, turn.proposal).minutesDelta, -20);
  assert.deepEqual(await api.get(path), plan);
  const { proposalId, expectedPlanRevision, operations } = turn.proposal;
  const edit = await api.post(path + '/edits', { expectedRevision: expectedPlanRevision, proposalId, operations });
  assert.equal(edit.plan.minutes, 20);
  assert.deepEqual(await api.get(path), edit.plan);
  const undo = await api.post(path + '/edits/' + edit.changeId + '/undo', { expectedRevision: edit.toRevision });
  assert.equal(undo.toRevision, plan.revision + 2);
  assert.deepEqual(await api.get(path), { ...plan, revision: undo.toRevision, updatedAt: undo.plan.updatedAt });
  const history = await api.get('/v1/coach/history?limit=20');
  assert.deepEqual(history.items, [turn]);
  assert.ok(history.changes.find(change => change.changeId === edit.changeId)?.undoneAt);
  return undo.plan;
}

test('live site serves public pages and persists a cookie-authenticated training, Coach, Studio and promo journey', async () => {
  const root = mkdtempSync(join(realpathSync(homedir()), '.form-journey-'));
  let server;
  async function cleanup() {
    try { await server?.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
  const interrupt = () => cleanup().finally(() => process.exit(130));
  const terminate = () => cleanup().finally(() => process.exit(143));
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  try {
    const output = join(root, 'site');
    const manifest = await buildLiveSite({ output });
    const webRoot = parseWebRootConfiguration(output);
    for (const file of manifest.files) assert.ok(webRoot.lookup('/' + file), file);
    const config = {
      dbPath: join(root, 'live.sqlite'), baseURL, webRoot, secret: randomBytes(48).toString('hex'),
      registration: { mode: 'allowlist', emails: [email] }, promos: [promo],
    };
    server = await createServer(config);
    await checkHost(server);
    const client = browser(server);
    const { api, session } = client;
    const credentials = { name: 'Test member', email, password: randomBytes(24).toString('hex') };
    await session.email(credentials, true);
    const member = await session.refresh();
    assert.ok(member.accountId);
    await session.signOut();
    assert.equal(await session.refresh(), null);
    await session.email(credentials);
    assert.equal((await session.refresh()).accountId, member.accountId);
    assert.equal((await api.get('/v1/me/settings')).accountId, member.accountId);
    const locked = await api.get('/v1/entitlements');
    assert.deepEqual(locked.active, []);
    assert.equal(hasFormPlus(locked, member.accountId), false);
    for (const path of ['/v1/plans', '/v1/plans/example', '/v1/workout-sessions/active', '/v1/history',
      '/v1/exercises', '/v1/me/custom-exercises', '/v1/stats', trendsPath('UTC', 'weekly'), '/v1/schedule',
      '/v1/coach/history', '/v1/me/ui-customization']) {
      await assert.rejects(api.get(path), { status: 402, code: 'subscription_required' }, path);
    }
    for (const path of ['/v1/coach/turn', '/v1/plans', '/v1/workout-sessions', '/v1/me/custom-exercises',
      '/v1/me/ui-customization/reset', '/v1/transcriptions'])
      await assert.rejects(api.post(path, {}), { status: 402, code: 'subscription_required' }, path);
    const membership = await redeem(api, promo.code);
    assert.equal(membership.accountId, member.accountId);
    assert.deepEqual(membership.active, ['form_plus']);
    assert.equal(membership.grants[0].source, 'promo');
    assert.equal(hasFormPlus(membership, member.accountId), true);
    const { plan, exercise } = await train(client);
    const restored = await coach(api, plan);

    const path = '/v1/me/ui-customization';
    const model = new StudioModel(await api.get(path));
    model.removeTab(4);
    model.removeTab(1);
    model.applyTheme('citrus');
    model.moveBlock('home', 'workout', 0);
    let saved;
    const sync = createStudioSync(model, { transport: api, onSaved: result => { saved = result; } });
    assert.equal(await sync.save(), true);
    assert.deepEqual(navigation(saved.config).map(tab => tab.destination), ['home', 'workouts', 'coach']);
    assert.equal(saved.config.theme.preset, 'citrus');
    assert.equal(visibleBlocks(saved.config)[0].type, 'workout');
    assert.deepEqual(await api.get(path), saved);
    await session.signOut();
    await server.close();
    server = await createServer(config);
    const reopened = browser(server);
    await reopened.session.email(credentials);
    assert.deepEqual(await reopened.api.get(path), saved);
    assert.deepEqual(await reopened.api.get('/v1/entitlements'), membership);
    assert.equal((await reopened.command(planCommand(restored, null))).archived, true);
    assert.equal((await reopened.command(customCommand(exercise, null))).retired, true);
    assert.equal((await reopened.api.get('/v1/stats')).volumeKg, 320);
    await reopened.session.signOut();
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    await cleanup();
  }
});
