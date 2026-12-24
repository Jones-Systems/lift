import { DomainError } from '../errors.js';
import { hash, type Sqlite } from '../storage.js';
import { suppressionAuthority } from './guards.js';
import { issueLocalPurgeAuthority } from './purge-executor.js';
import type { AccountLifecycle } from './service.js';

// Finishes a confirmed whole-account deletion: scoped local purge, then identity erasure and the completion record in
// one transaction. Every step is synchronous, makes no network call and can be repeated after an interruption.
// Only password accounts are offered deletion. Account linking is off, so a password account never has an Apple or
// Google sign-in to revoke; a request that somehow finds one stays pending instead of claiming a revocation.
export type AccountDeletionConfiguration = Readonly<{ acceptRequests: boolean }>;
export type AccountDeletionResult = Readonly<{ requestId: string; complete: boolean; pendingCategories: readonly string[] }>;
export type AccountDeletionReport = (event: Readonly<{ requestId: string | null; code: string }>) => void;
type RequestRow = { id: string; account_id: string; phase: string };

const terminal = new Set(['complete', 'retained', 'not_applicable']);
const otpTypes = ['email-verification', 'sign-in', 'forget-password'] as const;
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

// What stays after a completed deletion: the anonymous account ID with its deletion record, module markers that keep
// the ID closed, and purchase records. Any other row that still names the account stops completion.
const retainedTables = new Set(['form_accounts', 'account_lifecycle', 'account_deletion_requests', 'usage_suppressions', 'bug_intake_suppression']);
const purchaseRecords = 'apple_purchase_';
const community = 'community_';

export function tombstoneEmail(authUserId: string): string {
  return `deleted-${hash(`form-deleted-identity-v1:${authUserId}`).slice(0, 40)}@deleted.invalid`;
}

/** Deletion is confirmed with a password, so it is offered only when a password is the account's only sign-in. */
export function deletionEligible(db: Sqlite, authUserId: string): boolean {
  const rows = db.prepare('SELECT providerId,password IS NOT NULL AS usable FROM account WHERE userId=?').all(authUserId) as { providerId: string; usable: number }[];
  return rows.length > 0 && rows.every(row => row.providerId === 'credential' && row.usable === 1);
}

function tables(db: Sqlite): string[] {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all() as { name: string }[]).map(row => row.name);
}
function columns(db: Sqlite, table: string): string[] {
  return (db.prepare('SELECT name FROM pragma_table_info(?)').all(table) as { name: string }[]).map(row => row.name);
}
/** Looks inside every column, because shared Community rows can name an account in free text or JSON. */
function communityMentions(db: Sqlite, accountId: string, authUserId: string): boolean {
  return tables(db).filter(name => name.startsWith(community)).some(table =>
    !!db.prepare(`SELECT 1 FROM ${quote(table)} WHERE ${columns(db, table)
      .map(name => `instr(${quote(name)},@accountId)>0 OR instr(${quote(name)},@authUserId)>0`).join(' OR ')} LIMIT 1`).get({ accountId, authUserId }));
}
function residualTable(db: Sqlite, accountId: string, authUserId: string): string | undefined {
  return tables(db).filter(name => !retainedTables.has(name) && !name.startsWith(purchaseRecords) && !name.startsWith(community))
    .find(table => columns(db, table).filter(name => /account_?id$|user_?id$/i.test(name))
      .some(name => !!db.prepare(`SELECT 1 FROM ${quote(table)} WHERE ${quote(name)} IN(?,?) LIMIT 1`).get(accountId, authUserId)));
}

export class AccountDeletionExecutor {
  private readonly reported = new Set<string>();
  constructor(private readonly db: Sqlite, private readonly lifecycle: AccountLifecycle,
    private readonly report: AccountDeletionReport = () => {}, private readonly clock: () => number = Date.now) {
    // Overwrite freed pages so removed rows do not linger as readable bytes in the database file.
    db.pragma('secure_delete = ON');
  }

  run(requestId: string): AccountDeletionResult {
    const row = this.request(requestId);
    if (row.phase === 'awaiting_reauthentication') throw new DomainError(409, 'deletion_not_confirmed');
    if (row.phase === 'complete') return Object.freeze({ requestId, complete: true, pendingCategories: [] });
    this.lifecycle.purgeLocal(issueLocalPurgeAuthority(this.lifecycle, { requestId, operationId: `account-deletion:${requestId}` }));
    const result = this.finalize(requestId);
    // Best effort: a busy reader only delays when the log is folded back into the database file.
    try { this.db.pragma('wal_checkpoint(TRUNCATE)'); } catch { /* The next checkpoint covers it. */ }
    return result;
  }

  /** Finishes every interrupted request. One request that fails never holds back another. */
  resume(): void {
    this.attempt(null, () => this.lifecycle.reconcileRestore());
    // Expired sign-in codes can name an address the account no longer uses.
    this.attempt(null, () => { this.db.prepare('DELETE FROM verification WHERE expiresAt<=?').run(this.clock()); });
    this.attempt(null, () => {
      const pending = this.db.prepare("SELECT id FROM account_deletion_requests WHERE phase IN('disabled_pending_purge','purging','pending_external') ORDER BY requested_at_ms,id")
        .all() as { id: string }[];
      for (const row of pending) this.finish(row.id);
    });
  }

  /** Runs one confirmed request. A failure is reported and retried by the next resume, never thrown. */
  finish(requestId: string): void {
    this.attempt(requestId, () => {
      const { complete, pendingCategories } = this.run(requestId);
      if (!complete) this.signal(requestId, `account_deletion_waiting:${pendingCategories.join(',')}`);
    });
  }

  private attempt(requestId: string | null, effect: () => void): void {
    try { effect(); }
    catch (error) { this.signal(requestId, error instanceof DomainError ? error.code : 'account_deletion_interrupted'); }
  }
  // Reports each state once per process, so a request that keeps waiting does not flood the log.
  private signal(requestId: string | null, code: string): void {
    const key = `${requestId}:${code}`;
    if (this.reported.has(key)) return;
    this.reported.add(key); this.report(Object.freeze({ requestId, code }));
  }
  private request(requestId: string): RequestRow {
    const row = this.db.prepare('SELECT id,account_id,phase FROM account_deletion_requests WHERE id=?').get(requestId) as RequestRow | undefined;
    if (!row) throw new DomainError(404, 'not_found');
    return row;
  }

  private finalize(requestId: string): AccountDeletionResult {
    return this.db.transaction(() => {
      const row = this.request(requestId), accountId = row.account_id;
      const evidence = suppressionAuthority(this.db).lookup(accountId);
      const state = this.db.prepare('SELECT f.auth_user_id authUserId,l.state FROM form_accounts f JOIN account_lifecycle l ON l.account_id=f.id WHERE f.id=?')
        .get(accountId) as { authUserId: string; state: string } | undefined;
      // Identity is erased only for the exact account the independent ledger recorded for this request.
      if (row.phase !== 'pending_external' || !state || state.state !== 'disabled' || evidence?.requestId !== requestId || evidence.authUserId !== state.authUserId)
        throw new DomainError(409, 'suppression_required');
      const { authUserId } = state, now = this.clock();
      const linked = !!this.db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId<>'credential' LIMIT 1").get(authUserId);
      this.eraseIdentity(accountId, authUserId, now, linked);
      const purchases = tables(this.db).some(name => name.startsWith(purchaseRecords) && columns(this.db, name).includes('account_id') &&
        !!this.db.prepare(`SELECT 1 FROM ${quote(name)} WHERE account_id=? LIMIT 1`).get(accountId));
      const step = this.db.prepare('UPDATE account_deletion_steps SET status=?,evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category=?');
      const settle = (category: string, status: string) => step.run(status, `account-deletion:${requestId}`, now, requestId, category);
      settle('auth_identity', linked ? 'pending' : 'complete');
      settle('providers', linked ? 'pending' : 'not_applicable');
      settle('purchase_proofs', purchases ? 'retained' : 'not_applicable');
      settle('backups', 'retained');
      // Community owns its retention rules. Deletion finishes here only when Community never stored this account.
      settle('community', communityMentions(this.db, accountId, authUserId) ? 'pending' : 'not_applicable');
      if (!tables(this.db).some(name => name.startsWith('activity_'))) settle('activity', 'not_applicable');
      const pendingCategories = (this.db.prepare('SELECT category,status FROM account_deletion_steps WHERE request_id=? ORDER BY category')
        .all(requestId) as { category: string; status: string }[]).filter(entry => !terminal.has(entry.status)).map(entry => entry.category);
      const complete = pendingCategories.length === 0;
      if (complete) {
        if (residualTable(this.db, accountId, authUserId)) throw new DomainError(503, 'account_deletion_residual_rows');
        this.db.prepare("UPDATE account_deletion_requests SET phase='complete',local_purged_at_ms=?,completed_at_ms=? WHERE id=?").run(now, now, requestId);
      }
      if ((this.db.pragma('foreign_key_check') as unknown[]).length) throw new DomainError(503, 'account_deletion_readback_failed');
      return Object.freeze({ requestId, complete, pendingCategories: Object.freeze(pendingCategories) });
    }).immediate();
  }

  private eraseIdentity(accountId: string, authUserId: string, now: number, linked: boolean): void {
    const user = this.db.prepare('SELECT email,phoneNumber FROM "user" WHERE id=?').get(authUserId) as { email: string; phoneNumber: string | null } | undefined;
    if (!user) throw new DomainError(503, 'account_deletion_identity_missing');
    const email = user.email.toLowerCase(), tombstone = tombstoneEmail(authUserId);
    const verification = this.db.prepare('DELETE FROM verification WHERE identifier=?');
    for (const identifier of [...otpTypes.map(type => `${type}-otp-${email}`), email, ...(user.phoneNumber ? [user.phoneNumber] : [])]) verification.run(identifier);
    // Email-change codes are keyed by "<current>-<new>". Skip one that a longer address of another person also explains.
    this.db.prepare(`DELETE FROM verification WHERE substr(identifier,1,length(@prefix)+length(@email)+1)=@prefix||@email||'-'
      AND NOT EXISTS(SELECT 1 FROM "user" u WHERE u.id<>@id AND length(u.email)>length(@email)
        AND substr(identifier,1,length(@prefix)+length(u.email)+1)=@prefix||lower(u.email)||'-')`).run({ prefix: 'change-email-otp-', email, id: authUserId });
    this.db.prepare('DELETE FROM rateLimit WHERE key=?').run(`form:email-change-password:${authUserId}`);
    this.db.prepare('DELETE FROM account_action_grants WHERE account_id=?').run(accountId);
    this.db.prepare('DELETE FROM session WHERE userId=?').run(authUserId);
    if (linked || user.email === tombstone) return;
    // A closed account's user row rejects updates. Replacing the row keeps the ID that marks the account as deleted.
    this.db.pragma('defer_foreign_keys = ON');
    this.db.prepare('DELETE FROM "user" WHERE id=?').run(authUserId);
    this.db.prepare(`INSERT INTO "user"(id,name,email,emailVerified,image,createdAt,updatedAt,phoneNumber,phoneNumberVerified)
      VALUES(?,'',?,0,NULL,?,?,NULL,NULL)`).run(authUserId, tombstone, now, now);
  }
}
