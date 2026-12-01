import { DomainError } from '../errors.js';
import { hash, type Sqlite } from '../storage.js';
import { issueLocalPurgeAuthority, localPurgeQualifiedCategories } from './purge-executor.js';
import type { AccountLifecycle } from './service.js';
import type { ConfirmationErasure } from './types.js';
import { fetchRevocationTransport, revokeProviderToken, selectRevocationToken, type DirectRevocationConfiguration,
  type RevocationFetch, type RevocationOutcome, type RevocationProvider } from './providers/direct-revocation.js';

// Whole-account deletion: confirm (re-authenticated) -> identity erasure + suppression in one transaction ->
// scoped local purge -> best-effort provider revocation -> scoped auth-row removal and completion record.
// Every statement is scoped by the request's account id or its retained auth user id; no unscoped writes.
export type AccountDeletionConfiguration = Readonly<{ mode: 'complete-v1'; providerRevocation?: DirectRevocationConfiguration | undefined }>;
export type AccountDeletionResult = Readonly<{ requestId: string; phase: string; complete: boolean;
  appleRevocation: RevocationOutcome; googleRevocation: RevocationOutcome; pendingCategories: readonly string[] }>;
type RequestRow = { id: string; account_id: string; phase: string; local_purged_at_ms: number | null; completed_at_ms: number | null };

const terminal = new Set(['complete', 'retained', 'not_applicable']);
const tombstoneDomain = '@deleted.invalid';
// Better Auth email-OTP identifiers are `${type}-otp-${lowercased email}`. Change-email identifiers embed a
// second address and expire within ten minutes; they are not prefix-matched because a prefix could name another user.
const otpTypes = ['email-verification', 'sign-in', 'forget-password'] as const;

export function tombstoneEmail(authUserId: string): string {
  return `deleted-${hash(`form-deleted-identity-v1:${authUserId}`).slice(0, 40)}${tombstoneDomain}`;
}
export function isErasedIdentity(db: Sqlite, authUserId: string): boolean {
  const row = db.prepare('SELECT name,email,image,phoneNumber FROM "user" WHERE id=?').get(authUserId) as
    { name: string; email: string; image: string | null; phoneNumber: string | null } | undefined;
  return !!row && row.name === '' && row.email === tombstoneEmail(authUserId) && row.image === null && row.phoneNumber === null;
}

// Runs inside the confirmation transaction while the account is still active (the lifecycle trigger forbids
// later user-row updates). A throw rolls back the whole confirmation, including suppression in the main store.
export function createIdentityErasure(db: Sqlite): ConfirmationErasure {
  return Object.freeze(({ context, now }: Parameters<ConfirmationErasure>[0]) => eraseAuthIdentity(db, context.authUserId, now));
}
export function eraseAuthIdentity(db: Sqlite, authUserId: string, now: number): void {
  if (!db.inTransaction) throw new DomainError(503, 'identity_erasure_transaction_required');
  const user = db.prepare('SELECT email,phoneNumber FROM "user" WHERE id=?').get(authUserId) as { email: string; phoneNumber: string | null } | undefined;
  if (!user) throw new Error('identity_erasure_subject_missing');
  const email = user.email.toLowerCase();
  const verification = db.prepare('DELETE FROM verification WHERE identifier=?');
  for (const type of otpTypes) verification.run(`${type}-otp-${email}`);
  verification.run(email);
  if (user.phoneNumber) verification.run(user.phoneNumber);
  const changed = db.prepare(`UPDATE "user" SET name='',email=?,emailVerified=0,image=NULL,phoneNumber=NULL,phoneNumberVerified=NULL,updatedAt=?
    WHERE id=?`).run(tombstoneEmail(authUserId), now, authUserId);
  if (changed.changes !== 1 || !isErasedIdentity(db, authUserId)) throw new Error('identity_erasure_readback_failed');
}

export class AccountDeletionExecutor {
  private readonly inFlight = new Map<string, Promise<AccountDeletionResult>>();
  private readonly transport: RevocationFetch;
  private readonly clock: () => number;
  private readonly timeoutMs: number;
  constructor(private readonly db: Sqlite, private readonly lifecycle: AccountLifecycle, private readonly configuration: AccountDeletionConfiguration,
    options: Readonly<{ transport?: RevocationFetch; clock?: () => number; revocationTimeoutMs?: number }> = {}) {
    if (configuration?.mode !== 'complete-v1') throw new DomainError(503, 'account_deletion_configuration_invalid');
    // The source-only evidence/outbox cohorts keep provider rows for their own retention contract; never mix.
    if (lifecycle.externalEvidenceBound()) throw new DomainError(503, 'account_deletion_cohort_conflict');
    this.transport = options.transport ?? fetchRevocationTransport;
    this.clock = options.clock ?? Date.now;
    this.timeoutMs = options.revocationTimeoutMs ?? 5000;
  }
  // True only when every mounted lifecycle adapter has a qualified local purge; otherwise deletion cannot complete.
  purgeQualified(): boolean {
    return this.lifecycle.adapters.every(adapter => localPurgeQualifiedCategories.includes(adapter.category));
  }
  unqualifiedCategories(): readonly string[] {
    return this.lifecycle.adapters.map(adapter => adapter.category).filter(category => !localPurgeQualifiedCategories.includes(category));
  }
  execute(requestId: string): Promise<AccountDeletionResult> {
    const running = this.inFlight.get(requestId);
    if (running) return running;
    const next = this.run(requestId).finally(() => this.inFlight.delete(requestId));
    this.inFlight.set(requestId, next);
    return next;
  }
  // Retry seam for interrupted executions (crash after confirmation, revocation timeout, unqualified module later qualified).
  async resumePending(): Promise<readonly AccountDeletionResult[]> {
    const rows = this.db.prepare("SELECT id FROM account_deletion_requests WHERE phase IN('disabled_pending_purge','pending_external') ORDER BY requested_at_ms")
      .all() as { id: string }[];
    const results: AccountDeletionResult[] = [];
    for (const row of rows) results.push(await this.execute(row.id));
    return results;
  }
  private request(requestId: string): RequestRow {
    const row = this.db.prepare('SELECT id,account_id,phase,local_purged_at_ms,completed_at_ms FROM account_deletion_requests WHERE id=?')
      .get(requestId) as RequestRow | undefined;
    if (!row) throw new DomainError(404, 'not_found');
    return row;
  }
  private authUser(accountId: string): string {
    const mapping = this.db.prepare('SELECT auth_user_id FROM form_accounts WHERE id=?').get(accountId) as { auth_user_id: string } | undefined;
    if (!mapping) throw new DomainError(409, 'deletion_identity_missing');
    return mapping.auth_user_id;
  }
  private async run(requestId: string): Promise<AccountDeletionResult> {
    let row = this.request(requestId);
    if (row.phase === 'awaiting_reauthentication') throw new DomainError(409, 'deletion_not_confirmed');
    if (row.phase === 'complete') return this.result(row, this.recorded(requestId, 'apple'), this.recorded(requestId, 'google'));
    const authUserId = this.authUser(row.account_id);
    if (row.local_purged_at_ms === null)
      this.lifecycle.purgeLocal(issueLocalPurgeAuthority(this.lifecycle, { requestId, operationId: `account-deletion:${requestId}` }));
    row = this.request(requestId);
    // Read tokens only after suppression; they are held in memory for the bounded revocation calls and never logged.
    const linked = this.db.prepare("SELECT providerId provider,refreshToken,accessToken FROM account WHERE userId=? AND providerId IN('apple','google') ORDER BY id")
      .all(authUserId) as { provider: RevocationProvider; refreshToken: string | null; accessToken: string | null }[];
    const outcomes: Record<RevocationProvider, RevocationOutcome> = { apple: 'not_linked', google: 'not_linked' };
    for (const provider of ['apple', 'google'] as const) {
      const rows = linked.filter(entry => entry.provider === provider);
      if (!rows.length) continue;
      const results: RevocationOutcome[] = [];
      for (const entry of rows) {
        const token = selectRevocationToken(provider, entry);
        results.push(token ? await revokeProviderToken(token, this.configuration.providerRevocation, this.transport, this.timeoutMs) : 'no_token');
      }
      outcomes[provider] = results.find(value => value !== 'revoked') ?? 'revoked';
    }
    return this.finalize(requestId, authUserId, outcomes);
  }
  private finalize(requestId: string, authUserId: string, outcomes: Record<RevocationProvider, RevocationOutcome>): AccountDeletionResult {
    return this.db.transaction(() => {
      const row = this.request(requestId);
      if (row.phase === 'complete') return this.result(row, this.recorded(requestId, 'apple'), this.recorded(requestId, 'google'));
      if (row.phase !== 'pending_external') throw new DomainError(409, 'local_purge_incomplete');
      if (this.authUser(row.account_id) !== authUserId) throw new DomainError(409, 'deletion_identity_conflict');
      const now = this.clock();
      // Remaining Better Auth rows: linked providers (tokens) and any session. Credential rows were purged locally.
      this.db.prepare('DELETE FROM account WHERE userId=?').run(authUserId);
      this.db.prepare('DELETE FROM session WHERE userId=?').run(authUserId);
      this.db.prepare('DELETE FROM account_action_grants WHERE account_id=?').run(row.account_id);
      const authClear = !this.db.prepare('SELECT 1 FROM account WHERE userId=? LIMIT 1').get(authUserId) &&
        !this.db.prepare('SELECT 1 FROM session WHERE userId=? LIMIT 1').get(authUserId);
      if (!authClear) throw new DomainError(503, 'auth_identity_readback_failed');
      const step = this.db.prepare('UPDATE account_deletion_steps SET status=?,policy_ref=?,evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category=?');
      // A database restored from before confirmation re-applies suppression but cannot rewrite the user row.
      if (isErasedIdentity(this.db, authUserId)) step.run('complete', 'identity_tombstoned_auth_rows_deleted', `account-deletion:${requestId}`, now, requestId, 'auth_identity');
      else step.run('pending', null, 'identity_restore_residual', now, requestId, 'auth_identity');
      const revocationRef = `apple=${outcomes.apple};google=${outcomes.google}`;
      const revoked = (value: RevocationOutcome) => value === 'revoked' || value === 'not_linked';
      // Best effort by design: local token material is deleted either way, and the outcome is retained as evidence.
      step.run(revoked(outcomes.apple) && revoked(outcomes.google) ? 'complete' : 'failed', 'provider_revocation_best_effort_v1', revocationRef, now, requestId, 'providers');
      step.run('retained', 'operator_backup_rotation', null, now, requestId, 'backups');
      for (const category of ['activity', 'community']) {
        const mounted = this.lifecycle.adapters.some(adapter => adapter.category === category);
        const stored = this.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name LIKE ? LIMIT 1").get(`${category}_%`);
        if (!mounted && !stored) this.db.prepare("UPDATE account_deletion_steps SET status='not_applicable',updated_at_ms=? WHERE request_id=? AND category=? AND status='pending'")
          .run(now, requestId, category);
      }
      const steps = this.db.prepare('SELECT category,status FROM account_deletion_steps WHERE request_id=? ORDER BY category').all(requestId) as { category: string; status: string }[];
      const pending = steps.filter(entry => !terminal.has(entry.status) && !(entry.category === 'providers' && entry.status === 'failed'));
      if (!pending.length) this.db.prepare("UPDATE account_deletion_requests SET phase='complete',completed_at_ms=? WHERE id=? AND phase='pending_external'").run(now, requestId);
      return this.result(this.request(requestId), outcomes.apple, outcomes.google, pending.map(entry => entry.category));
    }).immediate();
  }
  private recorded(requestId: string, provider: RevocationProvider): RevocationOutcome {
    const row = this.db.prepare("SELECT evidence_ref FROM account_deletion_steps WHERE request_id=? AND category='providers'").get(requestId) as { evidence_ref: string | null } | undefined;
    const match = row?.evidence_ref?.match(new RegExp(`(?:^|;)${provider}=([a-z_]+)`));
    return (match?.[1] as RevocationOutcome | undefined) ?? 'not_linked';
  }
  private result(row: RequestRow, appleRevocation: RevocationOutcome, googleRevocation: RevocationOutcome, pendingCategories: readonly string[] = []): AccountDeletionResult {
    return Object.freeze({ requestId: row.id, phase: row.phase, complete: row.phase === 'complete', appleRevocation, googleRevocation,
      pendingCategories: Object.freeze([...pendingCategories]) });
  }
}
