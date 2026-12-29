const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('./fixtures/transpile-cache.cjs');
const root = path.resolve(__dirname, '../..'), modules = new Map();
const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 };
function load(file) {
  file = path.resolve(root, file); assert.ok(file.startsWith(root + path.sep));
  if (file === path.join(root, 'native/runtime.ts')) return {
    FormNativeError: class extends Error { constructor(code, message) { super(message); this.code = code; } },
    bindFormNativeModule: () => ({ module: null, reason: 'platform_unsupported' }),
  };
  if (modules.has(file)) return modules.get(file).exports;
  const module = { exports: {} }; modules.set(file, module);
  const code = transpileCached(ts, file, fs.readFileSync(file, 'utf8'), compilerOptions);
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name.startsWith('.'), `Unexpected runtime dependency: ${name}`);
    return load(path.resolve(path.dirname(file), name.endsWith('.ts') ? name : name + '.ts'));
  }, module, module.exports);
  return module.exports;
}
const { createLifecycleSession, createLifecycleRecovery, openSignedOutLifecycleRecovery } = load('integration/lifecycleSession.ts');
const { createAccountLifecycleController } = load('account-lifecycle/controller.ts');
const { FormTransport } = load('api/transport.ts');
const { createSharedVoice } = load('integration/sharedVoice.ts');
const origin = 'https://form.example.invalid';
const deferred = () => { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; };
const turn = () => new Promise(resolve => setImmediate(resolve));
const json = (body, headers = {}) => new Response(JSON.stringify(body), { headers });
const receipt = { accountId: 'account-a', baseURL: origin, requestId: 'dbd28a74-8d68-4f1e-8ac2-2c4cb1fc23bc',
  statusSecret: 's'.repeat(64), commandKey: 'synthetic-command' };
const disabled = { requestId: receipt.requestId, phase: 'disabled_pending_purge', initiated: true, disabled: true,
  localPurged: false, complete: false, requestedAt: '2026-10-11T00:00:00Z', backupExpiryAt: null,
  billingCancellation: 'not_performed', reauthentication: 'password_only_qualified_source',
  steps: ['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community']
    .map(category => ({ category, status: 'pending', retain_until_ms: null })) };
const settings = { accountId: 'account-a', capabilities: { accountDeletion: { supported: true } }, stagedAccountLifecycle: { status: 'configured_unverified', initiation: true,
  passwordActionReauthentication: true, phoneActionReauthentication: false, oauthActionReauthentication: false,
  wholeAccountDeletionComplete: true, exportMaxBytes: 16777216, billingCancellation: 'not_performed' } };
function selection(current = () => true) { return { accountId: 'account-a', baseURL: origin, sessionKey: 'recovery-1', isCurrent: current }; }
async function fixture(t, overrides = {}, respond = () => json(settings)) {
  let token = 0, epoch = 1, account = 'account-a';
  const calls = [], effects = [], custodyCalls = [];
  const storage = { value: null, async load() { return this.value; }, async save(value) { this.value = value; }, async clear() { effects.push('clear'); this.value = null; } };
  const api = new FormTransport(origin, storage, async (url, init) => {
    // Every confirmation first lists the workouts. Only the test about that list answers it itself.
    if (!overrides.prepareDeviceData && url.includes('/v1/history?')) return json({ items: [], nextBefore: null });
    calls.push({ url, init });
    return url.endsWith('/sign-in/email') ? json({}, { 'set-auth-token': `synthetic-${++token}` }) : respond(new URL(url).pathname, init);
  });
  await api.signIn('a@example.invalid', 'synthetic-password'); calls.length = 0;
  const shell = { accountId: 'account-a', sessionKey: 'shell:1',
    voiceScope: { account: { accountId: 'account-a', accountEpoch: 1, authSessionId: 'shell:1' }, isCurrent: () => epoch === 1 },
    isCurrent: () => epoch === 1 && account === 'account-a',
    claimAccessDisabled() {
      if (epoch !== 1 || account !== 'account-a') throw new Error('foreign shell');
      effects.push('claim'); epoch++; account = null;
      return { isCurrent: () => epoch === 2 && account === null, async disposeSpeech() { effects.push('speech'); } };
    },
  };
  const host = createLifecycleSession({ api, shell,
    receiptCustody: async (id, baseURL) => { custodyCalls.push([id, baseURL]); return { receipts: { load: async () => null, save: async () => assert.fail('save unavailable') } }; },
    captureResources: () => async () => { effects.push('resources'); },
    stopAudio: async () => { effects.push('audio'); return { status: 'released', failedSteps: [] }; },
    prepareDeviceData: async (accountId, baseURL, workouts) => { assert.deepEqual([accountId, baseURL, workouts], ['account-a', origin, []]); },
    clearDeviceData: async (accountId, baseURL) => { assert.deepEqual([accountId, baseURL], ['account-a', origin]); effects.push('device'); },
    ...overrides,
  });
  t.after(() => host.dispose());
  return { api, storage, host, calls, effects, custodyCalls, switchShell: () => { epoch++; account = 'account-b'; } };
}

test('host actions remain hard false, export absent, and custody stays lazy', async t => {
  const s = await fixture(t);
  assert.equal(s.host.context.actionsQualified, false); assert.equal(s.host.accountExport, null);
  assert.equal(s.host.context.createReceipt, undefined); assert.deepEqual(s.calls, []); assert.deepEqual(s.custodyCalls, []);
  const controller = createAccountLifecycleController(s.host.context); t.after(() => controller.dispose());
  await controller.initialize();
  assert.equal(controller.snapshot().available, false);
  await controller.requestDeletion(); await controller.confirmDeletion('synthetic-password', 'DELETE');
  assert.equal(s.calls.length, 1); assert.ok(s.calls[0].url.endsWith('/v1/me/settings'));
  assert.deepEqual(s.effects, []); assert.deepEqual(s.custodyCalls, [['account-a', origin]]);
});

test('an export asks with its own password check, reaches the device once, and never crosses accounts', async t => {
  const exported = { records: [{ category: 'identity', value: { accountId: 'account-a' } }], manifest: {
    schemaVersion: 'form.account-export.v1', snapshotAtMs: 123, complete: false, scope: { accountId: 'account-a', epoch: 0 },
    categories: [{ category: 'identity', status: 'complete', count: 1 }], omissions: [], residuals: [] } };
  const grant = { grant: 'g'.repeat(43), purpose: 'account_export', method: 'password', expiresAt: '2099-01-01T00:00:00Z' };
  for (const leave of [false, true]) {
    const files = []; let s;
    s = await fixture(t, { deliverExport: async value => { files.push(value); return 'delivered'; } }, route => {
      if (route.endsWith('/account-action-grants')) return json(grant);
      if (leave) s.switchShell();
      return json(exported);
    });
    const run = s.host.accountExport.run('synthetic-password', () => true);
    if (leave) await assert.rejects(run, { code: 'session_changed' }); else assert.equal(await run, 'delivered');
    assert.deepEqual(files, leave ? [] : [exported]); assert.equal(s.host.accountExport.isCurrent(), !leave);
    assert.equal(s.calls.length, 2); assert.deepEqual(JSON.parse(s.calls[0].init.body), { purpose: 'account_export', password: 'synthetic-password' });
    // Only the dedicated exporter can download a file, never the deletion API.
    await assert.rejects(s.host.context.api.export('g'.repeat(43)), { code: 'lifecycle_action_unavailable' });
  }
});

test('disabled callback claims synchronously, memoizes teardown, and survives its own auth invalidation', async t => {
  const s = await fixture(t), original = s.api.captureAuthContext();
  const one = s.host.context.onAccessDisabled(), two = s.host.context.onAccessDisabled();
  assert.equal(one, two); assert.equal(s.effects[0], 'claim');
  assert.equal(s.host.cleanupSnapshot().status, 'pending');
  await one;
  assert.deepEqual(s.host.cleanupSnapshot(), { status: 'complete', failedSteps: [] });
  assert.equal(original.isCurrent(), false); assert.equal(s.host.context.isCurrent(), false);
  assert.equal(s.storage.value, null); assert.deepEqual(s.calls, []);
  assert.deepEqual([...s.effects].sort(), ['audio', 'claim', 'clear', 'device', 'resources', 'speech']);
  await s.api.signIn('b@example.invalid', 'synthetic-password'); s.switchShell();
  const before = [...s.effects]; await s.host.context.onAccessDisabled();
  assert.deepEqual(s.effects, before); assert.equal(JSON.parse(s.storage.value).token, 'synthetic-2');
});

test('foreign switch before disabled callback cannot clear token, caches, resources, or audio', async t => {
  const s = await fixture(t);
  await s.api.signIn('b@example.invalid', 'synthetic-password'); s.switchShell();
  await assert.rejects(s.host.context.onAccessDisabled(), { code: 'session_changed' });
  assert.deepEqual(s.effects, []); assert.equal(JSON.parse(s.storage.value).token, 'synthetic-2');
});

test('aggregate cleanup failure is retained for recovery after old auth and view expire', async t => {
  const s = await fixture(t, { captureResources: () => async () => { throw new Error('resource failure'); },
    stopAudio: async () => ({ status: 'incomplete', failedSteps: ['deactivate'] }),
    receiptCustody: async () => ({ receipts: { load: async () => receipt, save: async () => assert.fail('save unavailable') } }),
    fetcher: async () => json(disabled),
  });
  const clearing = s.host.context.onAccessDisabled(); s.host.dispose();
  await assert.rejects(clearing, { code: 'device_cleanup_incomplete' });
  assert.equal(s.host.context.isCurrent(), false); assert.equal(s.storage.value, null);
  assert.equal(s.host.cleanupSnapshot().status, 'incomplete');
  assert.deepEqual([...s.host.cleanupSnapshot().failedSteps].sort(), ['audio', 'resources']);
  const recovery = s.host.recovery(selection()); assert.ok(recovery); t.after(() => recovery.dispose());
  const controller = createAccountLifecycleController(recovery.context); t.after(() => controller.dispose());
  await controller.initialize(); await controller.checkStatus();
  assert.equal(controller.snapshot().phase, 'disabled');
  assert.match(controller.snapshot().message, /Some data may still be on this phone/);
  assert.equal(recovery.cleanupSnapshot().status, 'incomplete');
});

test('foreign auth during pending cleanup is not erased or retried after late audio completion', async t => {
  const audio = deferred(), entered = deferred(), clearGate = deferred();
  const s = await fixture(t, { stopAudio: async () => { entered.resolve(); await audio.promise; return { status: 'released', failedSteps: [] }; } });
  s.storage.clear = async function () { await clearGate.promise; this.value = null; };
  const cleanup = s.host.context.onAccessDisabled(); const rejected = assert.rejects(cleanup, { code: 'device_cleanup_incomplete' });
  await entered.promise; await turn();
  const replacing = s.api.signIn('b@example.invalid', 'synthetic-password'); s.switchShell();
  clearGate.resolve(); await replacing; audio.resolve(); await rejected;
  assert.equal(JSON.parse(s.storage.value).token, 'synthetic-2');
  const count = s.calls.length;
  await assert.rejects(s.host.context.onAccessDisabled(), { code: 'device_cleanup_incomplete' });
  assert.equal(s.calls.length, count); assert.equal(JSON.parse(s.storage.value).token, 'synthetic-2');
});

test('recovery requires explicit selection and has no authenticated no-receipt fallback', async t => {
  assert.equal(createLifecycleRecovery({ selection: null }), null);
  let calls = 0;
  const recovery = createLifecycleRecovery({ selection: selection(), fetcher: async () => { calls++; throw new Error('unexpected'); },
    receiptCustody: async () => ({ receipts: { load: async () => null, save: async () => assert.fail('save unavailable') } }) });
  t.after(() => recovery.dispose());
  const controller = createAccountLifecycleController(recovery.context); t.after(() => controller.dispose());
  await controller.initialize();
  assert.equal(controller.snapshot().phase, 'error'); assert.equal(calls, 0);
  for (const name of ['settings', 'grant', 'export', 'initiate', 'confirm']) await assert.rejects(recovery.context.api[name](), { code: 'lifecycle_action_unavailable' });
  assert.equal(recovery.context.actionsQualified, false); assert.equal(recovery.context.createReceipt, undefined);
  assert.equal(recovery.context.onAccessDisabled, undefined);
});

test('recovery status uses only receipt authorization and expires permanently with its view', async t => {
  let current = true; const calls = [];
  const recovery = createLifecycleRecovery({ selection: selection(() => current),
    receiptCustody: async () => ({ receipts: { load: async () => receipt, save: async () => assert.fail('save unavailable') } }),
    fetcher: async (url, init) => { calls.push({ url, init }); return json(disabled); } });
  t.after(() => recovery.dispose());
  const controller = createAccountLifecycleController(recovery.context); t.after(() => controller.dispose());
  await controller.initialize(); await controller.checkStatus();
  assert.equal(controller.snapshot().phase, 'disabled'); assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers.Authorization, `DeletionReceipt ${receipt.statusSecret}`);
  assert.equal(calls[0].init.credentials, 'omit'); assert.equal(calls[0].init.redirect, 'error');
  current = false; await assert.rejects(recovery.context.api.status(receipt), { code: 'session_changed' });
  current = true; await assert.rejects(recovery.context.api.status(receipt), { code: 'session_changed' });
  assert.equal(calls.length, 1);
});

test('late recovery status and custody results are withheld after disposal', async () => {
  const response = deferred(); let calls = 0;
  const recovery = createLifecycleRecovery({ selection: selection(), fetcher: async () => { calls++; return response.promise; } });
  const reading = recovery.context.api.status(receipt); const rejected = assert.rejects(reading, { code: 'session_changed' });
  recovery.dispose(); response.resolve(json(disabled)); await rejected;
  assert.equal(calls, 1);
  const custody = deferred(); let loads = 0;
  const next = createLifecycleRecovery({ selection: selection(), receiptCustody: () => custody.promise });
  const loading = next.context.receipts.load(); const missing = assert.rejects(loading, { code: 'session_changed' });
  next.dispose(); custody.resolve({ receipts: { load: async () => { loads++; return receipt; } } });
  await missing; assert.equal(loads, 0);
});

test('authenticated context rejects late settings and never dispatches under the replacement bearer', async t => {
  const s = await fixture(t), late = deferred();
  const original = s.api.request.bind(s.api); s.api.request = () => late.promise;
  const reading = s.host.context.api.settings(); const rejected = assert.rejects(reading, { code: 'session_changed' });
  s.switchShell(); late.resolve(settings); await rejected;
  s.api.request = original;
  await assert.rejects(s.host.context.api.settings(), { code: 'session_changed' }); assert.deepEqual(s.calls, []);
});

test('captured audio teardown never cancels a replacement account scope', async t => {
  const calls = [], handlers = new Map(); let accountA = true;
  const native = { availability: async locale => ({ available: true, reason: 'available', locale }),
    start: async (locale, id) => { for (const h of handlers.get('onState') ?? []) h({ sessionId: id, state: 'recording' }); return { sessionId: id }; },
    cancel: async id => { calls.push(id); }, stop: async () => {},
    addListener(name, handler) { if (!handlers.has(name)) handlers.set(name, new Set()); handlers.get(name).add(handler);
      return { remove: () => handlers.get(name).delete(handler) }; } };
  const voice = createSharedVoice({ speech: { module: native } }); t.after(async () => voice.dispose());
  const firstScope = { account: { accountId: 'a', authSessionId: 'shell:1', accountEpoch: 1 }, isCurrent: () => accountA };
  const first = voice.speech(firstScope), firstId = await first.start('en-US');
  await voice.stopScope(firstScope); accountA = false;
  const next = voice.speech({ account: { accountId: 'b', authSessionId: 'shell:2', accountEpoch: 2 }, isCurrent: () => true });
  const nextId = await next.start('en-US');
  const count = calls.length; await voice.stopScope(firstScope);
  assert.equal(calls.length, count); assert.deepEqual(calls, [firstId]); assert.equal(next.getDraft().sessionId, nextId);
});

test('recovery rejects a different receipt account or endpoint before status dispatch', async () => {
  let calls = 0;
  const recovery = createLifecycleRecovery({ selection: selection(), fetcher: async () => { calls++; return json(disabled); } });
  await assert.rejects(recovery.context.api.status({ ...receipt, accountId: 'account-b' }), { code: 'session_changed' });
  await assert.rejects(recovery.context.api.status({ ...receipt, baseURL: 'https://other.example.invalid' }), { code: 'session_changed' });
  assert.equal(calls, 0); recovery.dispose();
});

const configured = { ...settings, identity: { signInMethods: ['emailPassword'] } };
const waiting = { ...disabled, phase: 'awaiting_reauthentication', disabled: false };
const grant = { method: 'password', purpose: 'account_delete', grant: 'g'.repeat(43), expiresAt: '2099-01-01T00:00:00Z' };
const initiatePath = '/v1/me/deletion-requests';
const grantPath = '/v1/me/account-action-grants';
const confirmPath = initiatePath + '/' + receipt.requestId + '/confirm';

function signedOutOptions() {
  const reads = [], calls = [];
  const api = new FormTransport(origin + '/', { load: async () => null, save: async () => assert.fail(), clear: async () => assert.fail() },
    async () => assert.fail('Authenticated request during recovery'));
  const options = { api, sessionKey: 'signed-out-1', isCurrent: () => true,
    requestId: receipt.requestId,
    readReceipt: async (...args) => { reads.push(args); return receipt; },
    fetcher: async (url, init) => { calls.push({ url, init }); return json(waiting); },
  };
  return { options, reads, calls };
}

test('explicit cold recovery is local until status is requested and cannot confirm a pending request', async t => {
  const { options, reads, calls } = signedOutOptions();
  const selected = await openSignedOutLifecycleRecovery({ ...options, requestId: ' ' + receipt.requestId.toUpperCase() + ' ' });
  assert.ok(selected); t.after(() => selected.dispose());
  const c = createAccountLifecycleController(selected.context); t.after(() => c.dispose());
  await c.initialize();
  assert.deepEqual(reads, [[origin, receipt.requestId]]);
  assert.equal(c.snapshot().phase, 'unknown'); assert.equal(c.snapshot().canCheckStatus, true);
  assert.deepEqual(calls, []);
  for (const change of [{ accountId: 'wrong' }, { baseURL: 'https://other.invalid' },
    { requestId: '11111111-1111-4111-8111-111111111111' }, { statusSecret: 'x'.repeat(64) }]) {
    await assert.rejects(selected.context.api.status({ ...receipt, ...change }), { code: 'session_changed' });
  }
  await c.checkStatus();
  assert.deepEqual(c.snapshot().receipt, waiting); assert.match(c.snapshot().message, /isn’t deleted yet. Sign in to it/);
  assert.equal(c.snapshot().canConfirmDeletion, false);
  await c.requestDeletion(); await c.confirmDeletion('synthetic', 'DELETE');
  await assert.rejects(selected.context.receipts.save(receipt), { code: 'lifecycle_action_unavailable' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, origin + '/v1/account-deletion/status?receipt=sign-in-v1');
  assert.equal(calls[0].init.headers.Authorization, 'DeletionReceipt ' + receipt.statusSecret);
  assert.deepEqual(JSON.parse(calls[0].init.body), { requestId: receipt.requestId });
  assert.equal(calls[0].init.credentials, 'omit'); assert.equal(calls[0].init.redirect, 'error');
  assert.ok(!JSON.stringify(c.snapshot()).includes(receipt.statusSecret));
});

test('disabled recovery and invalid selections never probe storage, and denial or bad custody never dispatches', async () => {
  const { options, reads, calls } = signedOutOptions();
  for (const change of [{ requestId: '' },
    { requestId: 'account-a' }, { sessionKey: '' }, { isCurrent: () => false }]) {
    assert.equal(await openSignedOutLifecycleRecovery({ ...options, ...change }), null);
  }
  assert.deepEqual(reads, []);
  for (const value of [null, { ...receipt, dispatch: 'prepared' }, { ...receipt, statusSecret: 'bad' },
    { ...receipt, accountId: '' }, { ...receipt, baseURL: 'https://other.invalid' },
    { ...receipt, requestId: '11111111-1111-4111-8111-111111111111' }]) {
    assert.equal(await openSignedOutLifecycleRecovery({ ...options, readReceipt: async () => value }), null);
  }
  assert.equal(await openSignedOutLifecycleRecovery({ ...options, readReceipt: async () => { throw Error('device denied'); } }), null);
  assert.deepEqual(calls, []);
});

test('sign-in or dismissal during lookup and auth changes during status cannot publish late recovery', async () => {
  for (const switchAuth of [false, true]) {
    const { options, calls } = signedOutOptions();
    const gate = deferred();
    let current = true;
    const opening = openSignedOutLifecycleRecovery({ ...options, isCurrent: () => current, readReceipt: () => gate.promise });
    if (switchAuth) await options.api.restore();
    else current = false;
    gate.resolve(receipt);
    assert.equal(await opening, null);
    assert.deepEqual(calls, []);
  }
  const { options } = signedOutOptions();
  const response = deferred();
  const selected = await openSignedOutLifecycleRecovery({ ...options, fetcher: () => response.promise });
  const c = createAccountLifecycleController(selected.context);
  await c.initialize();
  const checking = c.checkStatus();
  await options.api.restore();
  response.resolve(json(disabled)); await checking;
  assert.equal(c.snapshot().phase, 'disposed'); assert.equal(c.snapshot().receipt, null);
  c.dispose(); selected.dispose();
});

async function closureFixture(t, { saved = null, readOnly = false, responses = {}, status = () => json(disabled), deliverExport } = {}) {
  const order = [], checks = [];
  const replies = { '/v1/me/settings': () => json(configured), [initiatePath]: () => json(waiting),
    [grantPath]: () => json(grant), [confirmPath]: () => json(disabled), ...responses };
  const s = await fixture(t, {
    accountClosure: true, deliverExport,
    receiptCustody: async () => ({
      receipts: {
        async load() { order.push('load'); return saved; },
        async save(value) { order.push('save'); saved = value; },
      },
      ...(!readOnly ? { createReceipt: async () => ({ ...receipt }) } : {}),
    }),
    fetcher: async (url, init) => { checks.push({ url, init }); return status(); },
  }, (path, init) => { order.push(path); return replies[path](init); });
  const controller = createAccountLifecycleController(s.host.context);
  t.after(() => controller.dispose());
  await controller.initialize();
  return { ...s, controller, order, checks, saved: () => saved };
}

test('the confirmation screen offers the session exporter only for a current request and a server that offers export', async t => {
  let offered = true;
  const s = await closureFixture(t, { deliverExport: async () => 'delivered', status: () => json(waiting),
    responses: { '/v1/me/settings': () => json({ ...configured, stagedAccountLifecycle: { ...configured.stagedAccountLifecycle, export: offered } }) } });
  assert.ok(s.host.accountExport);
  assert.equal(s.controller.exportBeforeDeletion(), null);
  await s.controller.requestDeletion();
  assert.equal(s.controller.exportBeforeDeletion(), s.host.accountExport);
  offered = false;
  await s.controller.checkStatus();
  assert.equal(s.controller.snapshot().canConfirmDeletion, true);
  assert.equal(s.controller.exportBeforeDeletion(), null);
  offered = true;
  await s.controller.checkStatus();
  assert.equal(s.controller.exportBeforeDeletion(), s.host.accountExport);
  s.host.dispose();
  assert.equal(s.controller.exportBeforeDeletion(), null);
});

test('opt-in closure persists and verifies one receipt, reauthenticates, and hands off status after local teardown', async t => {
  const s = await closureFixture(t);
  assert.equal(s.host.accountClosureEnabled, true);
  assert.equal(s.controller.snapshot().deletionAvailable, true);
  await Promise.all([s.controller.requestDeletion(), s.controller.requestDeletion()]);
  assert.deepEqual(s.order, ['load', '/v1/me/settings', 'save', 'load', initiatePath]);
  assert.deepEqual(s.saved(), receipt);
  assert.equal(s.calls[1].init.headers['Idempotency-Key'], receipt.commandKey);
  const confirmation = { policyVersion: 'form-account-lifecycle-v1', confirmation: 'delete_whole_account' };
  assert.deepEqual(JSON.parse(s.calls[1].init.body), { ...confirmation, requestId: receipt.requestId, statusSecret: receipt.statusSecret });
  await s.controller.confirmDeletion('synthetic', 'Delete');
  assert.equal(s.calls.length, 2);
  await Promise.all([s.controller.confirmDeletion('synthetic', 'DELETE'), s.controller.confirmDeletion('synthetic', 'DELETE')]);
  assert.deepEqual(s.order.slice(5), [grantPath, confirmPath]);
  assert.ok(s.calls.every(c => c.init.headers.Authorization === 'Bearer synthetic-1'));
  assert.deepEqual(JSON.parse(s.calls[2].init.body), { purpose: 'account_delete', password: 'synthetic' });
  assert.deepEqual(JSON.parse(s.calls[3].init.body), { ...confirmation, grant: grant.grant });
  assert.equal(s.controller.snapshot().phase, 'disposed');
  assert.equal(s.storage.value, null);
  assert.equal(s.host.cleanupSnapshot().status, 'complete');
  assert.deepEqual([...s.effects].sort(), ['audio', 'claim', 'clear', 'device', 'resources', 'speech']);
  s.host.dispose();
  const selected = s.host.recovery(selection());
  t.after(() => selected.dispose());
  const recovery = createAccountLifecycleController(selected.context);
  t.after(() => recovery.dispose());
  await recovery.initialize();
  assert.deepEqual(recovery.snapshot().receipt, disabled);
  assert.equal(s.checks.length, 0);
  await recovery.checkStatus();
  assert.equal(s.checks.length, 1);
  assert.equal(s.checks[0].init.headers.Authorization, 'DeletionReceipt ' + receipt.statusSecret);
  assert.equal(s.effects.filter(step => step === 'claim').length, 1);
  assert.ok(!JSON.stringify(recovery.snapshot()).includes(receipt.statusSecret));
});

test('leaving settings during persistence requires a fresh explicit start, with the original identity and command key', async t => {
  let saved = null, issued = 0;
  const entered = deferred(), release = deferred();
  const receiptCustody = async () => ({
    createReceipt: async () => { issued++; return receipt; },
    receipts: {
      load: async () => saved,
      async save(value) { saved = value; entered.resolve(); await release.promise; },
      async dispatchPrepared(value, start) {
        assert.deepEqual(value, saved);
        const { dispatch, ...committed } = value;
        assert.equal(dispatch, 'prepared');
        saved = committed;
        return start(committed);
      },
    },
  });
  const s = await fixture(t, { accountClosure: true, receiptCustody }, path => {
    if (path === '/v1/me/settings') return json(configured);
    assert.equal(path, initiatePath);
    return json(waiting);
  });
  const first = createAccountLifecycleController(s.host.context);
  await first.initialize();
  const persisting = first.requestDeletion(); await entered.promise;
  first.dispose(); release.resolve(); await persisting;
  assert.deepEqual(saved, { ...receipt, dispatch: 'prepared' });
  const second = createAccountLifecycleController(s.host.context); t.after(() => second.dispose());
  await second.initialize();
  assert.deepEqual(s.calls.map(call => new URL(call.url).pathname), ['/v1/me/settings', '/v1/me/settings']);
  assert.equal(second.snapshot().canCheckStatus, false); assert.equal(second.snapshot().deletionAvailable, true);
  await assert.rejects(s.host.context.api.initiate(receipt), { code: 'lifecycle_action_unavailable' });
  await assert.rejects(s.host.context.api.grant('account_delete', 'synthetic'), { code: 'lifecycle_action_unavailable' });
  await second.requestDeletion();
  assert.equal(issued, 1); assert.equal(second.snapshot().canConfirmDeletion, true);
  assert.equal(s.calls[2].init.headers['Idempotency-Key'], receipt.commandKey);
  assert.equal(JSON.parse(s.calls[2].init.body).requestId, receipt.requestId);
  await assert.rejects(s.host.context.api.initiate(receipt), { code: 'lifecycle_action_unavailable' });
  assert.equal(s.calls.length, 3);
});

test('closure fails closed without writable custody, qualified settings or the matching identity', async t => {
  for (const options of [{ readOnly: true },
    { responses: { '/v1/me/settings': () => json({ ...configured, accountId: 'account-b' }) } },
    { responses: { '/v1/me/settings': () => json({ ...configured, identity: { signInMethods: ['apple'] } }) } },
    { responses: { '/v1/me/settings': () => json({ ...configured, stagedAccountLifecycle: { initiation: true } }) } },
    { responses: { '/v1/me/settings': () => json({ ...configured, capabilities: { accountDeletion: { supported: false } } }) } },
    { responses: { '/v1/me/settings': () => json({ ...configured, stagedAccountLifecycle: { ...configured.stagedAccountLifecycle, wholeAccountDeletionComplete: false } }) } }]) {
    const s = await closureFixture(t, options);
    assert.equal(s.controller.snapshot().deletionAvailable, false);
    await s.controller.requestDeletion();
    await assert.rejects(s.host.context.api.initiate(receipt), { code: 'lifecycle_action_unavailable' });
    await assert.rejects(s.host.context.api.grant('account_delete', 'synthetic'), { code: 'lifecycle_action_unavailable' });
    await assert.rejects(s.host.context.api.confirm(receipt.requestId, grant.grant), { code: 'lifecycle_action_unavailable' });
    assert.deepEqual(s.order, ['load', '/v1/me/settings']);
    assert.deepEqual(s.effects, []);
  }
});

test('a retained unconfirmed request requires status and fresh account eligibility before reauthentication', async t => {
  let qualified = false;
  const s = await closureFixture(t, { saved: receipt, status: () => json(waiting),
    responses: { '/v1/me/settings': () => json(qualified ? configured : { accountId: receipt.accountId }) } });
  assert.deepEqual(s.order, ['load']);
  await s.controller.checkStatus();
  assert.equal(s.controller.snapshot().canConfirmDeletion, false);
  await s.controller.confirmDeletion('synthetic', 'DELETE');
  assert.deepEqual(s.order, ['load', '/v1/me/settings']);
  qualified = true;
  await s.controller.checkStatus();
  assert.equal(s.controller.snapshot().canConfirmDeletion, true);
  await s.controller.confirmDeletion('synthetic', 'DELETE');
  assert.deepEqual(s.order, ['load', '/v1/me/settings', '/v1/me/settings', grantPath, confirmPath]);
  assert.equal(s.storage.value, null);
});

test('unconfirmed disable and failed receipt checks keep confirmation fenced until reconciled', async t => {
  let valid = false;
  const s = await closureFixture(t, { responses: {
    [confirmPath]: () => new Response(JSON.stringify({ error: { code: 'deletion_effect_unknown' } }), { status: 503 }),
  }, status: () => valid ? json(disabled) : new Response('{}', { status: 401 }) });
  await s.controller.requestDeletion();
  await s.controller.confirmDeletion('synthetic', 'DELETE');
  assert.equal(s.controller.snapshot().phase, 'unknown');
  await s.controller.checkStatus();
  assert.match(s.controller.snapshot().message, /no longer valid or has expired/);
  assert.equal(s.controller.snapshot().canConfirmDeletion, false);
  await s.controller.requestDeletion(); await s.controller.confirmDeletion('synthetic', 'DELETE');
  assert.equal(s.calls.length, 4); assert.deepEqual(s.effects, []);
  valid = true;
  await s.controller.checkStatus();
  assert.equal(s.calls.length, 4);
  assert.equal(s.host.cleanupSnapshot().status, 'complete');
});

test('a switch while verifying a password cannot confirm or tear down the replacement account', async t => {
  const gate = deferred();
  const s = await closureFixture(t, { responses: { [grantPath]: () => gate.promise } });
  await s.controller.requestDeletion();
  const pending = s.controller.confirmDeletion('synthetic', 'DELETE');
  for (let i = 0; i < 20 && s.order.at(-1) !== grantPath; i++) await turn();
  assert.equal(s.order.at(-1), grantPath);
  await s.api.signIn('b@example.invalid', 'synthetic-password'); s.switchShell();
  gate.resolve(json(grant)); await pending;
  assert.equal(s.controller.snapshot().phase, 'disposed');
  assert.ok(!s.order.includes(confirmPath));
  assert.deepEqual(s.effects, []);
  assert.equal(JSON.parse(s.storage.value).token, 'synthetic-2');
});

test('leaving settings after dispatch does not lose a verified disable for the still-current account', async t => {
  const gate = deferred(), entered = deferred();
  const s = await closureFixture(t, { responses: { [confirmPath]: () => { entered.resolve(); return gate.promise; } } });
  await s.controller.requestDeletion();
  const pending = s.controller.confirmDeletion('synthetic', 'DELETE');
  await entered.promise; s.controller.dispose();
  gate.resolve(json(disabled)); await pending;
  assert.equal(s.host.cleanupSnapshot().status, 'complete');
  assert.equal(s.storage.value, null);
});

test('a signed-out status check clears what the app left on this device, once the account is really closed', async t => {
  for (const [reply, cleared] of [[waiting, []], [disabled, [['account-a', origin]]]]) {
    const calls = [];
    const selected = await openSignedOutLifecycleRecovery({ api: { baseURL: origin, captureAuthContext: () => ({ isCurrent: () => true }) },
      requestId: receipt.requestId, sessionKey: 'signed-out:1', isCurrent: () => true, readReceipt: async () => receipt,
      fetcher: async () => json(reply), clearDeviceData: async (...scope) => { calls.push(scope); } });
    const c = createAccountLifecycleController(selected.context); t.after(() => { c.dispose(); selected.dispose(); });
    await c.initialize(); assert.deepEqual(calls, []);
    await c.checkStatus(); assert.deepEqual(calls, cleared);
  }
});

test('a request that ran out without being confirmed is forgotten, and a new one starts with a new password check', async t => {
  let saved = receipt, offered = true; const discarded = [], fresh = { ...receipt, requestId: '7b0f7a1e-55aa-4f0e-9a56-0a4a3a2c9a10', commandKey: 'second-command' };
  const s = await fixture(t, { accountClosure: true, fetcher: async () => new Response('{}', { status: 401 }),
    receiptCustody: async () => ({ createReceipt: async () => fresh, receipts: { load: async () => saved, save: async value => { saved = value; },
      discard: async value => { discarded.push(value); saved = null; } } }) },
  path => path === '/v1/me/settings' ? json(offered ? configured : { accountId: 'account-a' }) : json({ ...waiting, requestId: fresh.requestId }));
  const c = createAccountLifecycleController(s.host.context); t.after(() => c.dispose());
  await c.initialize(); await c.checkStatus();
  assert.deepEqual(discarded, [receipt]);
  assert.match(c.snapshot().message, /nothing was deleted/); assert.equal(c.snapshot().deletionAvailable, true); assert.equal(c.snapshot().canCheckStatus, false);
  await c.requestDeletion();
  assert.equal(saved.requestId, fresh.requestId); assert.equal(c.snapshot().canConfirmDeletion, true);

  // The same reply for a session that no longer works proves nothing, so the request is kept.
  saved = receipt; discarded.length = 0;
  const closed = await fixture(t, { accountClosure: true, fetcher: async () => new Response('{}', { status: 401 }),
    receiptCustody: async () => ({ createReceipt: async () => fresh, receipts: { load: async () => saved, save: async () => {}, discard: async value => { discarded.push(value); } } }) },
  () => new Response(JSON.stringify({ error: { code: 'account_disabled' } }), { status: 403 }));
  const kept = createAccountLifecycleController(closed.host.context); t.after(() => kept.dispose());
  await kept.initialize(); await kept.checkStatus();
  assert.deepEqual(discarded, []); assert.equal(kept.snapshot().deletionAvailable, false);
});

test('before confirming, the app lists every workout, and confirms nothing if it cannot', async t => {
  let saved = null, failing = true; const prepared = [], sent = [];
  const grant = { purpose: 'account_delete', method: 'password', grant: 'g'.repeat(43), expiresAt: '2099-01-01T00:00:00Z' };
  const s = await fixture(t, { accountClosure: true,
    prepareDeviceData: async (...scope) => { prepared.push(scope); },
    receiptCustody: async () => ({ createReceipt: async () => receipt, receipts: { load: async () => saved, save: async value => { saved = value; } } }) },
  (pathname, init) => {
    sent.push(pathname);
    if (pathname === '/v1/me/settings') return json(configured);
    if (pathname === '/v1/me/deletion-requests') return json(waiting);
    if (pathname === '/v1/me/account-action-grants') return json(grant);
    if (pathname.endsWith('/confirm')) return json(disabled);
    if (pathname === '/v1/history') {
      const before = new URL(s.calls.at(-1).url).searchParams.get('before');
      if (before && failing) throw Error('offline');
      return json(before ? { items: [{ id: 'workout-1', status: 'completed' }], nextBefore: null } : { items: [{ id: 'workout-2', status: 'active' }], nextBefore: 'page-2' });
    }
    return assert.fail(pathname);
  });
  const c = createAccountLifecycleController(s.host.context); t.after(() => c.dispose());
  await c.initialize(); await c.requestDeletion(); sent.length = 0;
  await c.confirmDeletion('synthetic-password', 'DELETE');
  assert.deepEqual(sent, ['/v1/history', '/v1/history']); assert.deepEqual(prepared, []);
  assert.match(c.snapshot().message, /nothing was deleted. Try again/); assert.equal(c.snapshot().canConfirmDeletion, true); assert.equal(c.snapshot().receiptCurrent, true);
  failing = false; sent.length = 0;
  await c.confirmDeletion('synthetic-password', 'DELETE');
  assert.deepEqual(prepared, [['account-a', origin, [{ id: 'workout-2', status: 'active' }, { id: 'workout-1', status: 'completed' }]]]);
  assert.deepEqual(sent.slice(-2), ['/v1/me/account-action-grants', `/v1/me/deletion-requests/${receipt.requestId}/confirm`]);
  assert.equal(s.host.cleanupSnapshot().status, 'complete'); assert.ok(s.effects.includes('device'));
});

test('a phone whose request the server no longer knows can still be cleared, by choice, and again after a failure', async t => {
  const parts = ['features/training/pendingSets.ts', 'reminders/choices.ts', 'reminders/native.ts', 'health/cleanup.ts', 'features/baseline/store.ts'].map(name => path.join(root, name));
  t.after(() => parts.forEach(file => modules.delete(file)));
  const cleared = []; let failing = 'reminders', listed = true;
  const part = name => async accountId => { if (failing === name) throw new Error('synthetic phone failure'); cleared.push([name, accountId]); return name === 'sets' ? listed : undefined; };
  [{ clearPendingSets: part('sets') }, { createReminderChoices: () => ({ clear: part('times') }) },
    { createNativeReminders: () => ({ cancelAll: part('reminders') }) }, { clearHealthReading: part('health') },
    { createBaselineStore: () => ({ clear: part('baseline') }) }]
    .forEach((exports, index) => modules.set(parts[index], { exports }));
  let reply = () => new Response('{}', { status: 503 });
  const { options } = signedOutOptions();
  const selected = await openSignedOutLifecycleRecovery({ ...options, fetcher: async () => reply() });
  const c = createAccountLifecycleController(selected.context); t.after(() => { c.dispose(); selected.dispose(); });
  await c.initialize(); await c.clearDevice(); await c.checkStatus();
  assert.equal(c.snapshot().canClearDevice, false); await c.clearDevice(); assert.deepEqual(cleared, []);
  // An older database was put back, so the server knows the account is closed but not this receipt.
  reply = () => new Response('{}', { status: 401 });
  await c.checkStatus();
  assert.equal(c.snapshot().canClearDevice, true); assert.match(c.snapshot().message, /can’t confirm this request any more/); assert.deepEqual(cleared, []);
  await c.clearDevice();
  assert.match(c.snapshot().message, /^Some data may still be on this phone: scheduled reminders, .*Settings\. Try again\.$/); assert.equal(c.snapshot().canClearDevice, true);
  assert.deepEqual(cleared.map(([name]) => name).sort(), ['baseline', 'health', 'sets', 'times'], 'one failure does not stop the others');
  failing = null; cleared.length = 0; await c.clearDevice();
  assert.deepEqual(cleared.sort(), [['baseline', 'account-a'], ['health', 'account-a'], ['reminders', undefined], ['sets', 'account-a'], ['times', 'account-a']]);
  assert.match(c.snapshot().message, /no longer holds data/); assert.equal(c.snapshot().canClearDevice, false);
  // Every one of the five can be the one that fails.
  for (failing of ['sets', 'times', 'health', 'baseline']) { await c.checkStatus(); await c.clearDevice(); assert.match(c.snapshot().message, /Try again/, failing); }
  // Another phone replaced and confirmed the request, so this one never listed its sets and cannot say that all are gone.
  failing = null; listed = false; await c.checkStatus(); await c.clearDevice();
  assert.equal(c.snapshot().message, 'Form cleared what it knows about on this phone. It has no full list of workout sets that never sent, so some may still be stored here.');
  assert.equal(c.snapshot().canClearDevice, false); assert.equal(c.snapshot().phase, 'ready');
  reply = () => json(disabled); await c.checkStatus();
  assert.match(c.snapshot().message, /^Your account is closed\..*It has no full list of workout sets/); assert.doesNotMatch(c.snapshot().message, /open it again/);
  failing = 'health'; await c.checkStatus(); assert.match(c.snapshot().message, /place in Apple Health, which can include readings it never sent\. Close the app, open it again.*no full list/);
  reply = () => new Response('{}', { status: 401 });
  // A request that is known and not confirmed offers no clearing.
});

test('a verified phone account can delete without password or export access, only for its saved request', async t => {
  const method = 'phone', challengeId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const challengePath = initiatePath + '/' + receipt.requestId + '/challenge';
  const options = { ...configured, identity: { signInMethods: [method] },
    capabilities: { accountDeletion: { supported: true, reauthentication: method, activeAppleSubscription: true } },
    stagedAccountLifecycle: { ...configured.stagedAccountLifecycle, export: true, passwordActionReauthentication: false, phoneActionReauthentication: true } };
  const s = await closureFixture(t, { deliverExport: async () => assert.fail(), responses: {
    '/v1/me/settings': () => json(options), [initiatePath]: () => json({ ...waiting, reauthentication: method }),
    [challengePath]: () => json({ method, challengeId }), [grantPath]: () => json({ ...grant, method }),
    [confirmPath]: () => json({ ...disabled, reauthentication: method }),
  } });
  assert.equal(s.host.context.activeAppleSubscription, true);
  await s.controller.requestDeletion();
  assert.equal(s.controller.exportBeforeDeletion(), null);
  await assert.rejects(s.host.context.api.challenge('different', method), /lifecycle_action_unavailable/);
  await assert.rejects(s.host.context.api.grant('account_delete', 'ignored'), /lifecycle_action_unavailable/);
  await s.controller.confirmDeletion('123456', 'DELETE');
  assert.equal(s.calls.length, 2);
  await s.controller.sendCode();
  await s.controller.confirmDeletion('123456', 'DELETE');
  assert.deepEqual(s.order.slice(5), [challengePath, grantPath, confirmPath]);
  assert.deepEqual(JSON.parse(s.calls[3].init.body), { purpose: 'account_delete', requestId: receipt.requestId, proof: { challengeId, method, code: '123456' } });
  assert.equal(s.host.cleanupSnapshot().status, 'complete');
});
