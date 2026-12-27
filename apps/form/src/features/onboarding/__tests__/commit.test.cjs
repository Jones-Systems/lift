const { test: nodeTest } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const transpileCache = new Map();
// Transpile the actual commit, first-plan decoder and transport error in memory against a synthetic server.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    let out = transpileCache.get(file);
    if (out === undefined) {
      out = transpileCached(ts, file, readFileSync(file, 'utf8'), {
        target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
      });
      transpileCache.set(file, out);
    }
    const req = name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('.')) return load(resolve(dirname(file), name) + '.ts');
      throw new Error(`Unexpected import ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', out)(req, mod, mod.exports);
    return mod.exports;
  };
  return relative => load(resolve(__dirname, '..', relative));
}
// A commit left waiting for a retry would otherwise keep a test pending; fail it instead.
const test = (name, fn) => nodeTest(name, { timeout: 10_000 }, fn);
const load = loader();
const { commitOnboarding, commitPatch, CommitStopped } = load('commit.ts');
const { ApiError } = load('../../api/transport.ts');

const INSTANT = '2026-12-01T10:00:00Z';
const clone = value => JSON.parse(JSON.stringify(value));
const unknownError = () => new ApiError(0, 'network_error', 'Synthetic lost response.', true);

/**
 * A synthetic account server with the real onboarding merge rules: the patch merges answers and preferences into
 * the onboarding document, and completion merges them over the existing profile and preferences documents.
 * `faults` injects one outcome per operation: { error, applied } where `applied` means the write landed first.
 */
function server({ completed = false, plans = [] } = {}) {
  const calls = [];
  const faults = {};
  const receipts = new Map();
  let profile = { revision: 1, name: '', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] };
  let preferences = { revision: 1, appMode: 'basic', mascot: 'scholarly', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false };
  let onboarding = { revision: 1, step: 'name', answers: {}, preferences: {}, status: completed ? 'completed' : 'draft', completedAt: completed ? INSTANT : null };
  const state = { plans: clone(plans), exercises: [
    { id: 'goblet-squat', name: 'Goblet squat', retired: false }, { id: 'retired-move', name: 'Retired move', retired: true }] };
  const account = () => clone({ accountId: 'acct-1', appAccountToken: 'acct-1', profile, preferences, onboarding });
  const fault = async (op, effect) => {
    const injected = faults[op]?.shift();
    if (!injected) return effect();
    if (injected.applied) effect();
    throw injected.error;
  };
  const stale = () => new ApiError(409, 'stale_revision', 'Synthetic stale revision.');
  const external = {
    bumpOnboarding() { onboarding = { ...onboarding, revision: onboarding.revision + 1 }; },
  };
  const resources = {
    account: async () => { calls.push(['GET /v1/me']); return fault('account', account); },
    plans: async () => { calls.push(['GET /v1/plans']); return { items: clone(state.plans) }; },
    exercises: async () => { calls.push(['GET /v1/exercises']); return { items: clone(state.exercises) }; },
    onboarding: async (current, changes) => {
      calls.push(['PATCH /v1/me/onboarding', clone({ ...changes, expectedRevision: current.revision })]);
      return fault('onboarding', () => {
        if (current.revision !== onboarding.revision) throw stale();
        onboarding = { ...onboarding, revision: onboarding.revision + 1, step: changes.step,
          answers: { ...onboarding.answers, ...changes.answers }, preferences: { ...onboarding.preferences, ...changes.preferences } };
        return clone(onboarding);
      });
    },
    completeOnboarding: async (current, key) => {
      calls.push(['POST /v1/me/onboarding/complete', current.revision, key]);
      return fault('complete', () => {
        if (receipts.has(key)) return clone(receipts.get(key));
        if (current.revision !== onboarding.revision) throw stale();
        if (onboarding.status === 'completed') throw new ApiError(409, 'onboarding_completed', 'Synthetic completed.');
        profile = { ...profile, ...onboarding.answers, revision: profile.revision + 1 };
        preferences = { ...preferences, ...onboarding.preferences, revision: preferences.revision + 1 };
        onboarding = { ...onboarding, revision: onboarding.revision + 1, step: 'review', status: 'completed', completedAt: INSTANT };
        receipts.set(key, clone(onboarding));
        return clone(onboarding);
      });
    },
    createPlan: async (fields, key) => {
      calls.push(['POST /v1/plans', key, fields]);
      return fault('createPlan', () => {
        if (receipts.has(key)) return clone(receipts.get(key));
        const plan = { id: `plan-${state.plans.length + 1}`, ...clone(fields), revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT };
        state.plans.push(plan); receipts.set(key, plan);
        return clone(plan);
      });
    },
  };
  const firstPlanCommand = async (confirmation, key) => {
    calls.push(['POST /v1/plans/first', clone(confirmation), key]);
    return fault('first', () => {
      if (receipts.has(key)) return clone(receipts.get(key));
      if (confirmation.profileRevision !== profile.revision || confirmation.preferencesRevision !== preferences.revision) throw stale();
      const plan = { id: 'plan-first', name: 'Synthetic first plan', minutes: 35, revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT,
        items: [{ id: 'item-1', exerciseId: 'goblet-squat', setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 }] };
      const receipt = { plan, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'synthetic-context', selectedCandidateId: 'candidate-1',
        profileRevision: confirmation.profileRevision, preferencesRevision: confirmation.preferencesRevision, sources: [], candidates: [] } };
      state.plans.push(plan); receipts.set(key, receipt);
      return clone(receipt);
    });
  };
  const schedule = {
    revision: 0,
    current: async () => { calls.push(['GET /v1/schedule']); return fault('scheduleRead', () => ({ revision: schedule.revision, zone: 'Etc/UTC' })); },
    saveTemplate: async (current, template) => {
      calls.push(['PUT /v1/schedule/template', current.revision, clone(template)]);
      return fault('scheduleWrite', () => {
        if (current.revision !== schedule.revision) throw stale();
        schedule.revision += 1;
        return { revision: schedule.revision, zone: current.zone, template };
      });
    },
  };
  return { calls, faults, resources, firstPlanCommand, schedule, external, state, get profile() { return profile; }, get preferences() { return preferences; } };
}

const draft = (extra = {}) => ({
  version: 1, updatedAt: INSTANT, screen: 'building',
  answers: { name: ' Rowan Test ', goals: ['stronger', 'keep-up-family'], trainingBackground: 'returning', age: 52, heightCm: null, weightKg: 81.5,
    injury: { areas: ['knee'], worsening: 'no', skipped: false } },
  preferences: { equipment: ['dumbbells', 'bodyweight'], trainingDaysPerWeek: 3, sessionMinutes: 35, heightUnit: 'cm', loadUnit: 'kg' },
  weekdays: [2, 4, 6],
  ...extra,
});

function harness(srv, overrides = {}) {
  const events = [];
  let keys = 0;
  const session = { current: true };
  const drafts = { cleared: 0, clear: async () => { drafts.cleared += 1; } };
  const input = {
    resources: srv.resources, draft: draft(), notes: { trainingContext: ' Synthetic gym three times a year ', injury: 'Synthetic twinge on stairs' },
    isCurrent: () => session.current, newKey: () => `key-${++keys}`, firstPlanCommand: srv.firstPlanCommand, schedule: srv.schedule, drafts,
    ...overrides,
  };
  const pending = commitOnboarding(input, event => events.push(event));
  const settled = pending.then(value => ({ value }), error => ({ error }));
  return { events, session, drafts, pending, settled, last: () => events.at(-1), statuses: () => events.map(e => `${e.stage}:${e.status}`) };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
async function until(h, predicate) {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await tick(); }
  throw new Error(`Timed out; events: ${h.statuses().join(', ')}`);
}
const ALL_DONE = ['answers:running', 'answers:done', 'complete:running', 'complete:done', 'plan:running', 'plan:done', 'schedule:running', 'schedule:done'];

test('the commit sends one review patch, the keyed completion, the first plan and the template, in order', async () => {
  const srv = server();
  const h = harness(srv);
  const { account, plan } = await h.pending;
  assert.deepEqual(srv.calls, [
    ['GET /v1/me'],
    ['PATCH /v1/me/onboarding', { step: 'review', expectedRevision: 1,
      answers: { name: 'Rowan Test', goals: ['stronger', 'keep-up-family'], trainingBackground: 'returning', trainingContext: 'Synthetic gym three times a year',
        age: 52, heightCm: null, weightKg: 81.5,
        injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: 'no', note: 'Synthetic twinge on stairs' }) },
      preferences: { equipment: ['dumbbells', 'bodyweight'], trainingDaysPerWeek: 3, sessionMinutes: 35, heightUnit: 'cm', loadUnit: 'kg' } }],
    ['POST /v1/me/onboarding/complete', 2, 'key-1'],
    ['GET /v1/me'],
    ['POST /v1/plans/first', { profileRevision: 2, preferencesRevision: 2 }, 'key-2'],
    ['GET /v1/schedule'],
    ['PUT /v1/schedule/template', 0, [{ weekday: 2, planId: 'plan-first' }, { weekday: 4, planId: 'plan-first' }, { weekday: 6, planId: 'plan-first' }]],
  ]);
  assert.deepEqual(h.statuses(), ALL_DONE);
  assert.equal(plan.id, 'plan-first');
  assert.equal(account.onboarding.status, 'completed');
  assert.equal(h.drafts.cleared, 1);
});

test('a new account keeps the server default coach preferences and reminders', async () => {
  const patch = commitPatch(draft(), {});
  for (const key of ['coachVoice', 'communication', 'remindersEnabled', 'appMode', 'mascot', 'animationStyle']) {
    assert.equal(Object.hasOwn(patch.preferences, key), false, key);
  }
  const srv = server();
  const { account } = await harness(srv).pending;
  assert.equal(account.preferences.coachVoice, 'calm');
  assert.equal(account.preferences.communication, 'concise');
  assert.equal(account.preferences.remindersEnabled, false);
  assert.deepEqual(account.preferences.equipment, ['dumbbells', 'bodyweight']);
});

test('the patch omits unanswered fields, keeps skipped numbers as null and sends a skipped injury as empty', () => {
  const patch = commitPatch({ version: 1, updatedAt: INSTANT, screen: 'building',
    answers: { name: 'Sam', age: null, injury: { areas: ['hip'], worsening: null, skipped: true } }, preferences: {} },
  { injury: 'Synthetic note that is not sent when skipped', trainingContext: '   ' });
  assert.deepEqual(patch, { step: 'review', answers: { name: 'Sam', age: null, injuryHistory: '' }, preferences: {} });
});

test('committing a draft without its memory-only note drops only a leftover no', () => {
  for (const worsening of ['no', 'yes', 'unsure']) {
    const draft = { version: 1, updatedAt: INSTANT, screen: 'building',
      answers: { injury: { areas: [], worsening, skipped: false } }, preferences: {} };
    const saved = injury => JSON.parse(commitPatch(draft, { injury }).answers.injuryHistory);
    assert.equal(saved('  ').worsening, worsening === 'no' ? null : worsening);
    assert.equal(saved('Sample note').worsening, worsening);
  }
});

test('a stale revision reloads the account and repeats the stage once', async () => {
  const srv = server();
  const original = srv.resources.account;
  let reads = 0;
  srv.resources.account = async () => { const value = await original(); if (++reads === 1) srv.external.bumpOnboarding(); return value; };
  const h = harness(srv);
  await h.pending;
  const patches = srv.calls.filter(c => c[0] === 'PATCH /v1/me/onboarding');
  assert.deepEqual(patches.map(c => c[1].expectedRevision), [1, 2]);
  assert.deepEqual(h.statuses(), ALL_DONE);
});

test('a second stale result fails the stage, and Try again starts it fresh', async () => {
  const srv = server();
  const stale = () => ({ error: new ApiError(409, 'stale_revision', 'Synthetic stale.') });
  srv.faults.complete = [stale(), stale()];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'failed');
  assert.equal(h.last().stage, 'complete');
  assert.equal(h.last().error.code, 'stale_revision');
  const completes = srv.calls.filter(c => c[0] === 'POST /v1/me/onboarding/complete');
  assert.deepEqual(completes.map(c => c[2]), ['key-1', 'key-2']);
  const before = srv.calls.length;
  await tick();
  assert.equal(srv.calls.length, before, 'nothing is sent while the failure waits');
  h.last().retry();
  await h.pending;
  assert.deepEqual(srv.calls.slice(before, before + 2), [['GET /v1/me'], ['POST /v1/me/onboarding/complete', 2, 'key-3']]);
  assert.ok(h.statuses().includes('complete:failed'));
  assert.deepEqual(h.statuses().slice(-6), ['complete:running', 'complete:done', 'plan:running', 'plan:done', 'schedule:running', 'schedule:done']);
});

test('an unknown completion retries with the same key and payload only when asked', async () => {
  const srv = server();
  srv.faults.complete = [{ error: unknownError(), applied: true }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'unknown');
  assert.equal(h.last().stage, 'complete');
  const before = srv.calls.length;
  await tick();
  assert.equal(srv.calls.length, before);
  const retry = h.last().retry;
  retry();
  retry();
  await h.pending;
  const completes = srv.calls.filter(c => c[0] === 'POST /v1/me/onboarding/complete');
  assert.deepEqual(completes, [['POST /v1/me/onboarding/complete', 2, 'key-1'], ['POST /v1/me/onboarding/complete', 2, 'key-1']]);
  assert.equal(srv.calls.filter(c => c[0] === 'POST /v1/plans/first').length, 1, 'a double tap on retry sends once');
});

test('an unknown patch resends the same payload, then a stale answer reloads and repeats once', async () => {
  const srv = server();
  srv.faults.onboarding = [{ error: unknownError(), applied: true }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'unknown');
  h.last().retry();
  await h.pending;
  const patches = srv.calls.filter(c => c[0] === 'PATCH /v1/me/onboarding');
  assert.deepEqual(patches.map(c => c[1].expectedRevision), [1, 1, 2]);
  assert.deepEqual(patches[0][1], patches[1][1]);
  assert.equal(srv.calls.filter(c => c[0] === 'POST /v1/me/onboarding/complete').length, 1);
});

test('an unknown first plan resends the same key and confirmation, never a regenerated command', async () => {
  const srv = server();
  srv.faults.first = [{ error: unknownError(), applied: true }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'unknown');
  assert.equal(h.last().stage, 'plan');
  h.last().retry();
  const { plan } = await h.pending;
  const firsts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.equal(firsts.length, 2);
  assert.deepEqual(firsts[0], firsts[1]);
  assert.equal(plan.id, 'plan-first');
  assert.equal(srv.state.plans.length, 1);
});

test('a 401 stops the commit, sends nothing further and keeps the draft', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(401, 'unauthenticated', 'Synthetic expired session.') }];
  const h = harness(srv);
  const { error } = await h.settled;
  assert.ok(error instanceof CommitStopped);
  assert.equal(error.reason, 'unauthenticated');
  assert.equal(srv.calls.at(-1)[0], 'POST /v1/plans/first');
  assert.equal(h.drafts.cleared, 0);
  assert.deepEqual(h.statuses().slice(-1), ['plan:running']);
});

test('unavailable or blocked first-plan preparation keeps the completed account without scheduling or substituting', async () => {
  for (const [status, code, message] of [
    [501, 'first_plan_unavailable', 'Synthetic unavailable.'],
    [422, 'first_plan_blocked', 'No qualified plan was saved.'],
  ]) {
    const srv = server();
    srv.faults.first = [{ error: new ApiError(status, code, message) }];
    const h = harness(srv, { firstPlan: () => assert.fail('Unexpected generator') });
    const { plan, account } = await h.pending;
    assert.equal(plan, null);
    assert.equal(account.onboarding.status, 'completed');
    assert.deepEqual(account.profile.goals, draft().answers.goals);
    assert.deepEqual(srv.state.plans, []);
    assert.deepEqual(h.statuses().slice(-3), ['plan:running', 'plan:done', 'schedule:skipped']);
    assert.equal(srv.calls.some(c => c[0].includes('schedule')), false);
    assert.equal(srv.calls.at(-1)[0], 'POST /v1/plans/first');
    assert.equal(h.drafts.cleared, 1);
  }
});

test('a later preparation gap cannot resolve a lost first-plan receipt or rotate the key', async () => {
  const srv = server();
  srv.faults.first = [{ error: unknownError(), applied: true },
    { error: new ApiError(422, 'first_plan_infeasible', 'No qualified plan was saved.') }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'unknown');
  const first = h.last();
  first.retry();
  await until(h, () => h.last() !== first && h.last()?.status === 'unknown');
  assert.equal(h.drafts.cleared, 0);
  assert.equal(srv.calls.some(c => c[0].includes('schedule')), false);
  h.last().retry();
  const { plan } = await h.pending;
  assert.deepEqual(plan, srv.state.plans[0]);
  assert.equal(srv.state.plans.length, 1);
  const posts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.deepEqual(posts, [posts[0], posts[0], posts[0]]);
});

test('a session change between steps or before a retry sends nothing further', async () => {
  const between = server();
  const original = between.resources.completeOnboarding;
  let h1;
  between.resources.completeOnboarding = async (...args) => { const value = await original(...args); h1.session.current = false; return value; };
  h1 = harness(between);
  const { error: betweenError } = await h1.settled;
  assert.equal(betweenError.reason, 'session_changed');
  assert.equal(between.calls.at(-1)[0], 'POST /v1/me/onboarding/complete');
  assert.deepEqual(h1.statuses(), ['answers:running', 'answers:done', 'complete:running']);
  assert.equal(h1.drafts.cleared, 0);

  const retrying = server();
  retrying.faults.complete = [{ error: unknownError() }];
  const h2 = harness(retrying);
  await until(h2, () => h2.last()?.status === 'unknown');
  const before = retrying.calls.length, events = h2.events.length;
  h2.session.current = false;
  h2.last().retry();
  const { error: retryError } = await h2.settled;
  assert.equal(retryError.reason, 'session_changed');
  assert.equal(retrying.calls.length, before);
  assert.equal(h2.events.length, events);
});

test('the injected local generator runs once and its exact fields and key are resent after an unknown result', async () => {
  const srv = server();
  srv.faults.createPlan = [{ error: unknownError(), applied: true }];
  const generated = [];
  const firstPlan = (account, exercises) => {
    generated.push(exercises.map(e => e.id));
    return { name: `${account.profile.name}'s first plan`, minutes: account.preferences.sessionMinutes,
      items: [{ id: 'item-1', exerciseId: exercises[0].id, setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 }] };
  };
  const h = harness(srv, { firstPlanCommand: undefined, firstPlan });
  await until(h, () => h.last()?.status === 'unknown');
  h.last().retry();
  const { plan } = await h.pending;
  assert.deepEqual(generated, [['goblet-squat']]);
  const creates = srv.calls.filter(c => c[0] === 'POST /v1/plans');
  assert.equal(creates.length, 2);
  assert.deepEqual(creates[0], creates[1]);
  assert.equal(creates[0][2].name, "Rowan Test's first plan");
  assert.equal(plan.id, 'plan-1');
  assert.equal(srv.state.plans.length, 1);
  assert.deepEqual(h.statuses().slice(-2), ['schedule:running', 'schedule:done']);
});

test('no plan source skips the plan, and the template is skipped without a port or weekdays', async () => {
  const none = server();
  const h1 = harness(none, { firstPlanCommand: undefined });
  const result = await h1.pending;
  assert.equal(result.plan, null);
  assert.equal(result.account.profile.name, 'Rowan Test');
  assert.deepEqual(h1.statuses().slice(-2), ['plan:skipped', 'schedule:skipped']);

  const noPort = server();
  const h2 = harness(noPort, { schedule: undefined });
  await h2.pending;
  assert.deepEqual(h2.statuses().slice(-1), ['schedule:skipped']);
  assert.equal(noPort.calls.some(c => c[0].includes('schedule')), false);

  const noDays = server();
  const h3 = harness(noDays, { draft: draft({ weekdays: undefined }) });
  await h3.pending;
  assert.deepEqual(h3.statuses().slice(-1), ['schedule:skipped']);
  assert.equal(noDays.calls.some(c => c[0].includes('schedule')), false);
});

test('a stale template reads the schedule again and repeats once', async () => {
  const srv = server();
  srv.faults.scheduleWrite = [{ error: new ApiError(409, 'stale_revision', 'Synthetic stale.'), applied: true }];
  const h = harness(srv);
  await h.pending;
  const writes = srv.calls.filter(c => c[0] === 'PUT /v1/schedule/template');
  assert.deepEqual(writes.map(c => c[1]), [0, 1]);
  assert.deepEqual(h.statuses(), ALL_DONE);
});

test('an account that finished earlier and has a plan is left untouched', async () => {
  const srv = server({ completed: true, plans: [{ id: 'plan-existing', archived: false }] });
  const h = harness(srv);
  const { error } = await h.settled;
  assert.equal(error.reason, 'already_set_up');
  assert.equal(error.account.accountId, 'acct-1');
  assert.deepEqual(srv.calls, [['GET /v1/me'], ['GET /v1/plans']]);
  assert.equal(h.drafts.cleared, 0);
});

test('an interrupted commit that already completed onboarding goes on to the first plan', async () => {
  const srv = server({ completed: true, plans: [{ id: 'plan-old', archived: true }] });
  const h = harness(srv);
  const { plan } = await h.pending;
  assert.equal(plan.id, 'plan-first');
  assert.equal(srv.calls.some(c => c[0] === 'PATCH /v1/me/onboarding' || c[0] === 'POST /v1/me/onboarding/complete'), false);
  assert.deepEqual(h.statuses().slice(0, 4), ['answers:running', 'answers:skipped', 'complete:running', 'complete:skipped']);
});

test('a definite failure reports its error and Try again uses a fresh read and a new key', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(500, 'internal_error', 'Synthetic failure.') }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'failed');
  assert.equal(h.last().stage, 'plan');
  assert.equal(h.last().error.code, 'internal_error');
  h.last().retry();
  await h.pending;
  const firsts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.deepEqual(firsts.map(c => c[2]), ['key-2', 'key-3']);
  assert.deepEqual(srv.calls.slice(-4, -2).map(c => c[0]), ['GET /v1/me', 'POST /v1/plans/first']);
});
