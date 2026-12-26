const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const { newerReply } = require('../../integration/tests/fixtures/newer-server.cjs');
const cache = new Map();
function load(name) {
  if (cache.has(name)) return cache.get(name);
  const module = { exports: {} };
  const filename = path.join(__dirname, '../' + name + '.ts');
  const code = transpileCached(ts, filename, fs.readFileSync(filename, 'utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  new Function('require', 'module', 'exports', code)(specifier => {
    if (specifier === './client') return { ...load('transport'), formApi: null };
    assert.ok(specifier.startsWith('./')); return load(specifier.slice(2));
  }, module, module.exports);
  cache.set(name, module.exports); return module.exports;
}
const { FormTransport, ApiError } = load('transport');
const { FormResources } = load('resources');
const { captureSourceSetDraft } = load('sourceTrainingResources');
const clone = value => JSON.parse(JSON.stringify(value));
const date = '2026-10-11T12:00:00.000Z';
const item = { id: 'item_1', native: { exercise_id: 'native_1', movement_pattern: ' hinge ', role: 'source-role',
  sets: 2, rest_seconds: 45, rep_range: [6, 10], target_rir: 2, notes: [' first ', '', 'second'] },
  registeredDomain: { exerciseId: 'domain_1', variantId: 'variant:1',
    identity: { repository: 'synthetic/catalog', revision: 'source-v1', path: 'catalog.json', sha256: 'a'.repeat(64), nativeId: 'native_1' },
    registration: { id: 'registration', revision: 'v1', digest: 'b'.repeat(64), bytes: 512 }, recordDigest: 'c'.repeat(64) },
  load: { kind: 'unspecified', basis: 'unknown' } };
const plan = () => ({ schema: 'form.source-prescription-plan/v1', id: 'plan_1', revision: 2, name: 'Source plan', archived: false,
  createdAt: date, updatedAt: date, origin: { kind: 'form-adaptation', id: 'recipe', revision: 'v1' },
  duration: { kind: 'estimated-range', minMinutes: 15, maxMinutes: 25 }, items: [clone(item)] });
const draft = (reps, status = 'confirmed') => ({ schema: 'form.source-performed-set/v1', occurrenceId: 'occ_1', setNumber: 1, status,
  performance: { schema: 'form.source-performance/v1', kind: reps === undefined ? 'controlled-practice' : 'repetitions',
    ...(reps === undefined ? {} : { reps }), load: { kind: 'unspecified', basis: 'unknown' } } });
const saved = (input = draft(), overrides = {}) => ({ ...clone(input), id: 'set_1', revision: 1, createdAt: date, updatedAt: date, ...overrides });
const session = (overrides = {}) => ({ id: 'session_1', revision: 4, planId: 'plan_1', planRevision: 2, status: 'active',
  planSnapshot: plan(), startedAt: date, completedAt: null, occurrences: [{ id: 'occ_1', itemId: item.id,
    exerciseId: 'domain_1', position: 0, target: clone(item) }], sets: [], ...overrides });
const stats = () => ({ confirmedSets: 1, repetitions: null, volumeKg: null, maxWeightKg: null,
  coverage: { repetitionSets: 0, loadSets: 0, practiceSets: 1 }, completedSessions: 0,
  byExercise: [{ exerciseId: 'domain_1', confirmedSets: 1, repetitions: null, volumeKg: null, maxWeightKg: null,
    coverage: { repetitionSets: 0, loadSets: 0, practiceSets: 1 } }],
  units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
async function fixture(respond = () => ({})) {
  const calls = []; let mounted = true, captures = 0;
  let stored = JSON.stringify({ version: 1, baseURL: 'https://form.invalid', token: 'synthetic-token' });
  const api = new FormTransport('https://form.invalid', { load: async () => stored, save: async value => { stored = value; }, clear: async () => { stored = null; } },
    async (url, options) => {
      if (url.endsWith('/v1/me')) return new Response('{}', { status: 200 });
      const call = { url, method: options.method, headers: options.headers, body: options.body };
      calls.push(call);
      const result = await respond(call);
      return new Response(JSON.stringify(result), { status: 200 });
    });
  await api.restore();
  const capture = api.captureAuthContext.bind(api);
  api.captureAuthContext = () => { captures++; return capture(); };
  const resources = new FormResources(api).boundTo(() => mounted);
  const source = await resources.sourceTraining();
  return { source, resources, calls, captures: () => captures, dispose: () => { mounted = false; },
    expireAuth: async () => { stored = null; await api.restore(); } };
}
const invalidWrite = error => error instanceof ApiError && error.code === 'training_response_invalid' && error.effectUnknown;

test('additive facade preserves full source plans, start, session, history and nullable stats using one bound auth capture', async () => {
  const f = await fixture(call => call.url.endsWith('/plans') ? { items: [plan()] }
    : call.url.includes('/history') ? { items: [session()], nextBefore: null }
    : call.url.endsWith('/stats') ? stats() : session());
  assert.deepEqual(await f.source.plans(), { items: [plan()] });
  const started = await f.source.startWorkout(plan(), 'original-key');
  assert.deepEqual(started, session()); assert.equal(Object.hasOwn(started.planSnapshot, 'minutes'), false);
  assert.deepEqual(await f.source.workout('session_1'), session());
  assert.deepEqual(await f.source.history(), { items: [session()], nextBefore: null });
  assert.deepEqual(await f.source.stats(), stats()); assert.equal(f.captures(), 1);
  assert.deepEqual(JSON.parse(f.calls[1].body), { planId: 'plan_1', expectedPlanRevision: 2 });
  assert.equal(f.calls[1].headers['Idempotency-Key'], 'original-key');
});

test('workout reads opt in to corrected times and duration without loosening write receipts', async () => {
  const timed = saved(draft(8), { performedAt: date, createdAt: '2026-10-11T12:01:00.000Z' });
  const done = session({ sets: [timed], status: 'completed', completedAt: '2026-10-12T12:05:00.000Z', durationMinutes: 2 });
  const answer = { items: [done], nextBefore: 'older' };
  const f = await fixture(call => call.url.includes('/history') ? answer : call.url.includes('/active') ? { session: session({ sets: [timed] }) }
    : call.url.endsWith('/sets') ? { set: timed, sessionRevision: 5 } : done);
  assert.deepEqual(await f.source.history(), answer);
  assert.deepEqual(await f.source.history('older'), answer);
  assert.deepEqual(await f.source.workout(done.id), done);
  assert.deepEqual(await f.source.activeWorkout(), session({ sets: [timed] }));
  assert.deepEqual(f.calls.map(call => new URL(call.url).search),
    ['?setTiming=1&duration=1', '?setTiming=1&duration=1&before=older', '?setTiming=1&duration=1', '?setTiming=1']);
  await assert.rejects(f.source.addSet(session(), draft(8), 'key-1'), invalidWrite);
  done.sets = [];
  await assert.rejects(f.source.completeWorkout({ id: done.id, revision: 3 }, 'finish-key'), invalidWrite);
  done.durationMinutes = '2';
  await assert.rejects(f.source.workout(done.id), error => error.code === 'training_response_invalid' && !error.effectUnknown);
  done.durationMinutes = null;
  assert.deepEqual(await f.source.workout(done.id), done);
  done.sets = [timed];
  timed.performedAt = 'Sunday';
  await assert.rejects(f.source.history(), error => error.code === 'training_response_invalid' && !error.effectUnknown);
});

test('actual source add sends practice without numeric fillers and draft zero as an explicit repetition', async () => {
  for (const value of [draft(), draft(0, 'draft'), draft(8)]) {
    const f = await fixture(() => ({ set: saved(value), sessionRevision: 5 }));
    assert.deepEqual(await f.source.addSet(session(), value, 'key-1'), { set: saved(value), sessionRevision: 5 });
    const body = JSON.parse(f.calls[0].body);
    assert.deepEqual(body, { ...value, expectedRevision: 4 });
    assert.equal(Object.hasOwn(body, 'reps'), false); assert.equal(Object.hasOwn(body, 'weightKg'), false);
    assert.equal(Object.hasOwn(body.performance, 'target_rir'), false);
  }
});

test('the next set names itself by its key and leaves the number and revision to the server', async () => {
  const answer = (overrides = {}) => ({ set: saved(draft(8), { id: 'key-1', setNumber: 4, ...overrides }), sessionRevision: 9 });
  let f = await fixture(() => answer());
  assert.deepEqual(await f.source.addSet(session(), draft(8), 'key-1', true), answer());
  const { setNumber, ...values } = draft(8); assert.deepEqual(JSON.parse(f.calls[0].body), { ...values, next: true, id: 'key-1' });
  f = await fixture(() => answer({ id: 'another-set' }));
  await assert.rejects(f.source.addSet(session(), draft(8), 'key-1', true), invalidWrite);
});

test('captured nested source intent retains exact wire body and key after a lost acknowledgement', async () => {
  let sends = 0; const f = await fixture(() => { if (++sends === 1) throw new Error('lost response'); return { set: saved(draft(8)), sessionRevision: 5 }; });
  const original = draft(8), captured = captureSourceSetDraft(original);
  await assert.rejects(f.source.addSet(session(), captured, 'retained-key'), error => error.effectUnknown);
  original.performance.reps = 99; original.performance.load.basis = 'changed'; original.status = 'draft';
  const result = await f.source.addSet(session(), captured, 'retained-key');
  assert.equal(result.set.performance.reps, 8); assert.equal(f.calls[0].body, f.calls[1].body);
  assert.equal(f.calls[0].headers['Idempotency-Key'], f.calls[1].headers['Idempotency-Key']);
  assert.ok(Object.isFrozen(captured.performance) && Object.isFrozen(captured.performance.load));
});

test('malformed or mismatched write receipts stay unknown instead of acknowledging absent legacy numbers', async () => {
  for (const alter of [r => { delete r.set.performance; }, r => { r.set.performance = draft(8).performance; },
    r => { r.set.occurrenceId = 'foreign'; }, r => { r.set.setNumber = 2; }, r => { r.set.status = 'draft'; },
    r => { r.set.revision = 0; }, r => { r.sessionRevision = 4; }, r => { r.set.weightKg = 0; }]) {
    const f = await fixture(() => { const r = { set: saved(), sessionRevision: 5 }; alter(r); return r; });
    await assert.rejects(f.source.addSet(session(), draft(), 'same-key'), invalidWrite);
    assert.equal(f.calls.length, 1);
  }
});

test('source edit and void preserve exact set identity, performance and original expected revision', async () => {
  const before = saved(draft(8), { performedAt: date });
  const f = await fixture(call => ({ set: saved(call.url.endsWith('/void') ? draft(8) : draft(9),
    { revision: 2, status: call.url.endsWith('/void') ? 'voided' : 'confirmed' }), sessionRevision: 6 }));
  const { occurrenceId, setNumber, ...changes } = draft(9);
  await f.source.editSet('session_1', before, changes, 'edit-key');
  await f.source.voidSet('session_1', before, 'void-key');
  assert.deepEqual(JSON.parse(f.calls[0].body), { ...changes, expectedRevision: 1 });
  assert.deepEqual(JSON.parse(f.calls[1].body), { expectedRevision: 1 });
  const wrong = await fixture(() => ({ set: saved(draft(9), { id: 'other', revision: 2 }), sessionRevision: 6 }));
  await assert.rejects(wrong.source.editSet('session_1', before, changes, 'key'), invalidWrite);
});

test('source command getters, unknown fields, mixed branches and invalid bounds reject before dispatch', async () => {
  let getters = 0; const f = await fixture();
  for (const alter of [x => Object.defineProperty(x.performance, 'reps', { get() { getters++; return 8; }, enumerable: true }),
    x => { x.weightKg = 0; }, x => { x.performance.kind = 'controlled-practice'; }, x => { x.setNumber = 101; },
    x => { x.performance.reps = 0; }, x => { x.performance.load.basis = 'total'; }]) {
    const value = draft(8); alter(value);
    await assert.rejects(f.source.addSet(session(), value, 'key'), error => error.code === 'invalid_source_training_command' && !error.effectUnknown);
  }
  for (const options of [{ version: 2, get allowCompleted() { getters++; return true; } },
    { version: 2, allowCompleted: true, occurrenceId: 'other' }, { version: 2, performedAt: date }]) {
    await assert.rejects(f.source.addSet(session(), draft(8), 'key', true, options),
      error => error.code === 'invalid_source_training_command' && !error.effectUnknown);
  }
  assert.equal(getters, 0); assert.equal(f.calls.length, 0);
});

test('late write success after bound lifetime or actual auth replacement never publishes or borrows a new session', async () => {
  for (const reason of ['dispose', 'expireAuth']) {
    const pending = deferred(), f = await fixture(() => pending.promise);
    const flight = f.source.addSet(session(), draft(), 'original-key');
    await f[reason](); pending.resolve({ set: saved(), sessionRevision: 5 });
    await assert.rejects(flight, error => error.code === 'session_changed' && (error.effectUnknown || error.originalEffectUnknown));
    await assert.rejects(f.source.addSet(session(), draft(), 'original-key'), error => error.code === 'session_changed');
    assert.equal(f.calls.length, 1); assert.equal(f.captures(), 1);
  }
});

test('lazy facade acquisition checks the original lifetime before and after module loading without recapture', async () => {
  const f = await fixture();
  const acquiring = f.resources.sourceTraining(); f.dispose();
  await assert.rejects(acquiring, error => error.code === 'session_changed');
  await assert.rejects(f.resources.sourceTraining(), error => error.code === 'session_changed');
  await assert.rejects(new FormResources().sourceTraining(), error => error.code === 'session_changed');
  assert.equal(f.captures(), 1); assert.equal(f.calls.length, 0);
});

test('read corruption is unavailable readback and completion verifies original identity, status and advancement', async () => {
  const f = await fixture(() => session({ id: 'other' }));
  await assert.rejects(f.source.workout('session_1'), error => error.code === 'training_response_invalid' && !error.effectUnknown);
  for (const value of [session(), session({ status: 'completed', completedAt: date }),
    session({ id: 'other', revision: 5, status: 'completed', completedAt: date })]) {
    const wrong = await fixture(() => value);
    await assert.rejects(wrong.source.completeWorkout(session(), 'key'), invalidWrite);
  }
  const done = session({ revision: 5, status: 'completed', completedAt: date });
  const good = await fixture(() => done);
  assert.deepEqual(await good.source.completeWorkout(session(), 'key'), done);
});

test('a newer server’s extra fields are left out of what is read, while the replies that confirm training writes stay exact', async () => {
  const f = await fixture(call => newerReply(call.url.endsWith('/plans') ? { items: [plan()] } : new URL(call.url).pathname.endsWith('/active') ? { session: session() }
    : call.url.includes('/history') ? { items: [session()], nextBefore: null } : call.url.endsWith('/stats') ? stats() : session()));
  const { items: [read] } = await f.source.plans(); assert.deepEqual(read, plan());
  assert.deepEqual(await f.source.workout('session_1'), session()); assert.deepEqual(await f.source.stats(), stats());
  assert.deepEqual(await f.source.activeWorkout(), session());
  assert.deepEqual(await f.source.history(), { items: [session()], nextBefore: null });
  await assert.rejects(f.source.startWorkout(read, 'start-key'), invalidWrite); await assert.rejects(f.source.completeWorkout(session(), 'finish-key'), invalidWrite);
  const start = await fixture(() => newerReply({ started: true, session: session() }));
  await assert.rejects(start.source.startIfNoneActive(plan(), 'start-key'), invalidWrite);
  const set = await fixture(() => newerReply({ set: saved(), sessionRevision: 5 }));
  await assert.rejects(set.source.addSet(session(), draft(), 'set-key'), invalidWrite);
});

const legacyItem = (id, exerciseId) => ({ id, exerciseId, setTarget: 2, repMin: 8, repMax: 10, targetKg: 10 });
const legacyPlan = () => ({ id: 'plan_2', revision: 3, archived: false, createdAt: date, updatedAt: date, name: 'Legacy plan', minutes: 35,
  items: [legacyItem('item_a', 'goblet-squat'), legacyItem('item_b', 'floor-press'), legacyItem('item_c', 'supported-row')] });
const legacySession = items => ({ id: 'session_2', revision: 1, planId: 'plan_2', planRevision: 3, status: 'active',
  planSnapshot: { ...legacyPlan(), items }, startedAt: date, completedAt: null, sets: [],
  occurrences: items.map((target, position) => ({ id: 'occ_' + target.id, itemId: target.id, exerciseId: target.exerciseId, position, target })) });

test('a short start sends exactly the chosen itemIds and accepts only a receipt with that ordered subset', async () => {
  const chosen = [legacyPlan().items[2], legacyPlan().items[0]];
  const f = await fixture(() => legacySession(chosen));
  const started = await f.source.startWorkout(legacyPlan(), 'short-key', ['item_c', 'item_a']);
  assert.deepEqual(started.planSnapshot.items.map(item => item.id), ['item_c', 'item_a']);
  assert.deepEqual(JSON.parse(f.calls[0].body), { planId: 'plan_2', expectedPlanRevision: 3, itemIds: ['item_c', 'item_a'] });
  assert.equal(f.calls[0].headers['Idempotency-Key'], 'short-key');
  const whole = await fixture(() => legacySession(legacyPlan().items));
  await assert.rejects(whole.source.startWorkout(legacyPlan(), 'short-key', ['item_c', 'item_a']), invalidWrite);
  const swapped = await fixture(() => legacySession([legacyPlan().items[0], legacyPlan().items[2]]));
  await assert.rejects(swapped.source.startWorkout(legacyPlan(), 'short-key', ['item_c', 'item_a']), invalidWrite);
  const omitted = await fixture(() => legacySession(legacyPlan().items));
  await omitted.source.startWorkout(legacyPlan(), 'whole-key');
  assert.deepEqual(JSON.parse(omitted.calls[0].body), { planId: 'plan_2', expectedPlanRevision: 3 });
});

test('empty, duplicate, unknown or source-plan itemIds reject before dispatch', async () => {
  const f = await fixture();
  for (const [value, ids] of [[legacyPlan(), []], [legacyPlan(), ['item_a', 'item_a']], [legacyPlan(), ['item_z']], [legacyPlan(), ['bad id']],
    [legacyPlan(), 'item_a'], [plan(), [item.id]]])
    await assert.rejects(f.source.startWorkout(value, 'key', ids), error => error.code === 'invalid_source_training_command' && !error.effectUnknown);
  assert.equal(f.calls.length, 0);
});

for (const change of [
  { origin: { kind: 'coach' }, duration: { kind: ' ' } },
  { origin: { kind: 'coach' }, duration: { kind: 'estimated-range', minMinutes: 60, maxMinutes: 15 } },
  { schema: 'form.source-prescription-plan/v2', revision: -1 },
  { schema: 'form.source-prescription-plan/v0' }, { schema: 'form.other/v2' },
  { schema: 'form.source-prescription-plan/v02' }, { origin: { kind: ' ' } }, { duration: { kind: 'two words' } },
  { schema: 'form.source-prescription-plan/v2', id: 'bad:id' }, { schema: 'form.source-prescription-plan/v2', archived: 'true' }]) {
  test(`damaged plan is not a newer plan: ${JSON.stringify(change)}`, async t => {
    t.mock.method(console, 'warn', () => {});
    const f = await fixture(() => ({ items: [legacyPlan(), { ...plan(), ...change }] }));
    await assert.rejects(f.source.plans(), { code: 'training_response_invalid' });
  });
}

for (const change of [{ items: [{ id: 'x', setTarget: 0 }] }, { items: [{ id: 'x', repMin: 20, repMax: 10 }] },
  { items: [{ id: 'x', targetKg: -1 }] }, { items: [{ id: 'x', load: null }] }, { items: [{ id: 'x', registeredDomain: false }] },
  { duration: { kind: 'later', minMinutes: -1 } }, { origin: { kind: 'coach', id: '' } },
  { items: [{ ...item, load: { kind: 'later', basis: ' ' } }] }]) {
  test(`partial newer plan fields are still checked: ${JSON.stringify(change).slice(0, 100)}`, async t => {
    t.mock.method(console, 'warn', () => {});
    const f = await fixture(() => ({ items: [legacyPlan(), { id: 'later', schema: 'form.source-prescription-plan/v2', ...change }] }));
    await assert.rejects(f.source.plans(), { code: 'training_response_invalid' });
  });
}

test('a v2 item can keep its native prescription without the other v1 item fields', async t => {
  t.mock.method(console, 'warn', () => {});
  const future = { id: 'later', schema: 'form.source-prescription-plan/v2', items: [{ id: 'i', native: item.native }] };
  const f = await fixture(() => ({ items: [legacyPlan(), future] }));
  assert.deepEqual(await f.source.plans(), { items: [legacyPlan()], newer: ['later'] });
  for (const fields of [{ exerciseId: 'bad:id' }, { exerciseId: 'squat', setTarget: 0 }, { native: { ...item.native, sets: 0 } },
    { native: item.native, registeredDomain: { ...item.registeredDomain, identity: { ...item.registeredDomain.identity, nativeId: 'wrong' } } }]) {
    future.items = [{ id: 'i', ...fields }];
    await assert.rejects(f.source.plans(), { code: 'training_response_invalid' });
  }
});

for (const change of [
  { origin: { kind: 'coach', accountId: 'ben' } },
  { duration: { kind: 'exact', minutes: 20, accountId: 'ben' } },
  { items: [{ ...item, load: { kind: 'later', details: [{ accountId: 'ben' }] } }] },
  { schema: 'form.source-prescription-plan/v2', blocks: [{ options: { accountId: 'ben' } }] },
]) {
  test(`a newer plan refuses a conflicting nested account in ${Object.keys(change).at(-1)}`, async t => {
    t.mock.method(console, 'warn', () => {});
    const f = await fixture(() => ({ items: [legacyPlan(), { ...plan(), ...change }] }));
    await assert.rejects(f.source.plans('ada'), { code: 'training_response_invalid' });
    await assert.rejects(f.source.plans(), { code: 'training_response_invalid' });
    assert.deepEqual(await f.source.plans('ben'), { items: [legacyPlan()], newer: ['plan_1'] });
  });
}

test('matching row accounts are projected before reading plans of either version', async t => {
  t.mock.method(console, 'warn', () => {});
  const coach = { ...plan(), origin: { kind: 'coach' }, accountId: 'ada' };
  const future = { id: 'later', schema: 'form.source-prescription-plan/v2', accountId: 'ada', items: [{ id: 'x', setTarget: 2 }] };
  const read = async (...items) => (await fixture(() => ({ accountId: 'ada', items }))).source.plans('ada');
  assert.deepEqual(await read(legacyPlan(), coach), { items: [legacyPlan()], newer: [coach.id] });
  assert.deepEqual(await read({ ...legacyPlan(), accountId: 'ada' }, coach, future), { items: [legacyPlan()], newer: [coach.id, future.id] });
  for (const value of [legacyPlan(), coach, future]) {
    await assert.rejects(read({ ...value, accountId: 'ben' }), { code: 'training_response_invalid' });
  }
});

test('one plan newer than the app leaves the other plans readable, and a reply that confirms a write stays strict', async t => {
  t.mock.method(console, 'warn', () => {});
  const changed = change => { const value = { ...plan(), id: 'plan_new' }; change(value); return value; };
  const read = async (...items) => (await fixture(() => ({ items }))).source.plans();
  const newer = [
    v => { v.schema = 'form.source-prescription-plan/v2'; delete v.duration; v.blocks = []; }, v => { v.origin = { kind: 'coach', coachId: 'c' }; },
    v => { v.duration = { kind: 'exact', minutes: 20 }; }, v => { v.items[0].load = { kind: 'known', value: 20, unit: 'kg' }; },
  ].map(changed);
  for (const value of newer) assert.deepEqual(await read(plan(), value, legacyPlan()), { items: [plan(), legacyPlan()], newer: ['plan_new'] }, JSON.stringify(value));
  assert.deepEqual(await read(newer[0]), { items: [], newer: ['plan_new'] });
  // An archived plan is not shown, whichever app made it.
  assert.deepEqual(await read(plan(), { ...newer[0], archived: true }), { items: [plan()] });
  for (const change of [{ id: undefined }, { id: 'plan_1' }, { accountId: 'other' }])
    await assert.rejects(read(plan(), { ...newer[0], ...change }), { code: 'training_response_invalid' }, JSON.stringify(change));
  for (const change of [v => { v.schema = 2; }, v => { v.revision = -1; }, v => { delete v.duration; }, v => { v.items[0].native.sets = 0; }])
    await assert.rejects(read(plan(), changed(change)), { code: 'training_response_invalid' }, String(change));
  for (const value of newer) {
    const f = await fixture(() => session({ planSnapshot: value, planId: value.id }));
    await assert.rejects(f.source.startWorkout(plan(), 'start-key'), invalidWrite);
  }
});

test('source set time and explicit completion permission travel outside the performance and receipt', async () => {
  const answer = { set: saved(draft(8), { id: 'key-1', setNumber: 4 }), sessionRevision: 9 };
  const f = await fixture(() => answer);
  const timing = { version: 2, performedAt: date, clientNow: '2026-10-12T04:15:00.000Z', allowCompleted: true };
  assert.deepEqual(await f.source.addSet(session(), draft(8), 'key-1', true, timing), answer);
  const { setNumber, ...values } = draft(8);
  assert.deepEqual(JSON.parse(f.calls[0].body), { ...values, next: true, id: 'key-1', ...timing });
});
