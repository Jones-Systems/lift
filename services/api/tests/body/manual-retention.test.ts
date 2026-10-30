import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { randomUUID, createHash } from 'node:crypto';
import { Hono } from 'hono';
import { DomainError } from '../../src/errors.js';
import { Domain } from '../../src/domain.js';
import { createManualMeasurements } from '../../src/body/measurements.js';
import { createBodyMeasurementRoutes, createManualRetentionRoutes } from '../../src/body/routes.js';
import { bodyCapabilities } from '../../src/body/index.js';
import { sourceManualRetentionMigration, manualRetentionOwnedTables } from '../../src/body/manual-retention-migration.js';
import { MANUAL_RETENTION_PROTOCOL, MANUAL_RETENTION_STATEMENT, MANUAL_RETENTION_STATEMENT_SHA256,
  MANUAL_RETENTION_STATEMENT_BINDING, formatManualRetentionHeader, parseManualRetentionHeader } from '../../src/body/manual-retention-contract.js';
import { appendSourceBodyMeasurementMigration, appendSourceManualRetentionMigration, appendSourceReportedLoadMigration, selectAccountModuleMigrations } from '../../src/integration/account-modules/migrations.js';
import { createCanonicalAccountWriter } from '../../src/integration/account-modules/canonical-writer.js';
import { createSourceTrainingLifecycleAdapters } from '../../src/integration/account-modules/index.js';
import { AccountLifecycle, lifecyclePolicy } from '../../src/lifecycle/service.js';
import { issueLocalPurgeAuthority } from '../../src/lifecycle/purge-executor.js';
import { hash } from '../../src/storage.js';
import { ACCOUNT_EXPORT_MAX_BYTES, buildAccountExport } from '../../src/lifecycle/export.js';
import type { AccountContext, ExportSnapshot } from '../../src/lifecycle/types.js';
import { seedHistoricalMeasurement } from './manual-retention-fixture.js';
import { baseMigrations, fixture } from '../integration/account-modules/fixture.js';

const input = { kind: 'waist', value: 30, unit: 'in', measuredOn: '2026-10-10' };
const grant = (decisionId = randomUUID()) => ({ decisionId, processing: 'manual_entry', purpose: 'personal_measurement_progress',
  choice: 'retain', statementId: MANUAL_RETENTION_STATEMENT.id, statementVersion: 1, statementSha256: MANUAL_RETENTION_STATEMENT_SHA256 });
const authority = (decisionId: string) => ({ protocol: MANUAL_RETENTION_PROTOCOL, decisionId, revision: 1, statementSha256: MANUAL_RETENTION_STATEMENT_SHA256 });
const full = appendSourceManualRetentionMigration(appendSourceBodyMeasurementMigration(selectAccountModuleMigrations({ mode: 'source-only',
  modules: 'usage-bug-training-feedback-source-prescription-and-board-correction' }, baseMigrations)));
function setup(t: TestContext, selected = true, load = false) {
  const f = fixture(); t.after(f.close);
  for (const migration of (load ? appendSourceReportedLoadMigration(full) : full).filter(entry => entry.version > 16 && (selected || entry.version !== 23))) {
    f.db.exec(migration.sql);
    f.db.prepare('INSERT INTO form_migrations VALUES(?,?,?)').run(migration.version, hash(migration.sql), 'synthetic');
  }
  const writer = createCanonicalAccountWriter(f.db);
  const measurements = createManualMeasurements(f.db, writer.lifecycle, undefined, selected ? 'selected-migration-23' : undefined);
  return { ...f, writer, measurements, retention: measurements.manualRetention! };
}
const code = (value: string) => ({ code: value });

test('grant/revoke receipts are immutable but replay observes fresh terminal current', t => {
  const f = setup(t), g = grant();
  assert.equal(f.retention.current(f.one, g.decisionId).current, null);
  const first = f.retention.grant(f.one, g, 'grant');
  assert.deepEqual(first.current, { decisionId: g.decisionId, state: 'granted', revision: 1, statement: MANUAL_RETENTION_STATEMENT_BINDING });
  assert.deepEqual(f.retention.grant(f.one, g, 'grant'), first);
  assert.throws(() => f.retention.grant(f.one, g, 'another-grant'), code('body_manual_retention_decision_exists'));
  const revoked = f.retention.revoke(f.one, g.decisionId, {}, 'revoke');
  assert.equal(revoked.current.revision, 2);
  const replay = f.retention.grant(f.one, g, 'grant');
  assert.deepEqual(replay.receipt, first.receipt); assert.deepEqual(replay.current, revoked.current);
  const delayed = f.retention.grant(f.one, g, 'delayed-grant');
  assert.equal(delayed.receipt.outcome, 'blocked_by_revocation'); assert.equal(delayed.receipt.decisionRevision, 2);
  assert.deepEqual(f.retention.revoke(f.one, g.decisionId, {}, 'revoke'), revoked);
  assert.throws(() => f.retention.grant(f.one, grant(), 'grant'), code('idempotency_conflict'));
  assert.throws(() => f.db.prepare('UPDATE body_manual_retention_receipts SET key=? WHERE account_id=?').run('changed', f.one.accountId));
  assert.throws(() => f.db.prepare("UPDATE body_manual_retention_decisions SET state='granted',revision=1 WHERE account_id=?").run(f.one.accountId));
  assert.equal(f.retention.grant(f.one, grant(), 'fresh-decision').current.state, 'granted');
});

test('revoke before grant stores a terminal revision1 tombstone without a statement', t => {
  const f = setup(t), g = grant();
  const revoked = f.retention.revoke(f.one, g.decisionId, {}, 'stop-before-grant');
  assert.deepEqual(revoked.current, { decisionId: g.decisionId, state: 'revoked', revision: 1, statement: null });
  const blocked = f.retention.grant(f.one, g, 'delayed');
  assert.equal(blocked.receipt.outcome, 'blocked_by_revocation'); assert.equal(blocked.receipt.decisionRevision, 1);
  assert.deepEqual(blocked.current, revoked.current);
  assert.throws(() => f.measurements.create(f.one, input, 'measurement', authority(g.decisionId)), code('body_manual_retention_required'));
});

test('measurement authority follows receipt lookup; attribution persists across revocation, deletion and replays', t => {
  const f = setup(t), g = grant();
  f.retention.grant(f.one, g, 'grant');
  const created = f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
  assert.equal(created.value, 76.2); assert.equal(Object.keys(created).length, 8);
  const receipt = f.db.prepare('SELECT * FROM body_manual_receipts WHERE account_id=? AND key=?').get(f.one.accountId, 'measurement') as { intent_hash: string };
  assert.equal(receipt.intent_hash, createHash('sha256').update(JSON.stringify({ operation: 'create', input })).digest('hex'));
  const attribution = f.db.prepare('SELECT * FROM body_manual_retention_attributions WHERE account_id=?').get(f.one.accountId);
  f.retention.revoke(f.one, g.decisionId, {}, 'revoke');
  assert.deepEqual(f.measurements.create(f.one, input, 'measurement'), created);
  const replacement = grant(); f.retention.grant(f.one, replacement, 'replacement');
  assert.deepEqual(f.measurements.create(f.one, input, 'measurement', authority(replacement.decisionId)), created);
  assert.deepEqual(f.db.prepare('SELECT * FROM body_manual_retention_attributions WHERE account_id=?').get(f.one.accountId), attribution);
  assert.throws(() => f.measurements.create(f.one, input, 'new', authority(g.decisionId)), code('body_manual_retention_required'));
  f.measurements.delete(f.one, created.id, {}, 'delete');
  assert.throws(() => f.measurements.create(f.one, input, 'measurement'), code('body_measurement_not_found'));
  assert.deepEqual(f.db.prepare('SELECT * FROM body_manual_retention_attributions WHERE account_id=?').get(f.one.accountId), attribution);
  assert.deepEqual(f.db.pragma('foreign_key_check'), []);
});

test('original receipt and new attribution are one rollback boundary', t => {
  const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
  f.db.exec("CREATE TRIGGER synthetic_attribution_failure BEFORE INSERT ON body_manual_retention_attributions BEGIN SELECT RAISE(ABORT,'synthetic rollback'); END;");
  assert.throws(() => f.measurements.create(f.one, input, 'measurement', authority(g.decisionId)), /synthetic rollback/);
  for (const table of ['body_manual_measurements', 'body_manual_receipts', 'body_manual_retention_attributions'])
    assert.equal((f.db.prepare(`SELECT count(*) n FROM ${table}`).get() as { n: number }).n, 0);
  f.db.exec('DROP TRIGGER synthetic_attribution_failure');
  assert.ok(f.measurements.create(f.one, input, 'measurement', authority(g.decisionId)).id);
  f.db.exec("CREATE TRIGGER synthetic_control_failure BEFORE INSERT ON body_manual_retention_receipts BEGIN SELECT RAISE(ABORT,'synthetic control rollback'); END;");
  const other = grant(); assert.throws(() => f.retention.grant(f.one, other, 'other'), /synthetic control rollback/);
  assert.equal(f.retention.current(f.one, other.decisionId).current, null);
  assert.throws(() => f.retention.revoke(f.one, g.decisionId, {}, 'stop'), /synthetic control rollback/);
  assert.equal(f.retention.current(f.one, g.decisionId).current?.state, 'granted');
});

test('legacy matching receipt replays without grant and stays unattributed; new writes fail without selected23', t => {
  const f = setup(t, false), id = randomUUID();
  f.db.prepare('INSERT INTO body_manual_measurements VALUES(?,?,?,?,?,?,?,?,?)').run(id, f.one.accountId, 'waist', 76.2, 'cm', 'in', input.measuredOn, null, 'synthetic');
  f.db.prepare('INSERT INTO body_manual_receipts VALUES(?,?,?,?,?)').run(f.one.accountId, 'legacy',
    createHash('sha256').update(JSON.stringify({ operation: 'create', input })).digest('hex'), id, 'create');
  assert.equal(f.measurements.create(f.one, input, 'legacy').id, id);
  assert.throws(() => f.measurements.create(f.one, input, 'new'), code('body_manual_retention_required'));
  assert.throws(() => f.measurements.create(f.one, { ...input, value: 31 }, 'legacy'), code('idempotency_conflict'));
  f.db.exec(sourceManualRetentionMigration.sql);
  f.db.prepare('INSERT INTO form_migrations VALUES(?,?,?)').run(23, hash(sourceManualRetentionMigration.sql), 'synthetic');
  const selected = createManualMeasurements(f.db, f.writer.lifecycle, undefined, 'selected-migration-23');
  assert.equal(selected.create(f.one, input, 'legacy').id, id);
  assert.equal((f.db.prepare('SELECT count(*) n FROM body_manual_retention_attributions').get() as { n: number }).n, 0);
  selected.delete(f.one, id, {}, 'delete');
  assert.throws(() => selected.create(f.one, input, 'legacy'), code('body_measurement_not_found'));
});

test('control and authority are original account/session/epoch scoped, including epoch0', t => {
  const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
  assert.equal(f.retention.current(f.two, g.decisionId).current, null);
  assert.throws(() => f.measurements.create(f.two, input, 'wrong-account', authority(g.decisionId)), code('body_manual_retention_required'));
  f.db.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run('another-session', f.one.authUserId, 'another-token', Date.now() + 600000, Date.now(), Date.now());
  const otherSession = { ...f.one, sessionId: 'another-session' };
  for (const run of [() => f.retention.current(otherSession, g.decisionId), () => f.retention.revoke(otherSession, g.decisionId, {}, 'revoke'),
    () => f.measurements.create(otherSession, input, 'measurement', authority(g.decisionId))])
    assert.throws(run, code('body_manual_retention_context_mismatch'));
  assert.throws(() => f.retention.grant(otherSession, g, 'grant'), code('idempotency_conflict'));
  f.db.prepare('UPDATE account_lifecycle SET epoch=1 WHERE account_id=?').run(f.one.accountId);
  assert.throws(() => f.retention.current(f.one, g.decisionId), code('account_epoch_changed'));
  assert.throws(() => f.retention.current({ ...f.one, epoch: 1 }, g.decisionId), code('body_manual_retention_context_mismatch'));
  f.db.prepare('DELETE FROM session WHERE id=?').run(f.two.sessionId);
  assert.throws(() => f.retention.current(f.two, g.decisionId), code('account_session_invalid'));
});

test('single lifecycle adapter exports safe manual evidence, inventories all relations and purges child-first', t => {
  const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
  const saved = f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
  const other = grant(); f.retention.grant(f.two, other, 'other');
  const adapter = f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter);
  assert.equal(adapter.inventory(f.one).count, 5);
  const data: unknown[] = [], exported = f.db.transaction(() => adapter.export(f.one,
    { snapshotAtMs: Date.now(), append: (_category, value) => { data.push(value); } })).deferred();
  assert.deepEqual(data[0], { measurements: [saved] }); assert.equal(exported.status, 'complete');
  assert.equal(exported.count, data.length); assert.equal(data.length, 7);
  assert.ok(data.some(value => (value as { kind?: string }).kind === 'measurement-attribution'));
  const accountExport = buildAccountExport(f.db, f.one, f.writer.lifecycle.assertActive, [adapter]);
  const accountManifest = JSON.parse(accountExport.json).manifest as { categories: { category: string; status: string; reason: string }[] };
  assert.equal(accountManifest.categories.find(entry => entry.category === 'body')?.reason, undefined);
  assert.equal(accountManifest.categories.find(entry => entry.category === 'body')?.status, 'complete');
  assert.equal(accountExport.json.includes(g.decisionId), true);
  assert.equal(accountExport.json.includes(other.decisionId), false);
  assert.ok(accountExport.json.includes(MANUAL_RETENTION_STATEMENT_SHA256));
  assert.equal(accountExport.complete, false);
  assert.deepEqual(adapter.purge('request', f.one.accountId), { status: 'unavailable', reason: 'exact_purge_executor_binding_required' });
  assert.throws(() => f.measurements.lifecycleAdapter.suppress(f.one.accountId, 1), code('body_lifecycle_serialization_required'));
  f.db.transaction(() => {
    f.measurements.lifecycleAdapter.suppress(f.one.accountId, 1);
    assert.equal(f.measurements.lifecycleAdapter.verifySuppressed(f.one.accountId, 1).status, 'complete');
  }).immediate();
  for (const table of [...manualRetentionOwnedTables, 'body_manual_measurements', 'body_manual_receipts'])
    assert.equal((f.db.prepare(`SELECT count(*) n FROM ${table} WHERE account_id=?`).get(f.one.accountId) as { n: number }).n, 0);
  assert.equal(f.retention.current(f.two, other.decisionId).current?.state, 'granted');
});

test('HTTP strict grant/revoke input and exact 134-character attempt header preserve measurement shape', async t => {
  const f = setup(t), app = new Hono();
  app.onError((error, c) => c.json({ error: { code: error instanceof DomainError ? error.code : 'unexpected' } }, error instanceof DomainError ? error.status : 500));
  app.route('/v1/body/measurements', createBodyMeasurementRoutes({ context: () => f.one, serviceFor: () => f.measurements }));
  app.route('/v1/body/manual-retention', createManualRetentionRoutes({ context: () => f.one, serviceFor: () => f.retention }));
  const request = (path: string, value: unknown, key: string, header?: string | string[]) => {
    const headers = new Headers({ 'content-type': 'application/json', 'idempotency-key': key });
    for (const v of Array.isArray(header) ? header : header ? [header] : []) headers.append('X-Form-Manual-Retention', v);
    return app.request('/v1/body/' + path, { method: 'POST', headers, body: JSON.stringify(value) });
  };
  const g = grant();
  for (const bad of [{ ...g, accountId: f.one.accountId }, { ...g, purpose: 'research' }, { ...g, statementVersion: 2 }, { ...g, statementSha256: 'a'.repeat(64) }])
    assert.equal((await request('manual-retention', bad, randomUUID())).status, 422);
  assert.equal((await request('manual-retention', g, 'grant')).status, 200);
  const header = formatManualRetentionHeader(authority(g.decisionId))!; assert.equal(header.length, 134);
  const paddedHeader = header + ' ';
  assert.equal(parseManualRetentionHeader(paddedHeader), null);
  // Headers strips surrounding whitespace before routing; the route cannot recover the discarded raw value.
  const normalized = new Headers({ 'X-Form-Manual-Retention': paddedHeader });
  assert.equal(normalized.get('X-Form-Manual-Retention'), header);
  assert.equal((await request('measurements', input, 'normalized-header', paddedHeader)).status, 201);
  const interiorWhitespace = header.replace(';revision=', '; revision=');
  assert.equal(new Headers({ 'X-Form-Manual-Retention': interiorWhitespace }).get('X-Form-Manual-Retention'), interiorWhitespace);
  assert.equal(parseManualRetentionHeader(interiorWhitespace), null);
  for (const invalid of [undefined, '', interiorWhitespace, [header, header], header.replace('revision=1', 'revision=2'), header.replace(MANUAL_RETENTION_STATEMENT_SHA256, 'a'.repeat(64))])
    assert.equal((await request('measurements', input, randomUUID(), invalid)).status, 403, `Invalid observable header: ${JSON.stringify(invalid)}`);
  const created = await request('measurements', input, 'measurement', header); assert.equal(created.status, 201);
  assert.equal((await request(`manual-retention/${g.decisionId}/revoke`, { accountId: f.one.accountId }, 'bad-revoke')).status, 422);
  assert.equal((await request(`manual-retention/${g.decisionId}/revoke`, {}, 'revoke')).status, 200);
  assert.deepEqual(await (await request('measurements', input, 'measurement')).json(), await created.json());
  const current = await (await app.request(`/v1/body/manual-retention/${g.decisionId}`)).json() as { schema: string; current: { state: string } };
  assert.equal(current.schema, 'form.manual-retention-current/v1'); assert.equal(current.current.state, 'revoked');
  assert.equal(bodyCapabilities(true).operations.save_manual_measurement?.status, 'unavailable');
  assert.equal(bodyCapabilities(true).operations.list_progress?.status, 'available');
  assert.equal(bodyCapabilities(true, true).manualRetention.status, 'available');
});

test('each retained new relation alone requires the Body lifecycle adapter', async t => {
  const { AccountLifecycle } = await import('../../src/lifecycle/service.js');
  for (const table of manualRetentionOwnedTables) {
    const f = fixture();
    try {
      const adapters = [...f.existing.adapters, ...f.modules.adapters];
      assert.doesNotThrow(() => new AccountLifecycle(f.db, adapters, f.ledger));
      f.db.exec(`CREATE TABLE ${table}(account_id TEXT NOT NULL)`);
      assert.throws(() => new AccountLifecycle(f.db, adapters, f.ledger), code('lifecycle_adapter_required'));
    } finally { f.close(); }
  }
});

type Evidence = Record<string, unknown>;
function history(f: ReturnType<typeof setup>, actor: AccountContext = f.one, maxBytes = ACCOUNT_EXPORT_MAX_BYTES) {
  const result = buildAccountExport(f.db, actor, f.writer.lifecycle.assertActive,
    [f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter)], maxBytes);
  const payload = JSON.parse(result.json) as { records: { category: string; value: Evidence }[];
    manifest: { complete: boolean; categories: { category: string; status: string; count: number }[] } };
  const body = payload.records.filter(row => row.category === 'body').map(row => row.value);
  return { ...result, body, manifest: payload.manifest, of: (kind: string) => body.filter(row => row.kind === kind) };
}
const storedTables = ['body_manual_measurements', 'body_manual_receipts', ...manualRetentionOwnedTables];
const stored = (f: ReturnType<typeof setup>) => storedTables.map(table => f.db.prepare(`SELECT * FROM ${table}`).all());

test('account history preserves stored times, terminal decisions, immutable receipts and deleted-value attribution without secrets', t => {
  const f = setup(t), g = grant(), tombstone = grant(), foreign = grant();
  f.retention.grant(f.one, g, 'private-grant-key');
  const saved = f.measurements.create(f.one, { ...input, note: 'Synthetic 👩🏽‍🚀 progress' }, 'private-measurement-key', authority(g.decisionId));
  const times = f.db.prepare('SELECT created_at FROM body_manual_measurements WHERE id=?').get(saved.id) as { created_at: string };
  const decisionTimes = f.db.prepare('SELECT created_at,updated_at FROM body_manual_retention_decisions WHERE account_id=? AND decision_id=?');
  assert.deepEqual(history(f).body[0], { measurements: [saved] });
  f.retention.revoke(f.one, g.decisionId, {}, 'private-revoke-key');
  f.retention.grant(f.one, g, 'private-grant-key');
  f.retention.grant(f.one, g, 'blocked-grant');
  f.retention.revoke(f.one, g.decisionId, {}, 'second-revoke');
  f.retention.revoke(f.one, tombstone.decisionId, {}, 'tombstone');
  f.retention.grant(f.one, tombstone, 'blocked-before-grant');
  f.retention.grant(f.two, foreign, 'foreign-grant');
  const other = f.measurements.create(f.two, { ...input, note: 'Foreign synthetic value' }, 'foreign-measurement', authority(foreign.decisionId));
  f.measurements.delete(f.one, saved.id, {}, 'private-delete-key');
  const before = stored(f), exported = history(f);
  assert.deepEqual(exported.body[0], { measurements: [] });
  assert.deepEqual(exported.of('measurement-metadata'), []);
  assert.deepEqual(exported.of('measurement-attribution'), [{ schema: 'form.body-manual-evidence-export/v1',
    kind: 'measurement-attribution', measurementId: saved.id, decisionId: g.decisionId, decisionRevision: 1,
    statement: MANUAL_RETENTION_STATEMENT_BINDING, createdAt: (f.db.prepare('SELECT created_at FROM body_manual_retention_attributions WHERE account_id=?').get(f.one.accountId) as { created_at: string }).created_at,
    measurementPresent: false }]);
  const decision = exported.of('retention-decision').find(row => row.decisionId === g.decisionId)!;
  const persisted = decisionTimes.get(f.one.accountId, g.decisionId) as { created_at: string; updated_at: string };
  assert.equal(decision.createdAt, persisted.created_at); assert.equal(decision.updatedAt, persisted.updated_at);
  assert.equal(decision.state, 'revoked'); assert.equal(decision.revision, 2);
  assert.deepEqual(decision.statement, MANUAL_RETENTION_STATEMENT_BINDING);
  assert.equal(exported.of('retention-decision').find(row => row.decisionId === tombstone.decisionId)?.statement, null);
  assert.equal(exported.of('retention-receipt').filter(row => row.outcome === 'granted').length, 1, 'replay does not invent a receipt');
  assert.equal(exported.of('retention-receipt').length, 6);
  assert.ok(exported.of('retention-receipt').every(row => typeof row.createdAt === 'string'));
  assert.deepEqual(new Set(exported.of('measurement-operation').map(row => row.operation)), new Set(['create', 'delete']));
  assert.ok(exported.of('measurement-operation').every(row => Object.keys(row).length === 4));
  assert.equal(exported.manifest.categories.find(row => row.category === 'body')?.count, exported.body.length);
  assert.equal(exported.complete, false); assert.equal(exported.manifest.complete, false);
  assert.ok(exported.json.includes(MANUAL_RETENTION_STATEMENT_SHA256));
  const bodyJson = JSON.stringify(exported.body);
  for (const forbidden of ['private-grant-key', 'private-measurement-key', 'private-delete-key', 'private-revoke-key',
    other.id, foreign.decisionId, 'Foreign synthetic value', 'Synthetic 👩🏽‍🚀 progress', 'intent_hash', 'grant_key',
    'measurement_key', 'auth_user_id', 'session_id', 'epoch', 'binding', 'synthetic-one']) assert.equal(bodyJson.includes(forbidden), false, forbidden);
  for (const table of ['body_manual_receipts', 'body_manual_retention_receipts']) {
    for (const row of f.db.prepare(`SELECT intent_hash FROM ${table} WHERE account_id=?`).all(f.one.accountId) as { intent_hash: string }[])
      assert.equal(bodyJson.includes(row.intent_hash), false);
  }
  assert.ok(times.created_at); assert.deepEqual(stored(f), before); assert.equal(f.db.inTransaction, false);
});

test('earlier-session and epoch history is account data while original command authority remains refused', t => {
  const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
  const saved = f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
  const timestamp = (f.db.prepare('SELECT created_at FROM body_manual_measurements WHERE id=?').get(saved.id) as { created_at: string }).created_at;
  f.db.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run('replacement-session', f.one.authUserId, 'synthetic-replacement', Date.now() + 600000, Date.now(), Date.now());
  f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
  f.db.prepare('UPDATE account_lifecycle SET epoch=1 WHERE account_id=?').run(f.one.accountId);
  const actor = { ...f.one, sessionId: 'replacement-session', epoch: 1 };
  const exported = history(f, actor);
  assert.deepEqual(exported.body[0], { measurements: [saved] });
  assert.deepEqual(exported.of('measurement-metadata'), [{ schema: 'form.body-manual-evidence-export/v1',
    kind: 'measurement-metadata', measurementId: saved.id, createdAt: timestamp }]);
  assert.equal(exported.of('retention-decision')[0]?.decisionId, g.decisionId);
  assert.throws(() => f.retention.current(actor, g.decisionId), code('body_manual_retention_context_mismatch'));
  assert.throws(() => f.measurements.create(actor, input, 'new', authority(g.decisionId)), code('body_manual_retention_context_mismatch'));
  assert.equal(history(f, f.two).json.includes(saved.id), false);
  assert.equal(history(f, f.two).json.includes(g.decisionId), false);
  assert.throws(() => history(f, f.one), code('account_session_invalid'));
});

for (const load of [false, true]) test(`complete empty installed23 with source22=${load} is distinct from genuine21 absence and never backfills history`, t => {
  const installed = setup(t, true, load), empty = history(installed);
  assert.deepEqual(empty.body, [{ measurements: [] }, { schema: 'form.body-manual-evidence-export/v1', kind: 'retention-schema', status: 'installed' }]);
  assert.equal(empty.manifest.categories.find(row => row.category === 'body')?.status, 'complete');
  const legacy = setup(t, false), before = storedTables.slice(0, 2).map(table => legacy.db.prepare(`SELECT * FROM ${table}`).all());
  assert.deepEqual(history(legacy).body[1], { schema: 'form.body-manual-evidence-export/v1', kind: 'retention-schema', status: 'absent' });
  assert.deepEqual(storedTables.slice(0, 2).map(table => legacy.db.prepare(`SELECT * FROM ${table}`).all()), before);
  const saved = seedHistoricalMeasurement(installed.db, installed.one.accountId, input, 'historical', { value: 76.2, unit: 'cm' });
  const historical = history(installed);
  assert.deepEqual(historical.body[0], { measurements: [saved] });
  assert.deepEqual(historical.of('measurement-attribution'), []); assert.deepEqual(historical.of('retention-decision'), []);
});

test('export rechecks exact selection, checksums and complete schema at the snapshot boundary', async t => {
  for (const variant of ['checksum', 'missing-history', 'partial', 'unselected-installed', 'unreceipted-tables'] as const) await t.test(variant, t => {
    const f = setup(t, variant !== 'unreceipted-tables');
    if (variant === 'checksum') f.db.prepare('UPDATE form_migrations SET checksum=? WHERE version=23').run('0'.repeat(64));
    if (variant === 'missing-history') f.db.prepare('DELETE FROM form_migrations WHERE version=21').run();
    if (variant === 'partial') f.db.exec('DROP TABLE body_manual_retention_attributions');
    if (variant === 'unselected-installed') f.measurements = createManualMeasurements(f.db, f.writer.lifecycle);
    if (variant === 'unreceipted-tables') f.db.exec(sourceManualRetentionMigration.sql);
    const appended: unknown[] = [];
    assert.throws(() => f.db.transaction(() => f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter).export(f.one,
      { snapshotAtMs: Date.now(), append: (_category, value) => { appended.push(value); } })).deferred());
    assert.deepEqual(appended, []); assert.equal(f.db.inTransaction, false);
  });
});

test('malformed persisted shapes, statement/revision and cross-account associations abort before append without repair', async t => {
  for (const variant of ['receipt-shape', 'receipt-reference', 'receipt-state', 'statement', 'revision', 'attribution-decision',
    'attribution-measurement', 'grant-association', 'missing-create', 'measurement-shape'] as const) await t.test(variant, t => {
    const f = setup(t), g = grant(), foreign = grant();
    f.retention.grant(f.one, g, 'grant'); f.retention.grant(f.two, foreign, 'grant');
    f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
    f.db.exec('DROP TRIGGER immutable_body_manual_retention_receipt; DROP TRIGGER immutable_body_manual_retention_attribution; DROP TRIGGER terminal_body_manual_retention_decision; PRAGMA ignore_check_constraints=ON; PRAGMA foreign_keys=OFF');
    if (variant === 'receipt-shape') f.db.prepare('UPDATE body_manual_retention_receipts SET receipt=? WHERE account_id=?').run('[]', f.one.accountId);
    if (variant === 'receipt-reference') f.db.prepare("UPDATE body_manual_retention_receipts SET receipt=json_set(receipt,'$.decisionId',?) WHERE account_id=?").run(foreign.decisionId, f.one.accountId);
    if (variant === 'receipt-state') f.db.prepare("UPDATE body_manual_retention_receipts SET receipt=json_set(receipt,'$.operation','revoke','$.outcome','revoked') WHERE account_id=?").run(f.one.accountId);
    if (variant === 'statement') f.db.prepare('UPDATE body_manual_retention_decisions SET statement_sha256=? WHERE account_id=?').run('0'.repeat(64), f.one.accountId);
    if (variant === 'revision') f.db.prepare('UPDATE body_manual_retention_decisions SET revision=2 WHERE account_id=?').run(f.one.accountId);
    if (variant === 'attribution-decision') f.db.prepare('UPDATE body_manual_retention_attributions SET decision_id=? WHERE account_id=?').run(foreign.decisionId, f.one.accountId);
    if (variant === 'attribution-measurement') f.db.prepare('UPDATE body_manual_retention_attributions SET measurement_id=? WHERE account_id=?').run(randomUUID(), f.one.accountId);
    if (variant === 'grant-association') f.db.prepare("UPDATE body_manual_retention_decisions SET grant_key='foreign-only-key' WHERE account_id=?").run(f.one.accountId);
    if (variant === 'missing-create') f.db.prepare('DELETE FROM body_manual_receipts WHERE account_id=?').run(f.one.accountId);
    if (variant === 'measurement-shape') f.db.prepare("UPDATE body_manual_measurements SET measured_on='2026-02-30' WHERE account_id=?").run(f.one.accountId);
    const before = stored(f), appended: unknown[] = [];
    assert.throws(() => f.db.transaction(() => f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter).export(f.one,
      { snapshotAtMs: Date.now(), append: (_category, value) => { appended.push(value); } })).deferred(), code('body_manual_export_stored_invalid'));
    assert.deepEqual(appended, []); assert.deepEqual(stored(f), before); assert.equal(f.db.inTransaction, false);
  });
});

test('Unicode survives the canonical encoder and SQL oversize versus aggregate escaping both fail with 413', async t => {
  for (const variant of ['unicode', 'sql-value', 'sql-receipt', 'aggregate'] as const) await t.test(variant, t => {
    const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
    const saved = f.measurements.create(f.one, { ...input, note: '🙂'.repeat(99) + '\u0000' }, 'measurement', authority(g.decisionId));
    if (variant === 'unicode') {
      assert.deepEqual(history(f).body[0], { measurements: [saved] });
      assert.throws(() => history(f, f.one, 1024), code('account_export_packaging_required')); return;
    }
    if (variant === 'sql-value') f.db.prepare('UPDATE body_manual_measurements SET created_at=printf(\'%.*c\',?,\'x\') WHERE account_id=?').run(ACCOUNT_EXPORT_MAX_BYTES + 1, f.one.accountId);
    if (variant === 'sql-receipt') {
      f.db.exec('DROP TRIGGER immutable_body_manual_retention_receipt');
      f.db.prepare('UPDATE body_manual_retention_receipts SET receipt=receipt||printf(\'%.*c\',?,\' \') WHERE account_id=?').run(ACCOUNT_EXPORT_MAX_BYTES, f.one.accountId);
    }
    if (variant === 'aggregate') {
      f.measurements.create(f.one, input, 'second', authority(g.decisionId));
      f.db.prepare('UPDATE body_manual_measurements SET created_at=? WHERE account_id=?').run('\u0000'.repeat(2 * 1024 * 1024), f.one.accountId);
    }
    const before = stored(f);
    assert.throws(() => history(f), code('account_export_packaging_required'));
    assert.deepEqual(stored(f), before); assert.equal(f.db.inTransaction, false);
  });
});

test('the 10000 measurement boundary exports in full and anomalous overflow fails instead of truncating', t => {
  const f = setup(t, false);
  const insert = f.db.prepare('INSERT INTO body_manual_measurements VALUES(?,?,?,?,?,?,?,?,?)');
  const receipt = f.db.prepare('INSERT INTO body_manual_receipts VALUES(?,?,?,?,?)');
  const add = (index: number) => {
    const id = randomUUID(); insert.run(id, f.one.accountId, 'weight', 80, 'kg', 'kg', '2026-10-10', null, 'synthetic');
    receipt.run(f.one.accountId, `historical:${index}`, '0'.repeat(64), id, 'create');
  };
  f.db.transaction(() => { for (let i = 0; i < 10000; i++) add(i); }).immediate();
  const atCapacity = history(f);
  assert.equal((atCapacity.body[0]?.measurements as unknown[]).length, 10000);
  assert.equal(atCapacity.of('measurement-metadata').length, 10000);
  add(10000);
  assert.throws(() => history(f), code('account_export_packaging_required'));
  assert.equal((f.db.prepare('SELECT count(*) n FROM body_manual_measurements').get() as { n: number }).n, 10001);
});

test('export refuses a missing transaction, wrong actor frame, append failures, thenables and late publication', t => {
  const f = setup(t), adapter = f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter);
  const before = stored(f), snapshot: ExportSnapshot = { snapshotAtMs: Date.now(), append: () => {} };
  assert.throws(() => f.measurements.lifecycleAdapter.export(f.one, snapshot), code('body_lifecycle_serialization_required'));
  assert.throws(() => f.writer.lifecycle.withActiveWrite(f.two, () => adapter.export(f.one, snapshot)), code('canonical_writer_unproved'));
  assert.throws(() => f.db.transaction(() => adapter.export(f.one, { ...snapshot, append: () => { throw new Error('Synthetic append failure'); } })).deferred(), /Synthetic append failure/);
  assert.throws(() => f.db.transaction(() => adapter.export(f.one, { ...snapshot, append: () => ({ then() {} }) })).deferred(), code('canonical_writer_requires_synchronous_effect'));
  let retained: ExportSnapshot | undefined;
  buildAccountExport(f.db, f.one, f.writer.lifecycle.assertActive, [{ ...adapter, export: (actor, scope) => {
    retained = scope; return adapter.export(actor, scope);
  } }]);
  assert.ok(retained);
  const late = retained;
  assert.throws(() => late.append('body', { synthetic: 'late' }), code('account_export_invalid_category'));
  assert.deepEqual(stored(f), before); assert.equal(f.db.inTransaction, false);
});

test('original-session revocation, expiry, epoch and independent suppression are checked before read and around append', async t => {
  for (const boundary of ['before-read', 'append'] as const) for (const change of ['revoke', 'expire', 'epoch', 'suppress'] as const) await t.test(`${boundary}/${change}`, t => {
    const f = setup(t), g = grant(); f.retention.grant(f.one, g, 'grant');
    f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
    const mutate = () => {
      if (change === 'revoke') f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
      if (change === 'expire') f.db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(f.one.sessionId);
      if (change === 'epoch') f.db.prepare('UPDATE account_lifecycle SET epoch=1 WHERE account_id=?').run(f.one.accountId);
      if (change === 'suppress') f.ledger.recordDisable({ accountId: f.one.accountId, authUserId: f.one.authUserId,
        epoch: 1, requestId: randomUUID(), disabledAtMs: Date.now() });
    };
    const original = { ...f.one }, originalRows = stored(f); let calls = 0;
    const adapter = f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter);
    if (boundary === 'before-read') mutate();
    assert.throws(() => f.db.transaction(() => adapter.export(original, { snapshotAtMs: Date.now(), append: () => {
      calls++; mutate(); Object.assign(original, f.two);
    } })).deferred(), code(change === 'epoch' ? 'account_epoch_changed' : change === 'suppress' ? 'account_disabled' : 'account_session_invalid'));
    assert.equal(calls, boundary === 'before-read' ? 0 : 1);
    assert.deepEqual(stored(f), originalRows); assert.equal(f.db.inTransaction, false);
    assert.equal(history(f, f.two).of('retention-decision').length, 0);
  });
});

for (const change of ['revoke', 'expire', 'epoch', 'suppress'] as const) test(`canonical account exporter retains its after-COMMIT ${change} release check for the real Body helper`, t => {
  const f = setup(t); let outsideChecks = 0, returned = false;
  assert.throws(() => {
    buildAccountExport(f.db, f.one, actor => {
      assert.deepEqual(actor, f.one);
      if (!f.db.inTransaction && ++outsideChecks === 2) {
        if (change === 'revoke') f.db.prepare('DELETE FROM session WHERE id=?').run(f.one.sessionId);
        if (change === 'expire') f.db.prepare('UPDATE session SET expiresAt=0 WHERE id=?').run(f.one.sessionId);
        if (change === 'epoch') f.db.prepare('UPDATE account_lifecycle SET epoch=1 WHERE account_id=?').run(f.one.accountId);
        if (change === 'suppress') f.ledger.recordDisable({ accountId: f.one.accountId, authUserId: f.one.authUserId,
          epoch: 1, requestId: randomUUID(), disabledAtMs: Date.now() });
      }
      f.writer.lifecycle.assertActive(actor);
    }, [f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter)]);
    returned = true;
  }, code(change === 'epoch' ? 'account_epoch_changed' : change === 'suppress' ? 'account_disabled' : 'account_session_invalid'));
  assert.equal(returned, false); assert.equal(outsideChecks, 2); assert.equal(f.db.inTransaction, false);
});

function deletionFixture(t: TestContext) {
  const f = setup(t), body = f.writer.guardLifecycleAdapter(f.measurements.lifecycleAdapter);
  const lifecycle = new AccountLifecycle(f.db, [...f.existing.adapters, ...f.modules.adapters,
    ...createSourceTrainingLifecycleAdapters(f.db, new Domain(f.db), f.writer), body], f.ledger);
  const requestId = randomUUID(), statusSecret = 's'.repeat(43), token = 'g'.repeat(43);
  const initiate = () => {
    lifecycle.initiate(f.one, 'synthetic-deletion', { requestId, statusSecret, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' });
    f.db.prepare('INSERT INTO account_action_grants VALUES(?,?,?,?,?,?,?,?,NULL)').run(hash(token), f.one.accountId,
      f.one.sessionId, f.one.epoch, 'account_delete', 'password', Date.now(), Date.now() + 600000);
  };
  return { ...f, body, lifecycle, requestId, statusSecret, token, initiate };
}

test('real qualified child-first purge removes all five Body relations, preserves the foreign account and held residuals', t => {
  const f = deletionFixture(t);
  for (const actor of [f.one, f.two]) {
    const g = grant(); f.retention.grant(actor, g, 'grant');
    f.measurements.create(actor, input, 'measurement', authority(g.decisionId));
  }
  const foreign = storedTables.map(table => f.db.prepare(`SELECT * FROM ${table} WHERE account_id=?`).all(f.two.accountId));
  assert.equal(f.body.inventory(f.one).count, 5);
  assert.deepEqual(f.body.purge(f.requestId, f.one.accountId), { status: 'unavailable', reason: 'exact_purge_executor_binding_required' });
  assert.throws(() => f.db.transaction(() => f.body.suppress(f.one.accountId, 1)).immediate(), code('canonical_writer_unproved'));
  f.initiate();
  f.ledger.recordDisable({ accountId: f.one.accountId, authUserId: f.one.authUserId, epoch: 1, requestId: f.requestId, disabledAtMs: Date.now() });
  f.lifecycle.reconcileRestore();
  const capability = issueLocalPurgeAuthority(f.lifecycle, { requestId: f.requestId, operationId: 'synthetic-purge' });
  const result = f.lifecycle.purgeLocal(capability);
  assert.equal(result.steps.find(step => step.category === 'body')?.status, 'complete');
  assert.equal(result.complete, false); assert.equal(result.backupExpiryAt, null); assert.equal(result.billingCancellation, 'not_performed');
  for (const table of storedTables) assert.equal(f.db.prepare(`SELECT 1 FROM ${table} WHERE account_id=?`).get(f.one.accountId), undefined);
  assert.deepEqual(storedTables.map(table => f.db.prepare(`SELECT * FROM ${table} WHERE account_id=?`).all(f.two.accountId)), foreign);
  assert.deepEqual(f.db.pragma('foreign_key_check'), []);
});

test('independent suppression survives an outer disable rollback and refuses Body export before retry or repair', t => {
  const f = deletionFixture(t), g = grant(); f.retention.grant(f.one, g, 'grant');
  f.measurements.create(f.one, input, 'measurement', authority(g.decisionId));
  const before = stored(f); f.initiate();
  f.db.exec("CREATE TRIGGER synthetic_disable_failure BEFORE UPDATE ON account_lifecycle WHEN NEW.state='disabled' BEGIN SELECT RAISE(ABORT,'synthetic disable rollback'); END");
  assert.throws(() => f.lifecycle.confirm(f.one, f.requestId, { grant: f.token, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }), code('deletion_effect_unknown'));
  assert.ok(f.ledger.lookup(f.one.accountId));
  assert.deepEqual(f.db.prepare('SELECT state,epoch FROM account_lifecycle WHERE account_id=?').get(f.one.accountId), { state: 'active', epoch: 0 });
  assert.deepEqual(stored(f), before); assert.throws(() => history(f), code('account_disabled'));
  assert.equal(history(f, f.two).complete, false); assert.equal(f.db.inTransaction, false);
});
