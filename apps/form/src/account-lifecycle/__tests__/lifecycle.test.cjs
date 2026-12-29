const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
function load(file, imports = {}) {
  const mod = { exports: {} };
  const filename = join(__dirname, '..', file);
  const code = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  });
  new Function('require', 'module', 'exports', code)(name => {
    if (!(name in imports)) throw new Error(`Unexpected import ${name}`);
    return imports[name];
  }, mod, mod.exports);
  return mod.exports;
}
const contract = load('contracts.ts');
const { createAccountLifecycleController } = load('controller.ts', { './contracts': contract });
const { createAccountExport } = load('wholeExport.ts', { './contracts': contract });
const { createLifecycleApi } = load('api.ts', { './contracts': contract });
const recovery = () => ({ accountId: 'account-a', baseURL: 'https://synthetic.invalid',
  requestId: '11111111-1111-4111-8111-111111111111', commandKey: 'command-one', statusSecret: 's'.repeat(43) });
const categories = ['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community'];
const receipt = (disabled = false) => ({ requestId: recovery().requestId, phase: disabled ? 'disabled_pending_purge' : 'awaiting_reauthentication',
  initiated: true, disabled, localPurged: false, complete: false, requestedAt: '2026-10-11T12:00:00Z', backupExpiryAt: null,
  billingCancellation: 'not_performed', reauthentication: 'password_only_qualified_source',
  steps: categories.map(category => ({ category, status: 'pending', retain_until_ms: null })) });
const settings = () => ({ accountId: 'account-a', capabilities: { accountDeletion: { supported: true } }, stagedAccountLifecycle: { status: 'configured_unverified', initiation: true,
  passwordActionReauthentication: true, phoneActionReauthentication: false, oauthActionReauthentication: false,
  wholeAccountDeletionComplete: true, exportMaxBytes: contract.EXPORT_MAX_BYTES, billingCancellation: 'not_performed' } });
const exported = () => ({ records: [{ category: 'identity', value: { accountId: 'account-a' } }], manifest: {
  schemaVersion: 'form.account-export.v1', snapshotAtMs: 123, complete: false, scope: { accountId: 'account-a', epoch: 0 },
  categories: [{ category: 'identity', status: 'complete', count: 1 }], omissions: [], residuals: [] } });
function fixture(overrides = {}) {
  const calls = []; let saved = null, active = true;
  const api = { baseURL: recovery().baseURL, settings: async () => settings(),
    grant: async purpose => { calls.push('grant'); return { grant: 'g'.repeat(43), purpose, method: 'password', expiresAt: '2099-01-01T00:00:00Z' }; },
    export: async () => { calls.push('export'); return exported(); },
    initiate: async () => { calls.push('initiate'); return receipt(); },
    confirm: async () => { calls.push('confirm'); return receipt(true); }, status: async () => { calls.push('status'); return receipt(); }, ...overrides.api };
  const context = { accountId: 'account-a', sessionKey: 'session-a', isCurrent: () => active, api,
    actionsQualified: true, onAccessDisabled: async () => {},
    receipts: { load: async () => saved, save: async r => { calls.push('save'); saved = r; } },
    createReceipt: async () => recovery(),
    ...overrides.context };
  return { c: createAccountLifecycleController(context), calls, expire: () => { active = false; }, saved: () => saved };
}
function exporter(overrides = {}) {
  const calls = []; let active = true;
  const run = createAccountExport({ accountId: 'account-a', isCurrent: () => active, api: {
    grant: async purpose => { calls.push('grant'); return { grant: 'g'.repeat(43), purpose, method: 'password', expiresAt: '2099-01-01T00:00:00Z' }; },
    export: async () => { calls.push('export'); return exported(); }, ...overrides.api },
  deliver: overrides.deliver ?? (async () => { calls.push('deliver'); return 'delivered'; }) }).run;
  return { run: (stillHere = () => true) => run('secret', stillHere), calls, expire: () => { active = false; } };
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('staged-off settings and absent custody cannot start actions', async () => {
  for (const value of [{ accountId: 'account-a' }, { ...settings(), stagedAccountLifecycle: { initiation: true } }]) {
    const { c, calls } = fixture({ api: { settings: async () => value } });
    await c.initialize(); await c.requestDeletion();
    assert.equal(c.snapshot().phase, 'unavailable'); assert.deepEqual(calls, []);
  }
  const { c, calls } = fixture({ context: { receipts: undefined } });
  await c.initialize(); await c.requestDeletion(); assert.deepEqual(calls, []);
});
test('receipt persisted before initiate; explicit confirmation and password gate disable only', async () => {
  const { c, calls, saved } = fixture(); await c.initialize(); await c.requestDeletion();
  assert.deepEqual(calls, ['save', 'initiate']); assert.deepEqual(saved(), recovery());
  await c.confirmDeletion('secret', 'yes'); assert.equal(calls.length, 2);
  await c.confirmDeletion('secret', 'DELETE'); assert.deepEqual(calls, ['save', 'initiate', 'grant', 'confirm']);
  assert.equal(c.snapshot().phase, 'disabled'); assert.equal(c.snapshot().receipt.complete, false);
  await c.requestDeletion(); assert.equal(calls.length, 4);
});
test('storage failures and mismatched readback never submit deletion', async () => {
  for (const receipts of [{ load: async () => null, save: async () => { throw Error('disk'); } },
    { load: async () => null, save: async () => {} }]) {
    const { c, calls } = fixture({ context: { receipts } }); await c.initialize(); await c.requestDeletion(); await c.requestDeletion();
    assert.deepEqual(calls, []); assert.equal(c.snapshot().phase, 'error');
  }
});
test('unknown initiation is fenced until authoritative status, without duplicate request', async () => {
  const { c, calls } = fixture({ api: { initiate: async () => { calls.push('initiate'); throw Error('lost'); } } });
  await c.initialize(); await c.requestDeletion(); assert.equal(c.snapshot().phase, 'unknown');
  await c.requestDeletion(); await c.confirmDeletion('secret', 'DELETE'); assert.deepEqual(calls, ['save', 'initiate']);
  await c.checkStatus(); await c.confirmDeletion('secret', 'DELETE'); assert.equal(c.snapshot().phase, 'disabled');
});
test('unknown confirmation reconciles with receipt auth and never blindly repeats', async () => {
  const { c, calls } = fixture({ api: { confirm: async () => { calls.push('confirm'); throw { code: 'deletion_effect_unknown', effectUnknown: true }; },
    status: async () => receipt(true) } });
  await c.initialize(); await c.requestDeletion(); await c.confirmDeletion('secret', 'DELETE');
  await c.confirmDeletion('secret', 'DELETE'); assert.equal(calls.filter(x => x === 'confirm').length, 1);
  await c.checkStatus(); assert.equal(c.snapshot().phase, 'disabled');
});
test('restored receipt checks status without an authenticated settings call', async () => {
  const { c, calls } = fixture({ context: { receipts: { load: async () => recovery(), save: async () => assert.fail() } },
    api: { settings: async () => assert.fail('session revoked'), status: async () => receipt(true) } });
  await c.initialize(); assert.equal(c.snapshot().phase, 'unknown'); await c.checkStatus();
  assert.equal(c.snapshot().phase, 'disabled'); assert.deepEqual(calls, []);
});
test('cross-account and cross-endpoint stored receipts are rejected', async () => {
  for (const change of [{ accountId: 'account-b' }, { baseURL: 'https://other.invalid' }]) {
    const { c, calls } = fixture({ context: { receipts: { load: async () => ({ ...recovery(), ...change }), save: async () => {} } } });
    await c.initialize(); await c.checkStatus(); assert.equal(c.snapshot().phase, 'error'); assert.deepEqual(calls, []);
  }
});
test('late settings and export results never reach another account or delivery', async () => {
  const wait = deferred(); const f = fixture({ api: { settings: () => wait.promise } });
  const pending = f.c.initialize(); f.expire(); wait.resolve(settings()); await pending;
  assert.equal(f.c.snapshot().phase, 'disposed'); assert.equal(f.c.snapshot().available, false);
  for (const leave of ['account', 'screen']) {
    const waitExport = deferred(); let here = true; const g = exporter({ api: { export: () => waitExport.promise } });
    const exporting = g.run(() => here); await Promise.resolve(); await Promise.resolve();
    if (leave === 'account') g.expire(); else here = false;
    waitExport.resolve(exported()); assert.equal(await exporting, null); assert.deepEqual(g.calls, ['grant'], leave);
  }
});
test('dispose during reauthentication prevents deletion confirmation', async () => {
  const wait = deferred(); const f = fixture({ api: { grant: () => wait.promise } });
  await f.c.initialize(); await f.c.requestDeletion(); const pending = f.c.confirmDeletion('secret', 'DELETE');
  f.c.dispose(); wait.resolve({ grant: 'g'.repeat(43), purpose: 'account_delete', method: 'password', expiresAt: '2099-01-01T00:00:00Z' });
  await pending; assert.ok(!f.calls.includes('confirm')); assert.equal(f.c.snapshot().receipt, null);
});
test('concurrent clicks submit only one request', async () => {
  const wait = deferred(); const f = fixture({ api: { initiate: async () => { f.calls.push('initiate'); return wait.promise; } } });
  await f.c.initialize(); const first = f.c.requestDeletion(); await f.c.requestDeletion(); wait.resolve(receipt()); await first;
  assert.equal(f.calls.filter(x => x === 'save').length, 1); assert.equal(f.calls.filter(x => x === 'initiate').length, 1);
});
test('malformed receipts cannot claim erasure, wrong request, backup expiry or billing cancellation', () => {
  for (const change of [{ requestId: 'other' }, { complete: true }, { backupExpiryAt: '2099-01-01' },
    { billingCancellation: 'complete' }, { disabled: true }, { localPurged: true }, { steps: [] }])
    assert.throws(() => contract.deletionReceipt({ ...receipt(), ...change }, recovery().requestId));
});
test('a completed receipt needs every category settled and a finished local purge', () => {
  const done = change => ({ ...receipt(true), phase: 'complete', complete: true, localPurged: true,
    steps: categories.map((category, index) => ({ category, status: ['complete', 'retained', 'not_applicable'][index % 3], retain_until_ms: null })), ...change });
  assert.equal(contract.deletionReceipt(done(), recovery().requestId).complete, true);
  const steps = status => done().steps.map((step, index) => index ? step : { ...step, status });
  for (const change of [{ complete: false }, { localPurged: false }, { disabled: false }, { phase: 'pending_external' },
    ...['pending', 'unknown', 'failed', 'running', 'unavailable'].map(status => ({ steps: steps(status) }))])
    assert.throws(() => contract.deletionReceipt(done(change), recovery().requestId), JSON.stringify(change));
});
test('export is delivered only after scope, manifest and category counts validate', async () => {
  const f = exporter(); assert.equal(await f.run(), 'delivered'); assert.deepEqual(f.calls, ['grant', 'export', 'deliver']);
  for (const mutate of [r => { r.manifest.scope.accountId = 'account-b'; }, r => { r.manifest.complete = true; },
    r => { r.manifest.categories[0].count = 2; }, r => { r.records[0].value.accountId = 'account-b'; }]) {
    const value = exported(); mutate(value); const g = exporter({ api: { export: async () => value } });
    await assert.rejects(g.run(), contract.LifecycleError); assert.ok(!g.calls.includes('deliver'));
  }
});
test('a long export is delivered whole or not at all, and starts again if records change on the way', async () => {
  const measure = id => ({ category: 'wearables', value: { kind: 'measure', data: { id } } });
  const next = (after, version = 'v1') => ({ category: 'wearables', after, version });
  const part = (ids, remaining, following, extra = {}) => ({ records: [...ids.map(measure), { category: 'wearables', value: { kind: 'manifest', status: remaining ? 'pending' : 'complete',
    exported: ids.length, unqualified: 0, ...(remaining ? { remaining, next: following } : {}), ...extra } }],
    manifest: { ...exported().manifest, categories: [{ category: 'wearables', status: remaining ? 'pending' : 'complete', count: ids.length + 1 }], omissions: remaining ? [{ category: 'wearables', reason: 'adapter_reported_pending' }] : [] } });
  const first = (...args) => { const value = part(...args); value.records.unshift(exported().records[0]); value.manifest.categories.unshift(exported().manifest.categories[0]); return value; };
  const begin = (version, ids = ['m1', 'm2']) => first(ids, 3, next(2, version), { externalStatus: 'complete' });
  const changed = Object.assign(new Error('changed'), { code: 'account_export_changed' });
  const run = async (...answers) => {
    const asked = []; let delivered = null, grants = 0, error = null;
    const f = exporter({ api: { grant: async purpose => ({ grant: String(++grants).repeat(43), purpose, method: 'password', expiresAt: '2099-01-01T00:00:00Z' }),
      export: async (grant, from) => { asked.push([grant[0], from?.after]); const answer = answers.shift(); if (answer instanceof Error) throw answer; return answer; } },
      deliver: async value => { delivered = value; return 'delivered'; } });
    await f.run().catch(caught => { error = caught; });
    return { asked, delivered, error, ids: delivered?.records.filter(record => record.value.kind === 'measure').map(record => record.value.data.id) };
  };
  const whole = await run(begin('v1'), part(['m3', 'm4'], 1, next(4)), part(['m5'], 0));
  assert.deepEqual([whole.asked, whole.ids], [[['1', undefined], ['1', 2], ['1', 4]], ['m1', 'm2', 'm3', 'm4', 'm5']]);
  assert.deepEqual(whole.delivered.manifest.categories, [{ category: 'identity', status: 'complete', count: 1 }, { category: 'wearables', status: 'complete', count: 6 }]);
  assert.deepEqual([whole.delivered.manifest.omissions, whole.delivered.manifest.complete], [[], false]);
  assert.deepEqual(whole.delivered.records.at(-1).value, { kind: 'manifest', status: 'complete', exported: 5, unqualified: 0, externalStatus: 'complete' });

  const again = await run(begin('v1'), part(['m3', 'm4'], 1, next(4)), changed, begin('v2', ['n1', 'n2']), part(['n3', 'n4', 'n5'], 0));
  assert.deepEqual([again.asked.map(([grant]) => grant), again.ids], [['1', '1', '1', '2', '2'], ['n1', 'n2', 'n3', 'n4', 'n5']]);
  const moving = await run(begin('v1'), changed, begin('v2'), changed, begin('v3'), changed);
  assert.deepEqual([moving.delivered, moving.error.code], [null, 'account_export_changed']);

  // A record this server may not export stays named as missing.
  const held = await run(begin('v1'), part(['m3', 'm4'], 0, undefined, { unqualified: 1 }));
  assert.deepEqual(held.delivered.manifest.categories[1], { category: 'wearables', status: 'unavailable', count: 5, reason: 'adapter_reported_unavailable' });
  assert.equal(held.delivered.manifest.omissions.length, 1);
  for (const [name, answer] of Object.entries({ short: part(['m3'], 0), stuck: part([], 3, next(2)), miscounted: part(['m3', 'm4'], 1, undefined), offline: Object.assign(new Error('offline'), { code: 'offline' }) }))
    assert.equal((await run(begin('v1'), answer)).delivered, null, name);
});
test('every training section that did not fit is read to its end, and the file no longer calls it unfinished', async () => {
  const about = (category, ids, remaining, after, more = true) => [...ids.map(id => ({ category, value: { id } })),
    ...(more ? [{ category, value: { kind: 'manifest', exported: ids.length, unqualified: 0, ...(remaining ? { remaining, next: { category, after, version: 'v' } } : {}) } }] : [])];
  const reply = (records, leftOut) => ({ records, manifest: { ...exported().manifest,
    categories: [...new Set(records.map(record => record.category))].map(category => ({ category, count: records.filter(record => record.category === category).length,
      ...(records.some(record => record.category === category && record.value.next) ? { status: 'pending', reason: 'continues_in_a_later_part' } : { status: 'complete' }) })),
    omissions: [{ category: 'unprojectedFields', reason: 'safe_field_projection', count: leftOut },
      ...records.filter(record => record.value.next).map(({ category }) => ({ category, reason: 'continues_in_a_later_part' }))] } });
  const first = () => reply([exported().records[0], ...about('workoutSessions', ['w1'], 0, 0, false), ...about('performedSets', ['s1', 's2'], 3, 2), ...about('operationHistory', [], 2, 0)], 1);
  const parts = { 'performedSets 2': about('performedSets', ['s3', 's4'], 1, 4), 'performedSets 4': about('performedSets', ['s5'], 0), 'operationHistory 0': about('operationHistory', ['o1', 'o2'], 0) };
  const run = async (answers = parts) => {
    let delivered = null; const asked = [];
    const f = exporter({ api: { export: async (_grant, next) => { if (!next) return first(); const key = `${next.category} ${next.after}`; asked.push(key); return reply(answers[key], 1); } },
      deliver: async value => { delivered = value; return 'delivered'; } });
    await f.run().catch(() => {});
    return { delivered, asked };
  };
  const { delivered, asked } = await run();
  assert.deepEqual(asked, Object.keys(parts));
  assert.deepEqual(delivered.records.map(record => record.value.id), [undefined, 'w1', 's1', 's2', 's3', 's4', 's5', 'o1', 'o2']);
  assert.deepEqual(delivered.manifest.categories, [['identity', 1], ['workoutSessions', 1], ['performedSets', 5], ['operationHistory', 2]].map(([category, count]) => ({ category, status: 'complete', count })));
  assert.deepEqual(delivered.manifest.omissions, [{ category: 'unprojectedFields', reason: 'safe_field_projection', count: 4 }]);
  assert.equal((await run({ ...parts, 'operationHistory 0': about('operationHistory', ['o1'], 0) })).delivered, null);
});
test('purpose and expiry of action grants are checked before export', async () => {
  for (const change of [{ purpose: 'account_delete' }, { expiresAt: '2000-01-01' }]) {
    const f = exporter({ api: { grant: async () => ({ grant: 'g'.repeat(43), purpose: 'account_export', method: 'password', expiresAt: '2099-01-01', ...change }) } });
    await assert.rejects(f.run()); assert.deepEqual(f.calls, []);
  }
});
test('receipt status transport sends no session/cookies, uses exact POST route, rejects another endpoint', async () => {
  const calls = [];
  const api = createLifecycleApi({ baseURL: recovery().baseURL, request: async () => assert.fail('must not borrow session') }, async (url, init) => {
    calls.push([url, init]); return { ok: true, json: async () => receipt(true) };
  });
  await api.status(recovery()); const [url, init] = calls[0];
  assert.equal(url, recovery().baseURL + '/v1/account-deletion/status?receipt=sign-in-v1');
  assert.equal(init.headers.Authorization, `DeletionReceipt ${recovery().statusSecret}`);
  assert.equal(init.credentials, 'omit'); assert.equal(init.redirect, 'error'); assert.equal(init.method, 'POST');
  assert.deepEqual(JSON.parse(init.body), { requestId: recovery().requestId });
  await assert.rejects(api.status({ ...recovery(), baseURL: 'https://other.invalid' })); assert.equal(calls.length, 1);
});
test('commands consume exact existing endpoints and policy with stable idempotency key', async () => {
  const calls = []; const api = createLifecycleApi({ baseURL: recovery().baseURL, request: async (...args) => { calls.push(args); } });
  await api.initiate(recovery()); await api.confirm(recovery().requestId, 'g'.repeat(43)); await api.export('e'.repeat(43));
  assert.equal(calls[0][0], '/v1/me/deletion-requests'); assert.equal(calls[0][3], recovery().commandKey);
  assert.equal(calls[0][2].policyVersion, 'form-account-lifecycle-v1'); assert.equal(calls[0][2].confirmation, 'delete_whole_account');
  assert.equal(calls[1][0], `/v1/me/deletion-requests/${recovery().requestId}/confirm`); assert.equal(calls[2][0], '/v1/me/account-export');
  await api.confirm(recovery().requestId, 'g'.repeat(43), 'apple');
  assert.equal(calls[3][0], calls[1][0] + '?receipt=sign-in-v1');
});

test('host qualification and teardown binding are required independently of configured source', async () => {
  for (const context of [{ actionsQualified: undefined }, { actionsQualified: false }, { onAccessDisabled: undefined }]) {
    const f = fixture({ context }); await f.c.initialize(); await f.c.requestDeletion(); assert.deepEqual(f.calls, []);
  }
});
test('confirmed disable invokes host cleanup; cleanup failure never claims erasure or retries', async () => {
  let cleanup = 0; const f = fixture({ context: { onAccessDisabled: async () => { cleanup++; throw Error('cleanup'); } } });
  await f.c.initialize(); await f.c.requestDeletion(); await f.c.confirmDeletion('secret', 'DELETE');
  assert.equal(cleanup, 1); assert.equal(f.c.snapshot().phase, 'disabled');
  assert.match(f.c.snapshot().message, /account is closed.*Some data may still be on this phone/);
});

test('once a confirmation is sent, the earlier "not confirmed" state is no longer shown as true', async () => {
  let reply = async () => { throw Error('connection lost'); };
  const f = fixture({ api: { confirm: async () => { throw Error('connection lost'); }, status: () => reply() } });
  await f.c.initialize(); await f.c.requestDeletion(); assert.equal(f.c.snapshot().receiptCurrent, true);
  await f.c.confirmDeletion('secret', 'DELETE');
  assert.equal(f.c.snapshot().phase, 'unknown'); assert.equal(f.c.snapshot().receiptCurrent, false);
  // A status check that also fails proves nothing either.
  await f.c.checkStatus(); assert.equal(f.c.snapshot().receiptCurrent, false);
  reply = async () => receipt(true); await f.c.checkStatus();
  assert.equal(f.c.snapshot().receiptCurrent, true); assert.equal(f.c.snapshot().receipt.disabled, true);
});
test('a wrong password leaves the unconfirmed state true, because nothing was sent to confirm', async () => {
  const f = fixture({ api: { grant: async () => { throw Object.assign(Error('no'), { code: 'action_reauthentication_failed' }); } } });
  await f.c.initialize(); await f.c.requestDeletion(); await f.c.confirmDeletion('secret', 'DELETE');
  assert.equal(f.c.snapshot().receiptCurrent, true); assert.equal(f.c.snapshot().canConfirmDeletion, true);
});

test('native deletion prompts use the server nonce, check Apple state and stop on cancellation', async () => {
  const nonce = 'n'.repeat(43), state = 'synthetic-state';
  let reply = { state, identityToken: 'proof', authorizationCode: 'code' };
  const { requestDeletionIdentity } = load('identity.ts', {
    './contracts': contract, 'expo-crypto': { randomUUID: () => state },
    'expo-apple-authentication': { async signInAsync(input) { assert.deepEqual(input, { nonce, state }); return reply; } },
    '../native/googleSignIn': { async requestGoogleIdentity(input) { assert.equal(input, nonce); return { token: 'google' }; } },
    '../native/facebookSignIn': { async requestFacebookIdentity(input) { assert.equal(input, nonce); return null; } },
  });
  assert.deepEqual(await requestDeletionIdentity('apple', nonce), { token: 'proof', authorizationCode: 'code' });
  reply = { ...reply, state: 'other' };
  await assert.rejects(requestDeletionIdentity('apple', nonce), { code: 'action_reauthentication_failed' });
  assert.deepEqual(await requestDeletionIdentity('google', nonce), { token: 'google' });
  await assert.rejects(requestDeletionIdentity('facebook', nonce), { code: 'action_reauthentication_failed' });
});
