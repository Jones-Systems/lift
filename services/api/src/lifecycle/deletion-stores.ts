import { DomainError } from '../errors.js';
import type { Sqlite } from '../storage.js';
import type { LifecycleAdapter, LifecycleResult } from './types.js';

// Per-store registry for simple account-owned tables. A module that adds per-user rows keyed by the Form
// account id registers one entry here; whole-account deletion then purges it, the server mounts it
// automatically when its tables exist, and its category becomes purge-qualified.
//
// Rules for an entry (enforced by validateAccountDeletionStores and the deletion tests):
// - every table is owned by this module and every listed row belongs to exactly one Form account;
// - list child tables before parents so foreign keys hold during deletion;
// - the purge is `DELETE FROM <table> WHERE <accountColumn>=?` with the deleting account id only.
// Data shared between users (group content, moderation records, billing proofs) needs its own
// LifecycleAdapter and an explicit retention decision instead of an entry here.
export type AccountDeletionStoreTable = Readonly<{ table: string; accountColumn: string }>;
export type AccountDeletionStore = Readonly<{ category: string; tables: readonly AccountDeletionStoreTable[] }>;

export const accountDeletionStores: readonly AccountDeletionStore[] = Object.freeze([
  // { category: 'exampleModule', tables: [{ table: 'example_child', accountColumn: 'account_id' }, { table: 'example', accountColumn: 'account_id' }] },
]);

const identifier = /^[a-z][a-z0-9_]{0,62}$/;
const categoryPattern = /^[a-z][A-Za-z0-9_]{1,63}$/;
// Categories owned by existing adapters or by the core purge; a registry entry must not shadow them.
const reserved = new Set(['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers',
  'activity', 'community', 'usage_limits', 'bugIntake', 'trainingFeedback', 'progressComparison', 'body']);
// Core Better Auth, account and lifecycle tables are purged or retained by the core path only.
const protectedTables = new Set(['user', 'session', 'account', 'verification', 'ratelimit', 'form_accounts', 'account_lifecycle',
  'account_deletion_requests', 'account_deletion_steps', 'account_action_grants', 'form_migrations']);

export function validateAccountDeletionStores(stores: readonly AccountDeletionStore[]): readonly AccountDeletionStore[] {
  const categories = new Set<string>(), tables = new Set<string>();
  for (const store of stores) {
    if (!categoryPattern.test(store?.category ?? '') || reserved.has(store.category) || categories.has(store.category) ||
        !Array.isArray(store.tables) || store.tables.length === 0) throw new DomainError(503, 'account_deletion_store_invalid');
    categories.add(store.category);
    for (const entry of store.tables) {
      if (!identifier.test(entry?.table ?? '') || !identifier.test(entry?.accountColumn ?? '') || tables.has(entry.table) ||
          protectedTables.has(entry.table.toLowerCase()) || entry.table.startsWith('sqlite_'))
        throw new DomainError(503, 'account_deletion_store_invalid');
      tables.add(entry.table);
    }
  }
  return stores;
}
export function registeredStoreCategories(stores: readonly AccountDeletionStore[] = accountDeletionStores): readonly string[] {
  return Object.freeze(validateAccountDeletionStores(stores).map(store => store.category));
}

function installed(db: Sqlite, table: string): boolean {
  return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
}
function columnExists(db: Sqlite, table: string, column: string): boolean {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some(row => row.name === column);
}

export function createAccountStoreAdapter(db: Sqlite, store: AccountDeletionStore): LifecycleAdapter {
  validateAccountDeletionStores([store]);
  for (const entry of store.tables)
    if (!installed(db, entry.table) || !columnExists(db, entry.table, entry.accountColumn)) throw new DomainError(503, 'account_deletion_store_schema_mismatch');
  const rows = (accountId: string) => store.tables.reduce((total, entry) =>
    total + (db.prepare(`SELECT count(*) n FROM ${entry.table} WHERE ${entry.accountColumn}=?`).get(accountId) as { n: number }).n, 0);
  const complete: LifecycleResult = { status: 'complete' };
  const adapter: LifecycleAdapter = {
    category: store.category,
    inventory: context => ({ category: store.category, status: 'complete', count: rows(context.accountId) }),
    // Registry stores carry no export mapping; the export manifest reports the section as unavailable.
    export: () => ({ category: store.category, status: 'unavailable', reason: 'registry_store_export_not_mapped' }),
    // Access is already denied by the canonical active-write guard once the account is suppressed.
    suppress: () => complete,
    verifySuppressed: () => complete,
    purge: (_requestId, accountId) => {
      if (typeof accountId !== 'string' || accountId.length === 0) throw new DomainError(503, 'account_deletion_store_scope_required');
      let count = 0;
      for (const entry of store.tables) count += db.prepare(`DELETE FROM ${entry.table} WHERE ${entry.accountColumn}=?`).run(accountId).changes;
      if (rows(accountId) !== 0) throw new DomainError(503, 'account_deletion_store_readback_failed');
      return { status: 'complete', count };
    },
  };
  return Object.freeze(adapter);
}

// Mount every registered store whose tables are installed. A partially installed store is refused rather
// than silently skipped, so deletion never reports complete while some of its rows survive.
export function mountedAccountStoreAdapters(db: Sqlite, stores: readonly AccountDeletionStore[] = accountDeletionStores): readonly LifecycleAdapter[] {
  return validateAccountDeletionStores(stores).flatMap(store => {
    const present = store.tables.filter(entry => installed(db, entry.table)).length;
    if (present === 0) return [];
    if (present !== store.tables.length) throw new DomainError(503, 'account_deletion_store_incomplete');
    return [createAccountStoreAdapter(db, store)];
  });
}
