import { assertSourceActionAuthority, recheckSourceActionProofUse, consumeSourceActionProof, type SourceActionAuthority } from './reauthentication-proof.js';
import { bindLocalPurgeExecutor, withLocalPurgeAuthority, type LocalPurgeAuthority } from './purge-executor.js';
import { assertInitialClosure, closureHeld, requiresInitialClosure } from './closure-guard.js';
import { createCanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { DomainError } from '../errors.js';
import { canonical, hash, type Sqlite } from '../storage.js';
import { assertActive, bindSuppressionAuthority, hasLifecycleSchema, prepareCached, suppressionAuthority, withActiveWrite } from './guards.js';
import type { AccountContext, DisableRecord, LifecycleAdapter, SuppressionLedger } from './types.js';
import { usageOwnedTables } from '../usage-limits/migration.js';
import { bugIntakeOwnedTables } from '../bug-intake/migration.js';
import { progressComparisonOwnedTables } from '../progress-comparison/migration.js';
import { bodyScanOwnedTables } from '../body/scans.js';
import { movementAssessmentOwnedTables } from '../movement-assessments/assessments.js';
import { manualRetentionOwnedTables } from '../body/manual-retention-migration.js';
import { feedbackOwnedTables } from '../training-feedback/migration.js';
import type { challengeRequest, deletionProofs } from './deletion-proof.js';
import type { AppleDeletionQueue } from './providers/deletion-apple.js';
import type { ProviderConfirmationHook } from './providers/types.js';
import type { LifecycleEvidenceStore, LocalEvidenceProjection } from './evidence-store.js';

export const lifecyclePolicy = 'form-account-lifecycle-v1';
export const secretSchema = z.string().regex(/^[A-Za-z0-9_-]{43,128}$/);
export const actionGrantRequest = z.object({ purpose: z.enum(['account_delete', 'account_export']), password: z.string().min(1).max(128) }).strict();
export const deletionRequest = z.object({ requestId: z.uuid(), policyVersion: z.literal(lifecyclePolicy),
  confirmation: z.literal('delete_whole_account'), statusSecret: secretSchema }).strict();
export const deletionConfirmation = z.object({ grant: secretSchema, policyVersion: z.literal(lifecyclePolicy), confirmation: z.literal('delete_whole_account') }).strict();
export const deletionStatusRequest = z.object({ requestId: z.uuid() }).strict();
export const exportRequest = z.object({ grant: secretSchema, next: z.object({ category: z.string().min(1).max(80), after: z.number().int().nonnegative(),
  version: z.string().regex(/^[0-9a-f]{64}$/) }).strict().optional() }).strict();
type RequestRow = { verification_method: string | null; id: string; account_id: string; command_key: string; intent_hash: string; phase: string;
 requested_at_ms: number; disabled_at_ms: number | null; local_purged_at_ms: number | null; status_token_hash: string; status_token_expires_at_ms: number };
export const deletionCategories = Object.freeze(['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community']);
export const localCoreTables = ['command_receipts', 'transcription_attempts', 'set_revisions', 'performed_sets', 'session_occurrences',
  'workout_sessions', 'plan_item_ids', 'plan_revisions', 'plans', 'document_revisions', 'documents', 'entitlement_grants'];

/** What only a server that finishes whole-account deletions turns on: a last check inside the closing transaction,
 *  replacing a request nobody confirmed, and rebuilding work that a restored backup has forgotten. */
type RestoreTrouble = Readonly<{ requestId: string; code: 'account_deletion_id_conflict' | 'account_deletion_restore_incomplete' }>;
export type AccountDeletionPolicy = Readonly<{ assertDeletable(context: AccountContext): void;
  proofs: ReturnType<typeof deletionProofs>; apple: AppleDeletionQueue }>;

export class AccountLifecycle {
  constructor(private readonly db: Sqlite, readonly adapters: readonly LifecycleAdapter[], ledger: SuppressionLedger,
    private readonly clock: () => number = Date.now, private readonly evidenceStore?: LifecycleEvidenceStore, private readonly providerConfirmation?: ProviderConfirmationHook,
    private readonly deletion?: AccountDeletionPolicy) {
    evidenceStore?.assertDatabase(db);
    if (!hasLifecycleSchema(db)) throw new DomainError(503, 'lifecycle_migration_required');
    if (new Set(adapters.map(x => x.category)).size !== adapters.length) throw new Error('Duplicate lifecycle category');
    bindSuppressionAuthority(db, ledger);
    for (const category of ['activity', 'community']) {
      const stored = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE ? LIMIT 1").get(`${category}_%`);
      if (stored && !adapters.some(adapter => adapter.category === category)) throw new DomainError(503, 'lifecycle_adapter_required');
    }
    for (const [category, tables] of [['usage_limits', usageOwnedTables], ['bugIntake', bugIntakeOwnedTables],
      ['bodyScans', bodyScanOwnedTables], ['movementAssessments', movementAssessmentOwnedTables],
      ['progressComparison', progressComparisonOwnedTables], ['trainingFeedback', feedbackOwnedTables],
      ['body', ['body_manual_measurements', 'body_manual_receipts', ...manualRetentionOwnedTables]]] as const) {
      const stored = tables.some(table => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
      if (stored && !adapters.some(adapter => adapter.category === category)) throw new DomainError(503, 'lifecycle_adapter_required');
    }
    this.reconcileRestore();
    bindLocalPurgeExecutor(this, db);
  }
  assertActive(context: AccountContext): void { assertActive(this.db, context); }
  private grant(context: AccountContext, token: string, purpose: 'account_delete' | 'account_export', used = false): void {
    const row = prepareCached(this.db, 'SELECT epoch,purpose,method,expires_at_ms,consumed_at_ms FROM account_action_grants WHERE token_hash=? AND account_id=? AND session_id=?')
      .get(hash(token), context.accountId, context.sessionId) as { epoch: number; purpose: string; method: string; expires_at_ms: number; consumed_at_ms: number | null } | undefined;
    if (!row || row.method !== 'password' || row.epoch !== context.epoch || row.purpose !== purpose || row.expires_at_ms <= this.clock() || (row.consumed_at_ms !== null) !== used)
      throw new DomainError(403, 'action_grant_invalid');
  }
  private limitActions(context: AccountContext) {
    const key = `form-action:${context.sessionId}`, now = this.clock();
    const row = prepareCached(this.db, 'SELECT count,lastRequest FROM rateLimit WHERE key=?').get(key) as { count: number; lastRequest: number } | undefined;
    if (row && now - row.lastRequest < 60_000 && row.count >= 5) throw new DomainError(429, 'action_reauthentication_rate_limited');
    prepareCached(this.db, 'INSERT INTO rateLimit(id,key,count,lastRequest) VALUES(?,?,1,?) ON CONFLICT(key) DO UPDATE SET count=?,lastRequest=?')
      .run(hash(key), key, now, row && now - row.lastRequest < 60_000 ? row.count + 1 : 1, now);
  }
  async deletionChallenge(context: AccountContext, requestId: string, input: z.infer<typeof challengeRequest>) {
    if (!this.deletion) throw new DomainError(501, 'account_deletion_unavailable');
    withActiveWrite(this.db, context, () => this.limitActions(context));
    return this.deletion.proofs.challenge(context, requestId, input);
  }
  async issueGrant(context: AccountContext, input: z.infer<typeof actionGrantRequest>, verifyPassword: () => Promise<boolean>) {
    withActiveWrite(this.db, context, () => {
      this.limitActions(context);
      if (!prepareCached(this.db, "SELECT id FROM account WHERE userId=? AND providerId='credential' AND password IS NOT NULL").get(context.authUserId))
        throw new DomainError(501, 'action_reauthentication_unqualified');
    });
    let valid = false;
    try { valid = await verifyPassword(); } catch { assertActive(this.db, context); throw new DomainError(403, 'action_reauthentication_failed'); }
    assertActive(this.db, context);
    if (!valid) throw new DomainError(403, 'action_reauthentication_failed');
    return withActiveWrite(this.db, context, () => {
      const token = randomBytes(32).toString('base64url'), now = this.clock();
      prepareCached(this.db, 'INSERT INTO account_action_grants VALUES(?,?,?,?,?,?,?, ?,NULL)')
        .run(hash(token), context.accountId, context.sessionId, context.epoch, input.purpose, 'password', now, now + 300_000);
      return { grant: token, purpose: input.purpose, expiresAt: new Date(now + 300_000).toISOString(), method: 'password' };
    });
  }
  initiate(context: AccountContext, key: string | undefined, input: z.infer<typeof deletionRequest>) {
    if (!key || !/^[A-Za-z0-9_.:-]{1,128}$/.test(key)) throw new DomainError(400, 'idempotency_key_required');
    return withActiveWrite(this.db, context, () => {
      const fingerprint = hash(canonical({ ...input, statusSecret: hash(input.statusSecret) }));
      const prior = prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE account_id=?').get(context.accountId) as RequestRow | undefined;
      if (prior) {
        if (prior.command_key === key && prior.intent_hash === fingerprint) return this.view(prior);
        // Nothing has happened for a request that was never confirmed, so a new one may take its place.
        if (!this.deletion || prior.phase !== 'awaiting_reauthentication') throw new DomainError(409, 'idempotency_mismatch');
        this.discardUnconfirmed(context.accountId);
      }
      const now = this.clock();
      if (prepareCached(this.db, 'SELECT id FROM account_deletion_requests WHERE id=?').get(input.requestId)) throw new DomainError(409, 'deletion_request_conflict');
      prepareCached(this.db, `INSERT INTO account_deletion_requests(id,account_id,command_key,intent_hash,policy_version,phase,requested_at_ms,status_token_hash,status_token_expires_at_ms)
        VALUES(?,?,?,?,?,'awaiting_reauthentication',?,?,?)`).run(input.requestId, context.accountId, key, fingerprint, input.policyVersion, now, hash(input.statusSecret), now + 30 * 86400_000);
      this.insertSteps(input.requestId, now);
      return this.view(prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=?').get(input.requestId) as RequestRow);
    });
  }
  private insertSteps(requestId: string, now: number): void {
    const insertStep = prepareCached(this.db, "INSERT INTO account_deletion_steps VALUES(?,?,'pending',NULL,NULL,NULL,?)");
    for (const category of new Set([...deletionCategories, ...this.adapters.map(x => x.category)])) insertStep.run(requestId, category, now);
  }
  /** Also ends any confirmation given for the old request. */
  private discardUnconfirmed(accountId: string): void {
    prepareCached(this.db, "DELETE FROM account_deletion_steps WHERE request_id IN(SELECT id FROM account_deletion_requests WHERE account_id=? AND phase='awaiting_reauthentication')").run(accountId);
    prepareCached(this.db, "DELETE FROM account_deletion_requests WHERE account_id=? AND phase='awaiting_reauthentication'").run(accountId);
    prepareCached(this.db, "DELETE FROM account_action_grants WHERE account_id=? AND purpose='account_delete'").run(accountId);
  }
  /** A backup made before the request knows nothing about it. The ledger proves it was confirmed, so the work starts again. */
  private restoreRequest(entry: DisableRecord): void {
    if (prepareCached(this.db, 'SELECT 1 FROM account_deletion_requests WHERE id=? AND account_id=?').get(entry.requestId, entry.accountId)) return;
    this.discardUnconfirmed(entry.accountId);
    // The person's status secret is not in the ledger, so nobody can open this copy with an old receipt.
    prepareCached(this.db, `INSERT INTO account_deletion_requests(id,account_id,command_key,intent_hash,policy_version,phase,requested_at_ms,disabled_at_ms,status_token_hash,status_token_expires_at_ms)
      VALUES(?,?,?,?,?,'disabled_pending_purge',?,?,?,?)`).run(entry.requestId, entry.accountId, `restored:${entry.requestId}`, hash(`restored:${entry.requestId}`), lifecyclePolicy,
      entry.disabledAtMs, entry.disabledAtMs, hash(randomBytes(32).toString('base64url')), entry.disabledAtMs);
    this.insertSteps(entry.requestId, this.clock());
  }
  confirm(context: AccountContext, requestId: string, input: z.infer<typeof deletionConfirmation>) {
    return this.confirmWithProof(context, requestId, input);
  }
  confirmSourceAction(authority: SourceActionAuthority, context: AccountContext, requestId: string, token: string) {
    if (this.db.inTransaction) throw new DomainError(503, 'action_reauthentication_held');
    assertSourceActionAuthority(authority, this.db);
    return this.confirmWithProof(context, requestId, { grant: token, policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' }, authority);
  }
  private confirmWithProof(context: AccountContext, requestId: string, input: z.infer<typeof deletionConfirmation>, authority?: SourceActionAuthority) {
    try {
      return this.db.transaction(() => {
        assertActive(this.db, context);
        const row = prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=? AND account_id=?').get(requestId, context.accountId) as RequestRow | undefined;
        if (!row) throw new DomainError(404, 'not_found');
        if (row.phase !== 'awaiting_reauthentication') throw new DomainError(409, 'deletion_confirmation_unavailable');
        // Checked again here, because this transaction is the last point where nothing has been closed or removed.
        this.deletion?.assertDeletable(context);
        const verified = authority ? consumeSourceActionProof(authority, this.db, context, input.grant, 'account_delete', requestId) : null;
        const method = !authority && this.deletion ? this.deletion.proofs.confirm(context, requestId, input.grant) : 'password';
        if (!authority && method === 'password') this.grant(context, input.grant, 'account_delete');
        const now = verified?.usedAtMs ?? this.clock();
        const providerCapture = this.providerConfirmation?.capture({ context, requestId, now });
        if (authority) recheckSourceActionProofUse(authority, this.db, context, input.grant, requestId);
        // The independent ledger commits first. Main rollback must never undo that suppression.
        const evidence = suppressionAuthority(this.db).recordDisable({ accountId: context.accountId, authUserId: context.authUserId,
          epoch: context.epoch + 1, requestId, disabledAtMs: now });
        this.applyDisable(evidence);
        prepareCached(this.db, "UPDATE account_deletion_requests SET phase='disabled_pending_purge',verified_at_ms=?,verification_method=?,disabled_at_ms=? WHERE id=?")
          .run(verified?.verifiedAtMs ?? now, verified?.method ?? method, evidence.disabledAtMs, requestId);
        try { this.providerConfirmation?.persist(providerCapture, requestId); }
        catch { throw new Error('provider_intent_persistence_unknown'); }
        const updateStep = prepareCached(this.db, 'UPDATE account_deletion_steps SET status=?,evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category=?');
        for (const adapter of this.adapters) {
          let result;
          try { result = adapter.suppress(context.accountId, evidence.epoch); } catch { result = { status: 'unknown' as const }; }
          updateStep.run(result.status === 'complete' || result.status === 'unavailable' ? 'pending' : result.status, result.status === 'complete' ? 'access_suppressed_only' : null, now, requestId, adapter.category);
        }
        return this.view(prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=?').get(requestId) as RequestRow);
      }).immediate();
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError(503, 'deletion_effect_unknown', 'Use the retained status receipt to reconcile; do not retry blindly.');
    }
  }
  /** Returns whether this database holds the account. */
  private applyDisable(entry: DisableRecord): boolean {
    const mapping = prepareCached(this.db, 'SELECT auth_user_id FROM form_accounts WHERE id=?').get(entry.accountId) as { auth_user_id: string } | undefined;
    if (mapping && mapping.auth_user_id !== entry.authUserId) throw new Error('Suppression identity conflict');
    if (mapping) {
      const current = prepareCached(this.db, 'SELECT state,epoch FROM account_lifecycle WHERE account_id=?').get(entry.accountId) as { state: string; epoch: number } | undefined;
      if (!current || (current.state === 'active' && entry.epoch !== current.epoch + 1) || (current.state === 'disabled' && current.epoch !== entry.epoch))
        throw new Error('Suppression epoch conflict');
      if (current.state === 'active') prepareCached(this.db, "UPDATE account_lifecycle SET state='disabled',epoch=?,disabled_at_ms=?,suppression_seq=? WHERE account_id=?")
        .run(entry.epoch, entry.disabledAtMs, entry.sequence, entry.accountId);
    }
    prepareCached(this.db, 'DELETE FROM session WHERE userId=?').run(entry.authUserId);
    return !!mapping;
  }
  /** Closes every account the ledger lists. While deletion is on, one account that cannot be brought in line never stops the
   *  others: the ledger is read on every request, so nobody can use it. An account whose IDs do not agree with the ledger is
   *  left exactly as it is. Returns the requests that still need attention. */
  reconcileRestore(): readonly RestoreTrouble[] {
    const trouble: RestoreTrouble[] = [];
    this.db.transaction(() => {
      suppressionAuthority(this.db).reconcileRestore(entry => {
        if (!this.deletion) { this.restoreEntry(entry); return; }
        // Closed first and by itself, so that trouble with the rest cannot undo it.
        try { this.db.transaction(() => this.applyDisable(entry))(); this.db.transaction(() => this.restoreEntry(entry))(); }
        catch { trouble.push({ requestId: entry.requestId, code: 'account_deletion_restore_incomplete' }); }
      }, this.deletion && (entry => { trouble.push({ requestId: entry.requestId, code: 'account_deletion_id_conflict' }); }));
    }).immediate();
    return trouble;
  }
  private restoreEntry(entry: DisableRecord): void {
    const present = this.applyDisable(entry);
    // A backup made before the account existed holds no module rows for it either: each one needs the account row.
    if (this.deletion && !present) return;
    prepareCached(this.db, "UPDATE account_deletion_requests SET phase='disabled_pending_purge',disabled_at_ms=? WHERE id=? AND phase='awaiting_reauthentication'")
      .run(entry.disabledAtMs, entry.requestId);
    if (this.deletion) this.restoreRequest(entry);
    for (const adapter of this.adapters) {
      if (this.deletion) {
        // The purge asks each module again, and leaves the request waiting for one that is not ready.
        try { this.db.transaction(() => adapter.suppress(entry.accountId, entry.epoch))(); } catch { /* The account itself stays closed. */ }
        continue;
      }
      const result = adapter.suppress(entry.accountId, entry.epoch);
      if (result.status !== 'complete' || adapter.verifySuppressed(entry.accountId, entry.epoch).status !== 'complete')
        throw new Error('Module suppression admission pending');
    }
  }
  /** One grant is good for one export. `continuing` reads the rest of that export, in the same session and before the grant expires. */
  consumeExportGrant(context: AccountContext, token: string, continuing = false): void {
    withActiveWrite(this.db, context, () => {
      if (continuing) { this.grant(context, token, 'account_export', true); return; }
      this.grant(context, token, 'account_export');
      prepareCached(this.db, 'UPDATE account_action_grants SET consumed_at_ms=? WHERE token_hash=? AND consumed_at_ms IS NULL').run(this.clock(), hash(token));
    });
  }
  consumeSourceActionExportGrant(authority: SourceActionAuthority, context: AccountContext, token: string) {
    if (this.db.inTransaction) throw new DomainError(503, 'action_reauthentication_held');
    return withActiveWrite(this.db, context, () => consumeSourceActionProof(authority, this.db, context, token, 'account_export'));
  }
  // No public purge route. Root must separately authorize any non-synthetic execution.
  purgeLocal(capability: LocalPurgeAuthority) {
    return withLocalPurgeAuthority(this.db, capability, authority => {
      const { requestId, operationId } = authority;
      const row = prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=?').get(requestId) as RequestRow | undefined;
      if (!row) throw new DomainError(404, 'not_found');
      const evidence = authority;
      const attempt = this.evidenceStore?.begin(authority, this.evidenceCategories(), this.clock());
      if (requiresInitialClosure(this)) {
        if (!attempt || !this.providerConfirmation) closureHeld();
        assertInitialClosure(this.db, attempt.snapshot, this.adapters, deletionCategories, lifecyclePolicy);
      }
      const results: { category: string; status: import('./types.js').LifecycleResult['status'] }[] = [];
      const core = localCoreTables;
      for (const table of core) prepareCached(this.db, `DELETE FROM ${table} WHERE account_id=?`).run(row.account_id);
      prepareCached(this.db, 'DELETE FROM apple_purchase_grants WHERE account_id=?').run(row.account_id);
      // Phone-step completion covers only immutable attribution; unbound history remains unresolved.
      const phoneWhere = 'auth_user_id=@user';
      const scope = { user: evidence.authUserId };
      prepareCached(this.db, `DELETE FROM phone_operations WHERE challenge_id IN(SELECT id FROM phone_challenges WHERE ${phoneWhere})`).run(scope);
      prepareCached(this.db, `DELETE FROM phone_challenges WHERE ${phoneWhere}`).run(scope);
      // Provider revocation material stays restricted until its separately qualified acknowledgment/retention contract.
      prepareCached(this.db, "DELETE FROM account WHERE userId=? AND providerId='credential'").run(evidence.authUserId);
      prepareCached(this.db, 'DELETE FROM session WHERE userId=?').run(evidence.authUserId);
      let qualified = true;
      const checkMasterLike = prepareCached(this.db, "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE ? LIMIT 1");
      for (const category of ['activity', 'community']) {
        const stored = checkMasterLike.get(`${category}_%`);
        const adapter = this.adapters.find(x => x.category === category);
        if (stored && !adapter) qualified = false;
      }
      const writer = createCanonicalAccountWriter(this.db);
      const updatePendingStep = prepareCached(this.db, "UPDATE account_deletion_steps SET status='pending',evidence_ref=NULL,updated_at_ms=? WHERE request_id=? AND category=?");
      const updateAdapterStep = prepareCached(this.db, 'UPDATE account_deletion_steps SET status=?,evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category=?');
      for (const adapter of this.adapters) {
        if (!authority.qualifiedCategories.includes(adapter.category)) {
          qualified = false;
          results.push({ category: adapter.category, status: 'pending' });
          updatePendingStep.run(this.clock(), requestId, adapter.category);
          continue;
        }
        const guarded = writer.guardLifecycleAdapter(adapter);
        const result = guarded.purge(requestId, row.account_id);
        const verified = guarded.verifySuppressed(row.account_id, evidence.epoch);
        const residual = result.status === 'complete' ? verified.status : result.status;
        const status = residual === 'complete' && this.evidenceStore && !this.evidenceStore.hasLocalAbsence(adapter.category)
          ? 'unavailable' : residual;
        qualified &&= status === 'complete';
        results.push({ category: adapter.category, status });
        updateAdapterStep.run(status === 'unavailable' ? 'pending' : status, operationId, this.clock(), requestId, adapter.category);
      }
      for (const table of core) if (prepareCached(this.db, `SELECT 1 FROM ${table} WHERE account_id=? LIMIT 1`).get(row.account_id))
        throw new DomainError(503, 'local_purge_readback_failed');
      if (prepareCached(this.db, `SELECT 1 FROM phone_challenges WHERE ${phoneWhere} LIMIT 1`).get(scope))
        throw new DomainError(503, 'local_purge_readback_failed');
      prepareCached(this.db, "UPDATE account_deletion_steps SET status='complete',evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category IN('form_training_history','phone_challenges')")
        .run(operationId, this.clock(), requestId);
      prepareCached(this.db, "UPDATE account_deletion_steps SET status='retained',updated_at_ms=? WHERE request_id=? AND category IN('purchase_proofs','auth_identity')")
        .run(this.clock(), requestId);
      prepareCached(this.db, "UPDATE account_deletion_requests SET phase='pending_external',local_purged_at_ms=? WHERE id=?")
        .run(qualified ? this.clock() : null, requestId);
      if (attempt && this.evidenceStore) {
        results.push({ category: 'form_training_history', status: 'complete' }, { category: 'phone_challenges', status: 'complete' });
        const projection = this.evidenceStore.finish(attempt, results, this.clock(), category => this.evidenceReadback(authority.accountId, authority.authUserId, authority.epoch, category));
        prepareCached(this.db, 'UPDATE account_deletion_requests SET local_purged_at_ms=? WHERE id=?')
          .run(projection.localPurged ? projection.firstObservedAtMs : null, requestId);
        const updateStepObserved = prepareCached(this.db, `UPDATE account_deletion_steps SET updated_at_ms=
          (SELECT min(observed_at_ms) FROM account_deletion_evidence WHERE request_id=? AND category=? AND database_generation=? AND result='qualifying')
          WHERE request_id=? AND category=?`);
        for (const category of projection.completedCategories)
          updateStepObserved.run(requestId, category, projection.calculation.binding.databaseGeneration, requestId, category);
      }
      const response = this.view(prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=?').get(requestId) as RequestRow);
      if (attempt) this.evidenceStore!.finalCheck(attempt, category => this.evidenceLocalAbsent(authority.accountId, authority.authUserId, category));
      return response;
    });
  }
  private evidenceCategories(): readonly string[] { return ['form_training_history', 'phone_challenges', ...this.adapters.map(adapter => adapter.category)]; }
  private evidenceReadback(accountId: string, authUserId: string, epoch: number, category: string): boolean {
    if (!['form_training_history', 'phone_challenges'].includes(category) &&
      this.adapters.find(value => value.category === category)?.verifySuppressed(accountId, epoch).status !== 'complete') return false;
    return this.evidenceLocalAbsent(accountId, authUserId, category);
  }
  private evidenceLocalAbsent(accountId: string, authUserId: string, category: string): boolean {
    if (category === 'form_training_history') return !localCoreTables.some(table =>
      prepareCached(this.db, `SELECT 1 FROM ${table} WHERE account_id=? LIMIT 1`).get(accountId)) &&
      !prepareCached(this.db, 'SELECT 1 FROM apple_purchase_grants WHERE account_id=? LIMIT 1').get(accountId) &&
      !prepareCached(this.db, "SELECT 1 FROM account WHERE userId=? AND providerId='credential' LIMIT 1").get(authUserId) &&
      !prepareCached(this.db, 'SELECT 1 FROM session WHERE userId=? LIMIT 1').get(authUserId);
    if (category === 'phone_challenges') return !prepareCached(this.db, 'SELECT 1 FROM phone_challenges WHERE auth_user_id=? LIMIT 1').get(authUserId);
    return this.evidenceStore?.localAbsent(accountId, category) === true;
  }
  evidenceProjection(requestId: string): LocalEvidenceProjection | null {
    if (!this.evidenceStore) return null;
    const read = () => {
      const identity = prepareCached(this.db, `SELECT f.id accountId,f.auth_user_id authUserId,l.epoch FROM account_deletion_requests r
        JOIN form_accounts f ON f.id=r.account_id JOIN account_lifecycle l ON l.account_id=f.id WHERE r.id=?`).get(requestId) as
        { accountId: string; authUserId: string; epoch: number } | undefined;
      const suppressed = new Set(['form_training_history', 'phone_challenges']);
      if (identity) for (const adapter of this.adapters)
        if (adapter.verifySuppressed(identity.accountId, identity.epoch).status === 'complete') suppressed.add(adapter.category);
      // Complete all adapter callbacks before the final SQL-only absence pass.
      return this.evidenceStore!.project(requestId, this.evidenceCategories(), category => !!identity && suppressed.has(category) &&
        this.evidenceLocalAbsent(identity.accountId, identity.authUserId, category));
    };
    return this.db.inTransaction ? read() : this.db.transaction(read).immediate();
  }
  status(requestId: string, secret: string, includeSignIn = false) {
    try {
    if (!secretSchema.safeParse(secret).success) throw new DomainError(401, 'status_receipt_invalid');
    const ledger = suppressionAuthority(this.db);
    const row = prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=? AND status_token_hash=? AND status_token_expires_at_ms>?')
      .get(requestId, hash(secret), this.clock()) as RequestRow | undefined;
    if (!row) throw new DomainError(401, 'status_receipt_invalid');
    const disabled = ledger.lookup(row.account_id);
    return this.view(row, disabled && row.phase === 'awaiting_reauthentication' ? 'disabled_pending_reconciliation' : undefined, includeSignIn);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError(503, 'deletion_status_unknown');
    }
  }
  /** Current receipt for the server's own confirmation response; callers outside it use status with the receipt secret. */
  receipt(requestId: string, includeSignIn = false) {
    const row = prepareCached(this.db, 'SELECT * FROM account_deletion_requests WHERE id=?').get(requestId) as RequestRow | undefined;
    if (!row) throw new DomainError(404, 'not_found');
    return this.view(row, undefined, includeSignIn);
  }
  private view(row: RequestRow, phase?: string, includeSignIn = false) {
    const steps = prepareCached(this.db, 'SELECT category,status,retain_until_ms FROM account_deletion_steps WHERE request_id=? ORDER BY category').all(row.id) as { category: string; status: string; retain_until_ms: number | null }[];
    let projection: LocalEvidenceProjection | null = null;
    if (this.evidenceStore && row.disabled_at_ms !== null) {
      try { projection = this.evidenceProjection(row.id); } catch { /* Unproved current evidence never exposes historical success. */ }
      for (const step of steps) if (this.evidenceCategories().includes(step.category) && step.status === 'complete' &&
        !projection?.completedCategories.includes(step.category)) step.status = 'pending';
    }
    const appleRevocation = row.disabled_at_ms !== null ? this.deletion?.apple.status(row.id) : undefined;
    const method = this.deletion && (row.verification_method ?? (appleRevocation ? 'apple' : this.deletion.proofs.method(
      this.db.prepare('SELECT auth_user_id FROM form_accounts WHERE id=?').pluck().get(row.account_id) as string)));
    return { requestId: row.id, phase: phase ?? row.phase, initiated: true, disabled: !!row.disabled_at_ms || phase === 'disabled_pending_reconciliation',
      localPurged: this.evidenceStore ? projection?.localPurged === true : row.local_purged_at_ms !== null,
      complete: !this.evidenceStore && row.phase === 'complete', requestedAt: new Date(row.requested_at_ms).toISOString(),
      backupExpiryAt: null, billingCancellation: 'not_performed', reauthentication: method && method !== 'password' ? method : 'password_only_qualified_source',
      ...(includeSignIn && method === 'apple' && row.disabled_at_ms !== null ? { appleRevocation: appleRevocation ?? 'unavailable' } : {}), steps };
  }
}
