import Database from 'better-sqlite3';
import { DomainError } from '../errors.js';
import { assertClosureConnection, assertInitialClosure, bindInitialClosure, closureHeld } from './closure-guard.js';
import { evidenceDigest } from './evidence-codec.js';
import { bindSourceLifecycleCurrentness, readSourceLifecycleCurrentness } from './evidence-store.js';
import { bindSourceClosureReaders } from './local-absence.js';
import { issueLocalPurgeAuthority } from './purge-executor.js';
import { actionTime, readSourceActionContinuity } from './reauthentication-proof.js';
import { createSourceActionReauthentication } from './reauthentication-source.js';
import { selectSourceActionReauthenticationMigrations } from './reauthentication-source-migrations.js';
import { deletionCategories, deletionStatusRequest, lifecyclePolicy } from './service.js';
import type { DisableRecord } from './types.js';

export type SourceAccountClosureConfiguration = Readonly<{ mode: 'source-only'; cohort: 'local-account-closure-v1' }>;
export type SourceAccountClosureInput = Omit<Parameters<typeof createSourceActionReauthentication>[0], 'configuration' | 'localAbsence'> &
  Readonly<{ configuration: SourceAccountClosureConfiguration }>;
export type ClosureRestartEntry = Readonly<{ requestId: string; sequence: number;
  state: 'ready_for_local_purge' | 'pending_external' | 'held' }>;

// Migration receipts alone cannot rule out an extra trigger or cascading FK
// installed before this process opened the database. Compare to the source
// schema on this SQLite version without running any DDL on the caller's store.
let expectedSchemas: readonly string[] | undefined;
function sourceSchemas(): readonly string[] {
  if (expectedSchemas) return expectedSchemas;
  const reference = new Database(':memory:');
  try {
    reference.pragma('foreign_keys = ON');
    reference.exec('CREATE TABLE IF NOT EXISTS form_migrations (version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)');
    for (const migration of selectSourceActionReauthenticationMigrations()) reference.exec(migration.sql);
    const rows = reference.prepare(
      "SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name").all() as { name: string; sql: string }[];
    // The source fixture installer uses the compact spelling of this one table.
    const compact = rows.map(row => row.name === 'form_migrations' ? { ...row,
      sql: 'CREATE TABLE form_migrations(version INTEGER PRIMARY KEY,checksum TEXT NOT NULL,applied_at TEXT NOT NULL)' } : row);
    expectedSchemas = Object.freeze([evidenceDigest(rows), evidenceDigest(compact)]);
    return expectedSchemas;
  } finally { reference.close(); }
}

// Source-only host composition. Keep restart inspection and execution internal,
// separate from both receipt-authenticated status and outbox dispatch.
export function createSourceAccountClosure(input: SourceAccountClosureInput) {
  const { configuration, db, authority, continuity, witness, clock = Date.now } = input;
  if (configuration?.mode !== 'source-only' || configuration.cohort !== 'local-account-closure-v1' ||
    Object.keys(configuration).sort().join(',') !== 'cohort,mode' || 'localAbsence' in input)
    throw new DomainError(503, 'account_closure_configuration_invalid');
  function checkHost(): void {
    if (db.inTransaction) closureHeld();
    assertClosureConnection(db);
    const current = readSourceActionContinuity(db, continuity, actionTime(clock));
    if (current.authority !== authority || !sourceSchemas().includes(current.schemaDigest)) closureHeld();
  }
  checkHost();
  const adapters = Object.freeze(input.adapters.map(adapter => Object.freeze({ ...adapter })));
  const localAbsence = bindSourceClosureReaders(db, adapters);
  const source = createSourceActionReauthentication({ ...input, configuration: { mode: 'source-only', cohort: 'action-reauthentication-v1' },
    adapters, localAbsence });
  const currentness = bindSourceLifecycleCurrentness(db, witness, 'selected-action-reauthentication-26');
  const { lifecycle } = source;
  bindInitialClosure(lifecycle);

  function inspect(record: DisableRecord): ClosureRestartEntry {
    const { requestId, sequence } = record;
    try {
      const snapshot = readSourceLifecycleCurrentness(currentness, requestId);
      if (snapshot.binding.sequence !== sequence || snapshot.binding.accountId !== record.accountId ||
        !deletionStatusRequest.safeParse({ requestId }).success) closureHeld();
      const pending = db.prepare("SELECT 1 FROM account_deletion_requests WHERE id=? AND phase='pending_external'").get(requestId);
      if (pending) {
        const projection = source.localCompletion(requestId);
        if (!projection || projection.calculation.hold !== null ||
          !['form_training_history', 'phone_challenges'].every(category => projection.completedCategories.includes(category))) closureHeld();
        return Object.freeze({ requestId, sequence, state: 'pending_external' });
      }
      assertInitialClosure(db, snapshot, lifecycle.adapters, deletionCategories, lifecyclePolicy);
      return Object.freeze({ requestId, sequence, state: 'ready_for_local_purge' });
    } catch {
      // An individual missing request or unproved confirmation must not hide
      // later ledger entries. Global authority loss is rechecked after the page.
      return Object.freeze({ requestId, sequence, state: 'held' });
    }
  }
  function restartPage(afterSequence = 0) {
    if (!Number.isSafeInteger(afterSequence) || afterSequence < 0) throw new DomainError(400, 'account_closure_cursor_invalid');
    checkHost();
    const records: DisableRecord[] = [];
    const total = authority.reconcileRestore(record => {
      if (record.sequence > afterSequence && records.length < 16) records.push(record);
    });
    if (afterSequence > total) closureHeld();
    const entries = db.transaction(() => records.map(inspect)).immediate();
    checkHost();
    const last = entries.at(-1)?.sequence ?? afterSequence;
    return Object.freeze({ entries: Object.freeze(entries), nextSequence: last < total ? last : null });
  }

  function resumeLocal(requestId: string) {
    if (!deletionStatusRequest.safeParse({ requestId }).success) throw new DomainError(400, 'account_closure_request_invalid');
    checkHost();
    const capability = issueLocalPurgeAuthority(lifecycle, { requestId, operationId: `local-closure:${requestId}` });
    return lifecycle.purgeLocal(capability);
  }
  return Object.freeze({ ...source, restartPage, resumeLocal });
}
