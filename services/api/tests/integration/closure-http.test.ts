import assert from 'node:assert/strict';
import { chmodSync, copyFileSync } from 'node:fs';
import test from 'node:test';
import { lifecyclePolicy } from '../../src/lifecycle/service.js';
import { createServer, type FormServer, type ServerConfig } from '../../src/server.js';
import { requestId, source26Fixture, statusSecret, type Source26Fixture } from '../lifecycle-reauthentication-fixture.js';
import { emails, login, origin, password, request, secret, type User } from '../runtime-modules/fixture.js';
import { disable } from '../runtime-modules/lifecycle-fixture.js';
import { copySeededStorageTemplateWithState } from '../template-db.js';

const enabled = { publicStagedLifecycleEnabled: true };
const confirmation = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
const intent = { requestId, statusSecret, ...confirmation };
const statusPath = '/v1/account-deletion/status';

async function withServer<T>(f: Source26Fixture, options: Pick<ServerConfig, 'publicStagedLifecycleEnabled'>,
  run: (server: FormServer) => Promise<T>): Promise<T> {
  f.closeMain();
  const server = await createServer({
    dbPath: f.path, baseURL: origin, secret, registration: { mode: 'allowlist', emails: [emails[0]] },
    lifecycle: { ledger: f.authority }, ...options,
    sourceAccountClosure: {
      mode: 'source-only', cohort: 'local-account-closure-v1', recordPath: f.recordPath,
      readGeneration: db => db.name === f.path
        ? { mainStoreId: 'synthetic-action-main', databaseGeneration: 'generation-one', witnessRevision: 1 } : null,
      keys: f.keys, clock: f.now, custodian: f.custodian, transport: f.transport,
      delivery: { start: () => assert.fail('password requests must not dispatch action codes') },
    },
  });
  try {
    f.adopt(server.db);
    return await run(server);
  } finally { await server.close(); }
}

async function receipt(server: FormServer, id: string, token: string) {
  const response = await server.handleRequest(new Request(origin + statusPath, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `DeletionReceipt ${token}` },
    body: JSON.stringify({ requestId: id }),
  }), '127.0.0.1');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  return response;
}

async function denied(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal((await response.json() as { error: { code: string } }).error.code, code);
}

async function seedClosureUser(f: Source26Fixture): Promise<User> {
  f.closeMain();
  return copySeededStorageTemplateWithState<User>(f.path, 'closure-http-source26-user0', async templatePath => {
    const server = await createServer({
      dbPath: f.path, baseURL: origin, secret, registration: { mode: 'allowlist', emails: [emails[0]] },
      lifecycle: { ledger: f.authority },
      sourceAccountClosure: {
        mode: 'source-only', cohort: 'local-account-closure-v1', recordPath: f.recordPath,
        readGeneration: db => db.name === f.path
          ? { mainStoreId: 'synthetic-action-main', databaseGeneration: 'generation-one', witnessRevision: 1 } : null,
        keys: f.keys, clock: f.now, custodian: f.custodian, transport: f.transport,
        delivery: { start: () => assert.fail('password requests must not dispatch action codes') },
      },
    });
    let user: User;
    try { user = await login(server, emails[0], true); }
    finally { await server.close(); }
    copyFileSync(f.path, templatePath);
    chmodSync(templatePath, 0o600);
    return user;
  });
}

test('selecting Source26 alone leaves both authenticated initiation and receipt lookup disabled', async t => {
  const f = source26Fixture(t, 26, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  const user = await seedClosureUser(f);
  await withServer(f, {}, async server => {
    const settings = await request(server, '/v1/me/settings', user);
    assert.equal(settings.status, 200);
    const { stagedAccountLifecycle } = await settings.json() as { stagedAccountLifecycle: { initiation: boolean } };
    assert.equal(stagedAccountLifecycle.initiation, false);
    await denied(await request(server, '/v1/me/deletion-requests', user, 'POST', intent, 'closure'),
      501, 'staged_account_lifecycle_unavailable');
    await denied(await receipt(server, requestId, statusSecret), 501, 'staged_account_lifecycle_unavailable');
    assert.equal(f.db.prepare('SELECT 1 FROM account_deletion_requests').get(), undefined);
  });
});

test('opted-in Source26 revokes the signed session and recovers the pending receipt after server restart', async t => {
  const f = source26Fixture(t);
  const user = await seedClosureUser(f);
  const saved = await withServer(f, enabled, async server => {
    const { response, requestId, statusSecret } = await disable(server, user);
    assert.equal(response.status, 200);
    const result = await response.json() as Record<string, unknown>;
    assert.equal(result.requestId, requestId);
    assert.equal(result.phase, 'disabled_pending_purge');
    assert.equal(result.disabled, true);
    assert.equal(result.complete, false);
    assert.equal(result.localPurged, false);
    assert.equal(result.billingCancellation, 'not_performed');
    assert.equal(result.accountId, undefined);
    assert.equal(result.statusSecret, undefined);
    assert.equal(f.authority.lookup(user.actor.accountId)?.requestId, requestId);
    await denied(await request(server, '/v1/me', user), 401, 'unauthenticated');
    return { requestId, statusSecret, result };
  });
  await withServer(f, enabled, async server => {
    await denied(await receipt(server, saved.requestId, 'x'.repeat(43)), 401, 'status_receipt_invalid');
    const recovered = await receipt(server, saved.requestId, saved.statusSecret);
    assert.equal(recovered.status, 200);
    assert.deepEqual(await recovered.json(), saved.result);
    assert.equal(f.authority.currentSequence(), 1);
    assert.equal(f.providerPosts(), 0);
  });
});

test('lost Source26 continuity blocks HTTP writes before suppression but preserves receipt-only status', async t => {
  const f = source26Fixture(t, 26, undefined, undefined, undefined, undefined, { sharedAuthority: true });
  const user = await seedClosureUser(f);
  await withServer(f, enabled, async server => {
    const initiate = () => request(server, '/v1/me/deletion-requests', user, 'POST', intent, 'closure');
    const issue = (purpose: 'account_delete' | 'account_export') =>
      request(server, '/v1/me/account-action-grants', user, 'POST', { purpose, password });
    const initiated = await initiate();
    assert.equal(initiated.status, 201);
    const pending = await initiated.json() as { phase: string; disabled: boolean };
    assert.equal(pending.phase, 'awaiting_reauthentication');
    assert.equal(pending.disabled, false);
    await denied(await request(server, statusPath, user, 'POST', { requestId }), 401, 'status_receipt_invalid');
    const [granted, exportResponse] = await Promise.all([issue('account_delete'), issue('account_export')]);
    assert.equal(granted.status, 201);
    const { grant } = await granted.json() as { grant: string };
    assert.equal(exportResponse.status, 201);
    const { grant: exportGrant } = await exportResponse.json() as { grant: string };

    f.unavailable();
    await denied(await initiate(), 503, 'lifecycle_evidence_held');
    await denied(await issue('account_delete'), 503, 'lifecycle_evidence_held');
    await denied(await request(server, '/v1/me/account-export', user, 'POST', { grant: exportGrant }),
      503, 'lifecycle_evidence_held');
    await denied(await request(server, `/v1/me/deletion-requests/${requestId}/confirm`, user, 'POST',
      { ...confirmation, grant }), 503, 'lifecycle_evidence_held');
    assert.deepEqual(f.db.prepare('SELECT count(*) AS issued, count(consumed_at_ms) AS consumed FROM account_action_grants WHERE account_id=?')
      .get(user.actor.accountId), { issued: 2, consumed: 0 });
    assert.equal(f.authority.lookup(user.actor.accountId), null);
    assert.equal((await request(server, '/v1/me', user)).status, 200);
    const recovered = await receipt(server, requestId, statusSecret);
    assert.equal(recovered.status, 200);
    assert.deepEqual(await recovered.json(), pending);
    assert.equal(f.providerPosts(), 0);
  });
});
