import assert from 'node:assert/strict';
import test from 'node:test';
import { createSourceAccountClosure, type SourceAccountClosureInput } from '../../src/lifecycle/account-closure.js';
import { issueLocalPurgeAuthority } from '../../src/lifecycle/purge-executor.js';
import { AccountLifecycle, lifecyclePolicy } from '../../src/lifecycle/service.js';
import { A, B, requestId, source26Fixture, statusSecret, type Source26Fixture } from '../lifecycle-reauthentication-fixture.js';

function inputs(f: Source26Fixture, delivered: (code: string) => void = () => assert.fail('unexpected delivery')): SourceAccountClosureInput {
  const { witness, continuity, adapters } = f.compose();
  return { configuration: { mode: 'source-only', cohort: 'local-account-closure-v1' }, db: f.db,
    authority: f.authority, witness, continuity, adapters, keys: f.keys, custodian: f.custodian, transport: f.transport,
    clock: f.now, delivery: { start(request) {
      delivered(request.code);
      return { settled: Promise.resolve({ challengeId: request.challengeId, method: request.method,
        subjectDigest: request.subjectDigest, disposition: 'accepted' as const }), cancel: async () => {} };
    } } };
}
const confirmation = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' } as const;
const ready = { entries: [{ requestId, sequence: 1, state: 'ready_for_local_purge' }], nextSequence: null };
const held = { entries: [{ requestId, sequence: 1, state: 'held' }], nextSequence: null };
const completed = ['activity', 'body', 'bugIntake', 'form_training_history', 'phone_challenges', 'progressComparison', 'trainingFeedback', 'usage_limits'];

function seed(f: Source26Fixture) {
  const { db } = f;
  for (const { accountId: id, authUserId, sessionId } of [A, B]) {
    db.prepare('INSERT INTO activity_state(account_id,generation) VALUES(?,0)').run(id);
    db.prepare('INSERT INTO feedback_state VALUES(?,0,0)').run(id);
    db.prepare("INSERT INTO progress_comparison_identities VALUES(?,'identity','activity','source','item',1,1,'withdrawn',NULL,'synthetic')").run(id);
    db.prepare("INSERT INTO usage_accounts VALUES(?,'policy')").run(id);
    db.prepare("INSERT INTO usage_periods VALUES(?,'period',0,10)").run(id);
    db.prepare("INSERT INTO usage_reservations VALUES(?,?,'period',?,?,0,'op','key','intent','subject','fingerprint','policy','settled',1,NULL,NULL)")
      .run(id, id, authUserId, sessionId);
    db.prepare("INSERT INTO usage_charges VALUES(?,'coach_messages',1,1)").run(id);
    db.prepare("INSERT INTO usage_dispatches VALUES(?,'stage',0,1)").run(id);
    db.prepare("INSERT INTO usage_economics VALUES(?,0,'provider','model','source','missing','{}','unconfigured')").run(id);
    db.prepare("INSERT INTO bug_intake_reports VALUES(?,'id','intent','{}','synthetic','received',NULL,NULL)").run(id);
    db.prepare("INSERT INTO bug_intake_keys VALUES(?,'key','intent','id')").run(id);
    db.prepare("INSERT INTO body_manual_measurements VALUES(?,?,'waist',1,'cm','cm','2026-01-01',NULL,'synthetic')").run(id, id);
    db.prepare("INSERT INTO body_manual_receipts VALUES(?,'measurement','hash',?,'create')").run(id, id);
    db.prepare("INSERT INTO body_manual_retention_decisions VALUES(?,'decision',?,?,0,'granted',1,'hash','grant','synthetic','synthetic')")
      .run(id, authUserId, sessionId);
    db.prepare("INSERT INTO body_manual_retention_receipts VALUES(?,'grant','intent','decision','{}','synthetic')").run(id);
    db.prepare("INSERT INTO body_manual_retention_attributions VALUES(?,'measurement',?,'decision',1,'hash','synthetic')").run(id, id);
    db.prepare("INSERT INTO apple_purchase_owners VALUES(?,?,'synthetic','Sandbox',1)").run(id, id);
  }
  db.prepare("INSERT INTO phone_challenges VALUES('unbound','+15555550128','binding','start','pending',NULL,1,2,1,1,0,NULL,NULL)").run();
}

test('confirmed action survives reopen, scopes local work, preserves receipts and keeps Apple dispatch separate', async t => {
  const f = source26Fixture(t);
  seed(f); f.phone();
  const b = f.bBytes();
  let code = '';
  const source = createSourceAccountClosure(inputs(f, value => { code = value; }));
  source.lifecycle.initiate(A, 'request', { ...confirmation, requestId, statusSecret });
  assert.deepEqual(source.restartPage(), { entries: [], nextSequence: null });
  assert.throws(() => source.resumeLocal(requestId));
  const purpose = 'account_delete';
  const challenge = await source.issueChallenge(A, { purpose, method: 'phone_action_code', requestKey: 'closure-code' });
  const { grant } = source.verifyChallenge(A, { challengeId: challenge.challengeId, purpose, code });
  assert.throws(() => source.confirmDeletion(B, { requestId, grant }));
  f.advance(1000);
  assert.equal(source.confirmDeletion(A, { requestId, grant }).disabled, true);
  assert.equal(f.providerCaptures(), 1);
  assert.throws(() => source.confirmDeletion(A, { requestId, grant }));
  f.reopen();
  const reopened = createSourceAccountClosure(inputs(f));
  assert.deepEqual(reopened.restartPage(), ready);
  assert.deepEqual(reopened.restartPage(1), { entries: [], nextSequence: null });
  assert.throws(() => reopened.restartPage(2));
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
  const receipt = reopened.resumeLocal(requestId);
  assert.equal(receipt.phase, 'pending_external');
  assert.equal(receipt.complete, false); assert.equal(receipt.localPurged, false);
  assert.equal(receipt.billingCancellation, 'not_performed');
  assert.deepEqual(receipt.steps.filter(s => s.status === 'complete').map(s => s.category).sort(), completed);
  assert.deepEqual(receipt.steps.filter(s => s.status === 'retained').map(s => s.category), ['auth_identity', 'purchase_proofs']);
  assert.deepEqual(receipt.steps.filter(s => s.status === 'pending').map(s => s.category), ['backups', 'community', 'providers']);
  assert.throws(() => reopened.lifecycle.status(requestId, 'x'.repeat(43)));
  assert.deepEqual(reopened.lifecycle.status(requestId, statusSecret), receipt);
  assert.throws(() => reopened.resumeLocal(requestId));
  f.reopen();
  const final = createSourceAccountClosure(inputs(f));
  assert.deepEqual(final.restartPage(), { entries: [{ requestId, sequence: 1, state: 'pending_external' }], nextSequence: null });
  assert.deepEqual(final.localCompletion(requestId)?.completedCategories.slice().sort(), completed);
  for (const table of ['documents', 'activity_state', 'feedback_state', 'progress_comparison_identities', 'usage_accounts',
    'usage_periods', 'usage_reservations', 'bug_intake_keys', 'bug_intake_reports', 'body_manual_measurements',
    'body_manual_receipts', 'body_manual_retention_decisions', 'body_manual_retention_receipts', 'body_manual_retention_attributions'])
    assert.deepEqual(f.db.prepare(`SELECT account_id FROM ${table}`).all(), [{ account_id: B.accountId }], table);
  for (const table of ['bug_intake_suppression', 'usage_suppressions'])
    assert.deepEqual(f.db.prepare(`SELECT account_id,epoch FROM ${table}`).all(), [{ account_id: A.accountId, epoch: 1 }], table);
  assert.deepEqual(f.db.prepare('SELECT id FROM phone_challenges').all(), [{ id: 'unbound' }]);
  for (const table of ['usage_charges', 'usage_dispatches', 'usage_economics'])
    assert.deepEqual(f.db.prepare(`SELECT reservation_id FROM ${table}`).all(), [{ reservation_id: B.accountId }]);
  assert.ok(f.db.prepare('SELECT 1 FROM apple_purchase_owners WHERE account_id=?').get(A.accountId));
  assert.ok(f.db.prepare('SELECT 1 FROM "user" WHERE id=?').get(A.authUserId));
  assert.equal(f.providerPosts(), 0);
  const intent = f.db.prepare('SELECT intent_id FROM account_provider_revocation_intents').get() as { intent_id: string };
  assert.equal((await final.attemptOne(intent.intent_id, 'synthetic-closure-attempt')).state, 'acknowledged');
  assert.equal(final.providerCompletion(intent.intent_id).status, 'qualifying');
  assert.equal(f.providerPosts(), 1);
  assert.ok(f.db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId='apple'").get(A.authUserId));
  assert.equal(final.lifecycle.status(requestId, statusSecret).complete, false);
  assert.equal(f.bBytes(), b);
});

async function confirmPassword(f: Source26Fixture, source: { lifecycle: AccountLifecycle }) {
  f.db.prepare("INSERT INTO account(id,accountId,providerId,userId,password,createdAt,updatedAt) VALUES('credential-a','credential-a','credential',?,'synthetic',1,1)")
    .run(A.authUserId);
  source.lifecycle.initiate(A, 'request', { ...confirmation, requestId, statusSecret });
  const input = { purpose: 'account_delete', password: 'synthetic' } as const;
  await assert.rejects(source.lifecycle.issueGrant(A, input, async () => false));
  const { grant } = await source.lifecycle.issueGrant(A, input, async () => true);
  source.lifecycle.confirm(A, requestId, { ...confirmation, grant });
}

test('password confirmation preserves unresolved usage and cannot override a retained step', async t => {
  const f = source26Fixture(t);
  seed(f);
  f.db.prepare("UPDATE usage_reservations SET state='unknown' WHERE account_id=?").run(A.accountId);
  const source = createSourceAccountClosure(inputs(f));
  await confirmPassword(f, source);
  const retention = f.db.prepare("UPDATE account_deletion_steps SET retain_until_ms=? WHERE request_id=? AND category='body'");
  retention.run(f.now() + 1000, requestId);
  assert.deepEqual(source.restartPage(), held);
  assert.throws(() => source.resumeLocal(requestId));
  const capability = issueLocalPurgeAuthority(source.lifecycle, { requestId, operationId: 'other-caller' });
  assert.throws(() => source.lifecycle.purgeLocal(capability));
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
  retention.run(null, requestId);
  assert.deepEqual(source.restartPage(), ready);
  assert.equal(source.resumeLocal(requestId).steps.find(s => s.category === 'usage_limits')?.status, 'pending');
  assert.ok(f.db.prepare('SELECT 1 FROM usage_charges WHERE reservation_id=?').get(A.accountId));
  assert.equal(f.db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId='credential'").get(A.authUserId), undefined);
  assert.equal(f.providerPosts(), 0);
});

test('independent disable without main proof stays held after recovery, even with an existing request', t => {
  const f = source26Fixture(t);
  f.initiate();
  f.authority.recordDisable({ accountId: A.accountId, authUserId: A.authUserId, epoch: 1, requestId, disabledAtMs: f.now() });
  const missing = '44444444-4444-4444-8444-444444444444';
  f.authority.recordDisable({ accountId: B.accountId, authUserId: B.authUserId, epoch: 1, requestId: missing, disabledAtMs: f.now() });
  f.reopen();
  const source = createSourceAccountClosure(inputs(f));
  assert.deepEqual(source.restartPage(), { entries: [...held.entries, { requestId: missing, sequence: 2, state: 'held' }], nextSequence: null });
  assert.throws(() => source.resumeLocal(requestId));
  assert.throws(() => source.resumeLocal(missing));
  assert.throws(() => source.lifecycle.assertActive(A));
  assert.throws(() => source.lifecycle.assertActive(B));
  assert.equal(f.db.prepare('SELECT account_id FROM documents').all().length, 2);
  assert.equal(f.providerCaptures(), 0); assert.equal(f.providerPosts(), 0);
});

test('a legacy password confirmation without provider capture cannot silently adopt the new executor', async t => {
  const f = source26Fixture(t);
  await confirmPassword(f, { lifecycle: new AccountLifecycle(f.db, f.adapters(f.db), f.authority, f.now) });
  f.reopen();
  const source = createSourceAccountClosure(inputs(f));
  assert.deepEqual(source.restartPage(), held);
  assert.throws(() => source.resumeLocal(requestId));
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
  assert.equal(f.providerCaptures(), 0); assert.equal(f.providerPosts(), 0);
});

test('false adapter success rolls back the local transaction and cannot create evidence', async t => {
  const f = source26Fixture(t);
  seed(f);
  const input = inputs(f);
  const source = createSourceAccountClosure({ ...input, adapters: input.adapters.map(adapter => adapter.category === 'bugIntake'
    ? { ...adapter, purge: () => ({ status: 'complete' as const }) } : adapter) });
  await confirmPassword(f, source);
  assert.throws(() => source.resumeLocal(requestId));
  assert.deepEqual(source.restartPage(), ready);
  assert.ok(f.db.prepare('SELECT 1 FROM documents WHERE account_id=?').get(A.accountId));
  assert.equal(f.db.prepare('SELECT 1 FROM account_deletion_evidence_operations').get(), undefined);
  f.unavailable();
  assert.throws(() => source.restartPage());
  assert.throws(() => source.resumeLocal(requestId));
});

test('rejects partial or ambiguous installations, shadow tables and unregistered schema before binding', t => {
  const f = source26Fixture(t), input = inputs(f);
  const extra = { ...input.configuration, enabled: true };
  assert.throws(() => createSourceAccountClosure({ ...input, configuration: extra }));
  assert.throws(() => createSourceAccountClosure({ ...input, adapters: input.adapters.slice(1) }));
  assert.throws(() => createSourceAccountClosure({ ...input, adapters: [...input.adapters, input.adapters[0]!] }));
  f.db.exec('CREATE TEMP TABLE documents(account_id TEXT)');
  assert.throws(() => createSourceAccountClosure(input));
  f.reopen();
  f.db.exec('CREATE TABLE synthetic_extra(account_id TEXT REFERENCES form_accounts(id) ON DELETE CASCADE)');
  const changed = inputs(f);
  assert.throws(() => createSourceAccountClosure(changed));
});
