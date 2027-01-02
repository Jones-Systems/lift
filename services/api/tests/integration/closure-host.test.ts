import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { Domain } from '../../src/domain.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createSourceAccountModules, createSourceTrainingLifecycleAdapters } from '../../src/integration/account-modules/index.js';
import { openSourceClosureStorage, type SourceClosureConfiguration, type SourceClosureStorage } from '../../src/integration/closure/index.js';
import { bindSuppressionAuthority, subjectEligibility } from '../../src/lifecycle/guards.js';
import { createSourceRequestFactories } from '../../src/lifecycle/request-factories.js';
import { lifecyclePolicy } from '../../src/lifecycle/service.js';
import { A, B, requestId, source26Fixture, statusSecret, type Source26Fixture } from '../lifecycle-reauthentication-fixture.js';
import { suppressionLedger } from './account-modules/fixture.js';

const intent = { requestId, statusSecret, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' } as const;
const password = { purpose: 'account_delete', password: 'synthetic-closure' } as const;
const invalid = { code: 'account_closure_configuration_invalid' };

function config(f: Source26Fixture) {
  const sourceAccountClosure: SourceClosureConfiguration = {
    mode: 'source-only', cohort: 'local-account-closure-v1', recordPath: f.recordPath,
    readGeneration: db => db.name === f.path
      ? { mainStoreId: 'synthetic-action-main', databaseGeneration: 'generation-one', witnessRevision: 1 } : null,
    keys: f.keys, clock: f.now, custodian: f.custodian, transport: f.transport,
    delivery: { start: () => assert.fail('password routes must never dispatch action codes') },
  };
  return { dbPath: f.path, lifecycle: { ledger: f.authority }, sourceAccountClosure };
}

async function open(f: Source26Fixture, publicStagedLifecycleEnabled = false) {
  f.closeMain();
  const storage = await openSourceClosureStorage({ ...config(f), publicStagedLifecycleEnabled });
  assert.ok(storage);
  f.adopt(storage.db);
  return storage;
}

// Mirror the server's installed-table path with no request modules enabled.
function installed(storage: SourceClosureStorage, f: Source26Fixture) {
  const { db } = storage;
  bindSuppressionAuthority(db, f.authority);
  const writer = createCanonicalAccountWriter(db);
  const factories = createSourceRequestFactories({ db, lifecycle: writer.lifecycle, purgeReadiness: writer.purgeReadiness,
    configuration: { mode: 'source-only' }, subjectEligibilityFor: actor => id => subjectEligibility(db, actor, id) });
  const adapters = [...factories.adapters, ...createSourceAccountModules(db, writer.lifecycle).adapters,
    ...createSourceTrainingLifecycleAdapters(db, new Domain(db), writer)];
  return { writer, adapters };
}

function credential(f: Source26Fixture) {
  f.db.prepare(`INSERT INTO account(id,accountId,providerId,userId,password,createdAt,updatedAt)
    VALUES('closure-credential','closure-credential','credential',?,?,1,1)`).run(A.authUserId, password.password);
}

test('closure selection is inert by default and rejects mixed storage, authority and provider bindings before open', async t => {
  const f = source26Fixture(t, 26, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  const dbPath = join(f.main, 'unselected.sqlite');
  assert.equal(await openSourceClosureStorage({ dbPath, publicStagedLifecycleEnabled: true }), null);
  const base = { ...config(f), dbPath };
  const extra = { ...base.sourceAccountClosure, localAbsence: [] };
  const unbounded = { ...base.sourceAccountClosure, transport: {} } as SourceClosureConfiguration;
  for (const value of [
    { ...base, sourceAccountClosure: extra }, { ...base, sourceAccountClosure: unbounded }, { ...base, runtimeOwner: {} },
    { ...base, lifecycle: { ledger: suppressionLedger().ledger } },
    { ...base, lifecycle: { ledger: f.authority, adapters: [] } },
    { ...base, sourceManualRetention: 'selected-migration-23' },
    { ...base, sourceAccountClosure: { ...base.sourceAccountClosure, recordPath: join(f.main, 'record.json') } },
  ]) await assert.rejects(openSourceClosureStorage(value), invalid);
  f.keyState.missing = true;
  await assert.rejects(openSourceClosureStorage(base), { code: 'action_reauthentication_held' });
  assert.equal(existsSync(dbPath), false);
});

test('Source26 admission needs the already bound authority, full module set and independent generation', async t => {
  const f = source26Fixture(t, 25, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  const storage = await open(f);
  assert.equal(storage.migrationBackups.length, 1);
  assert.deepEqual(f.db.prepare('SELECT max(version) AS n FROM form_migrations').get(), { n: 26 });
  const { writer, adapters } = installed(storage, f);
  bindSuppressionAuthority(f.db, suppressionLedger().ledger);
  assert.throws(() => storage.compose(writer, adapters), { code: 'account_closure_held' });
  bindSuppressionAuthority(f.db, f.authority);
  assert.throws(() => storage.compose(writer, adapters.slice(1)), { code: 'lifecycle_local_absence_held' });
  const reopened = await open(f);
  const modules = installed(reopened, f);
  f.unavailable();
  assert.throws(() => reopened.compose(modules.writer, modules.adapters), { code: 'action_reauthentication_held' });
  assert.equal(f.providerPosts(), 0);
});

test('an independent disable ahead of main cannot replay Body suppression or reconstruct confirmation on mount', async t => {
  const f = source26Fixture(t);
  f.initiate();
  f.db.prepare("INSERT INTO body_manual_measurements VALUES(?,?,'waist',1,'cm','cm','2026-01-01',NULL,'synthetic')")
    .run('synthetic-body', A.accountId);
  f.authority.recordDisable({ accountId: A.accountId, authUserId: A.authUserId, epoch: 1, requestId, disabledAtMs: f.now() });
  const storage = await open(f, true);
  const { writer, adapters } = installed(storage, f);
  assert.throws(() => storage.compose(writer, adapters), { code: 'account_closure_held' });
  assert.ok(f.db.prepare('SELECT 1 FROM body_manual_measurements WHERE account_id=?').get(A.accountId));
  assert.deepEqual(f.db.prepare('SELECT phase,verified_at_ms FROM account_deletion_requests WHERE id=?').get(requestId),
    { phase: 'awaiting_reauthentication', verified_at_ms: null });
  assert.throws(() => writer.lifecycle.assertActive(A), { code: 'account_disabled' });
  assert.equal(f.providerCaptures(), 0);
});

test('a main-only disable cannot silently adopt an empty ledger', async t => {
  const f = source26Fixture(t, 26, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  f.initiate();
  f.db.prepare("UPDATE account_lifecycle SET state='disabled',epoch=1,disabled_at_ms=?,suppression_seq=1 WHERE account_id=?")
    .run(f.now(), A.accountId);
  const storage = await open(f, true);
  const { writer, adapters } = installed(storage, f);
  assert.throws(() => storage.compose(writer, adapters), { code: 'account_closure_held' });
  assert.equal(f.authority.currentSequence(), 0);
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
});

test('password confirmation and secret status stay separate from internal restart, local work and provider dispatch', async t => {
  const f = source26Fixture(t);
  credential(f);
  const storage = await open(f, true);
  const { writer, adapters } = installed(storage, f);
  const host = storage.compose(writer, adapters);
  assert.throws(() => storage.compose(writer, adapters));
  const { requests, maintenance } = host;
  assert.ok(requests);
  assert.deepEqual(Object.keys(host).sort(), ['lifecycle', 'maintenance', 'requests']);
  assert.deepEqual(Object.keys(requests).sort(), ['confirm', 'consumeExportGrant', 'initiate', 'issueGrant', 'status']);
  assert.deepEqual(Object.keys(maintenance).sort(), ['restartPage', 'resumeLocal']);
  const body = host.lifecycle.adapters.find(adapter => adapter.category === 'body')!;
  assert.throws(() => f.db.transaction(() => body.suppress(A.accountId, 1)).immediate(), { code: 'canonical_writer_unproved' });
  const other = f.bBytes();
  assert.equal(requests.initiate(A, 'closure-intent', intent).phase, 'awaiting_reauthentication');
  assert.throws(() => maintenance.resumeLocal(requestId), { code: 'suppression_required' });
  await assert.rejects(requests.issueGrant(A, password, async () => false), { code: 'action_reauthentication_failed' });
  const { grant } = await requests.issueGrant(A, password, async () => true);
  const proof = { grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' } as const;
  assert.throws(() => requests.confirm(B, requestId, proof), { code: 'not_found' });
  const disabled = requests.confirm(A, requestId, proof);
  assert.equal(disabled.phase, 'disabled_pending_purge');
  assert.equal(disabled.complete, false);
  assert.throws(() => host.lifecycle.assertActive(A));
  assert.equal(f.providerCaptures(), 1);
  assert.throws(() => requests.status(requestId, 'x'.repeat(43)), { code: 'status_receipt_invalid' });
  assert.deepEqual(requests.status(requestId, statusSecret), disabled);
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
  const reopened = await open(f);
  const modules = installed(reopened, f);
  const internal = reopened.compose(modules.writer, modules.adapters);
  assert.equal(internal.requests, undefined);
  assert.deepEqual(internal.maintenance.restartPage(), {
    entries: [{ requestId, sequence: 1, state: 'ready_for_local_purge' }], nextSequence: null,
  });
  const receipt = internal.maintenance.resumeLocal(requestId);
  assert.equal(receipt.phase, 'pending_external');
  assert.equal(receipt.complete, false);
  assert.equal(receipt.localPurged, false);
  assert.equal(receipt.billingCancellation, 'not_performed');
  assert.equal(receipt.steps.find(s => s.category === 'providers')?.status, 'pending');
  assert.equal(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId), undefined);
  assert.throws(() => internal.maintenance.resumeLocal(requestId));
  assert.equal(f.providerPosts(), 0);
  assert.equal(f.bBytes(), other);
});

test('lost continuity holds a previously granted password confirmation before independent disable', async t => {
  const f = source26Fixture(t, 26, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  credential(f);
  const storage = await open(f, true);
  const { writer, adapters } = installed(storage, f);
  const { requests, maintenance } = storage.compose(writer, adapters);
  assert.ok(requests);
  requests.initiate(A, 'closure-intent', intent);
  const { grant } = await requests.issueGrant(A, password, async () => true);
  bindSuppressionAuthority(f.db, suppressionLedger().ledger);
  assert.throws(() => requests.status(requestId, statusSecret), { code: 'account_closure_held' });
  bindSuppressionAuthority(f.db, f.authority);
  f.unavailable();
  assert.throws(() => requests.confirm(A, requestId, { grant, confirmation: 'delete_whole_account', policyVersion: lifecyclePolicy }));
  assert.equal(f.authority.lookup(A.accountId), null);
  assert.equal(f.providerCaptures(), 0);
  assert.equal(requests.status(requestId, statusSecret).disabled, false);
  assert.throws(() => maintenance.restartPage());
  assert.throws(() => maintenance.resumeLocal(requestId));
});
