import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Domain } from '../src/domain.js';
import { DomainError } from '../src/errors.js';
import { backupAndVerify, hash, integrity, openStorage, type Sqlite } from '../src/storage.js';
import { bindSuppressionAuthority, subjectEligibility } from '../src/lifecycle/guards.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import { buildAccountExport } from '../src/lifecycle/export.js';
import { issueLocalPurgeAuthority } from '../src/lifecycle/purge-executor.js';
import { suppressionLedgerSchema } from '../src/lifecycle/ledger.js';
import { assertSourceLifecycleEvidenceHistory, selectSourceLifecycleEvidenceMigrations } from '../src/lifecycle/source-migrations.js';
import { bindSourceLifecycleLocalAbsenceReader } from '../src/lifecycle/local-absence.js';
import { LifecycleEvidenceStore, bindSourceLifecycleEvidenceWitnessReader, bindSourceLifecycleCurrentness, readSourceLifecycleCurrentness,
  type SourceLifecycleEvidenceGeneration, type SourceLifecycleEvidenceWitnessReader } from '../src/lifecycle/evidence-store.js';
import { evidenceCanonical, evidenceDigest } from '../src/lifecycle/evidence-codec.js';
import { CurrentSuppressionAuthority, genesisHead, ledgerSchemaDigest, witnessSchema } from '../src/runtime-modules/currentness.js';
import { AuthorityLock, JsonFile, canonicalPath } from '../src/runtime-modules/files.js';
import { runtimeMigrations } from '../src/runtime-modules/migrations.js';
import { createCanonicalAccountWriter } from '../src/integration/account-modules/canonical-writer.js';
import { createSourceAccountModules, createSourceTrainingLifecycleAdapters } from '../src/integration/account-modules/index.js';
import { createSourceRequestFactories } from '../src/lifecycle/request-factories.js';
import { createManualMeasurements } from '../src/body/measurements.js';
import type { AccountContext, LifecycleAdapter } from '../src/lifecycle/types.js';
import { cloneMemoryDatabase, copyInitializedLedgerTemplate, copyMigratedTemplate, copySeededStorageTemplateSync, copySeededStorageTemplateWithState } from './template-db.js';
import { selectSourceProviderRevocationMigrations, assertSourceProviderRevocationSelection, assertSourceProviderRevocationHistory } from '../src/lifecycle/providers/source-migrations.js';
import { providerRevocationMigrationSql, providerRevocationSchemaObjects, assertProviderRevocationSchema } from '../src/lifecycle/providers/outbox-migration.js';
import { createSourceProviderRevocation, openSourceProviderRevocationStorage } from '../src/lifecycle/providers/source.js';
import { parseIntent, parseAttempt, decodeProviderFact, encodeProviderFact, providerTarget, referenceFor, intentCheckpoint, type ProviderIntent } from '../src/lifecycle/providers/outbox-codec.js';
import { captureReference, tokenReferenceVersion, validateResolvedReference } from '../src/lifecycle/providers/reference.js';
import type { BoundedAppleTransport, MaterialCustodian, QualifiedToken, CaptureMaterial, ResolveMaterial, AppleResponse,
  BoundedProviderOperation, ProviderBudget } from '../src/lifecycle/providers/types.js';
const configuration = { mode: 'source-only', cohort: 'provider-revocation-v1' } as const;
const selected = selectSourceProviderRevocationMigrations();
const requestId = '33333333-3333-4333-8333-333333333333';
const A: AccountContext = { accountId: '11111111-1111-4111-8111-111111111111', authUserId: 'revoke-auth-a', sessionId: 'revoke-session-a', epoch: 0 };
const B: AccountContext = { accountId: '22222222-2222-4222-8222-222222222222', authUserId: 'revoke-auth-b', sessionId: 'revoke-session-b', epoch: 0 };
const statusSecret = 's'.repeat(43);
const done = <T>(value: T): BoundedProviderOperation<T> => ({ settled: Promise.resolve(value), cancel: async () => {} });
function scratch(t: TestContext): { root: string; handles: Set<Sqlite>; closers: (() => void)[] } {
  const root = mkdtempSync(join(homedir(), '.form-provider-revocation-test-')); chmodSync(root, 0o700);
  const handles = new Set<Sqlite>(), closers: (() => void)[] = [];
  let cleaned = false;
  const close = () => {
    if (cleaned) return; cleaned = true;
    const errors: unknown[] = [];
    for (const db of handles) if (db.open) try { db.close(); } catch (error) { errors.push(error); }
    for (const closer of closers.reverse()) try { closer(); } catch (error) { errors.push(error); }
    if (!errors.length) rmSync(root, { recursive: true, force: true });
    if (errors.length) throw new AggregateError(errors, 'Evidence fixture cleanup failed');
  };
  const interrupted = () => { try { close(); } finally { process.exitCode = 130; } };
  const terminated = () => { try { close(); } finally { process.exitCode = 143; } };
  t.after(close);
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  t.after(() => { process.off('SIGINT', interrupted); process.off('SIGTERM', terminated); });
  t.diagnostic(`synthetic source25 fixture cleanup owner: ${root}`);
  return { root, handles, closers };
}
function file(f: ReturnType<typeof scratch>, name: string, prefix = 25): Sqlite {
  const target = join(f.root, name);
  copyMigratedTemplate(target, `source25-prefix-${prefix}`, selected.slice(0, prefix));
  const db: Sqlite = new Database(target); f.handles.add(db); db.pragma('foreign_keys = ON');
  return db;
}
function authority(f: ReturnType<typeof scratch>, fault: (point: string) => void = () => {}) {
  const directory = join(f.root, 'authority'); mkdirSync(directory, { mode: 0o700 });
  const path = join(directory, 'ledger.sqlite'), uid = process.getuid!();
  const authorityId = copyInitializedLedgerTemplate(path, 'source25');
  const lock = new AuthorityLock(directory, uid, randomUUID()); f.closers.push(() => lock.release());
  const witnessPath = join(directory, 'currentness.json');
  const initialWitness = witnessSchema.parse({
    version: 1, authorityId, ledgerSchemaDigest, revision: 0, directory: lock.directoryIdentity,
    ledger: canonicalPath(path, uid), committedSequence: 0, committedHeadDigest: genesisHead(authorityId), pending: null,
  });
  writeFileSync(witnessPath, JSON.stringify(initialWitness) + '\n', { mode: 0o600 });
  chmodSync(witnessPath, 0o600);
  const witness = new JsonFile(witnessPath, uid, witnessSchema);
  const current = new CurrentSuppressionAuthority(lock, witness, path, authorityId, fault); f.closers.push(() => current.close());
  return { current, witness, lock, directory };
}
function hydratedAuthority(
  f: ReturnType<typeof scratch>,
  state: { authorityId: string; ledgerBase64: string; witness: Record<string, unknown> },
  fault: (point: string) => void = () => {},
) {
  const directory = join(f.root, 'authority'); mkdirSync(directory, { mode: 0o700 });
  const path = join(directory, 'ledger.sqlite'), uid = process.getuid!();
  writeFileSync(path, Buffer.from(state.ledgerBase64, 'base64'), { mode: 0o600 });
  chmodSync(path, 0o600);
  const lock = new AuthorityLock(directory, uid, randomUUID()); f.closers.push(() => lock.release());
  const witnessPath = join(directory, 'currentness.json');
  const parsed = witnessSchema.parse({
    ...state.witness,
    directory: lock.directoryIdentity,
    ledger: canonicalPath(path, uid),
  });
  writeFileSync(witnessPath, JSON.stringify(parsed) + '\n', { mode: 0o600 });
  chmodSync(witnessPath, 0o600);
  const witness = new JsonFile(witnessPath, uid, witnessSchema);
  const current = new CurrentSuppressionAuthority(lock, witness, path, state.authorityId, fault); f.closers.push(() => current.close());
  return { current, witness, lock, directory };
}
const adapterCache = new WeakMap<Sqlite, readonly LifecycleAdapter[]>();
function adapters(db: Sqlite, current: CurrentSuppressionAuthority): readonly LifecycleAdapter[] {
  const cached = adapterCache.get(db); if (cached) return cached;
  bindSuppressionAuthority(db, current);
  const writer = createCanonicalAccountWriter(db);
  const factories = createSourceRequestFactories({ db, lifecycle: writer.lifecycle, purgeReadiness: writer.purgeReadiness,
    configuration: { mode: 'source-only', communityModules: 'b2-b4-b5' },
    subjectEligibilityFor: actor => accountId => subjectEligibility(db, actor, accountId) });
  const result = [...factories.adapters, ...createSourceAccountModules(db, writer.lifecycle).adapters,
    ...createSourceTrainingLifecycleAdapters(db, new Domain(db), writer),
    createManualMeasurements(db, writer.lifecycle).lifecycleAdapter];
  adapterCache.set(db, result); return result;
}
function actors(db: Sqlite, now = Date.now()): void {
  db.transaction(() => {
    for (const actor of [A, B]) {
      db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,?,?)')
        .run(actor.authUserId, 'Synthetic evidence', `${actor.authUserId}@synthetic.invalid`, now, now);
      db.prepare('INSERT INTO form_accounts VALUES(?,?,?)').run(actor.accountId, actor.authUserId, 'synthetic');
      db.prepare('INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES(?,?,?,?,?,?)')
        .run(actor.sessionId, now + 86400000, `synthetic-${actor.sessionId}`, now, now, actor.authUserId);
      db.prepare("INSERT INTO account(id,accountId,providerId,userId,password,createdAt,updatedAt) VALUES(?,?,'credential',?,?,?,?)")
        .run(actor.authUserId, actor.authUserId, actor.authUserId, 'synthetic-password-hash', now, now);
      db.prepare('INSERT INTO documents VALUES(?,?,1,?)').run(actor.accountId, 'profile', '{"age":30}');
    }
    for (const [actor, suffix] of [[A, 'a'], [B, 'b']] as const) db.prepare(`INSERT INTO account(id,accountId,providerId,userId,refreshToken,accessToken,idToken,createdAt,updatedAt)
      VALUES(?,?,'apple',?,?,?,?,1,1)`).run(`apple-row-${suffix}`, `synthetic-apple-subject-${suffix}`, actor.authUserId,
        `synthetic-refresh-${suffix}`, `synthetic-access-${suffix}`, `synthetic-id-${suffix}`);
  })();
}

function buildFixture(f: ReturnType<typeof scratch>, db: Sqlite, auth: ReturnType<typeof authority>, initialNow: number, initialCaptures = 0) {
  const generationPath = join(f.root, 'external-generation.json');
  const writeGeneration = (databaseGeneration: string, witnessRevision = 1) => writeFileSync(generationPath,
    JSON.stringify({ databaseGeneration, mainStoreId: 'synthetic-provider-main', witnessRevision }), { mode: 0o600 });
  writeGeneration('generation-one');
  let now = initialNow, sends = 0, captures = initialCaptures, resolutions = 0;
  const material: QualifiedToken = Object.freeze({ rowId: 'apple-row-a', authUserId: A.authUserId, provider: 'apple',
    immutableSubject: 'synthetic-apple-subject-a', clientBindingId: 'synthetic-issuer-a', clientId: 'synthetic.form.client',
    tokenKind: 'refresh_token', token: 'synthetic-refresh-a', provenance: 'issuer-client-subject-token-v1' });
  const behavior: { capture: (account: Parameters<MaterialCustodian['capture']>[0]) => CaptureMaterial;
    resolve: MaterialCustodian['resolve']; post: BoundedAppleTransport['post'] } = {
    capture: account => account.rowId === material.rowId ? { status: 'qualified', material } : { status: 'unavailable', reason: 'token_provenance_unavailable' },
    resolve: () => done({ status: 'qualified', value: { material, clientSecret: 'synthetic-secret' } }),
    post: () => done({ status: 200, body: new Uint8Array(), truncated: false }),
  };
  const custodian: MaterialCustodian = { contract: 'bounded-provider-material-v1', capture: account => {
    captures++; assert.equal(db.inTransaction || handlesInTransaction(), true); return behavior.capture(account);
  }, resolve: (reference, budget) => { resolutions++; assert.equal(handlesInTransaction(), false); return behavior.resolve(reference, budget); } };
  const transport: BoundedAppleTransport = { contract: 'bounded-apple-revoke-v1', post: (request, budget) => {
    sends++; assert.equal(handlesInTransaction(), false); return behavior.post(request, budget);
  } };
  const handlesInTransaction = () => [...f.handles].some(handle => handle.open && handle.inTransaction);
  const compose = (store: Sqlite) => {
    const witness = bindSourceLifecycleEvidenceWitnessReader(store, auth.current, exact => {
      assert.equal(exact, store); return JSON.parse(readFileSync(generationPath, 'utf8')) as SourceLifecycleEvidenceGeneration;
    });
    const values = adapters(store, auth.current);
    const localAbsence = ([['activity', 'activity-owned-v1'], ['progressComparison', 'progress-comparison-owned-v1'],
      ['trainingFeedback', 'training-feedback-owned-v1']] as const).map(([category, owner]) =>
      bindSourceLifecycleLocalAbsenceReader(store, values.find(adapter => adapter.category === category)!, owner));
    const source = createSourceProviderRevocation({ configuration, db: store, authority: auth.current, witness,
      adapters: values, localAbsence, custodian, transport, clock: () => now });
    return { ...source, witness };
  };
  const source = compose(db);
  const initiate = () => source.lifecycle.initiate(A, 'provider-delete', { requestId, policyVersion: lifecyclePolicy,
    confirmation: 'delete_whole_account', statusSecret });
  const grant = async (purpose: 'account_delete' | 'account_export' = 'account_delete') => source.lifecycle.issueGrant(A,
    { purpose, password: 'synthetic-password' }, async () => true);
  const confirm = async () => { initiate(); const g = await grant(); return source.lifecycle.confirm(A, requestId,
    { grant: g.grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }); };
  const intents = () => (db.prepare('SELECT * FROM account_provider_revocation_intents ORDER BY source_account_row_id').all()).map(parseIntent);
  const intent = () => intents().find(i => i.source_account_row_id === material.rowId)!;
  const attempt = (id: string) => db.prepare('SELECT * FROM account_provider_revocation_attempts WHERE attempt_id=?').get(id);
  const reopen = (path = db.name) => { const other: Sqlite = new Database(path); f.handles.add(other); other.pragma('foreign_keys=ON'); return other; };
  return { ...f, db, auth, source, compose, material, custodian, transport, behavior, initiate, grant, confirm, intents, intent, attempt,
    writeGeneration, reopen, sends: () => sends, captures: () => captures, resolutions: () => resolutions,
    advance: (ms = 1000) => { now += ms; }, now: () => now };
}

function fixture(t: TestContext, fault: (point: string) => void = () => {}) {
  const f = scratch(t);
  const target = join(f.root, 'main.sqlite');
  const seededNow = copySeededStorageTemplateSync(target, 'source25-provider-seeded', templatePath => {
    copyMigratedTemplate(templatePath, 'source25-prefix-25', selected.slice(0, 25));
    const now = Date.now();
    const templateDb: Sqlite = new Database(templatePath);
    try {
      templateDb.pragma('foreign_keys = ON');
      templateDb.pragma('journal_mode = WAL');
      templateDb.pragma('synchronous = FULL');
      actors(templateDb, now);
    } finally { templateDb.close(); }
    return now;
  });
  const db: Sqlite = new Database(target); f.handles.add(db); db.pragma('foreign_keys = ON');
  if (db.pragma('journal_mode', { simple: true }) !== 'wal') db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  const auth = authority(f, fault);
  return buildFixture(f, db, auth, seededNow);
}

type ConfirmedTemplateState = { authorityId: string; now: number; ledgerBase64: string; witness: Record<string, unknown> };
type SharedConfirmedAuthority = {
  auth: ReturnType<typeof authority>;
  expectedRevision: number;
  expectedSequence: number;
  expectedHeadDigest: string;
  root: string;
  disposedBySignal: boolean;
  dispose: () => void;
};
let sharedConfirmedAuthority: SharedConfirmedAuthority | null = null;
function getSharedConfirmedAuthority(state: ConfirmedTemplateState): SharedConfirmedAuthority {
  if (sharedConfirmedAuthority) return sharedConfirmedAuthority;
  const root = mkdtempSync(join(homedir(), '.form-provider-revocation-shared-auth-'));
  const handles = new Set<Sqlite>(), closers: (() => void)[] = [];
  const cleanupResources = () => {
    const errors: unknown[] = [];
    for (const h of handles) if (h.open) try { h.close(); } catch (error) { errors.push(error); }
    while (closers.length) {
      const closer = closers.pop()!;
      try { closer(); } catch (error) { errors.push(error); }
    }
    rmSync(root, { recursive: true, force: true });
    return errors;
  };
  try {
    chmodSync(root, 0o700);
    const auth = hydratedAuthority({ root, handles, closers }, state);
    const cp = auth.current.checkpoint();
    let disposed = false;
    const onExit = () => dispose();
    const onInterrupt = () => { entry.disposedBySignal = true; try { dispose(); } finally { process.exitCode = 130; } };
    const onTerminate = () => { entry.disposedBySignal = true; try { dispose(); } finally { process.exitCode = 143; } };
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      if (sharedConfirmedAuthority === entry) sharedConfirmedAuthority = null;
      process.off('exit', onExit);
      process.off('SIGINT', onInterrupt);
      process.off('SIGTERM', onTerminate);
      cleanupResources();
    };
    const entry: SharedConfirmedAuthority = {
      auth, expectedRevision: cp.revision, expectedSequence: cp.committedSequence,
      expectedHeadDigest: cp.committedHeadDigest, root, disposedBySignal: false, dispose,
    };
    sharedConfirmedAuthority = entry;
    process.on('exit', onExit);
    process.once('SIGINT', onInterrupt);
    process.once('SIGTERM', onTerminate);
    return entry;
  } catch (error) {
    cleanupResources();
    throw error;
  }
}
async function confirmedFixture(t: TestContext, isolateAuthority = false, fault?: (point: string) => void) {
  const f = scratch(t);
  const target = join(f.root, 'main.sqlite');
  const state = await copySeededStorageTemplateWithState<ConfirmedTemplateState>(target, 'source25-provider-confirmed', async templatePath => {
    const buildRoot = mkdtempSync(join(homedir(), '.form-provider-revocation-seed-'));
    chmodSync(buildRoot, 0o700);
    const handles = new Set<Sqlite>(), closers: (() => void)[] = [];
    const buildScope = { root: buildRoot, handles, closers };
    try {
      const mainPath = join(buildRoot, 'main.sqlite');
      const seededNow = copySeededStorageTemplateSync(mainPath, 'source25-provider-seeded', seededPath => {
        copyMigratedTemplate(seededPath, 'source25-prefix-25', selected.slice(0, 25));
        const now = Date.now();
        const templateDb: Sqlite = new Database(seededPath);
        try {
          templateDb.pragma('foreign_keys = ON');
          templateDb.pragma('journal_mode = WAL');
          templateDb.pragma('synchronous = FULL');
          actors(templateDb, now);
        } finally { templateDb.close(); }
        return now;
      });
      const buildDb: Sqlite = new Database(mainPath); handles.add(buildDb); buildDb.pragma('foreign_keys = ON');
      if (buildDb.pragma('journal_mode', { simple: true }) !== 'wal') buildDb.pragma('journal_mode = WAL');
      buildDb.pragma('synchronous = FULL');
      const buildAuth = authority(buildScope);
      const built = buildFixture(buildScope, buildDb, buildAuth, seededNow);
      await built.confirm();
      const [walCp] = buildDb.pragma('wal_checkpoint(TRUNCATE)') as [{ busy: number; log: number; checkpointed: number }?];
      assert.equal(walCp?.busy, 0, 'confirmed template WAL checkpoint must not be busy');
      assert.equal(walCp?.log, walCp?.checkpointed, 'confirmed template WAL checkpoint must flush all frames');
      for (const h of handles) if (h.open) h.close();
      while (closers.length) closers.pop()!();
      assert.equal(existsSync(mainPath + '-wal'), false, 'confirmed template must not retain -wal sidecar');
      assert.equal(existsSync(mainPath + '-shm'), false, 'confirmed template must not retain -shm sidecar');
      copyFileSync(mainPath, templatePath); chmodSync(templatePath, 0o600);
      const witnessData = JSON.parse(readFileSync(join(buildAuth.directory, 'currentness.json'), 'utf8')) as Record<string, unknown>;
      return {
        authorityId: witnessData.authorityId as string,
        now: built.now(),
        ledgerBase64: readFileSync(join(buildAuth.directory, 'ledger.sqlite')).toString('base64'),
        witness: witnessData,
      };
    } finally {
      const cleanupErrors: unknown[] = [];
      for (const h of handles) if (h.open) try { h.close(); } catch (error) { cleanupErrors.push(error); }
      while (closers.length) {
        const closer = closers.pop()!;
        try { closer(); } catch (error) { cleanupErrors.push(error); }
      }
      rmSync(buildRoot, { recursive: true, force: true });
      if (cleanupErrors.length) console.error('confirmedFixture template cleanup errors:', cleanupErrors);
    }
  });
  const db: Sqlite = new Database(target); f.handles.add(db); db.pragma('foreign_keys = ON');
  if (db.pragma('journal_mode', { simple: true }) !== 'wal') db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
  let auth: ReturnType<typeof authority>;
  if (!isolateAuthority && !fault) {
    const shared = getSharedConfirmedAuthority(state);
    auth = shared.auth;
    f.closers.push(() => {
      if (shared.disposedBySignal) return;
      try {
        const cp = auth.current.checkpoint();
        assert.equal(cp.revision, shared.expectedRevision, 'shared confirmed authority revision must remain unmutated');
        assert.equal(cp.committedSequence, shared.expectedSequence, 'shared confirmed authority sequence must remain unmutated');
        assert.equal(cp.committedHeadDigest, shared.expectedHeadDigest, 'shared confirmed authority head digest must remain unmutated');
        assert.equal(cp.pending, null, 'shared confirmed authority pending must remain null');
      } catch (error) {
        shared.dispose();
        throw error;
      }
    });
  } else {
    auth = hydratedAuthority(f, state, fault ?? (() => {}));
  }
  return buildFixture(f, db, auth, state.now, 1);
}

test('exact25 selection preserves every historical byte and rejects forged, gap, trailing and default24 histories', () => {
  assert.equal(Buffer.byteLength(providerRevocationMigrationSql), 7612);
  assert.equal(hash(providerRevocationMigrationSql), '84397747353ce2cbe56de43fd64dcb4a849e0b1702363f79d222ff11e92f5c6f');
  assert.deepEqual(selected.slice(0, 24), selectSourceLifecycleEvidenceMigrations());
  assert.deepEqual(selected.map(i => i.version), Array.from({ length: 25 }, (_, i) => i + 1));
  assert.deepEqual(runtimeMigrations.map(i => i.version), Array.from({ length: 16 }, (_, i) => i + 1));
  assertSourceProviderRevocationSelection(selected);
  const history = selected.map(i => ({ version: i.version, checksum: hash(i.sql) }));
  for (let length = 0; length <= 25; length++) assertSourceProviderRevocationHistory(history.slice(0, length));
  assertSourceProviderRevocationHistory(history, true);
  assert.throws(() => assertSourceLifecycleEvidenceHistory(history, true));
  for (const value of [selected.slice(1), selected.slice(0, 24), [...selected, { version: 26, sql: '' }],
    selected.map(i => i.version === 24 ? { ...i, sql: i.sql + ' ' } : i), selected.map(i => i.version === 25 ? { ...i, sql: i.sql + ' ' } : i)])
    assert.throws(() => assertSourceProviderRevocationSelection(value));
  for (const value of [history.filter(i => i.version !== 7), [...history, { version: 27, checksum: 'a'.repeat(64) }],
    history.map(i => i.version === 25 ? { ...i, checksum: 'a'.repeat(64) } : i), [...history.slice(0, 24), history[23]!]])
    assert.throws(() => assertSourceProviderRevocationHistory(value));
  assert.throws(() => assertSourceProviderRevocationHistory(history.slice(0, 24), true));
});

test('storage preflight runs before creating files; genuine24 upgrade backs up and exact25 reopens without migration', async t => {
  const f = scratch(t), bad = join(f.root, 'not-created', 'main.sqlite');
  await assert.rejects(openStorage(bad, selected, 'selected-migration-22', 'selected-migration-23', 'selected-lifecycle-evidence-24'));
  await assert.rejects(openStorage(bad, [...selected, { version: 26, sql: '' }], 'selected-migration-22', 'selected-migration-23',
    'selected-lifecycle-evidence-24', 'selected-provider-revocation-25'));
  assert.equal(existsSync(join(f.root, 'not-created')), false);
  const old = file(f, 'upgrade.sqlite', 24); old.close();
  const opened = await openSourceProviderRevocationStorage(old.name, configuration); f.handles.add(opened.db);
  assert.equal(opened.migrationBackups.length, 1);
  assert.equal(existsSync(opened.migrationBackups[0]!), true); assertProviderRevocationSchema(opened.db, true); integrity(opened.db);
  opened.db.close();
  const again = await openSourceProviderRevocationStorage(old.name, configuration); f.handles.add(again.db);
  assert.deepEqual(again.migrationBackups, []);
  await assert.rejects(openStorage(old.name, selectSourceLifecycleEvidenceMigrations(), 'selected-migration-22', 'selected-migration-23', 'selected-lifecycle-evidence-24'));
});

test('schema rejects orphan objects, altered table/index/trigger and rolls back partial migration25 without receipt', async t => {
  const f = scratch(t);
  for (const object of providerRevocationSchemaObjects) {
    const db = cloneMemoryDatabase('source25-prefix-25-mem', mem => {
      mem.pragma('foreign_keys = ON');
      mem.transaction(() => {
        mem.exec('CREATE TABLE form_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at TEXT NOT NULL)');
        for (const migration of selected.slice(0, 25)) {
          mem.exec(migration.sql);
          mem.prepare('INSERT INTO form_migrations VALUES(?,?,?)').run(migration.version, hash(migration.sql), 'synthetic');
        }
      })();
    });
    try {
      if (object.type !== 'table') db.exec(`DROP ${object.type.toUpperCase()} ${object.name}`);
      else db.exec(`ALTER TABLE ${object.name} ADD COLUMN synthetic_tamper TEXT`);
      assert.throws(() => assertProviderRevocationSchema(db, true));
    } finally { db.close(); }
  }
  const orphan = file(f, 'orphan.sqlite', 24); orphan.exec('CREATE TABLE account_provider_revocation_intents(id TEXT)'); orphan.close();
  await assert.rejects(openSourceProviderRevocationStorage(orphan.name, configuration));
  const target = file(f, 'partial.sqlite', 24), original = target.exec.bind(target);
  target.exec = ((sql: string) => {
    if (sql === providerRevocationMigrationSql) { original(providerRevocationSchemaObjects[0]!.sql); throw new Error('synthetic-partial-ddl'); }
    return original(sql);
  }) as typeof target.exec;
  const { migrate } = await import('../src/storage.js');
  await assert.rejects(migrate(target, target.name, selected, 'selected-migration-22', 'selected-migration-23',
    'selected-lifecycle-evidence-24', 'selected-provider-revocation-25'), /synthetic-partial-ddl/);
  target.exec = original; assertProviderRevocationSchema(target, false);
  assert.equal(target.prepare('SELECT 1 FROM form_migrations WHERE version=25').get(), undefined); integrity(target);
});

test('capture follows grant/session/epoch/request ownership and leaves foreign user material unchanged', async t => {
  const f = fixture(t); f.initiate(); const grant = await f.grant();
  const input = { grant: grant.grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' } as const;
  for (const actor of [{ ...A, authUserId: B.authUserId }, { ...A, sessionId: B.sessionId }, { ...A, epoch: 1 }, B])
    assert.throws(() => f.source.lifecycle.confirm(actor, requestId, input));
  const exportGrant = await f.grant('account_export');
  assert.throws(() => f.source.lifecycle.confirm(A, requestId, { ...input, grant: exportGrant.grant }));
  assert.throws(() => f.source.lifecycle.confirm(A, randomUUID(), input));
  assert.equal(f.captures(), 0); assert.deepEqual(f.intents(), []); assert.equal(f.auth.current.lookup(A.accountId), null);
  f.advance(300001); assert.throws(() => f.source.lifecycle.confirm(A, requestId, input)); assert.equal(f.captures(), 0);
  const fresh = await f.grant();
  const other = f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId);
  f.source.lifecycle.confirm(A, requestId, { ...input, grant: fresh.grant });
  assert.equal(f.captures(), 1); assert.equal(f.intents().length, 1);
  assert.deepEqual(f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId), other);
  assert.equal(f.db.prepare('SELECT 1 FROM session WHERE userId=?').get(A.authUserId), undefined);
  assert.equal(f.db.prepare('SELECT 1 FROM account_action_grants WHERE account_id=?').get(A.accountId), undefined);
  assert.throws(() => f.source.lifecycle.confirm(A, requestId, input)); assert.equal(f.captures(), 1);
  f.source.lifecycle.assertActive(B); assert.equal(f.sends(), 0);
});

function scopedPurgeWitness(f: ReturnType<typeof fixture>) {
  for (const actor of [A, B]) f.db.prepare('INSERT INTO documents VALUES(?,?,1,?)')
    .run(actor.accountId, 'synthetic-local-purge', '{"synthetic":true}');
  const documents = (actor: AccountContext) => f.db.prepare('SELECT * FROM documents WHERE account_id=? ORDER BY kind').all(actor.accountId);
  const accounts = (actor: AccountContext) => f.db.prepare('SELECT * FROM account WHERE userId=? ORDER BY id').all(actor.authUserId);
  const sessions = () => f.db.prepare('SELECT * FROM session WHERE userId=? ORDER BY id').all(B.authUserId);
  const foreign = { documents: documents(B), accounts: accounts(B), sessions: sessions() };
  const retained = f.db.prepare("SELECT * FROM account WHERE userId=? AND providerId<>'credential' ORDER BY id").all(A.authUserId);
  assert.equal(documents(A).length, 2); assert.equal(foreign.documents.length, 2);
  return () => {
    assert.deepEqual(documents(A), []);
    assert.deepEqual({ documents: documents(B), accounts: accounts(B), sessions: sessions() }, foreign);
    f.source.lifecycle.assertActive(B);
    assert.deepEqual(f.db.prepare("SELECT * FROM account WHERE userId=? AND providerId<>'credential' ORDER BY id").all(A.authUserId), retained);
    const status = f.source.lifecycle.status(requestId, statusSecret), projection = f.source.localCompletion(requestId)!;
    for (const category of ['form_training_history', 'phone_challenges']) {
      assert.equal(status.steps.find(step => step.category === category)?.status, 'complete');
      assert.deepEqual(f.db.prepare('SELECT result,fact_kind FROM account_deletion_evidence WHERE request_id=? AND category=?')
        .all(requestId, category), [{ result: 'qualifying', fact_kind: 'local_purge_readback' }]);
      assert.ok(projection.completedCategories.includes(category));
    }
    assert.equal(status.steps.find(step => step.category === 'community')?.status, 'pending');
    assert.deepEqual(f.db.prepare('SELECT result FROM account_deletion_evidence WHERE request_id=? AND category=?')
      .all(requestId, 'community'), [{ result: 'pending' }]);
    assert.equal(projection.localPurged, false); assert.equal(status.localPurged, false); assert.equal(status.complete, false);
    assert.equal(projection.residuals.providers, 'unavailable'); assert.equal(projection.residuals.backups, 'unavailable');
    assert.equal(projection.residuals.retentionPolicy, 'unavailable'); assert.equal(f.sends(), 0);
  };
}

test('unavailable material_missing survives local purge without fabricating a provider target or credential copy', async t => {
  const f = fixture(t), provePurge = scopedPurgeWitness(f); f.behavior.capture = () => ({ status: 'unavailable', reason: 'material_missing' });
  await f.confirm(); const i = f.intent(); assert.equal(i.residual_code, 'material_missing'); assert.equal(i.reference_version, null);
  const foreign = f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId);
  f.source.lifecycle.purgeLocal(issueLocalPurgeAuthority(f.source.lifecycle, { requestId, operationId: 'purge-unavailable' }));
  provePurge();
  assert.equal(f.source.lifecycle.status(requestId, statusSecret).complete, false);
  assert.deepEqual(f.source.providerCompletion(i.intent_id), { status: 'unavailable', residual: 'material_missing', wholeAccountDeviceProviderErasure: 'unproven' });
  await assert.rejects(f.source.attemptOne(i.intent_id, 'missing-material')); assert.equal(f.sends(), 0);
  assert.deepEqual(f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId), foreign);
  assert.equal(f.db.prepare('SELECT refreshToken FROM account WHERE id=?').get('apple-row-a') !== undefined, true);
  assert.deepEqual(f.intents(), [i]);
});

test('capture validates actual auth row and qualified historical issuer/token, preferring custodian-qualified refresh', t => {
  const f = fixture(t), account = { rowId: f.material.rowId, authUserId: A.authUserId, provider: 'apple', immutableSubject: f.material.immutableSubject };
  const capture = (material: QualifiedToken) => captureReference(f.db, account, { ...f.custodian, capture: () => ({ status: 'qualified', material }) });
  const good = capture(f.material); assert.equal(good.referenceVersion, tokenReferenceVersion(f.material));
  for (const reason of ['material_missing', 'client_binding_unavailable', 'token_provenance_unavailable', 'material_invalid'] as const) {
    const unavailable = captureReference(f.db, account, { ...f.custodian, capture: () => ({ status: 'unavailable', reason }) });
    assert.equal(unavailable.materialState, 'unavailable'); assert.equal(unavailable.residualCode, reason); assert.equal(unavailable.referenceVersion, null);
  }
  for (const material of [{ ...f.material, rowId: 'apple-row-b' }, { ...f.material, authUserId: B.authUserId },
    { ...f.material, immutableSubject: 'other-subject' }, { ...f.material, token: 'synthetic-id-a' },
    { ...f.material, tokenKind: 'id_token' }, { ...f.material, provenance: 'current-config' },
    { ...f.material, clientId: 'x'.repeat(256) }, { ...f.material, token: 'x'.repeat(16385) }])
    assert.equal(capture(material as QualifiedToken).residualCode, 'material_invalid');
  const access = { ...f.material, tokenKind: 'access_token' as const, token: 'synthetic-access-a' };
  assert.equal(capture(access).tokenKind, 'access_token');
  assert.equal(captureReference(f.db, { ...account, provider: 'google' }, f.custodian).residualCode, 'unsupported_provider');
  for (const drift of [{ clientBindingId: 'changed' }, { immutableSubject: 'other-subject' }, { token: 'synthetic-rotated' }])
    assert.equal(validateResolvedReference(f.db, good, { material: { ...f.material, ...drift }, clientSecret: 'synthetic' }), false);
});

test('suppression commits independently when main intent insert fails; restart denies sessions and never reconstructs intent', async t => {
  const f = fixture(t); f.initiate(); const grant = await f.grant();
  const original = f.db.prepare.bind(f.db);
  f.db.prepare = ((sql: string) => { if (sql.startsWith('INSERT INTO account_provider_revocation_intents')) throw new Error('synthetic-main-failure'); return original(sql); }) as typeof f.db.prepare;
  assert.throws(() => f.source.lifecycle.confirm(A, requestId, { grant: grant.grant, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }));
  f.db.prepare = original;
  assert.equal(f.auth.current.lookup(A.accountId)?.requestId, requestId); assert.deepEqual(f.intents(), []);
  assert.equal((f.db.prepare('SELECT verified_at_ms FROM account_deletion_requests WHERE id=?').get(requestId) as { verified_at_ms: number | null }).verified_at_ms, null);
  assert.throws(() => f.source.lifecycle.assertActive(A));
  f.db.close(); const reopened = f.reopen(), source = f.compose(reopened);
  assert.equal(reopened.prepare('SELECT 1 FROM session WHERE userId=?').get(A.authUserId), undefined);
  await assert.rejects(source.attemptOne('no-original-intent', 'must-not-send')); assert.equal(f.sends(), 0);
});

test('original immutable intent and empty200 scoped acknowledgment replay after clean reopen with zero additional sends', async t => {
  const f = fixture(t);
  const otherRows = f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId);
  const beforeExport = JSON.stringify(buildAccountExport(f.db, B, actor => f.source.lifecycle.assertActive(actor), f.source.lifecycle.adapters));
  await f.confirm(); const i = f.intent();
  const ack = await f.source.attemptOne(i.intent_id, 'ack-one'); assert.equal(ack.state, 'acknowledged'); assert.equal(f.sends(), 1);
  const a = parseAttempt(f.attempt('ack-one'), i), fact = decodeProviderFact(a.result_fact_json!);
  assert.equal(fact.status, 'qualifying'); assert.deepEqual(fact.target, providerTarget(i));
  assert.equal(fact.status === 'qualifying' && fact.witness.kind, 'provider_revocation_acknowledgment');
  assert.equal(f.source.providerCompletion(i.intent_id).status, 'qualifying');
  assert.equal(f.source.lifecycle.status(requestId, statusSecret).complete, false);
  assert.equal(f.db.prepare('SELECT 1 FROM account WHERE id=?').get(f.material.rowId) !== undefined, true);
  assert.deepEqual(f.db.prepare('SELECT * FROM account WHERE userId=?').all(B.authUserId), otherRows);
  const afterExport = JSON.stringify(buildAccountExport(f.db, B, actor => f.source.lifecycle.assertActive(actor), f.source.lifecycle.adapters));
  for (const secret of [f.material.token, f.material.immutableSubject, i.payload_digest, i.reference_version!]) assert.equal(afterExport.includes(secret), false);
  const restricted = JSON.stringify([f.intents(), f.db.prepare('SELECT * FROM account_provider_revocation_attempts').all()]);
  for (const secret of [f.material.token, 'synthetic-secret', f.material.immutableSubject, statusSecret]) assert.equal(restricted.includes(secret), false);
  assert.equal(beforeExport.includes(i.payload_digest), false); assert.equal(beforeExport.includes(i.reference_version!), false);
  for (const table of ['account_provider_revocation_intents', 'account_provider_revocation_attempts']) assert.throws(() => f.db.prepare(`DELETE FROM ${table}`).run());
  assert.throws(() => f.db.prepare('UPDATE account_provider_revocation_intents SET provider=?').run('google'));
  f.db.close(); const reopened = f.reopen(), source = f.compose(reopened);
  assert.deepEqual(reopened.prepare('SELECT * FROM account_provider_revocation_intents').get(), i);
  assert.deepEqual(await source.attemptOne(i.intent_id, 'ack-one'), ack); assert.equal(f.sends(), 1);
  await assert.rejects(source.attemptOne(i.intent_id, 'new-after-ack')); assert.equal(f.sends(), 1); integrity(reopened);
});

function pending<T>() {
  let resolve!: (value: T) => void, reject!: (reason: Error) => void;
  const settled = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { settled, resolve, reject };
}

test('two actual connections serialize claims; duplicate stable ID replays and concurrent new ID cannot send', async t => {
  const f = await confirmedFixture(t); const i = f.intent(), started = pending<void>(), response = pending<AppleResponse>();
  f.behavior.post = () => { started.resolve(); return { settled: response.settled, cancel: async () => {} }; };
  const running = f.source.attemptOne(i.intent_id, 'concurrent-one'); await started.settled;
  const second = f.compose(f.reopen());
  assert.equal((await second.attemptOne(i.intent_id, 'concurrent-one')).state, 'in_flight');
  await assert.rejects(second.attemptOne(i.intent_id, 'concurrent-two'));
  assert.throws(() => second.reconcileOne('concurrent-one')); assert.equal(f.sends(), 1);
  response.resolve({ status: 200, body: new Uint8Array(), truncated: false });
  assert.equal((await running).state, 'acknowledged'); assert.equal(f.sends(), 1);
  assert.equal(f.db.prepare('SELECT count(*) n FROM account_provider_revocation_attempts').get() !== undefined, true);
});

test('explicit new attempts retain unknown history, exact-target ACK resolves compatible uncertainty, stable replay never sends twice', async t => {
  const f = await confirmedFixture(t); const i = f.intent();
  f.behavior.post = () => ({ settled: Promise.reject(new Error('synthetic transport secret must not escape')), cancel: async () => {} });
  assert.equal((await f.source.attemptOne(i.intent_id, 'retry-one')).state, 'unknown');
  const first = f.attempt('retry-one');
  assert.deepEqual(await f.source.attemptOne(i.intent_id, 'retry-one'), { attemptId: 'retry-one', intentId: i.intent_id,
    state: 'unknown', outcomeCode: 'transport_unknown', protocolStatus: null }); assert.equal(f.sends(), 1);
  f.behavior.post = () => done({ status: 503, body: Buffer.from('synthetic-private-response'), truncated: false });
  assert.equal((await f.source.attemptOne(i.intent_id, 'retry-two')).state, 'unknown');
  f.behavior.post = () => done({ status: 200, body: new Uint8Array(), truncated: false });
  assert.equal((await f.source.attemptOne(i.intent_id, 'retry-three')).state, 'acknowledged');
  const final = parseAttempt(f.attempt('retry-three'), i), fact = decodeProviderFact(final.result_fact_json!);
  assert.deepEqual(fact.resolves, ['retry-one', 'retry-two']); assert.equal(f.source.providerCompletion(i.intent_id).status, 'qualifying');
  assert.deepEqual(f.attempt('retry-one'), first);
  await assert.rejects(f.source.attemptOne(i.intent_id, 'retry-four')); assert.equal(f.sends(), 3);
  assert.equal(JSON.stringify(f.db.prepare('SELECT * FROM account_provider_revocation_attempts').all()).includes('synthetic-private-response'), false);
});

test('three unknown claims exhaust the bound without automatic or fourth dispatch', async t => {
  const f = await confirmedFixture(t); const i = f.intent();
  f.behavior.post = () => done({ status: 400, body: new Uint8Array(), truncated: false });
  for (const id of ['limit-one', 'limit-two', 'limit-three']) assert.equal((await f.source.attemptOne(i.intent_id, id)).state, 'unknown');
  await assert.rejects(f.source.attemptOne(i.intent_id, 'limit-four')); assert.equal(f.sends(), 3);
  assert.equal(f.source.providerCompletion(i.intent_id).status, 'unknown');
});

for (const fault of ['missing', 'rotated', 'rejected', 'cancelled'] as const)
  test(`resolver ${fault === 'rotated' ? 'supplied-token drift' : fault} cannot send and leaves exact guarded no-effect evidence`, async t => {
    const f = await confirmedFixture(t); const i = f.intent();
    const controller = new AbortController();
    f.behavior.resolve = () => {
      if (fault === 'cancelled') { controller.abort(); return done({ status: 'unavailable' }); }
      if (fault === 'missing') return done({ status: 'unavailable' });
      if (fault === 'rejected') return { settled: Promise.reject(new Error('synthetic resolver failed')), cancel: async () => {} };
      const before = f.db.prepare('SELECT * FROM account WHERE id=?').get(f.material.rowId);
      assert.throws(() => f.db.prepare('UPDATE account SET refreshToken=? WHERE id=?').run('synthetic-rotated', f.material.rowId), /account_disabled/);
      assert.deepEqual(f.db.prepare('SELECT * FROM account WHERE id=?').get(f.material.rowId), before);
      return done({ status: 'qualified', value: { material: { ...f.material, token: 'synthetic-rotated' }, clientSecret: 'synthetic-secret' } });
    };
    const a = await f.source.attemptOne(i.intent_id, `resolve-${fault}`, controller.signal);
    assert.equal(a.state, 'no_effect'); assert.equal(f.sends(), 0); assert.deepEqual(f.intents(), [i]);
    assert.equal(f.source.providerCompletion(i.intent_id).status, 'unavailable');
  });

function crashClaim(f: ReturnType<typeof fixture>, attemptId: string, inFlight: boolean) {
  const i = f.intent(), port = bindSourceLifecycleCurrentness(f.db, f.source.witness, 'selected-provider-revocation-25', 'provider-revocation-v1');
  const snapshot = readSourceLifecycleCurrentness(port, requestId, intentCheckpoint(i));
  f.db.transaction(() => {
    f.db.prepare(`INSERT INTO account_provider_revocation_attempts(attempt_id,intent_id,ordinal,binding_json,binding_digest,state,revision,started_at_ms,deadline_at_ms)
      VALUES(?,?,1,?,?,'preparing',0,?,?)`).run(attemptId, i.intent_id, evidenceCanonical(snapshot.binding), evidenceDigest(snapshot.binding), f.now(), f.now() + 10000);
    if (inFlight) f.db.prepare("UPDATE account_provider_revocation_attempts SET state='in_flight',revision=1,dispatch_at_ms=? WHERE attempt_id=?").run(f.now(), attemptId);
  }).immediate();
}
for (const inFlight of [false, true]) test(`P1 restart at committed ${inFlight ? 'dispatch gap' : 'preparing'} holds the named active attempt without termination evidence`, async t => {
  const f = await confirmedFixture(t); const i = f.intent(), id = inFlight ? 'crash-flight' : 'crash-prepare';
  crashClaim(f, id, inFlight); f.advance(10001); f.db.close(); const reopened = f.reopen(), source = f.compose(reopened);
  const recovered = source.reconcileOne(id);
  assert.equal(recovered.state, inFlight ? 'in_flight' : 'preparing'); assert.equal(f.sends(), 0);
  assert.deepEqual(source.reconcileOne(id), recovered);
  assert.deepEqual(await source.attemptOne(i.intent_id, id), recovered);
  await assert.rejects(source.attemptOne(i.intent_id, 'explicit-after-crash')); assert.equal(f.sends(), 0);
  assert.equal(parseAttempt(reopened.prepare('SELECT * FROM account_provider_revocation_attempts WHERE attempt_id=?').get(id), i).result_fact_json, null);
  assert.deepEqual(reopened.prepare('SELECT * FROM account_provider_revocation_intents').all().map(parseIntent), [i]);
});

test('P1 lost ACK transaction rolls back fact and holds the active claim through expiry without renewed send', async t => {
  const f = await confirmedFixture(t); const i = f.intent(), original = f.db.prepare.bind(f.db);
  let fail = true;
  f.db.prepare = ((sql: string) => {
    const statement = original(sql);
    if (!sql.startsWith('UPDATE account_provider_revocation_attempts SET state=?,revision=?')) return statement;
    const run = statement.run.bind(statement);
    statement.run = ((...args: unknown[]) => { const effect = run(...args); if (fail) { fail = false; throw new Error('synthetic-ack-commit-failure'); } return effect; }) as typeof statement.run;
    return statement;
  }) as typeof f.db.prepare;
  let result: Awaited<ReturnType<typeof f.source.attemptOne>>;
  try { result = await f.source.attemptOne(i.intent_id, 'ack-commit-lost'); }
  finally { f.db.prepare = original; }
  assert.equal(result.state, 'in_flight'); assert.equal(f.sends(), 1);
  assert.equal(parseAttempt(f.attempt('ack-commit-lost'), i).result_fact_json, null);
  assert.equal((await f.source.attemptOne(i.intent_id, 'ack-commit-lost')).state, 'in_flight'); assert.equal(f.sends(), 1);
  f.advance(10001); assert.equal(f.source.reconcileOne('ack-commit-lost').state, 'in_flight');
  await assert.rejects(f.source.attemptOne(i.intent_id, 'explicit-ack-retry')); assert.equal(f.sends(), 1);
});

for (const fault of ['generation', 'proof', 'schema', 'history', 'token', 'file', 'authority', 'pending-authority', 'checkpoint-head'] as const)
  test(`fresh post-await ${fault === 'token' ? 'supplied-material token drift' : fault} denial never records a qualifying fact or changes original intent`, async t => {
    const f = await confirmedFixture(t, fault === 'authority' || fault === 'pending-authority' || fault === 'checkpoint-head'); const i = f.intent(), response = pending<AppleResponse>(), started = pending<void>();
    const supplied = { ...f.material };
    if (fault === 'token') f.behavior.resolve = () => done({ status: 'qualified',
      value: { material: supplied, clientSecret: 'synthetic-secret' } });
    f.behavior.post = () => { started.resolve(); return { settled: response.settled, cancel: async () => {} }; };
    const running = f.source.attemptOne(i.intent_id, `late-${fault}`);
    try {
      await started.settled;
      if (fault === 'generation') f.writeGeneration('generation-two', 2);
      if (fault === 'proof') f.db.prepare('UPDATE account_deletion_requests SET intent_hash=? WHERE id=?').run('changed-proof', requestId);
      if (fault === 'schema') f.db.exec('DROP INDEX account_provider_revocation_attempts_deadline');
      if (fault === 'history') f.db.prepare('UPDATE form_migrations SET checksum=? WHERE version=25').run('a'.repeat(64));
      if (fault === 'token') {
        const before = f.db.prepare('SELECT * FROM account WHERE id=?').get(f.material.rowId);
        assert.throws(() => f.db.prepare('UPDATE account SET refreshToken=? WHERE id=?').run('synthetic-drift', f.material.rowId), /account_disabled/);
        assert.deepEqual(f.db.prepare('SELECT * FROM account WHERE id=?').get(f.material.rowId), before);
        supplied.token = 'synthetic-rotated';
      }
      if (fault === 'file') renameSync(f.db.name, join(f.root, 'moved-main.sqlite'));
      if (fault === 'authority') f.auth.current.close();
      if (fault === 'pending-authority' || fault === 'checkpoint-head') {
        const path = join(f.auth.directory, 'currentness.json'), witness = JSON.parse(readFileSync(path, 'utf8'));
        if (fault === 'checkpoint-head') witness.committedHeadDigest = 'f'.repeat(64);
        else witness.pending = { sequence: witness.committedSequence + 1, priorHeadDigest: witness.committedHeadDigest,
          nextHeadDigest: 'a'.repeat(64), recordDigest: 'b'.repeat(64), operationId: randomUUID() };
        writeFileSync(path, JSON.stringify(witness), { mode: 0o600 });
      }
      response.resolve({ status: 200, body: new Uint8Array(), truncated: false });
      let observed: Awaited<typeof running> | null = null;
      try { observed = await running; } catch (error) { assert.ok(error instanceof DomainError); }
      assert.notEqual(observed?.state, 'acknowledged'); assert.equal(f.sends(), 1);
      const row = f.attempt(`late-${fault}`) as { state: string; result_fact_json: string | null };
      assert.notEqual(row.state, 'acknowledged');
      if (row.result_fact_json) assert.notEqual(decodeProviderFact(row.result_fact_json).status, 'qualifying');
      assert.deepEqual(f.intents(), [i]);
    } finally {
      response.resolve({ status: 200, body: new Uint8Array(), truncated: false });
      await running.catch(() => undefined);
    }
  });

test('unrelated suppression advance validates saved prefix, constructs fresh ACK binding and leaves earlier uncertainty historical', async t => {
  const f = await confirmedFixture(t, true); const i = f.intent();
  f.behavior.post = () => done({ status: 500, body: new Uint8Array(), truncated: false });
  await f.source.attemptOne(i.intent_id, 'older-uncertainty');
  f.behavior.post = () => {
    f.auth.current.recordDisable({ accountId: B.accountId, authUserId: B.authUserId, epoch: 1, requestId: randomUUID(), disabledAtMs: f.now() });
    return done({ status: 200, body: new Uint8Array(), truncated: false });
  };
  assert.equal((await f.source.attemptOne(i.intent_id, 'advanced-ack')).state, 'acknowledged');
  const a = parseAttempt(f.attempt('advanced-ack'), i), fact = decodeProviderFact(a.result_fact_json!);
  assert.equal(fact.binding.checkpoint.committedSequence, i.checkpoint_sequence + 1);
  assert.deepEqual(fact.resolves, []); assert.equal(f.source.providerCompletion(i.intent_id).status, 'qualifying');
});

test('restore before original request or intent cannot reconstruct from suppression; surviving old intent cannot rebind generation', async t => {
  const f = fixture(t), before = join(f.root, 'before-request.sqlite'); await backupAndVerify(f.db, before);
  await f.confirm(); const i = f.intent(), withIntent = join(f.root, 'with-intent.sqlite'); await backupAndVerify(f.db, withIntent);
  const restored = join(f.root, 'restored-before.sqlite'); copyFileSync(before, restored); chmodSync(restored, 0o600);
  f.writeGeneration('restored-generation', 2); const source = f.compose(f.reopen(restored));
  assert.throws(() => source.lifecycle.assertActive(A)); await assert.rejects(source.attemptOne(i.intent_id, 'restore-missing'));
  const survives = join(f.root, 'restored-with-intent.sqlite'); copyFileSync(withIntent, survives); chmodSync(survives, 0o600);
  const old = f.compose(f.reopen(survives)); await assert.rejects(old.attemptOne(i.intent_id, 'restore-old-generation'));
  assert.equal(f.sends(), 0); assert.deepEqual(f.intents(), [i]);
});

test('opaque source currentness rejects foreign handles, forged reader/port, wrong purpose and stale saved checkpoint', async t => {
  const f = await confirmedFixture(t); const i = f.intent();
  assert.throws(() => new LifecycleEvidenceStore(f.db, f.source.witness, f.source.lifecycle.adapters));
  assert.throws(() => bindSourceLifecycleCurrentness(f.reopen(), f.source.witness, 'selected-provider-revocation-25', 'provider-revocation-v1'));
  assert.throws(() => bindSourceLifecycleCurrentness(f.db, {} as SourceLifecycleEvidenceWitnessReader, 'selected-provider-revocation-25', 'provider-revocation-v1'));
  assert.throws(() => bindSourceLifecycleCurrentness(f.db, f.source.witness, 'selected-lifecycle-evidence-24', 'provider-revocation-v1'));
  assert.throws(() => readSourceLifecycleCurrentness({} as ReturnType<typeof bindSourceLifecycleCurrentness>, requestId));
  const port = bindSourceLifecycleCurrentness(f.db, f.source.witness, 'selected-provider-revocation-25', 'provider-revocation-v1');
  for (const checkpoint of [{ ...intentCheckpoint(i), committedHeadDigest: 'f'.repeat(64) },
    { ...intentCheckpoint(i), authorityId: randomUUID() }, { ...intentCheckpoint(i), revision: i.checkpoint_revision + 100 }])
    assert.throws(() => readSourceLifecycleCurrentness(port, requestId, checkpoint));
});

test('strict fact/intent/attempt codecs reject extra fields, alternate target, wrong cohort, malformed digest and noncanonical replay', async t => {
  const f = await confirmedFixture(t); const i = f.intent(); await f.source.attemptOne(i.intent_id, 'codec-ack');
  const a = parseAttempt(f.attempt('codec-ack'), i), fact = decodeProviderFact(a.result_fact_json!);
  assert.throws(() => parseIntent({ ...i, token: 'synthetic-no-copy' }));
  assert.throws(() => parseIntent({ ...i, proof_digest: 'f'.repeat(64) }));
  assert.throws(() => parseAttempt({ ...a, intent_id: 'other' }, i));
  assert.throws(() => parseAttempt({ ...a, binding_digest: 'a'.repeat(64) }, i));
  assert.throws(() => decodeProviderFact(' ' + a.result_fact_json));
  assert.throws(() => encodeProviderFact({ ...fact, token: 'synthetic-no-copy' }));
  assert.throws(() => encodeProviderFact({ ...fact, binding: { ...fact.binding, cohort: 'lifecycle-evidence-v1' } }));
  assert.throws(() => parseAttempt({ ...a, result_fact_json: encodeProviderFact({ ...fact, target: { ...providerTarget(i), subjectDigest: 'e'.repeat(64) } }) }, i));
  assert.throws(() => f.db.transaction(() => f.source.reconcileOne('codec-ack')).immediate());
});

for (const point of ['ledger:before-commit', 'ledger:after-commit']) test(`real independent ${point} fault never acknowledges the main intent or dispatches`, async t => {
  const f = fixture(t, observed => { if (observed === point) throw new Error('synthetic-suppression-fault'); });
  await assert.rejects(f.confirm()); assert.deepEqual(f.intents(), []); assert.equal(f.sends(), 0);
  assert.throws(() => f.auth.current.checkpoint()); assert.throws(() => f.source.lifecycle.assertActive(A));
  const raw: Sqlite = new Database(join(f.auth.directory, 'ledger.sqlite'), { readonly: true }); f.handles.add(raw);
  assert.deepEqual(raw.prepare('SELECT count(*) n FROM suppression_records').get(), { n: point === 'ledger:before-commit' ? 0 : 1 });
  assert.equal((f.db.prepare('SELECT verified_at_ms FROM account_deletion_requests WHERE id=?').get(requestId) as { verified_at_ms: number | null }).verified_at_ms, null);
});

test('unsupported provider creates an unavailable retained intent while local purge proceeds', async t => {
  const f = fixture(t);
  f.db.prepare(`INSERT INTO account(id,accountId,providerId,userId,createdAt,updatedAt) VALUES('unsupported-row','synthetic-other-subject','other-provider',?,1,1)`).run(A.authUserId);
  const provePurge = scopedPurgeWitness(f);
  await f.confirm();
  const unsupported = f.intents().find(i => i.source_account_row_id === 'unsupported-row')!;
  const originalIntents = f.intents();
  assert.equal(unsupported.residual_code, 'unsupported_provider'); assert.equal(unsupported.token_kind, null);
  await assert.rejects(f.source.attemptOne(unsupported.intent_id, 'unsupported-attempt')); assert.equal(f.sends(), 0);
  f.source.lifecycle.purgeLocal(issueLocalPurgeAuthority(f.source.lifecycle, { requestId, operationId: 'unsupported-local-purge' }));
  provePurge(); assert.equal(f.intents().length, 2); assert.deepEqual(f.intents(), originalIntents);
});

test('total deadline covers resolution and transport, and expiry never acknowledges a late empty200', async t => {
  const f = await confirmedFixture(t); const i = f.intent();
  f.behavior.resolve = () => { f.advance(10001); return done({ status: 'qualified', value: { material: f.material, clientSecret: 'synthetic' } }); };
  assert.equal((await f.source.attemptOne(i.intent_id, 'resolution-expired')).state, 'no_effect'); assert.equal(f.sends(), 0);
  f.behavior.resolve = () => done({ status: 'qualified', value: { material: f.material, clientSecret: 'synthetic' } });
  f.behavior.post = () => { f.advance(10001); return done({ status: 200, body: new Uint8Array(), truncated: false }); };
  assert.equal((await f.source.attemptOne(i.intent_id, 'http-expired')).state, 'unknown'); assert.equal(f.sends(), 1);
});

test('caller cancellation retains active claim until HTTP producer and cleanup settle, preventing overlapping retry', async t => {
  const f = await confirmedFixture(t); const i = f.intent(), started = pending<void>(), response = pending<AppleResponse>(), cleanup = pending<void>();
  const controller = new AbortController(); let cancellations = 0, returned = false;
  f.behavior.post = () => { started.resolve(); return { settled: response.settled, cancel: async () => { cancellations++; await cleanup.settled; } }; };
  const running = f.source.attemptOne(i.intent_id, 'cancel-active', controller.signal).then(value => { returned = true; return value; });
  await started.settled; controller.abort(); await Promise.resolve();
  assert.equal(cancellations, 1); assert.equal(returned, false);
  f.advance(10001); assert.throws(() => f.source.reconcileOne('cancel-active'));
  await assert.rejects(f.source.attemptOne(i.intent_id, 'no-overlap')); assert.equal(f.sends(), 1);
  response.resolve({ status: 200, body: new Uint8Array(), truncated: false }); await Promise.resolve(); assert.equal(returned, false);
  cleanup.resolve(); assert.equal((await running).state, 'unknown');
  f.behavior.post = () => done({ status: 200, body: new Uint8Array(), truncated: false });
  assert.equal((await f.source.attemptOne(i.intent_id, 'explicit-after-cancel')).state, 'acknowledged'); assert.equal(f.sends(), 2);
});

test('lost response after ACK commit reads back the terminal fact and never resends on replay', async t => {
  const f = await confirmedFixture(t); const i = f.intent(), original = f.db.transaction;
  let losses = 0, claims = 0;
  f.db.transaction = ((fn: (...args: unknown[]) => unknown) => {
    const transaction = original.call(f.db, fn);
    const forward = (native: (...args: unknown[]) => unknown) => function(this: unknown, ...args: unknown[]) {
      const value = native.apply(this, args);
      const a = parseAttempt(f.attempt('ack-response-lost'), i);
      assert.equal(f.db.inTransaction, false);
      if (a.state === 'preparing') claims++;
      if (!losses && (value as { state?: string } | undefined)?.state === 'acknowledged') {
        assert.equal(claims, 1); assert.equal(a.state, 'acknowledged');
        assert.equal(decodeProviderFact(a.result_fact_json!).status, 'qualifying');
        losses++; throw new Error('synthetic-post-commit-response-loss');
      }
      return value;
    };
    const modes = { default: forward(transaction.default), deferred: forward(transaction.deferred),
      immediate: forward(transaction.immediate), exclusive: forward(transaction.exclusive) };
    for (const mode of Object.values(modes)) Object.assign(mode, modes, { database: f.db });
    return modes.default;
  }) as typeof f.db.transaction;
  let result: Awaited<ReturnType<typeof f.source.attemptOne>>;
  try { result = await f.source.attemptOne(i.intent_id, 'ack-response-lost'); }
  finally { f.db.transaction = original; }
  assert.equal(claims, 1); assert.equal(losses, 1); assert.equal(result.state, 'acknowledged'); assert.equal(f.sends(), 1);
  assert.equal(parseAttempt(f.attempt('ack-response-lost'), i).state, 'acknowledged');
  assert.deepEqual(await f.source.attemptOne(i.intent_id, 'ack-response-lost'), result); assert.equal(f.sends(), 1);
});

test('real competing terminal CAS during transport wins without a second fact or fabricated ACK', async t => {
  const f = await confirmedFixture(t); const i = f.intent();
  f.behavior.post = () => {
    const other = f.reopen(), a = parseAttempt(other.prepare('SELECT * FROM account_provider_revocation_attempts WHERE attempt_id=?').get('cas-one'), i);
    const encoded = encodeProviderFact({ operationId: a.attempt_id, binding: JSON.parse(a.binding_json), target: providerTarget(i),
      resolves: [], status: 'unknown', witness: null });
    const changed = other.prepare(`UPDATE account_provider_revocation_attempts SET state='unknown',revision=2,finished_at_ms=?,outcome_code='transport_unknown',result_fact_json=?
      WHERE attempt_id=? AND intent_id=? AND state='in_flight' AND revision=1 AND binding_digest=?`)
      .run(f.now(), encoded, a.attempt_id, i.intent_id, a.binding_digest);
    assert.equal(changed.changes, 1);
    return done({ status: 200, body: new Uint8Array(), truncated: false });
  };
  assert.equal((await f.source.attemptOne(i.intent_id, 'cas-one')).state, 'unknown'); assert.equal(f.sends(), 1);
  const a = parseAttempt(f.attempt('cas-one'), i); assert.equal(decodeProviderFact(a.result_fact_json!).status, 'unknown');
  assert.equal(f.source.providerCompletion(i.intent_id).status, 'unknown');
});


for (const [phase, settlement] of [['material', 'error'], ['material', 'start-throw'], ['http', 'resolved'], ['http', 'missing-handle']] as const)
  test(`P1 ${phase} ${settlement} without confirmed cleanup holds durable exclusion across handles and reopen`, async t => {
      const f = await confirmedFixture(t); const i = f.intent(), id = `held-${phase}-${settlement}`;
      let cleanups = 0;
      const operation = <T>(value: T): BoundedProviderOperation<T> => {
        if (settlement === 'start-throw') throw new Error('synthetic-start-detail');
        if (settlement === 'missing-handle') return undefined as unknown as BoundedProviderOperation<T>;
        return { settled: settlement === 'error' ? Promise.reject(new Error('synthetic-operation-detail')) : Promise.resolve(value),
          cancel: async () => { cleanups++; throw new Error('synthetic-cleanup-detail'); } };
      };
      if (phase === 'material') f.behavior.resolve = () => operation({ status: 'qualified',
        value: { material: f.material, clientSecret: 'synthetic-secret' } });
      else f.behavior.post = () => operation({ status: 200, body: new Uint8Array(), truncated: false });
      const held = await f.source.attemptOne(i.intent_id, id);
      const state = phase === 'material' ? 'preparing' : 'in_flight';
      assert.equal(held.state, state); assert.equal(held.outcomeCode, null); assert.equal(held.protocolStatus, null);
      const before = parseAttempt(f.attempt(id), i);
      assert.equal(before.revision, phase === 'material' ? 0 : 1);
      assert.equal(before.dispatch_at_ms, phase === 'material' ? null : f.now());
      assert.equal(before.finished_at_ms, null); assert.equal(before.result_fact_json, null);
      assert.equal(f.resolutions(), 1); assert.equal(f.sends(), phase === 'material' ? 0 : 1);
      assert.equal(cleanups, settlement === 'error' || settlement === 'resolved' ? 1 : 0);
      assert.deepEqual(f.intents(), [i]);
      assert.deepEqual(await f.source.attemptOne(i.intent_id, id), held);
      const other = f.reopen(), second = f.compose(other);
      assert.deepEqual(await second.attemptOne(i.intent_id, id), held);
      await assert.rejects(second.attemptOne(i.intent_id, 'different-held-id'));
      f.advance(10001);
      assert.deepEqual(second.reconcileOne(id), held);
      assert.throws(() => other.prepare(`INSERT INTO account_provider_revocation_attempts
        (attempt_id,intent_id,ordinal,binding_json,binding_digest,state,revision,started_at_ms,deadline_at_ms)
        SELECT 'direct-competing-claim',intent_id,2,binding_json,binding_digest,'preparing',0,started_at_ms,deadline_at_ms
        FROM account_provider_revocation_attempts WHERE attempt_id=?`).run(id),
      /UNIQUE constraint failed: account_provider_revocation_attempts.intent_id/);
      other.close(); f.db.close();
      const reopened = f.reopen(), fresh = f.compose(reopened);
      assert.deepEqual(fresh.reconcileOne(id), held);
      assert.deepEqual(await fresh.attemptOne(i.intent_id, id), held);
      await assert.rejects(fresh.attemptOne(i.intent_id, 'different-after-reopen'));
      assert.deepEqual(parseAttempt(reopened.prepare('SELECT * FROM account_provider_revocation_attempts WHERE attempt_id=?').get(id), i), before);
      assert.deepEqual(reopened.prepare('SELECT count(*) n FROM account_provider_revocation_attempts').get(), { n: 1 });
      assert.deepEqual(reopened.prepare('SELECT * FROM account_provider_revocation_intents').all().map(parseIntent), [i]);
      assert.equal(f.resolutions(), 1); assert.equal(f.sends(), phase === 'material' ? 0 : 1);
      assert.equal(JSON.stringify(before).includes('synthetic-cleanup-detail'), false); integrity(reopened);
    });

for (const phase of ['material', 'http'] as const)
  test(`P1 ${phase} cleanup rejection with currentness loss returns held without minting a fact or generation`, async t => {
    const f = await confirmedFixture(t); const i = f.intent(), id = `cleanup-currentness-${phase}`;
    const operation = <T>(value: T): BoundedProviderOperation<T> => ({ settled: Promise.resolve(value), cancel: async () => {
      f.writeGeneration('generation-two', 2); throw new Error('synthetic-cleanup-detail');
    } });
    if (phase === 'material') f.behavior.resolve = () => operation({ status: 'qualified',
      value: { material: f.material, clientSecret: 'synthetic-secret' } });
    else f.behavior.post = () => operation({ status: 200, body: new Uint8Array(), truncated: false });
    await assert.rejects(f.source.attemptOne(i.intent_id, id), error => {
      assert.ok(error instanceof DomainError); assert.equal(error.code, 'provider_revocation_held'); return true;
    });
    const a = parseAttempt(f.attempt(id), i);
    assert.equal(a.state, phase === 'material' ? 'preparing' : 'in_flight');
    assert.equal(a.revision, phase === 'material' ? 0 : 1);
    assert.equal(a.result_fact_json, null); assert.equal(a.finished_at_ms, null);
    assert.deepEqual(f.intents(), [i]); assert.equal(f.sends(), phase === 'material' ? 0 : 1);
    assert.throws(() => f.source.reconcileOne(id));
    await assert.rejects(f.source.attemptOne(i.intent_id, 'new-generation-denied'));
    assert.deepEqual(parseAttempt(f.attempt(id), i), a); assert.equal(f.resolutions(), 1);
  });
