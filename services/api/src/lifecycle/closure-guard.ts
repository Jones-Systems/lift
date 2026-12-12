import { DomainError } from '../errors.js';
import { canonical, hash, type Sqlite } from '../storage.js';
import { evidenceDigest } from './evidence-codec.js';
import type { SourceLifecycleCurrentnessSnapshot } from './evidence-store.js';
import { parseIntent } from './providers/outbox-codec.js';
import { providerAccounts } from './providers/reference.js';
import type { AccountLifecycle } from './service.js';
import type { LifecycleAdapter } from './types.js';

export function closureHeld(): never { throw new DomainError(503, 'account_closure_held'); }

// Bind the restriction once so another internal caller cannot omit it when
// handing the composed lifecycle an otherwise valid purge capability.
const guarded = new WeakSet<AccountLifecycle>();
export function bindInitialClosure(owner: AccountLifecycle): void { guarded.add(owner); }
export function requiresInitialClosure(owner: AccountLifecycle): boolean { return guarded.has(owner); }

export function assertClosureConnection(db: Sqlite): void {
  if (!db.open || db.pragma('foreign_keys', { simple: true }) !== 1 ||
    db.prepare("SELECT 1 FROM sqlite_temp_master WHERE type IN ('table','view','trigger') LIMIT 1").get()) closureHeld();
}

// Recheck inside the executor's immediate transaction. Restore can reapply a
// disable without restoring the original action proof or provider captures.
export function assertInitialClosure(db: Sqlite, snapshot: SourceLifecycleCurrentnessSnapshot,
  adapters: readonly LifecycleAdapter[], categories: readonly string[], policyVersion: string): void {
  assertClosureConnection(db);
  const { requestId, accountId, authUserId, epoch, sequence } = snapshot.binding;
  const request = db.prepare(`SELECT intent_hash,status_token_hash,verification_method,verified_at_ms,requested_at_ms
    FROM account_deletion_requests WHERE id=? AND account_id=? AND policy_version=? AND phase='disabled_pending_purge'
    AND disabled_at_ms=? AND local_purged_at_ms IS NULL AND completed_at_ms IS NULL`)
    .get(requestId, accountId, policyVersion, snapshot.suppression.disabledAtMs) as
    { intent_hash: string; status_token_hash: string; verification_method: string; verified_at_ms: number; requested_at_ms: number } | undefined;
  if (!db.inTransaction || !request || snapshot.policyVersion !== policyVersion ||
    !['password', 'email_action_code', 'phone_action_code'].includes(request.verification_method) ||
    !Number.isSafeInteger(request.verified_at_ms) || request.verified_at_ms < 0 || request.verified_at_ms > snapshot.suppression.disabledAtMs ||
    !Number.isSafeInteger(request.requested_at_ms) || request.requested_at_ms < 0 || request.requested_at_ms > snapshot.suppression.disabledAtMs ||
    request.intent_hash !== hash(canonical({ requestId, policyVersion, confirmation: 'delete_whole_account', statusSecret: request.status_token_hash })) ||
    db.prepare('SELECT 1 FROM account_deletion_evidence_operations WHERE request_id=? LIMIT 1').get(requestId)) closureHeld();
  if (request.verification_method === 'password' && (request.verified_at_ms !== snapshot.suppression.disabledAtMs ||
    db.prepare('SELECT 1 FROM account_action_proof_consumptions WHERE deletion_request_id=?').get(requestId) ||
    !db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId='credential' AND password IS NOT NULL").get(authUserId))) closureHeld();

  const required = new Set([...categories, ...adapters.map(adapter => adapter.category)]);
  const steps = db.prepare(`SELECT category,status,evidence_ref,policy_ref,retain_until_ms
    FROM account_deletion_steps WHERE request_id=? LIMIT ?`).all(requestId, required.size + 1) as
    { category: string; status: string; evidence_ref: string | null; policy_ref: string | null; retain_until_ms: number | null }[];
  for (const step of steps) {
    const owned = adapters.some(adapter => adapter.category === step.category);
    if (!required.delete(step.category) || step.status !== 'pending' || step.policy_ref !== null || step.retain_until_ms !== null ||
      step.evidence_ref !== (owned ? 'access_suppressed_only' : null)) closureHeld();
  }
  if (required.size || adapters.some(adapter => adapter.verifySuppressed(accountId, epoch).status !== 'complete')) closureHeld();

  // Validate the one-to-one capture, including explicit unavailable intents.
  // Neither possession of a token nor a local purge acknowledges revocation.
  const linked = new Map(providerAccounts(db, authUserId).map(row => [row.rowId, row]));
  const intents = db.prepare('SELECT * FROM account_provider_revocation_intents WHERE request_id=? LIMIT ?')
    .all(requestId, linked.size + 1);
  for (const row of intents) {
    const intent = parseIntent(row), account = linked.get(intent.source_account_row_id);
    if (!account || intent.provider !== account.provider || intent.account_id !== accountId || intent.auth_user_id !== authUserId ||
      intent.subject_digest !== evidenceDigest(['provider-subject-v1', account.provider, account.immutableSubject]) ||
      intent.lifecycle_epoch !== epoch || intent.suppression_sequence !== sequence || intent.policy_version !== policyVersion ||
      intent.created_at_ms !== snapshot.suppression.disabledAtMs || intent.proof_digest !== snapshot.proofDigest ||
      intent.authority_id !== snapshot.binding.checkpoint.authorityId || intent.ledger_schema_digest !== snapshot.binding.checkpoint.ledgerSchemaDigest ||
      intent.database_generation !== snapshot.binding.databaseGeneration || intent.schema_digest !== snapshot.binding.schemaDigest) closureHeld();
    linked.delete(account.rowId);
  }
  if (linked.size) closureHeld();
}
