const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const { newerReply } = require('../../integration/tests/fixtures/newer-server.cjs');
function load(file, imports = {}) {
  const module = { exports: {} };
  const filename = path.join(__dirname, '../' + file + '.ts');
  const code = transpileCached(ts, filename, fs.readFileSync(filename, 'utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(Object.hasOwn(imports, name), 'Unexpected runtime dependency: ' + name); return imports[name];
  }, module, module.exports);
  return module.exports;
}
const transport = load('transport'), { ApiError, FormTransport } = transport;
const replyFields = load('replyFields'), trainingCodec = load('trainingCodec', { './transport': transport, './replyFields': replyFields });
const decoder = load('firstPlan', { './transport': transport, './replyFields': replyFields, './trainingCodec': trainingCodec });
const { FormResources } = load('resources', { './client': { ApiError, formApi: null }, './firstPlan': decoder, './trainingCodec': trainingCodec });
const confirmation = () => ({ profileRevision: 4, preferencesRevision: 7 });
const requested = () => ({ ...confirmation(), workouts: 'rotation-v1' });
function receipt() {
  return { plan: { id: 'plan_saved', name: 'Saved plan', minutes: 30, revision: 0, archived: false,
    createdAt: '2026-10-11T12:00:00.000Z', updatedAt: '2026-10-11T12:00:00.000Z',
    items: [{ id: 'item_1', exerciseId: 'exercise_1', setTarget: 3, repMin: 6, repMax: 10, targetKg: 12.5 }] },
    provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context:v1', selectedCandidateId: 'candidate_1',
      ...confirmation(), sources: [{ id: 'qualified-source', revision: 'rev:123' }],
      candidates: [{ id: 'candidate_1', status: 'eligible', gapCodes: [] }, { id: 'candidate_2', status: 'unknown', gapCodes: ['source-unavailable'] }] } };
}
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
function fixture() {
  const next = deferred(), calls = []; let generation = 1, mounted = true;
  const api = { captureAuthContext() { const initial = generation; return { isCurrent: () => generation === initial }; },
    request(path, method, body, key) { calls.push({ path, method, body, key }); return next.promise; } };
  return { resources: new FormResources(api).boundTo(() => mounted), calls, next,
    switchAccount: () => generation++, unmount: () => { mounted = false; } };
}
const unknown = error => error instanceof ApiError && error.code === 'first_plan_response_invalid' && error.effectUnknown;

test('first-plan uses exact confirmation and caller key and returns the complete saved receipt without fallback', async () => {
  const f = fixture(), expected = receipt();
  const pending = f.resources.createFirstPlan(confirmation(), 'original-first-plan-key');
  assert.deepEqual(f.calls, [{ path: '/v1/plans/first', method: 'POST', body: requested(), key: 'original-first-plan-key' }]);
  assert.equal(Object.isFrozen(f.calls[0].body), true);
  f.next.resolve(expected); const result = await pending;
  assert.deepEqual(result, expected); assert.notEqual(result, expected); assert.notEqual(result.plan.items, expected.plan.items);
  assert.deepEqual(await f.resources.createFirstPlan(confirmation(), 'original-first-plan-key'), expected);
  assert.equal(f.calls.length, 2); assert.ok(f.calls.every(call => call.path === '/v1/plans/first' && call.key === 'original-first-plan-key'));
});
test('a server without weekly starters is asked once more for one plan, with the same key', async () => {
  const refused = () => new ApiError(422, 'invalid_request', 'Invalid request');
  const run = async answers => { const calls = [];
    const api = { captureAuthContext: () => ({ isCurrent: () => true }), async request(path, method, body, key) {
      calls.push({ body, key }); const answer = answers[calls.length - 1]; if (answer instanceof Error) throw answer; return answer; } };
    const result = await new FormResources(api).createFirstPlan(confirmation(), 'same-key').catch(error => error); return { calls, result }; };
  const old = await run([refused(), receipt()]);
  assert.deepEqual(old.result, receipt());
  assert.deepEqual(old.calls, [{ body: requested(), key: 'same-key' }, { body: confirmation(), key: 'same-key' }]);
  assert.equal((await run([refused(), refused()])).calls.length, 2);
  // Any other answer, or one that may have saved something, is never sent again in a different form.
  for (const error of [new ApiError(422, 'first_plan_blocked', 'No'), new ApiError(422, 'invalid_request', 'Lost', true), new ApiError(422, 'invalid_request', 'Lost', false, true),
    new ApiError(503, 'invalid_request', 'Down')])
    assert.equal((await run([error])).calls.length, 1);
});
test('invalid confirmation rejects before transport rather than creating a different plan', async () => {
  for (const input of [null, {}, { ...confirmation(), profileRevision: -1 }, { ...confirmation(), preferencesRevision: 1.5 },
    { ...confirmation(), profileRevision: Number.MAX_SAFE_INTEGER + 1 }, { ...confirmation(), accountId: 'foreign' }]) {
    const f = fixture(); await assert.rejects(f.resources.createFirstPlan(input, 'key'), error => error instanceof ApiError && error.code === 'invalid_request' && !error.effectUnknown);
    assert.equal(f.calls.length, 0);
  }
});
test('malformed success across complete plan and provenance becomes unknown with no follow-up request', async () => {
  const mutations = [
    value => { delete value.plan; }, value => { value.plan.id = '../other'; },
    value => { value.plan.name = ' '; }, value => { value.plan.minutes = 181; }, value => { value.plan.revision = 0.5; },
    value => { value.plan.archived = 'false'; }, value => { value.plan.createdAt = '2026-02-30T00:00:00Z'; },
    value => { value.plan.updatedAt = '2026-10-11T12:00:00+01:00'; }, value => { value.plan.items = []; },
    value => { value.plan.items.push({ ...value.plan.items[0] }); }, value => { value.plan.items[0].repMax = 2; },
    value => { value.plan.items[0].targetKg = Infinity; }, value => { value.plan.items[0].setTarget = 21; },
    value => { value.plan.items[0].exerciseId = ''; },
    value => { value.accountId = 'foreign'; },
    value => { value.provenance.schema = 'form.first-plan-provenance/v2'; }, value => { value.provenance.contextKey = 'raw prose'; },
    value => { value.provenance.selectedCandidateId = 'x'.repeat(81); }, value => { value.provenance.sources[0].revision = ''; },
    value => { value.provenance.sources = Array(257).fill(value.provenance.sources[0]); },
    value => { value.provenance.candidates[0].status = 'approved'; }, value => { value.provenance.candidates[0].gapCodes = ['raw prose']; },
    value => { value.provenance.candidates[0].gapCodes = Array(65).fill('gap'); },
    value => { delete value.provenance.candidates; },
    value => { value.provenance.candidates = Array.from({ length: 64 }, (_, i) => ({ id: 'c' + i, status: 'unknown', gapCodes: Array(64).fill('x'.repeat(128)) })); },
  ];
  for (const mutate of mutations) {
    const f = fixture(), value = receipt(); mutate(value);
    const pending = f.resources.createFirstPlan(confirmation(), 'same-original-key'); f.next.resolve(value);
    await assert.rejects(pending, unknown); assert.equal(f.calls.length, 1);
  }
});
test('response revisions must match frozen dispatched confirmation despite caller mutation', async () => {
  for (const mismatch of [null, 'profileRevision', 'preferencesRevision']) {
    const f = fixture(), original = confirmation(), value = receipt();
    const pending = f.resources.createFirstPlan(original, 'frozen-context'); original.profileRevision = 8; original.preferencesRevision = 9;
    if (mismatch) value.provenance[mismatch] = original[mismatch];
    f.next.resolve(value);
    if (mismatch === null) assert.deepEqual(await pending, receipt()); else await assert.rejects(pending, unknown);
    assert.deepEqual(f.calls[0].body, requested());
  }
});
test('original mounted scope and auth context fence both late success and old-account errors', async () => {
  for (const invalidation of ['switchAccount', 'unmount']) for (const outcome of ['success', 'error']) {
    const f = fixture(), pending = f.resources.createFirstPlan(confirmation(), 'original-scope'); f[invalidation]();
    if (outcome === 'success') f.next.resolve(receipt()); else f.next.reject(new ApiError(401, 'unauthenticated', 'Old account'));
    await assert.rejects(pending, error => error instanceof ApiError && error.code === 'session_changed' && error.originalEffectUnknown);
    await assert.rejects(f.resources.createFirstPlan(confirmation(), 'original-scope'), error => error.code === 'session_changed');
    assert.equal(f.calls.length, 1);
  }
});
test('known unavailable and unknown transport outcomes pass through without normalization or automatic replay', async () => {
  for (const original of [new ApiError(501, 'first_plan_unavailable', 'Unconfigured'), new ApiError(0, 'network_error', 'Unknown', true)]) {
    const f = fixture(), pending = f.resources.createFirstPlan(confirmation(), 'retained-key'); f.next.reject(original);
    await assert.rejects(pending, error => error === original); assert.equal(f.calls.length, 1);
  }
});
test('real transport auth replacement cannot disclose a delayed first-plan acknowledgement', async () => {
  const next = deferred(); let serial = 0;
  const api = new FormTransport('https://form.example.invalid', { async load() { return null; }, async save() {}, async clear() {} }, async (url) => {
    if (url.endsWith('/sign-in/email')) return new Response('{}', { headers: { 'set-auth-token': 'synthetic-' + (++serial) } });
    assert.ok(url.endsWith('/v1/plans/first')); return next.promise;
  });
  await api.signIn('one@synthetic.invalid', 'synthetic-password');
  const resources = new FormResources(api).boundTo(() => true);
  const pending = resources.createFirstPlan(confirmation(), 'original-key');
  await api.signIn('two@synthetic.invalid', 'synthetic-password');
  next.resolve(new Response(JSON.stringify(receipt())));
  await assert.rejects(pending, error => error instanceof ApiError && error.code === 'session_changed' && error.originalEffectUnknown);
});

function sourceReceipt() {
  const result = receipt();
  const item = (id, nativeId, repetitions) => ({ id,
    native: { exercise_id: nativeId, movement_pattern: 'synthetic movement', role: 'practice', sets: repetitions ? 3 : 1,
      rest_seconds: 45, ...(repetitions ? { rep_range: [6, 10], target_rir: 2, substituted_for: 'prior_native', notes: ['Retained source note', ''] } : {}) },
    registeredDomain: { exerciseId: 'domain_' + id, variantId: 'variant:' + id,
      identity: { repository: 'Synthetic/Source', revision: 'rev:source', path: 'retained/native.json', sha256: 'a'.repeat(64), nativeId },
      registration: { id: 'synthetic-registration', revision: 'r1', digest: 'b'.repeat(64), bytes: 123 }, recordDigest: 'c'.repeat(64) },
    load: { kind: 'unspecified', basis: 'unknown' } });
  const { minutes, ...metadata } = result.plan;
  result.plan = { ...metadata, schema: 'form.source-prescription-plan/v1', origin: { kind: 'form-adaptation', id: 'synthetic-plan', revision: 'r1' },
    duration: { kind: 'estimated-range', minMinutes: 20, maxMinutes: 35 },
    items: [item('source_rep', 'native_rep', true), item('source_practice', 'native_practice', false)] };
  return result;
}

test('setup reads a saved plan in either of the server\'s formats, keeping every field it knows', async () => {
  for (const make of [receipt, sourceReceipt]) {
    const value = make(), f = fixture(), pending = f.resources.createFirstPlan(confirmation(), 'original-key');
    f.next.resolve(value);
    const read = await pending;
    assert.deepEqual(read, make()); assert.notEqual(read.plan, value.plan); assert.notEqual(read.plan.items[0], value.plan.items[0]);
    // The same key gives back the same saved plan.
    assert.deepEqual(await f.resources.createFirstPlan(confirmation(), 'original-key'), make());
  }
});

test('stored first-plan command captures original confirmation and same endpoint without a create fallback', async () => {
  const f = fixture(), input = confirmation(), pending = f.resources.createFirstPlan(input, 'source-original');
  input.profileRevision = 90; input.preferencesRevision = 91; f.next.resolve(sourceReceipt());
  assert.deepEqual(await pending, sourceReceipt());
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0].path, '/v1/plans/first');
  assert.equal(f.calls[0].method, 'POST'); assert.equal(f.calls[0].key, 'source-original'); assert.deepEqual(f.calls[0].body, requested());
});

test('names a newer server adds are left out at every level instead of refusing the saved plan', async () => {
  for (const make of [receipt, sourceReceipt]) {
    const f = fixture(), pending = f.resources.createFirstPlan(confirmation(), 'newer-server');
    f.next.resolve(newerReply(make()));
    assert.deepEqual(await pending, make());
  }
});

test('a plan that mixes the two formats stays unknown', async () => {
  const cases = [[receipt, value => { value.plan.duration = sourceReceipt().plan.duration; }], [receipt, value => { value.plan.origin = sourceReceipt().plan.origin; }],
    [receipt, value => { value.plan.schema = 'form.source-prescription-plan/v1'; }], [receipt, value => { value.plan.items[0].load = { kind: 'unspecified', basis: 'unknown' }; }],
    [sourceReceipt, value => { value.plan.minutes = 30; }], [sourceReceipt, value => { value.plan.schema = 'form.source-prescription-plan/v2'; }],
    [sourceReceipt, value => { value.plan.items[0].targetKg = 20; }]];
  for (const [make, change] of cases) {
    const f = fixture(), value = make(); change(value);
    const pending = f.resources.createFirstPlan(confirmation(), 'mixed'); f.next.resolve(value);
    await assert.rejects(pending, unknown);
  }
});

test('malformed source plans are unknown, including native association, optional fields and provenance', async () => {
  const cases = [value => { value.plan.items[0].native.exercise_id = 'foreign'; },
    value => { value.plan.items[1].native.rep_range = undefined; }, value => { value.plan.items[0].native.rep_range = [10, 6]; },
    value => { value.plan.duration.maxMinutes = 19; }, value => { value.plan.items[0].load = { kind: 'external', kg: 0 }; },
    value => { value.plan.items[0].registeredDomain.registration.digest = 'invalid'; },
    value => { value.plan.items.push(value.plan.items[0]); }, value => { value.plan.items[0].native.notes = []; },
    value => { value.provenance.preferencesRevision++; }, value => { delete value.provenance.contextKey; },
    value => { value.provenance.candidates = Array.from({ length: 64 }, (_, i) => ({ id: 'c' + i, status: 'unknown', gapCodes: Array(64).fill('x'.repeat(128)) })); }];
  for (const change of cases) {
    const f = fixture(), value = sourceReceipt(); change(value);
    const pending = f.resources.createFirstPlan(confirmation(), 'same-key'); f.next.resolve(value);
    await assert.rejects(pending, unknown); assert.equal(f.calls.length, 1);
  }
});
