import { DomainError } from '../errors.js';
import { hasCommunityDeletion } from '../community/account-deletion.js';
import { hash, type Sqlite } from '../storage.js';
import { activityOwnedTables } from '../activity/migration.js';
import { manualRetentionOwnedTables } from '../body/manual-retention-migration.js';
import { bugIntakeOwnedTables, bugIntakePurgeOrder } from '../bug-intake/migration.js';
import { progressComparisonOwnedTables } from '../progress-comparison/migration.js';
import { feedbackOwnedTables } from '../training-feedback/migration.js';
import { usageOwnedTables, usagePurgeOrder } from '../usage-limits/migration.js';
import { lifecycleTableCoverage, moduleDeletions } from './coverage.js';
import { derivedResultTables } from './derived-results.js';
import { suppressionAuthority } from './guards.js';
import { issueLocalPurgeAuthority } from './purge-executor.js';
import { localCoreTables, type AccountLifecycle } from './service.js';
import type { AccountContext, LifecycleAdapter } from './types.js';

// Finishes a confirmed whole-account deletion: scoped local purge, then identity erasure and the completion record in
// one transaction. Every step is synchronous, makes no network call and can be repeated after an interruption.
// External revocation has its own outcome. A local unlink never acknowledges a provider operation.
export type AccountDeletionConfiguration = Readonly<{ acceptRequests: boolean;
  /** Explicit server composition only. The live account-deletion setting does not select this. */
  community?: boolean;
  /** The one ledger this database may be used with. */
  ledgerId: string;
  /** Notes the ledger's length beside the database, so an older copy of the ledger is noticed. Throws unless it is saved. */
  witnessLedger: () => void }>;
export type AccountDeletionOffer = 'offered' | 'passwordRequired' | 'communityHeld' | 'outsideHeld' | 'dataHeld' | 'unavailable';
export type AccountDeletionReport = (event: Readonly<{ requestId: string | null; code: string }>) => void;
type RequestRow = { id: string; account_id: string; phase: string };

const terminal = new Set(['complete', 'retained', 'not_applicable']);
const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

// What stays after a completed deletion: the account ID without a name or email, its deletion record, module markers
// that keep the ID closed, and purchase records, which stay linked to that ID. Any other row that still names the
// account stops completion.
const retainedTables = new Set(['form_accounts', 'account_lifecycle', 'account_deletion_requests', 'usage_suppressions', 'bug_intake_suppression']);
const purchaseRecords = 'apple_purchase_';
const community = 'community_';
export const ledgerBindingTable = 'account_deletion_ledger';
const rebuiltTable = 'account_deletion_rebuilt';
export const ledgerBindingSql = `CREATE TABLE IF NOT EXISTS ${ledgerBindingTable}(id INTEGER PRIMARY KEY CHECK(id=1), ledger TEXT NOT NULL)`;
export const rebuiltSql = `CREATE TABLE ${rebuiltTable}(id INTEGER PRIMARY KEY CHECK(id=1), at_ms INTEGER NOT NULL)`;
const classified = new Set(lifecycleTableCoverage.map(row => row.table));
// What the local purge clears by itself, and what it clears through each module's adapter.
const alwaysCleared = [...localCoreTables, 'apple_purchase_grants', 'phone_challenges', 'account', 'session', 'account_action_grants'];
const clearedBy: Readonly<Record<string, readonly string[]>> = Object.freeze({ ...derivedResultTables, usage_limits: usageOwnedTables,
  bugIntake: bugIntakeOwnedTables, activity: activityOwnedTables, trainingFeedback: feedbackOwnedTables, progressComparison: progressComparisonOwnedTables,
  body: ['body_manual_measurements', 'body_manual_receipts', ...manualRetentionOwnedTables],
  ...Object.fromEntries(moduleDeletions.map(module => [module.category, module.tables])) });
// What another service may still hold, which this server cannot take back. A person cannot finish that, so it must never
// start. A restored backup can still bring it back for a closed account; that request then waits for the operator.
type Outside = Readonly<{ category: string; holds: (db: Sqlite, accountId: string) => boolean; settle: (db: Sqlite, accountId: string) => void }>;
const sentRows = (category: string, table: string, states: string, order: readonly string[]): Outside => ({ category,
  holds: (db, accountId) => tables(db).includes(table) && !!db.prepare(`SELECT 1 FROM ${table} WHERE account_id=? AND state IN(${states}) LIMIT 1`).get(accountId),
  settle: (db, accountId) => { for (const name of order) db.prepare(`DELETE FROM ${name} WHERE ${columns(db, name).includes('account_id') ? 'account_id=?'
    : 'reservation_id IN(SELECT id FROM usage_reservations WHERE account_id=?)'}`).run(accountId); } });
const outside: readonly Outside[] = Object.freeze([
  sentRows('usage_limits', 'usage_reservations', "'dispatching','unknown'", usagePurgeOrder),
  sentRows('bugIntake', 'bug_intake_reports', "'dispatch_unknown','dispatched'", bugIntakePurgeOrder),
  ...moduleDeletions]);

export function tombstoneEmail(authUserId: string): string {
  return `deleted-${hash(`form-deleted-identity-v1:${authUserId}`).slice(0, 40)}@deleted.invalid`;
}

/** Writes the ledger's ID into the database, which can then never be used with another ledger. */
export function bindLedger(db: Sqlite, ledgerId: string): void {
  db.transaction(() => {
    db.exec(ledgerBindingSql);
    db.prepare(`INSERT INTO ${ledgerBindingTable} VALUES(1,?) ON CONFLICT(id) DO NOTHING`).run(ledgerId);
    if (db.prepare(`SELECT ledger FROM ${ledgerBindingTable}`).pluck().get() !== ledgerId) throw new Error('This database uses another account deletion ledger.');
  }).immediate();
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
/** Columns that can hold an account: any reference to an account or user row, whatever its name, and the usual names. */
function accountColumns(db: Sqlite, table: string): string[] {
  const references = db.prepare("SELECT \"from\" name FROM pragma_foreign_key_list(?) WHERE \"table\" IN('form_accounts','user')").all(table) as { name: string }[];
  return [...new Set([...references.map(row => row.name), ...columns(db, table).filter(name => /account_?id$|user_?id$/i.test(name))])];
}
/** Nobody has said what deletion does with this table's rows, so no deletion can claim to have covered them. */
export function unclassifiedTable(db: Sqlite): string | undefined {
  return tables(db).find(name => !classified.has(name));
}
function residualTable(db: Sqlite, accountId: string, authUserId: string, cleared?: ReadonlySet<string>): string | undefined {
  return tables(db).filter(name => !retainedTables.has(name) && !name.startsWith(purchaseRecords) &&
    (!cleared || (!cleared.has(name) && !name.startsWith(community))))
    .find(table => accountColumns(db, table)
      .some(name => !!db.prepare(`SELECT 1 FROM ${quote(table)} WHERE ${quote(name)} IN(?,?) LIMIT 1`).get(accountId, authUserId)));
}

/** Check again inside the closing transaction. Only a bound Community eraser can release its hold. */
export function deletionOffer(db: Sqlite, accountId: string, authUserId: string, adapters: readonly LifecycleAdapter[], canVerify: boolean): AccountDeletionOffer {
  if (!canVerify) return 'passwordRequired';
  if (unclassifiedTable(db)) return 'dataHeld';
  if (!hasCommunityDeletion(db, adapters) && communityMentions(db, accountId, authUserId)) return 'communityHeld';
  const cleared = new Set([...alwaysCleared, ...adapters.flatMap(adapter => clearedBy[adapter.category] ?? [])]);
  if (residualTable(db, accountId, authUserId, cleared)) return 'dataHeld';
  return outside.some(entry => entry.holds(db, accountId)) ? 'outsideHeld' : 'offered';
}

/** The default remains read-only. The closed account itself already blocks every Community action. */
export function createCommunityHoldAdapter(db: Sqlite): LifecycleAdapter {
  const named = (accountId: string) => {
    const row = db.prepare('SELECT auth_user_id authUserId FROM form_accounts WHERE id=?').get(accountId) as { authUserId: string } | undefined;
    return communityMentions(db, accountId, row?.authUserId ?? accountId);
  };
  const held = { status: 'pending', reason: 'community_retention_undecided' } as const, complete = { status: 'complete' } as const;
  return Object.freeze({ category: 'community',
    inventory: (context: AccountContext) => ({ category: 'community', ...(named(context.accountId) ? held : { ...complete, count: 0 }) }),
    export: (context: AccountContext) => ({ category: 'community', ...(named(context.accountId) ? held : complete) }),
    suppress: () => complete, verifySuppressed: () => complete,
    purge: (_requestId: string, accountId: string) => named(accountId) ? held : complete,
  } satisfies LifecycleAdapter);
}

export class AccountDeletionExecutor {
  private readonly reported = new Set<string>();
  // Starts true, so a restart also repeats a cleanup that the last process could not finish.
  private logUncleared = true;
  /** The rebuilt file is only complete once the log is emptied into it. Until that is recorded, every start rebuilds again. */
  private rebuilding: boolean;
  constructor(private readonly db: Sqlite, private readonly lifecycle: AccountLifecycle, private readonly configuration: AccountDeletionConfiguration,
    private readonly report: AccountDeletionReport = () => {}, private readonly clock: () => number = Date.now) {
    // Rows removed from now on are overwritten, because the database was opened that way.
    if (db.pragma('secure_delete', { simple: true }) !== 1) throw new Error('Account deletion needs a database that overwrites removed rows.');
    bindLedger(db, configuration.ledgerId);
    // Rows removed before that can still be readable in the file, so it is rebuilt once. A restored backup from that time is too.
    this.rebuilding = !tables(db).includes(rebuiltTable);
    if (this.rebuilding) db.exec('VACUUM');
  }

  /** Removes everything except what is kept, and returns the categories that still wait. */
  private run(requestId: string): readonly string[] {
    const row = this.request(requestId);
    if (row.phase === 'awaiting_reauthentication') throw new DomainError(409, 'deletion_not_confirmed');
    if (row.phase === 'complete') return [];
    // A restored backup can bring back an account that is already closed. The same holds apply before removing anything.
    const { authUserId } = this.db.prepare('SELECT auth_user_id authUserId FROM form_accounts WHERE id=?').get(row.account_id) as { authUserId: string };
    if (!hasCommunityDeletion(this.db, this.lifecycle.adapters) && communityMentions(this.db, row.account_id, authUserId)) return ['community'];
    if (unclassifiedTable(this.db)) throw new DomainError(503, 'account_deletion_unclassified_table');
    // Without the note, an old ledger put back later could reopen this account unnoticed.
    this.saveNote();
    this.lifecycle.purgeLocal(issueLocalPurgeAuthority(this.lifecycle, { requestId, operationId: `account-deletion:${requestId}` }));
    this.logUncleared = true;
    return this.erase(requestId);
  }
  /** The write lock keeps two servers from saving the note out of order. */
  private saveNote(): void {
    try { this.db.transaction(() => this.configuration.witnessLedger()).immediate(); }
    catch { throw new DomainError(503, 'account_deletion_note_not_saved'); }
  }
  /** Empties the database log, which can still hold removed rows. A busy reader prevents it. */
  private clearLog(): void {
    if (!this.logUncleared) return;
    const [state] = this.db.pragma('wal_checkpoint(TRUNCATE)') as { busy: number }[];
    if (state?.busy !== 0) throw new DomainError(503, 'account_deletion_log_not_cleared');
    this.logUncleared = false;
    if (!this.rebuilding) return;
    this.db.transaction(() => { this.db.exec(rebuiltSql);
      this.db.prepare(`INSERT INTO ${rebuiltTable} VALUES(1,?)`).run(this.clock()); }).immediate();
    this.rebuilding = false;
  }
  /** Requests whose rows are gone are finished only once the log is empty too. Otherwise the next resume tries again. */
  private settle(requestIds: readonly string[]): void {
    this.attempt(null, () => {
      this.clearLog();
      for (const requestId of requestIds) this.attempt(requestId, () => this.complete(requestId));
    });
  }

  /** Finishes every interrupted request. One request that fails never holds back another. */
  resume(): void {
    this.attempt(null, () => this.saveNote());
    this.attempt(null, () => { for (const { requestId, code } of this.lifecycle.reconcileRestore()) this.signal(requestId, code); });
    this.attempt(null, () => this.eraseUnmapped());
    // Expired sign-in codes can name an address the account no longer uses.
    this.attempt(null, () => { this.db.prepare('DELETE FROM verification WHERE expiresAt<=?').run(this.clock()); });
    this.attempt(null, () => {
      const pending = this.db.prepare("SELECT id FROM account_deletion_requests WHERE phase IN('disabled_pending_purge','purging','pending_external') ORDER BY requested_at_ms,id")
        .all() as { id: string }[];
      this.settle(pending.map(row => row.id).filter(id => this.remove(id)));
    });
  }

  /** After the operator has dealt with what another service held, removes the rows kept as the record of it and carries on. */
  settleElsewhere(requestId: string): Readonly<{ settled: readonly string[]; finished: boolean }> {
    const settled = this.db.transaction(() => {
      const row = this.db.prepare('SELECT r.account_id accountId,f.auth_user_id authUserId FROM account_deletion_requests r JOIN form_accounts f ON f.id=r.account_id WHERE r.id=?')
        .get(requestId) as { accountId: string; authUserId: string } | undefined;
      const closed = row && suppressionAuthority(this.db).lookup(row.accountId);
      // The same proof as for erasing: these rows belong to the exact person the ledger closed for this request.
      if (!row || closed?.requestId !== requestId || closed.accountId !== row.accountId || closed.authUserId !== row.authUserId)
        throw new Error('No confirmed deletion has this request ID.');
      const waiting = outside.filter(entry => entry.holds(this.db, row.accountId));
      for (const entry of waiting) entry.settle(this.db, row.accountId);
      return waiting.map(entry => entry.category);
    }).immediate();
    this.finish(requestId);
    return Object.freeze({ settled, finished: this.request(requestId).phase === 'complete' });
  }

  /** Runs one confirmed request. A failure is reported and retried by the next resume, never thrown. */
  finish(requestId: string): void { if (this.remove(requestId)) this.settle([requestId]); }
  /** Returns whether everything this server can remove is gone. */
  private remove(requestId: string): boolean {
    let removed = false;
    this.attempt(requestId, () => {
      const pendingCategories = this.run(requestId);
      removed = pendingCategories.length === 0;
      if (!removed) this.signal(requestId, `account_deletion_waiting:${pendingCategories.join(',')}`);
    });
    return removed;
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

  private erase(requestId: string): readonly string[] {
    return this.db.transaction(() => {
      const row = this.request(requestId), accountId = row.account_id;
      const evidence = suppressionAuthority(this.db).lookup(accountId);
      const state = this.db.prepare('SELECT f.auth_user_id authUserId,l.state FROM form_accounts f JOIN account_lifecycle l ON l.account_id=f.id WHERE f.id=?')
        .get(accountId) as { authUserId: string; state: string } | undefined;
      // Identity is erased only for the exact account the independent ledger recorded for this request.
      if (row.phase !== 'pending_external' || !state || state.state !== 'disabled' || evidence?.requestId !== requestId ||
        evidence.accountId !== accountId || evidence.authUserId !== state.authUserId)
        throw new DomainError(409, 'suppression_required');
      const { authUserId } = state, now = this.clock();
      // Restore can bring back the original sign-in without the proof or Apple queue.
      // Never trust its saved tokens. Remove only supported local links for the suppressed identity.
      const apple = this.db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId='apple'").get(authUserId);
      if (apple) this.db.prepare(`INSERT OR IGNORE INTO account_deletion_apple(request_id,expires_at_ms,outcome)
        VALUES(?,?,'material_missing')`).run(requestId, now);
      const unlinked = this.db.prepare("DELETE FROM account WHERE userId=? AND providerId IN ('apple','google','facebook')").run(authUserId).changes;
      const linked = !!this.db.prepare("SELECT 1 FROM account WHERE userId=? AND providerId<>'credential' LIMIT 1").get(authUserId);
      this.eraseIdentity(accountId, authUserId, now, linked);
      const purchases = tables(this.db).some(name => name.startsWith(purchaseRecords) && columns(this.db, name).includes('account_id') &&
        !!this.db.prepare(`SELECT 1 FROM ${quote(name)} WHERE account_id=? LIMIT 1`).get(accountId));
      const step = this.db.prepare('UPDATE account_deletion_steps SET status=?,evidence_ref=?,updated_at_ms=? WHERE request_id=? AND category=?');
      const settle = (category: string, status: string) => step.run(status, `account-deletion:${requestId}`, now, requestId, category);
      settle('auth_identity', linked ? 'pending' : 'complete');
      if (linked || unlinked) settle('providers', linked ? 'pending' : 'complete');
      else this.db.prepare(`UPDATE account_deletion_steps SET status='not_applicable',updated_at_ms=?
        WHERE request_id=? AND category='providers' AND status<>'complete'`).run(now, requestId);
      settle('purchase_proofs', purchases ? 'retained' : 'not_applicable');
      settle('backups', 'retained');
      // Preserve the qualified adapter's purge and readback result, including any failure.
      if (!hasCommunityDeletion(this.db, this.lifecycle.adapters))
        settle('community', communityMentions(this.db, accountId, authUserId) ? 'pending' : 'not_applicable');
      if (!tables(this.db).some(name => name.startsWith('activity_'))) settle('activity', 'not_applicable');
      const pendingCategories = (this.db.prepare('SELECT category,status FROM account_deletion_steps WHERE request_id=? ORDER BY category')
        .all(requestId) as { category: string; status: string }[]).filter(entry => !terminal.has(entry.status)).map(entry => entry.category);
      if (!pendingCategories.length) {
        this.assertNothingLeft(accountId, authUserId);
        // The database log can still hold the name and email until complete() has seen it emptied.
        settle('auth_identity', 'pending');
      }
      return Object.freeze(pendingCategories);
    }).immediate();
  }
  private assertNothingLeft(accountId: string, authUserId: string): void {
    if (residualTable(this.db, accountId, authUserId)) throw new DomainError(503, 'account_deletion_residual_rows');
    if ((this.db.pragma('foreign_key_check') as unknown[]).length) throw new DomainError(503, 'account_deletion_readback_failed');
  }
  private complete(requestId: string): void {
    this.db.transaction(() => {
      const row = this.request(requestId), now = this.clock();
      if (row.phase === 'complete') return;
      const authUserId = this.db.prepare('SELECT auth_user_id FROM form_accounts WHERE id=?').pluck().get(row.account_id) as string;
      const erased = this.db.prepare('SELECT email FROM "user" WHERE id=?').pluck().get(authUserId) === tombstoneEmail(authUserId);
      if (row.phase !== 'pending_external' || !erased) throw new DomainError(409, 'suppression_required');
      this.assertNothingLeft(row.account_id, authUserId);
      this.db.prepare("UPDATE account_deletion_steps SET status='complete',updated_at_ms=? WHERE request_id=? AND category='auth_identity'").run(now, requestId);
      this.db.prepare("UPDATE account_deletion_requests SET phase='complete',local_purged_at_ms=?,completed_at_ms=? WHERE id=?").run(now, now, requestId);
    }).immediate();
  }

  /** A backup made between sign-up and first use holds a closed account's sign-in without its account row. */
  private eraseUnmapped(): void {
    this.db.transaction(() => suppressionAuthority(this.db).reconcileRestore(entry => {
      const orphan = this.db.prepare('SELECT 1 FROM "user" u WHERE u.id=? AND NOT EXISTS(SELECT 1 FROM form_accounts f WHERE f.id=? OR f.auth_user_id=u.id)')
        .get(entry.authUserId, entry.accountId);
      if (orphan) this.eraseIdentity(entry.accountId, entry.authUserId, this.clock(), false);
    })).immediate();
  }

  /** Codes sent to this account's address. Anything that could be another person's code is left to expire, and resume then clears it. */
  private discardEmailCodes(authUserId: string, email: string): void {
    const code = this.db.prepare('DELETE FROM verification WHERE identifier=?');
    for (const type of ['email-verification', 'sign-in', 'forget-password']) code.run(`${type}-otp-${email}`);
    // Email-change codes are named "<current>-<new>". Hyphens can make one name fit two current addresses.
    const starts = (address: string) => `substr(identifier,1,length(@prefix)+length(${address})+1)=@prefix||lower(${address})||'-'`;
    this.db.prepare(`DELETE FROM verification WHERE ${starts('@email')} AND NOT EXISTS(SELECT 1 FROM "user" u WHERE u.id<>@id AND ${starts('u.email')})`)
      .run({ prefix: 'change-email-otp-', email, id: authUserId });
  }

  private eraseIdentity(accountId: string, authUserId: string, now: number, linked: boolean): void {
    const user = this.db.prepare('SELECT email,phoneNumber FROM "user" WHERE id=?').get(authUserId) as { email: string; phoneNumber: string | null } | undefined;
    if (!user) throw new DomainError(503, 'account_deletion_identity_missing');
    const tombstone = tombstoneEmail(authUserId);
    this.discardEmailCodes(authUserId, user.email.toLowerCase());
    if (user.phoneNumber) this.db.prepare('DELETE FROM verification WHERE identifier=?').run(user.phoneNumber);
    this.db.prepare('DELETE FROM rateLimit WHERE key=?').run(`form:email-change-password:${authUserId}`);
    this.db.prepare('DELETE FROM account_action_grants WHERE account_id=?').run(accountId);
    this.db.prepare('DELETE FROM session WHERE userId=?').run(authUserId);
    // Password checks are counted per session. A count whose session is gone limits nobody. Counts per network address stay.
    this.db.prepare("DELETE FROM rateLimit WHERE key LIKE 'form-action:%' AND NOT EXISTS(SELECT 1 FROM session s WHERE rateLimit.key='form-action:'||s.id)").run();
    if (linked || user.email === tombstone) return;
    // A closed account's user row rejects updates. Replacing the row keeps the ID that marks the account as deleted.
    this.db.pragma('defer_foreign_keys = ON');
    this.db.prepare('DELETE FROM "user" WHERE id=?').run(authUserId);
    this.db.prepare(`INSERT INTO "user"(id,name,email,emailVerified,image,createdAt,updatedAt,phoneNumber,phoneNumberVerified)
      VALUES(?,'',?,0,NULL,?,?,NULL,NULL)`).run(authUserId, tombstone, now, now);
  }
}
