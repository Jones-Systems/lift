import { assertSourceSubscriptionStatusHistory } from '../purchases/status-source-migrations.js';
import { assertSubscriptionStatusSchema } from '../purchases/status-migration.js';
import { assertSourceSubscriptionStatusContinuityRecord } from './reauthentication-proof.js';
import { assertSourceActionReauthenticationHistory } from './reauthentication-source-migrations.js';
import { assertActionReauthenticationSchema } from './reauthentication-migration.js';
import { assertSourceActionContinuityRecord, resolveSourceActionDeletionProof, type SourceSubscriptionStatusNativeRecord } from './reauthentication-proof.js';
import { sourceLifecycleLocalAbsenceReadback, type SourceLifecycleLocalAbsenceReader } from './local-absence.js';
import type { LifecycleAdapter } from './types.js';
import { createHash } from 'node:crypto';
import { lstatSync, realpathSync } from 'node:fs';
import type { Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { CurrentSuppressionAuthority, canonicalDisable, advanceHead, genesisHead } from '../runtime-modules/currentness.js';
import { boundSuppressionAuthority, prepareCached } from './guards.js';
import { currentLocalPurgeFrame, type LocalPurgeFrame } from './purge-executor.js';
import { lifecycleEvidenceSchemaObjects } from './evidence-migration.js';
import { assertSourceProviderRevocationHistory } from './providers/source-migrations.js';
import { assertProviderRevocationSchema } from './providers/outbox-migration.js';
import { assertSourceLifecycleEvidenceHistory } from './source-migrations.js';
import { evidenceCanonical, evidenceDigest, evidenceIdSchema, evidenceOperationSchema, encodeDurableEvidence,
  decodeDurableEvidence, type EvidenceOperation, type DurableEvidence } from './evidence-codec.js';
import { appendCompletionFact, calculateCompletion, createCompletionHistory, type CompletionBinding,
  type CompletionCalculation, type CompletionFact, type CompletionHistory, type CompletionTarget } from './completion.js';
import type { DisableRecord, LifecycleResult } from './types.js';

function held(): never { throw new DomainError(503, 'lifecycle_evidence_held'); }
function conflict(): never { throw new DomainError(409, 'lifecycle_evidence_conflict'); }
type SchemaStmts = Readonly<{
  migrations: { all(): unknown[] };
  master: { all(): unknown[] };
  versions: { get(): unknown };
}>;
type SchemaSelectionKey = SourceLifecycleHistorySelection | 'selected-subscription-status-27';
type SchemaDigestCacheEntry = {
  schemaVersion: number;
  dataVersion: number;
  totalChanges: number;
  file: string;
  digest: string;
};
const schemaStmtsByDb = new WeakMap<Sqlite, SchemaStmts>();
const schemaDigestCacheByDb = new WeakMap<Sqlite, Map<SchemaSelectionKey, SchemaDigestCacheEntry>>();
function schemaStmts(db: Sqlite): SchemaStmts {
  let stmts = schemaStmtsByDb.get(db);
  if (!stmts) {
    stmts = Object.freeze({
      migrations: db.prepare<[]>('SELECT version,checksum FROM form_migrations ORDER BY version'),
      master: db.prepare<[]>("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*' ORDER BY type,name"),
      versions: db.prepare<[]>('SELECT (SELECT * FROM pragma_schema_version) AS sv, (SELECT * FROM pragma_data_version) AS dv, total_changes() AS tc'),
    });
    schemaStmtsByDb.set(db, stmts);
  }
  return stmts;
}
function schemaCacheFor(db: Sqlite): Map<SchemaSelectionKey, SchemaDigestCacheEntry> {
  let cache = schemaDigestCacheByDb.get(db);
  if (!cache) {
    cache = new Map();
    schemaDigestCacheByDb.set(db, cache);
  }
  return cache;
}
type SqliteMasterRow = Readonly<{ type: string; name: string; tbl_name: string; sql: string | null }>;
const normalize = (sql: string) => sql.trim().replace(/;$/, '').replace(/\s+/g, ' ');
const lifecycleEvidenceOwnedTableSet: ReadonlySet<string> = new Set([
  'account_deletion_evidence_operations',
  'account_deletion_evidence',
]);
const lifecycleEvidenceExpectedByName: ReadonlyMap<string, Readonly<{ type: string; rawSql: string; sql: string }>> = new Map(
  lifecycleEvidenceSchemaObjects.map(object => [object.name, Object.freeze({
    type: object.type, rawSql: object.sql.trim().replace(/;$/, ''), sql: normalize(object.sql),
  })]),
);
function sqliteMasterDigest(rows: readonly SqliteMasterRow[]): string {
  const parts: string[] = ['['];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    parts.push(
      `${i === 0 ? '{"name":' : ',{"name":'}${JSON.stringify(row.name)},"sql":${JSON.stringify(row.sql)},"tbl_name":${JSON.stringify(row.tbl_name)},"type":${JSON.stringify(row.type)}}`,
    );
  }
  parts.push(']');
  return createHash('sha256').update(parts.join('')).digest('hex');
}
export function assertLifecycleEvidenceSchema(db: Sqlite, installed: boolean, prefetchedRows?: readonly SqliteMasterRow[]): void {
  const rows = prefetchedRows ?? db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*'").all() as SqliteMasterRow[];
  if (!installed) {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      if (lifecycleEvidenceExpectedByName.has(row.name) || lifecycleEvidenceOwnedTableSet.has(row.tbl_name)) held();
    }
    return;
  }
  let matched = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const expected = lifecycleEvidenceExpectedByName.get(row.name);
    if (!expected) {
      if (lifecycleEvidenceOwnedTableSet.has(row.tbl_name)) held();
      continue;
    }
    if (row.type !== expected.type || row.sql === null || (row.sql !== expected.rawSql && normalize(row.sql) !== expected.sql)) held();
    matched++;
  }
  if (matched !== lifecycleEvidenceExpectedByName.size) held();
}
export type SourceLifecycleHistorySelection = 'selected-lifecycle-evidence-24' | 'selected-provider-revocation-25' | 'selected-action-reauthentication-26';
function schemaDigest(db: Sqlite, selected: SourceLifecycleHistorySelection, fileId?: string): string {
  if (selected !== 'selected-lifecycle-evidence-24' && selected !== 'selected-provider-revocation-25' && selected !== 'selected-action-reauthentication-26') held();
  const validate = selected === 'selected-action-reauthentication-26' ? assertSourceActionReauthenticationHistory : selected === 'selected-provider-revocation-25' ? assertSourceProviderRevocationHistory : assertSourceLifecycleEvidenceHistory;
  const stmts = schemaStmts(db);
  const file = fileId ?? fileIdentity(db);
  const { sv, dv, tc } = stmts.versions.get() as { sv: number; dv: number; tc: number };
  const cache = schemaCacheFor(db);
  const cached = cache.get(selected);
  if (cached && cached.schemaVersion === sv && cached.dataVersion === dv && cached.file === file) {
    if (cached.totalChanges !== tc) {
      validate(stmts.migrations.all() as { version: number; checksum: string }[], true);
      cached.totalChanges = tc;
    }
    return cached.digest;
  }
  cache.delete(selected);
  validate(stmts.migrations.all() as { version: number; checksum: string }[], true);
  const allRows = stmts.master.all() as SqliteMasterRow[];
  assertLifecycleEvidenceSchema(db, true, allRows);
  if (selected !== 'selected-lifecycle-evidence-24') assertProviderRevocationSchema(db, true, allRows);
  assertActionReauthenticationSchema(db, selected === 'selected-action-reauthentication-26', allRows);
  const digest = sqliteMasterDigest(allRows);
  cache.set(selected, { schemaVersion: sv, dataVersion: dv, totalChanges: tc, file, digest });
  return digest;
}

export type SourceLifecycleEvidenceGeneration = Readonly<{ databaseGeneration: string; mainStoreId: string; witnessRevision: number }>;
declare const witnessBrand: unique symbol;
export type SourceLifecycleEvidenceWitnessReader = Readonly<{ [witnessBrand]: true }>;
type ReaderBinding = Readonly<{ db: Sqlite; authority: CurrentSuppressionAuthority; file: string;
  generation: SourceLifecycleEvidenceGeneration; read: (db: Sqlite) => SourceLifecycleEvidenceGeneration | null }>;
const readers = new WeakMap<SourceLifecycleEvidenceWitnessReader, ReaderBinding>();
function fileIdentity(db: Sqlite): string {
  const stat = lstatSync(db.name, { bigint: true });
  if (!stat.isFile() || stat.nlink !== 1n || realpathSync(db.name) !== db.name) held();
  return evidenceCanonical([db.name, String(stat.dev), String(stat.ino)]);
}
function generation(input: unknown): SourceLifecycleEvidenceGeneration {
  if (!input || typeof input !== 'object' || Object.keys(input).sort().join(',') !== 'databaseGeneration,mainStoreId,witnessRevision') held();
  const value = input as SourceLifecycleEvidenceGeneration;
  if (!evidenceIdSchema.safeParse(value.databaseGeneration).success || !evidenceIdSchema.safeParse(value.mainStoreId).success ||
    !Number.isSafeInteger(value.witnessRevision) || value.witnessRevision < 0) held();
  return Object.freeze({ databaseGeneration: value.databaseGeneration, mainStoreId: value.mainStoreId, witnessRevision: value.witnessRevision });
}
// This source-only composition seam trusts custody of the injected reader; it supplies no runtime24 admission provider.
export function bindSourceLifecycleEvidenceWitnessReader(db: Sqlite, authority: CurrentSuppressionAuthority,
  read: (db: Sqlite) => SourceLifecycleEvidenceGeneration | null): SourceLifecycleEvidenceWitnessReader {
  try {
    if (!db.open || !(authority instanceof CurrentSuppressionAuthority) || typeof read !== 'function') held();
    authority.checkpoint();
    const captured = generation(read(db)), reader = Object.freeze(Object.create(null)) as SourceLifecycleEvidenceWitnessReader;
    readers.set(reader, Object.freeze({ db, authority, file: fileIdentity(db), generation: captured, read }));
    return reader;
  } catch { return held(); }
}
export type SourceLifecycleCurrentnessSnapshot = Readonly<{ binding: CompletionBinding; suppression: DisableRecord; policyVersion: string; proofDigest: string; stamp: string }>;
declare const currentnessBrand: unique symbol;
export type SourceLifecycleCurrentness = Readonly<{ [currentnessBrand]: true }>;
type CurrentnessState = { db: Sqlite; reader: ReaderBinding; schema: string; selected: SourceLifecycleHistorySelection;
  purpose: 'lifecycle-evidence-v1' | 'provider-revocation-v1'; lastCheckpoint: CompletionBinding['checkpoint'] };
const currentnessPorts = new WeakMap<SourceLifecycleCurrentness, CurrentnessState>();
export function bindSourceLifecycleCurrentness(db: Sqlite, reader: SourceLifecycleEvidenceWitnessReader,
  selected: SourceLifecycleHistorySelection = 'selected-lifecycle-evidence-24',
  purpose: 'lifecycle-evidence-v1' | 'provider-revocation-v1' = 'lifecycle-evidence-v1'): SourceLifecycleCurrentness {
  const bound = readers.get(reader);
  if (!bound || bound.db !== db || !['lifecycle-evidence-v1', 'provider-revocation-v1'].includes(purpose) ||
    (selected !== 'selected-provider-revocation-25' && selected !== 'selected-action-reauthentication-26' && purpose !== 'lifecycle-evidence-v1')) held();
  const schema = schemaDigest(db, selected), checkpoint = bound.authority.checkpoint();
  const port = Object.freeze(Object.create(null)) as SourceLifecycleCurrentness;
  currentnessPorts.set(port, { db, reader: bound, schema, selected, purpose,
    lastCheckpoint: Object.freeze({ authorityId: checkpoint.authorityId, ledgerSchemaDigest: checkpoint.ledgerSchemaDigest,
      revision: checkpoint.revision, committedSequence: checkpoint.committedSequence, committedHeadDigest: checkpoint.committedHeadDigest }) });
  return port;
}
export type SourceLifecycleStoreSnapshot = Readonly<{ generation: SourceLifecycleEvidenceGeneration; schemaDigest: string;
  checkpoint: CompletionBinding['checkpoint']; authority: CurrentSuppressionAuthority }>;
export function readSourceLifecycleStoreCurrentnessWithRecord(port: SourceLifecycleCurrentness,
  prior?: CompletionBinding['checkpoint']): { snapshot: SourceLifecycleStoreSnapshot; record?: SourceSubscriptionStatusNativeRecord } {
  const state = currentnessPorts.get(port);
  if (!state) held();
  try {
    const { db, reader } = state;
    const actualGeneration = generation(reader.read(db));
    const file = fileIdentity(db);
    if (!db.open || boundSuppressionAuthority(db) !== reader.authority || reader.file !== file ||
      actualGeneration.databaseGeneration !== reader.generation.databaseGeneration ||
      actualGeneration.mainStoreId !== reader.generation.mainStoreId ||
      actualGeneration.witnessRevision !== reader.generation.witnessRevision ||
      schemaDigest(db, state.selected, file) !== state.schema) held();
    const record = state.selected === 'selected-action-reauthentication-26'
      ? assertSourceActionContinuityRecord(db, actualGeneration) : undefined;
    const checkpoints = [state.lastCheckpoint, ...(prior ? [prior] : [])];
    let head = genesisHead(state.lastCheckpoint.authorityId), sequence = 0;
    for (const c of checkpoints) if (c.committedSequence === 0 && c.committedHeadDigest !== head) held();
    const checkpoint = reader.authority.reconcileRestoreWithWitness(record => {
      if (record.sequence !== ++sequence) held(); head = advanceHead(head, record);
      for (const c of checkpoints) if (c.committedSequence === sequence && c.committedHeadDigest !== head) held();
    });
    for (const c of checkpoints) if (c.authorityId !== checkpoint.authorityId || c.ledgerSchemaDigest !== checkpoint.ledgerSchemaDigest ||
      !Number.isSafeInteger(c.revision) || c.revision < 0 || !Number.isSafeInteger(c.committedSequence) || c.committedSequence < 0 ||
      checkpoint.revision < c.revision || checkpoint.committedSequence < c.committedSequence) held();
    if (head !== checkpoint.committedHeadDigest || sequence !== checkpoint.committedSequence) held();
    if (checkpoint.pending) held();
    const current = Object.freeze({ authorityId: checkpoint.authorityId, ledgerSchemaDigest: checkpoint.ledgerSchemaDigest,
      revision: checkpoint.revision, committedSequence: checkpoint.committedSequence, committedHeadDigest: checkpoint.committedHeadDigest });
    state.lastCheckpoint = current;
    const snapshot = Object.freeze({ generation: actualGeneration, schemaDigest: state.schema, checkpoint: current, authority: reader.authority });
    return record ? { snapshot, record } : { snapshot };
  } catch { return held(); }
}
export function readSourceLifecycleStoreCurrentness(port: SourceLifecycleCurrentness,
  prior?: CompletionBinding['checkpoint']): SourceLifecycleStoreSnapshot {
  return readSourceLifecycleStoreCurrentnessWithRecord(port, prior).snapshot;
}
export function readSourceLifecycleCurrentness(port: SourceLifecycleCurrentness, requestId: string,
  prior?: CompletionBinding['checkpoint']): SourceLifecycleCurrentnessSnapshot {
  const state = currentnessPorts.get(port);
  if (!state) held();
  try {
    const { db, reader } = state;
    const current = readSourceLifecycleStoreCurrentness(port, prior);
    const row = prepareCached(db, `SELECT r.account_id,r.policy_version,r.intent_hash,r.verified_at_ms,r.verification_method,l.state,l.epoch,l.suppression_seq,f.auth_user_id
      FROM account_deletion_requests r JOIN form_accounts f ON f.id=r.account_id
      JOIN account_lifecycle l ON l.account_id=r.account_id WHERE r.id=?`).get(requestId) as
      { account_id: string; auth_user_id: string; state: string; epoch: number; suppression_seq: number; policy_version: string;
        intent_hash: string; verified_at_ms: number | null; verification_method: string | null } | undefined;
    if (!row || row.verified_at_ms === null || !Number.isSafeInteger(row.verified_at_ms) || (row.verification_method !== 'password' && state.selected !== 'selected-action-reauthentication-26')) held();
    const { checkpoint, record: suppression } = reader.authority.lookupWithCheckpoint(row.account_id);
    if (!suppression || checkpoint.pending || row.state !== 'disabled' || suppression.requestId !== requestId ||
      suppression.authUserId !== row.auth_user_id || suppression.epoch !== row.epoch || suppression.sequence !== row.suppression_seq ||
      checkpoint.committedSequence < suppression.sequence) held();
    const binding: CompletionBinding = Object.freeze({ requestId, accountId: row.account_id, authUserId: row.auth_user_id,
      epoch: row.epoch, sequence: suppression.sequence, databaseGeneration: evidenceDigest(reader.generation),
      schemaDigest: state.schema, cohort: state.purpose, checkpoint: Object.freeze({ authorityId: checkpoint.authorityId,
        ledgerSchemaDigest: checkpoint.ledgerSchemaDigest, revision: checkpoint.revision,
        committedSequence: checkpoint.committedSequence, committedHeadDigest: checkpoint.committedHeadDigest }) });
    state.lastCheckpoint = binding.checkpoint;
    const proofDigest = row.verification_method === 'password' ? evidenceDigest([row.intent_hash, row.verified_at_ms, row.verification_method])
      : resolveSourceActionDeletionProof(db, requestId, evidenceDigest(current.generation), current.schemaDigest);
    return Object.freeze({ binding, suppression: Object.freeze({ ...suppression }), policyVersion: row.policy_version, proofDigest,
      stamp: evidenceDigest([binding, canonicalDisable(suppression), reader.generation, row.policy_version, proofDigest]) });
  } catch { return held(); }
}

type PurgeEvidenceAttempt = Readonly<{ frame: LocalPurgeFrame; operation: EvidenceOperation; snapshot: SourceLifecycleCurrentnessSnapshot; categories: readonly string[] }>;
const attempts = new WeakSet<PurgeEvidenceAttempt>();
const completedAttempts = new WeakMap<PurgeEvidenceAttempt, readonly string[]>();
export type LocalEvidenceProjection = Readonly<{ calculation: CompletionCalculation; localPurged: boolean;
  completedCategories: readonly string[]; firstObservedAtMs: number | null;
  residuals: Readonly<{ retentionPolicy: 'unavailable'; providers: 'unavailable'; backups: 'unavailable';
    identityAnchors: 'retained'; purchaseProofs: 'retained'; billingCancellation: 'not_performed' }> }>;

export class LifecycleEvidenceStore {
  private readonly reader: ReaderBinding;
  private readonly currentness: SourceLifecycleCurrentness;
  private readonly absence: ReturnType<typeof sourceLifecycleLocalAbsenceReadback>;
  constructor(private readonly db: Sqlite, reader: SourceLifecycleEvidenceWitnessReader,
    adapters: readonly LifecycleAdapter[] = [], localAbsence: readonly SourceLifecycleLocalAbsenceReader[] = [],
    private readonly selected: SourceLifecycleHistorySelection = 'selected-lifecycle-evidence-24') {
    this.absence = sourceLifecycleLocalAbsenceReadback(db, adapters, localAbsence);
    const bound = readers.get(reader);
    if (!bound || bound.db !== db) held();
    this.reader = bound; this.currentness = bindSourceLifecycleCurrentness(db, reader, selected, 'lifecycle-evidence-v1');
  }
  hasLocalAbsence(category: string): boolean { return this.absence.qualified(category); }
  localAbsent(accountId: string, category: string): boolean { return this.absence.absent(accountId, category); }
  assertDatabase(db: Sqlite): void { if (db !== this.db) held(); }
  assertAuthority(authority: CurrentSuppressionAuthority): void { if (authority !== this.reader.authority) held(); }
  private snapshot(requestId: string): SourceLifecycleCurrentnessSnapshot {
    return readSourceLifecycleCurrentness(this.currentness, requestId);
  }
  private assertFrame(frame: LocalPurgeFrame): void {
    const current = currentLocalPurgeFrame(this.db);
    if (!current || current !== frame || frame.db !== this.db || frame.ledger !== this.reader.authority) held();
  }
  private operation(frame: LocalPurgeFrame, categories: readonly string[], now: number): EvidenceOperation {
    const request = prepareCached(this.db, 'SELECT policy_version,verified_at_ms,verification_method,intent_hash FROM account_deletion_requests WHERE id=? AND account_id=?')
      .get(frame.requestId, frame.accountId) as { policy_version: string; verified_at_ms: number | null; verification_method: string | null; intent_hash: string } | undefined;
    if (!request || !Number.isSafeInteger(request.verified_at_ms) || request.verified_at_ms === null || (request.verification_method !== 'password' && this.selected !== 'selected-action-reauthentication-26')) held();
    return evidenceOperationSchema.parse({ requestId: frame.requestId, operationId: frame.operationId, accountId: frame.accountId,
      authUserId: frame.authUserId, epoch: frame.epoch, sequence: frame.sequence, purpose: 'local_purge',
      scopeDigest: evidenceDigest(['local-purge-v1', [...categories].sort()]),
      proofDigest: request.verification_method === 'password' ? evidenceDigest([request.intent_hash, request.verified_at_ms, request.verification_method])
        : this.snapshot(frame.requestId).proofDigest,
      policyVersion: request.policy_version, createdAtMs: now });
  }
  private readOperation(requestId: string, operationId: string): EvidenceOperation | null {
    const row = prepareCached(this.db, `SELECT request_id requestId,operation_id operationId,account_id accountId,auth_user_id authUserId,
      lifecycle_epoch epoch,suppression_sequence sequence,purpose,scope_digest scopeDigest,proof_digest proofDigest,
      policy_version policyVersion,created_at_ms createdAtMs FROM account_deletion_evidence_operations WHERE request_id=? AND operation_id=?`)
      .get(requestId, operationId);
    try { return row ? evidenceOperationSchema.parse(row) : null; } catch { return held(); }
  }
  begin(frame: LocalPurgeFrame, categories: readonly string[], now: number): PurgeEvidenceAttempt {
    this.assertFrame(frame);
    if (categories.length > 64 || new Set(categories).size !== categories.length || categories.some(value => !evidenceIdSchema.safeParse(value).success)) held();
    const snapshot = this.snapshot(frame.requestId), candidate = this.operation(frame, categories, now);
    const prior = this.readOperation(frame.requestId, frame.operationId);
    if (prior && evidenceCanonical(prior) !== evidenceCanonical({ ...candidate, createdAtMs: prior.createdAtMs })) conflict();
    if (prior && now < prior.createdAtMs) held();
    const attempt = Object.freeze({ frame, operation: prior ?? candidate, snapshot, categories: Object.freeze([...categories].sort()) });
    attempts.add(attempt); return attempt;
  }
  finish(attempt: PurgeEvidenceAttempt, results: readonly Readonly<{ category: string; status: LifecycleResult['status'] }>[], now: number,
    readback: (category: string) => boolean): LocalEvidenceProjection {
    if (!attempts.delete(attempt)) held();
    this.assertFrame(attempt.frame);
    if (this.snapshot(attempt.frame.requestId).stamp !== attempt.snapshot.stamp ||
      evidenceCanonical(results.map(result => result.category).sort()) !== evidenceCanonical(attempt.categories)) held();
    const successful = results.filter(result => result.status === 'complete').map(result => result.category);
    for (const category of successful) if (readback(category) !== true) held();
    const op = attempt.operation, b = attempt.snapshot.binding;
    if (!Number.isSafeInteger(now) || now < op.createdAtMs) held();
    if (!this.readOperation(op.requestId, op.operationId)) prepareCached(this.db, `INSERT INTO account_deletion_evidence_operations
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(op.requestId, op.operationId, op.accountId, op.authUserId, op.epoch, op.sequence,
      op.purpose, op.scopeDigest, op.proofDigest, op.policyVersion, op.createdAtMs);
    for (const result of results) {
      const target: CompletionTarget = { kind: 'category', category: result.category };
      const evidenceId = evidenceDigest(['local-fact-v1', op.operationId, b, target, result.status]);
      const prior = this.readFact(op.requestId, op.operationId, evidenceId);
      if (prior && now < prior.observedAtMs) held();
      const observedAtMs = prior?.observedAtMs ?? now;
      const status = result.status === 'complete' ? 'qualifying' as const : result.status;
      const resolves = prior?.fact.resolves ?? (status === 'qualifying' ? this.uncertainFacts(op.requestId, b, target) : []);
      const fact: CompletionFact = { operationId: evidenceId, binding: b, target, resolves, ...(status === 'qualifying'
        ? { status, witness: prior?.fact.status === 'qualifying' ? prior.fact.witness : this.positiveWitness(op, b, target, observedAtMs) }
        : { status, witness: null }) };
      const attemptId = evidenceDigest(['attempt-v1', op.operationId, b, result.status]);
      const encoded = encodeDurableEvidence({ version: 1, evidenceId, attemptId,
        observedAtMs, policyVersion: op.policyVersion, fact });
      if (prior) { if (encodeDurableEvidence(prior) !== encoded) conflict(); continue; }
      prepareCached(this.db, `INSERT INTO account_deletion_evidence VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        op.requestId, op.operationId, evidenceId, attemptId, result.category, evidenceDigest(target),
        status === 'qualifying' ? 'local_purge_readback' : 'observation', status, observedAtMs, b.databaseGeneration, b.cohort, b.schemaDigest,
        b.checkpoint.authorityId, b.checkpoint.ledgerSchemaDigest, b.sequence, b.checkpoint.committedSequence,
        b.checkpoint.committedHeadDigest, b.checkpoint.revision, op.policyVersion, encoded, evidenceDigest(encoded));
    }
    const { projection, afterStamp } = this.projectInternal(op.requestId, attempt.categories, readback);
    if (afterStamp !== attempt.snapshot.stamp) held();
    completedAttempts.set(attempt, successful);
    return projection;
  }
  finalCheck(attempt: PurgeEvidenceAttempt, readback: (category: string) => boolean): void {
    const successful = completedAttempts.get(attempt);
    if (!successful || !completedAttempts.delete(attempt)) held();
    this.assertFrame(attempt.frame);
    for (const category of successful) if (readback(category) !== true) held();
    const foreignKeys = this.db.pragma('foreign_key_check');
    if (!Array.isArray(foreignKeys) || foreignKeys.length !== 0) held();
    if (this.snapshot(attempt.frame.requestId).stamp !== attempt.snapshot.stamp) held();
  }
  private readOperationCached(requestId: string, operationId: string, cache: Map<string, EvidenceOperation>): EvidenceOperation | null {
    const cached = cache.get(operationId);
    if (cached !== undefined) return cached;
    const op = this.readOperation(requestId, operationId);
    if (op) cache.set(operationId, op);
    return op;
  }
  private positiveWitness(op: EvidenceOperation, binding: CompletionBinding, target: CompletionTarget, observedAtMs: number) {
    const digest = evidenceDigest([op.scopeDigest, target, binding]);
    const rows = prepareCached(this.db, `SELECT * FROM account_deletion_evidence
      WHERE request_id=? AND target_digest=? AND result='qualifying' ORDER BY rowid LIMIT 2049`)
      .all(op.requestId, evidenceDigest(target)) as Record<string, unknown>[];
    if (rows.length > 2048) held();
    const bindingCanonical = evidenceCanonical(binding), targetCanonical = evidenceCanonical(target);
    const opCache = new Map<string, EvidenceOperation>();
    for (const row of rows) {
      const operationId = String(row.operation_id);
      const prior = this.verifyFactRow(op.requestId, operationId, row, opCache);
      const operation = this.readOperationCached(op.requestId, operationId, opCache);
      if (!operation) held();
      if (operation.scopeDigest === op.scopeDigest && operation.proofDigest === op.proofDigest && operation.policyVersion === op.policyVersion &&
        evidenceCanonical(prior.fact.binding) === bindingCanonical && evidenceCanonical(prior.fact.target) === targetCanonical &&
        prior.fact.status === 'qualifying' && prior.fact.witness.kind === 'local_purge_readback' && prior.fact.witness.evidenceDigest === digest) {
        if (prior.observedAtMs > observedAtMs) held();
        return prior.fact.witness;
      }
    }
    return { kind: 'local_purge_readback' as const, evidenceDigest: digest, observedAtMs };
  }
  private uncertainFacts(requestId: string, binding: CompletionBinding, target: CompletionTarget): readonly string[] {
    const rows = prepareCached(this.db, `SELECT * FROM account_deletion_evidence WHERE request_id=? AND target_digest=?
      AND result IN('pending','unknown','unavailable') ORDER BY rowid LIMIT 2049`).all(requestId, evidenceDigest(target)) as
      Record<string, unknown>[];
    if (rows.length > 2048) held();
    const bindingCanonical = evidenceCanonical(binding);
    const opCache = new Map<string, EvidenceOperation>();
    const result: string[] = [];
    for (const row of rows) {
      const value = this.verifyFactRow(requestId, String(row.operation_id), row, opCache);
      if (evidenceCanonical(value.fact.binding) === bindingCanonical) result.push(value.fact.operationId);
    }
    if (result.length > 32) held();
    return result.sort();
  }
  private verifyFactRow(requestId: string, operationId: string, row: Record<string, unknown>, opCache?: Map<string, EvidenceOperation>): DurableEvidence {
    try {
      const value = decodeDurableEvidence(row.payload), b = value.fact.binding, c = b.checkpoint;
      const target = value.fact.target, category = target.kind === 'category' ? target.category : target.kind;
      const factKind = value.fact.status === 'qualifying' ? value.fact.witness.kind : 'observation';
      const op = opCache ? this.readOperationCached(requestId, operationId, opCache) : this.readOperation(requestId, operationId);
      if (!op ||
        row.request_id !== requestId || row.operation_id !== operationId || row.evidence_id !== value.evidenceId ||
        row.attempt_id !== value.attemptId || row.category !== category || row.target_digest !== evidenceDigest(target) ||
        row.fact_kind !== factKind || row.result !== value.fact.status || row.observed_at_ms !== value.observedAtMs ||
        row.database_generation !== b.databaseGeneration || row.schema_cohort !== b.cohort || row.schema_digest !== b.schemaDigest ||
        row.authority_id !== c.authorityId || row.authority_schema_digest !== c.ledgerSchemaDigest ||
        row.suppression_sequence !== b.sequence || row.suppression_floor !== c.committedSequence ||
        row.suppression_head !== c.committedHeadDigest || row.witness_revision !== c.revision ||
        row.policy_version !== value.policyVersion || row.payload_digest !== evidenceDigest(row.payload) ||
        b.requestId !== op.requestId || b.accountId !== op.accountId || b.authUserId !== op.authUserId ||
        b.epoch !== op.epoch || b.sequence !== op.sequence || value.policyVersion !== op.policyVersion ||
        value.observedAtMs < op.createdAtMs) held();
      return value;
    } catch { return held(); }
  }
  private readFact(requestId: string, operationId: string, evidenceId: string): DurableEvidence | null {
    const row = prepareCached(this.db, 'SELECT * FROM account_deletion_evidence WHERE request_id=? AND operation_id=? AND evidence_id=?')
      .get(requestId, operationId, evidenceId) as Record<string, unknown> | undefined;
    if (!row) return null;
    return this.verifyFactRow(requestId, operationId, row);
  }
  private projectInternal(requestId: string, categories: readonly string[], readback: (category: string) => boolean): { projection: LocalEvidenceProjection; afterStamp: string } {
    const before = this.snapshot(requestId);
    const rows = prepareCached(this.db, 'SELECT * FROM account_deletion_evidence WHERE request_id=? ORDER BY rowid LIMIT 2049')
      .all(requestId) as Record<string, unknown>[];
    if (rows.length > 2048) held();
    let history: CompletionHistory = createCompletionHistory(before.binding);
    const opCache = new Map<string, EvidenceOperation>();
    for (const row of rows) {
      const operationId = String(row.operation_id);
      const value = this.verifyFactRow(requestId, operationId, row, opCache);
      const operation = this.readOperationCached(requestId, operationId, opCache);
      if (!operation || operation.policyVersion !== before.policyVersion || operation.proofDigest !== before.proofDigest) held();
      history = appendCompletionFact(history, value.fact as CompletionFact).history;
    }
    const calculation = calculateCompletion(history, { binding: before.binding, request: 'present',
      authority: { status: 'qualified_current', suppression: before.suppression },
      requirements: [...categories, 'auth_identity', 'purchase_proofs', 'providers', 'backups', 'retention_policy'].map(category => ({ kind: 'category', category })) });
    const completedCategories = calculation.hold === null
      ? calculation.targets.filter(target => target.status === 'qualifying' && target.target.kind === 'category' &&
        categories.includes(target.target.category) && readback(target.target.category) === true)
        .map(target => (target.target as { kind: 'category'; category: string }).category) : [];
    const afterStamp = this.snapshot(requestId).stamp;
    if (afterStamp !== before.stamp) held();
    const bindingCanonical = evidenceCanonical(before.binding);
    const times = history.facts.filter(fact => fact.status === 'qualifying' &&
      evidenceCanonical(fact.binding) === bindingCanonical).map(fact => fact.status === 'qualifying' ? fact.witness.observedAtMs : 0);
    const projection = Object.freeze({ calculation, completedCategories: Object.freeze(completedCategories),
      localPurged: categories.length > 0 && completedCategories.length === categories.length,
      firstObservedAtMs: times.length ? Math.min(...times) : null,
      residuals: Object.freeze({ retentionPolicy: 'unavailable', providers: 'unavailable', backups: 'unavailable',
        identityAnchors: 'retained', purchaseProofs: 'retained', billingCancellation: 'not_performed' }) });
    return { projection, afterStamp };
  }
  project(requestId: string, categories: readonly string[], readback: (category: string) => boolean): LocalEvidenceProjection {
    return this.projectInternal(requestId, categories, readback).projection;
  }
}

// Separate selected27 store seals do not widen lifecycle/action producer purposes.
declare const statusStoreBrand: unique symbol;
export type SourceSubscriptionStatusStoreCurrentness = Readonly<{ [statusStoreBrand]: true }>;
type StatusStoreState = { db: Sqlite; reader: ReaderBinding; schema: string; lastCheckpoint: CompletionBinding['checkpoint'] };
const statusStorePorts = new WeakMap<SourceSubscriptionStatusStoreCurrentness, StatusStoreState>();
function statusSchemaDigest(db: Sqlite, fileId?: string): string {
  const stmts = schemaStmts(db);
  const file = fileId ?? fileIdentity(db);
  const { sv, dv, tc } = stmts.versions.get() as { sv: number; dv: number; tc: number };
  const cache = schemaCacheFor(db);
  const cached = cache.get('selected-subscription-status-27');
  if (cached && cached.schemaVersion === sv && cached.dataVersion === dv && cached.file === file) {
    if (cached.totalChanges !== tc) {
      assertSourceSubscriptionStatusHistory(stmts.migrations.all() as {version:number;checksum:string}[], true);
      cached.totalChanges = tc;
    }
    return cached.digest;
  }
  cache.delete('selected-subscription-status-27');
  assertSourceSubscriptionStatusHistory(stmts.migrations.all() as {version:number;checksum:string}[], true);
  const allRows = stmts.master.all() as SqliteMasterRow[];
  assertLifecycleEvidenceSchema(db, true, allRows); assertProviderRevocationSchema(db, true, allRows);
  assertActionReauthenticationSchema(db, true, allRows); assertSubscriptionStatusSchema(db, true, allRows);
  const digest = sqliteMasterDigest(allRows);
  cache.set('selected-subscription-status-27', { schemaVersion: sv, dataVersion: dv, totalChanges: tc, file, digest });
  return digest;
}
export function bindSourceSubscriptionStatusStoreCurrentness(db: Sqlite, witness: SourceLifecycleEvidenceWitnessReader): SourceSubscriptionStatusStoreCurrentness {
  const reader = readers.get(witness);
  if (!reader || reader.db !== db || !db.open || boundSuppressionAuthority(db) !== reader.authority) held();
  const schema = statusSchemaDigest(db), checkpoint = reader.authority.checkpoint();
  const port = Object.freeze(Object.create(null)) as SourceSubscriptionStatusStoreCurrentness;
  statusStorePorts.set(port, {db, reader, schema, lastCheckpoint: Object.freeze({authorityId:checkpoint.authorityId,
    ledgerSchemaDigest:checkpoint.ledgerSchemaDigest, revision:checkpoint.revision, committedSequence:checkpoint.committedSequence,
    committedHeadDigest:checkpoint.committedHeadDigest})});
  readSourceSubscriptionStatusStoreCurrentness(port);
  return port;
}
export function readSourceSubscriptionStatusStoreCurrentnessWithRecord(port: SourceSubscriptionStatusStoreCurrentness,
  prior?: CompletionBinding['checkpoint']): { snapshot: SourceLifecycleStoreSnapshot; record: SourceSubscriptionStatusNativeRecord } {
  const state = statusStorePorts.get(port); if (!state) held();
  try {
    const {db, reader} = state, actual = generation(reader.read(db)), file = fileIdentity(db);
    if (!db.open || boundSuppressionAuthority(db) !== reader.authority || file !== reader.file ||
      actual.databaseGeneration !== reader.generation.databaseGeneration ||
      actual.mainStoreId !== reader.generation.mainStoreId ||
      actual.witnessRevision !== reader.generation.witnessRevision ||
      statusSchemaDigest(db, file) !== state.schema) held();
    const record = assertSourceSubscriptionStatusContinuityRecord(db, actual, file);
    const checkpoints = [state.lastCheckpoint, ...(prior ? [prior] : [])];
    let head = genesisHead(state.lastCheckpoint.authorityId), sequence = 0;
    for (const c of checkpoints) if (c.committedSequence === 0 && c.committedHeadDigest !== head) held();
    const checkpoint = reader.authority.reconcileRestoreWithWitness(record => {
      if (record.sequence !== ++sequence) held(); head = advanceHead(head, record);
      for (const c of checkpoints) if (c.committedSequence === sequence && c.committedHeadDigest !== head) held();
    });
    for (const c of checkpoints) if (c.authorityId !== checkpoint.authorityId || c.ledgerSchemaDigest !== checkpoint.ledgerSchemaDigest ||
      !Number.isSafeInteger(c.revision) || c.revision < 0 || !Number.isSafeInteger(c.committedSequence) || c.committedSequence < 0 ||
      checkpoint.revision < c.revision || checkpoint.committedSequence < c.committedSequence) held();
    if (checkpoint.pending || sequence !== checkpoint.committedSequence || head !== checkpoint.committedHeadDigest) held();
    const current = Object.freeze({authorityId:checkpoint.authorityId, ledgerSchemaDigest:checkpoint.ledgerSchemaDigest,
      revision:checkpoint.revision, committedSequence:checkpoint.committedSequence, committedHeadDigest:checkpoint.committedHeadDigest});
    state.lastCheckpoint = current;
    return {
      snapshot: Object.freeze({generation:actual, schemaDigest:state.schema, checkpoint:current, authority:reader.authority}),
      record,
    };
  } catch { return held(); }
}
export function readSourceSubscriptionStatusStoreCurrentness(port: SourceSubscriptionStatusStoreCurrentness,
  prior?: CompletionBinding['checkpoint']): SourceLifecycleStoreSnapshot {
  return readSourceSubscriptionStatusStoreCurrentnessWithRecord(port, prior).snapshot;
}
