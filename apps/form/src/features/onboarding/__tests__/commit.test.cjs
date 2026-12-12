const { test: nodeTest } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

const transpileCache = new Map();
// Transpile the actual commit, first-plan decoder and transport error in memory against a synthetic server.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    let out = transpileCache.get(file);
    if (out === undefined) {
      out = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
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

test('first_plan_unavailable finishes the plan stage with no plan and skips the template', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(501, 'first_plan_unavailable', 'Synthetic unavailable.') }];
  const h = harness(srv);
  const { plan, account } = await h.pending;
  assert.equal(plan, null);
  assert.equal(account.onboarding.status, 'completed');
  assert.deepEqual(h.statuses().slice(-3), ['plan:running', 'plan:done', 'schedule:skipped']);
  assert.equal(srv.calls.some(c => c[0].includes('schedule')), false);
  assert.equal(h.drafts.cleared, 1);
});

test('blocked preparation keeps the completed account and never schedules or generates a substitute', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(422, 'first_plan_blocked', 'No qualified plan was saved.') }];
  const h = harness(srv, { firstPlan: () => assert.fail('Unexpected generator') });
  const { plan, account } = await h.pending;
  assert.equal(plan, null);
  assert.equal(account.onboarding.status, 'completed');
  assert.deepEqual(account.profile.goals, draft().answers.goals);
  assert.deepEqual(srv.state.plans, []);
  assert.deepEqual(h.statuses().slice(-3), ['plan:running', 'plan:done', 'schedule:skipped']);
  assert.equal(srv.calls.at(-1)[0], 'POST /v1/plans/first');
  assert.equal(h.drafts.cleared, 1);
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

test('a session change between steps sends nothing further', async () => {
  const srv = server();
  const original = srv.resources.completeOnboarding;
  let h;
  srv.resources.completeOnboarding = async (...args) => { const value = await original(...args); h.session.current = false; return value; };
  h = harness(srv);
  const { error } = await h.settled;
  assert.equal(error.reason, 'session_changed');
  assert.equal(srv.calls.at(-1)[0], 'POST /v1/me/onboarding/complete');
  assert.deepEqual(h.statuses(), ['answers:running', 'answers:done', 'complete:running']);
  assert.equal(h.drafts.cleared, 0);
});

test('a retry after the session changed sends nothing', async () => {
  const srv = server();
  srv.faults.complete = [{ error: unknownError() }];
  const h = harness(srv);
  await until(h, () => h.last()?.status === 'unknown');
  const before = srv.calls.length, events = h.events.length;
  h.session.current = false;
  h.last().retry();
  const { error } = await h.settled;
  assert.equal(error.reason, 'session_changed');
  assert.equal(srv.calls.length, before);
  assert.equal(h.events.length, events);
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

// ---- v3 handoff: stored plan command, markers, resume, plan-only retry -------------------------------------------
const { runFirstPlanOnly } = load('commit.ts');
const sourcePlan = (extra = {}) => ({ schema: 'form.source-prescription-plan/v1', id: 'plan-src', name: 'Source plan', revision: 0, archived: false,
  createdAt: INSTANT, updatedAt: INSTANT, duration: { minMinutes: 30, maxMinutes: 40 }, items: [{ registeredDomain: { exerciseId: 'goblet-squat' } }], ...extra });
const withoutReceiptDecode = srv => async (confirmation, key) => ({ plan: (await srv.firstPlanCommand(confirmation, key)).plan });

/** Records every handoff hook call, in order, with the server calls made so far. */
function hooks(srv, overrides = {}) {
  const log = [];
  const handoff = {
    beforeComplete: async () => { log.push(['beforeComplete', srv.calls.length]); },
    beforePlan: async command => { log.push(['beforePlan', srv.calls.length, command.key, { ...command.confirmation }]); },
    planVerified: async plan => { log.push(['planVerified', srv.calls.length, plan.id]); },
    ...overrides,
  };
  return { log, handoff };
}

test('a source plan from the stored command is carried through unchanged and scheduled by its id', async () => {
  const srv = server();
  let received = null;
  const stored = async (confirmation, key) => { received = { confirmation: { ...confirmation }, key }; return { plan: sourcePlan() }; };
  const h = harness(srv, { storedFirstPlanCommand: stored, firstPlanCommand: undefined });
  const result = await h.pending;
  assert.equal(result.plan.id, 'plan-src');
  assert.equal(result.planOutcome, 'created');
  assert.equal(result.schedule, 'done');
  assert.deepEqual(received, { confirmation: { profileRevision: 2, preferencesRevision: 2 }, key: 'key-2' });
  const template = srv.calls.find(c => c[0] === 'PUT /v1/schedule/template');
  assert.deepEqual(template[2], [2, 4, 6].map(weekday => ({ weekday, planId: 'plan-src' })));
});

test('the stored command is preferred over the legacy command and the local generator', async () => {
  const srv = server();
  let storedCalls = 0, generated = 0;
  const stored = async (confirmation, key) => { storedCalls += 1; return withoutReceiptDecode(srv)(confirmation, key); };
  const h = harness(srv, { storedFirstPlanCommand: stored, firstPlan: () => { generated += 1; return null; } });
  const result = await h.pending;
  assert.equal(storedCalls, 1);
  assert.equal(generated, 0);
  assert.equal(srv.calls.filter(c => c[0] === 'POST /v1/plans/first').length, 1, 'the legacy command is the stored one’s backing fake, called once');
  assert.equal(result.planOutcome, 'created');
});

test('the legacy command still decodes its receipt and reports a created plan', async () => {
  const srv = server();
  const result = await harness(srv).pending;
  assert.equal(result.planOutcome, 'created');
  assert.equal(result.plan.id, 'plan-first');
});

test('a 501 first_plan_unavailable finishes the plan stage with no plan, an Unavailable outcome and no schedule write', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(501, 'first_plan_unavailable', 'Synthetic: no generator.') }];
  const h = harness(srv);
  const result = await h.pending;
  assert.equal(result.plan, null);
  assert.equal(result.planOutcome, 'unavailable');
  assert.equal(result.schedule, 'skipped');
  assert.deepEqual(h.statuses().slice(-3), ['plan:running', 'plan:done', 'schedule:skipped']);
  assert.equal(srv.calls.some(c => c[0] === 'PUT /v1/schedule/template'), false);
  assert.equal(h.drafts.cleared, 1, 'the account is set up, so the device draft is cleared');
});

test('a generator that returns nothing is an unavailable plan; no generator at all is "none"', async () => {
  const srv = server();
  const gen = harness(srv, { firstPlanCommand: undefined, firstPlan: () => null });
  const generated = await gen.pending;
  assert.equal(generated.planOutcome, 'unavailable');
  assert.equal(generated.plan, null);
  assert.equal(srv.calls.some(c => c[0] === 'POST /v1/plans'), false);
  const none = await harness(server(), { firstPlanCommand: undefined }).pending;
  assert.equal(none.planOutcome, 'none');
  assert.equal(none.plan, null);
});

test('handoff hooks run in order: beforeComplete before the complete send, beforePlan before the plan send, planVerified after', async () => {
  const srv = server();
  const { log, handoff } = hooks(srv);
  const result = await harness(srv, { handoff }).pending;
  assert.deepEqual(log.map(entry => entry[0]), ['beforeComplete', 'beforePlan', 'planVerified']);
  const names = srv.calls.map(c => c[0]);
  const completeAt = names.indexOf('POST /v1/me/onboarding/complete'), planAt = names.indexOf('POST /v1/plans/first');
  assert.equal(log[0][1], completeAt, 'beforeComplete saw every call before the complete request');
  assert.equal(log[1][1], planAt, 'beforePlan saw every call before the plan request');
  assert.equal(log[1][2], 'key-2', 'it carries the exact key that is then sent');
  assert.deepEqual(log[1][3], { profileRevision: 2, preferencesRevision: 2 });
  assert.equal(srv.calls[planAt][2], 'key-2');
  assert.deepEqual(srv.calls[planAt][1], { profileRevision: 2, preferencesRevision: 2 });
  assert.equal(log[2][1], planAt + 1);
  assert.equal(log[2][2], result.plan.id);
});

test('beforeComplete is not awaited when the account had already finished', async () => {
  const srv = server({ completed: true, plans: [{ id: 'plan-old', archived: true }] });
  const { log, handoff } = hooks(srv);
  await harness(srv, { handoff }).pending;
  assert.deepEqual(log.map(entry => entry[0]), ['beforePlan', 'planVerified']);
});

test('an unknown plan result resends the same key and confirmation without capturing a second request', async () => {
  const srv = server();
  srv.faults.first = [{ error: unknownError(), applied: true }];
  const { log, handoff } = hooks(srv);
  const h = harness(srv, { handoff });
  await until(h, () => h.last()?.status === 'unknown');
  h.last().retry();
  await h.pending;
  const firsts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.equal(firsts.length, 2);
  assert.deepEqual(firsts[0], firsts[1]);
  assert.deepEqual(log.map(entry => entry[0]), ['beforeComplete', 'beforePlan', 'planVerified']);
  assert.equal(srv.state.plans.length, 1);
});

test('a stale plan result reads again, takes a new key and writes the marker again for it', async () => {
  const srv = server();
  srv.faults.first = [{ error: new ApiError(409, 'stale_revision', 'Synthetic stale.') }];
  const { log, handoff } = hooks(srv);
  await harness(srv, { handoff }).pending;
  const plansBefore = log.filter(entry => entry[0] === 'beforePlan');
  assert.deepEqual(plansBefore.map(entry => entry[2]), ['key-2', 'key-3']);
  const firsts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.deepEqual(firsts.map(c => c[2]), ['key-2', 'key-3']);
});

test('hooks that reject never block the commit', async () => {
  const srv = server();
  const boom = async () => { throw new Error('device storage is full'); };
  const { handoff } = hooks(srv, { beforeComplete: boom, beforePlan: boom, planVerified: boom });
  const h = harness(srv, { handoff });
  const result = await h.pending;
  assert.equal(result.planOutcome, 'created');
  assert.deepEqual(h.statuses(), ALL_DONE);
});

test('a resume with the marker’s command resends that exact key and confirmation first, with no re-read and no marker write', async () => {
  const srv = server({ completed: true });
  const { log, handoff } = hooks(srv);
  const resumePlan = { key: 'marker-key', confirmation: { profileRevision: 1, preferencesRevision: 1 } };
  const h = harness(srv, { mode: 'resume', resumePlan, handoff });
  const result = await h.pending;
  assert.equal(result.planOutcome, 'created');
  const names = srv.calls.map(c => c[0]);
  assert.equal(names.includes('GET /v1/plans'), false, 'a resume does not refuse or re-read plans before the replay');
  const first = srv.calls.find(c => c[0] === 'POST /v1/plans/first');
  assert.deepEqual(first, ['POST /v1/plans/first', { profileRevision: 1, preferencesRevision: 1 }, 'marker-key']);
  assert.deepEqual(log.map(entry => entry[0]), ['planVerified'], 'the marker already has this command');
});

test('a replay the server refuses with idempotency_mismatch falls back to a fresh read, plans check and new key', async () => {
  const srv = server({ completed: true });
  srv.faults.first = [{ error: new ApiError(409, 'idempotency_mismatch', 'Synthetic key reuse.') }];
  const { log, handoff } = hooks(srv);
  const resumePlan = { key: 'marker-key', confirmation: { profileRevision: 1, preferencesRevision: 1 } };
  const result = await harness(srv, { mode: 'resume', resumePlan, handoff }).pending;
  assert.equal(result.planOutcome, 'created');
  const firsts = srv.calls.filter(c => c[0] === 'POST /v1/plans/first');
  assert.deepEqual(firsts.map(c => c[2]), ['marker-key', 'key-2'], 'key-1 went to the skipped completion');
  assert.deepEqual(log.filter(entry => entry[0] === 'beforePlan').map(entry => entry[2]), ['key-2'], 'the new command is written to the marker before it is sent');
  assert.ok(srv.calls.some(c => c[0] === 'GET /v1/plans'));
});

test('an uncertain stale response cannot replace a saved plan key or confirm a later preparation gap', async () => {
  const srv = server({ completed: true });
  const resumePlan = { key: 'marker-key', confirmation: { profileRevision: 1, preferencesRevision: 1 } };
  srv.faults.first = [
    { error: new ApiError(409, 'first_plan_confirmation_stale', 'Synthetic uncertain response.', false, true), applied: true },
    { error: new ApiError(503, 'first_plan_preparation_unavailable', 'Synthetic hold.', true) },
  ];
  const unconfirmed = [];
  const { handoff } = hooks(srv, { planUnconfirmed: async command => { unconfirmed.push(command); } });
  const h = harness(srv, { mode: 'resume', resumePlan, handoff });
  await until(h, () => h.last()?.status === 'unknown');
  const first = h.last();
  first.retry();
  await until(h, () => h.last() !== first && h.last()?.status === 'unknown');
  assert.deepEqual(unconfirmed, [resumePlan]);
  assert.equal(srv.calls.some(call => call[0].includes('schedule')), false);
  h.last().retry();
  const result = await h.pending;
  assert.equal(result.schedule, 'done');
  assert.deepEqual(result.plan, srv.state.plans[0]);
  assert.deepEqual(srv.calls.filter(call => call[0] === 'POST /v1/plans/first'),
    Array(3).fill(['POST /v1/plans/first', resumePlan.confirmation, resumePlan.key]));
});

test('a missing server command cannot replace a pending handoff with a local plan or manual recovery', async () => {
  const srv = server({ completed: true });
  const resumePlan = { key: 'pending-key', confirmation: { profileRevision: 1, preferencesRevision: 1 }, unconfirmed: true };
  const h = harness(srv, { mode: 'resume', resumePlan, firstPlanCommand: undefined, firstPlan: () => assert.fail('Unexpected generator') });
  await until(h, () => h.last()?.status === 'unknown');
  assert.deepEqual(srv.calls, [['GET /v1/me']]);
  assert.equal(h.drafts.cleared, 0);
  h.session.current = false;
  h.last().retry();
  assert.equal((await h.settled).error.reason, 'session_changed');
});

test('a resume with no marker command adopts the one open plan instead of creating another', async () => {
  const plan = { id: 'plan-lost', name: 'Lost response plan', minutes: 35, revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT, items: [] };
  const srv = server({ completed: true, plans: [plan, { ...plan, id: 'plan-old', archived: true }] });
  const { log, handoff } = hooks(srv);
  const result = await harness(srv, { mode: 'resume', handoff }).pending;
  assert.equal(result.plan.id, 'plan-lost');
  assert.equal(result.planOutcome, 'created');
  assert.equal(srv.calls.some(c => c[0] === 'POST /v1/plans/first'), false);
  assert.deepEqual(log.map(entry => entry[0]), ['planVerified']);
  assert.equal(srv.state.plans.length, 2);
});

test('a resume that finds more than one open plan stops and writes nothing', async () => {
  const plan = id => ({ id, name: id, minutes: 35, revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT, items: [] });
  const srv = server({ completed: true, plans: [plan('a'), plan('b')] });
  const h = harness(srv, { mode: 'resume' });
  const { error } = await h.settled;
  assert.equal(error.reason, 'already_set_up');
  assert.equal(srv.calls.some(c => c[0] === 'POST /v1/plans/first'), false);
  assert.equal(h.drafts.cleared, 0);
});

test('a resume of an account that finished onboarding skips the "already set up" refusal in answers', async () => {
  const plan = { id: 'plan-lost', name: 'Lost', minutes: 35, revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT, items: [] };
  const srv = server({ completed: true, plans: [plan] });
  const h = harness(srv, { mode: 'resume' });
  await h.pending;
  assert.deepEqual(h.statuses().slice(0, 4), ['answers:running', 'answers:skipped', 'complete:running', 'complete:skipped']);
});

test('the plan-only retry reads fresh, sends a new key and writes the template; nothing earlier is sent', async () => {
  const srv = server({ completed: true });
  const events = [];
  const { log, handoff } = hooks(srv);
  const result = await runFirstPlanOnly({
    resources: srv.resources, isCurrent: () => true, newKey: () => 'retry-key', firstPlanCommand: srv.firstPlanCommand,
    schedule: srv.schedule, weekdays: [2, 4], handoff,
  }, event => events.push(`${event.stage}:${event.status}`));
  assert.deepEqual(events, ['plan:running', 'plan:done', 'schedule:running', 'schedule:done']);
  assert.deepEqual(srv.calls.map(c => c[0]), ['GET /v1/me', 'POST /v1/plans/first', 'GET /v1/schedule', 'PUT /v1/schedule/template']);
  assert.equal(srv.calls[1][2], 'retry-key');
  assert.equal(result.planOutcome, 'created');
  assert.equal(result.schedule, 'done');
  assert.deepEqual(log.map(entry => entry[0]), ['beforePlan', 'planVerified']);
});

test('the plan-only retry that is unavailable again reports it and leaves the schedule alone', async () => {
  const srv = server({ completed: true });
  srv.faults.first = [{ error: new ApiError(501, 'first_plan_unavailable', 'Synthetic.') }];
  const result = await runFirstPlanOnly({
    resources: srv.resources, isCurrent: () => true, newKey: () => 'k', firstPlanCommand: srv.firstPlanCommand, schedule: srv.schedule, weekdays: [3],
  }, () => undefined);
  assert.equal(result.planOutcome, 'unavailable');
  assert.equal(result.schedule, 'skipped');
  assert.equal(srv.calls.some(c => c[0] === 'PUT /v1/schedule/template'), false);
});

test('the plan-only retry honours a changed session before any request after it', async () => {
  const srv = server({ completed: true });
  let current = true;
  const promise = runFirstPlanOnly({
    resources: srv.resources, isCurrent: () => current, newKey: () => 'k', firstPlanCommand: async (c, k) => { current = false; return srv.firstPlanCommand(c, k); },
    schedule: srv.schedule, weekdays: [3],
  }, () => undefined);
  await assert.rejects(promise, error => error.reason === 'session_changed');
  assert.equal(srv.calls.some(c => c[0] === 'GET /v1/schedule'), false);
});

test('the schedule-only resume writes the template for a known plan and nothing else', async () => {
  const srv = server({ completed: true });
  const events = [];
  const plan = { id: 'plan-marked', name: 'Marked', minutes: 35, revision: 0, archived: false, items: [] };
  const { runScheduleOnly } = load('commit.ts');
  const result = await runScheduleOnly({ resources: srv.resources, isCurrent: () => true, newKey: () => 'k', schedule: srv.schedule, plan, weekdays: [2, 4] },
    event => events.push(`${event.stage}:${event.status}`));
  assert.equal(result, 'done');
  assert.deepEqual(events, ['schedule:running', 'schedule:done']);
  assert.deepEqual(srv.calls.map(c => c[0]), ['GET /v1/schedule', 'PUT /v1/schedule/template']);
  assert.deepEqual(srv.calls[1][2], [{ weekday: 2, planId: 'plan-marked' }, { weekday: 4, planId: 'plan-marked' }]);
  const none = await runScheduleOnly({ resources: srv.resources, isCurrent: () => true, newKey: () => 'k', schedule: undefined, plan, weekdays: [2] }, () => undefined);
  assert.equal(none, 'skipped');
});
