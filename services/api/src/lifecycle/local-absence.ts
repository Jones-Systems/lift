import type { Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { prepareCached } from './guards.js';
import { activityOwnedTables } from '../activity/migration.js';
import { progressComparisonOwnedTables } from '../progress-comparison/migration.js';
import { feedbackOwnedTables } from '../training-feedback/migration.js';
import { bugIntakeOwnedTables } from '../bug-intake/migration.js';
import { manualRetentionOwnedTables } from '../body/manual-retention-migration.js';
import { usageOwnedTables } from '../usage-limits/migration.js';
import type { LifecycleAdapter } from './types.js';

// Adapted from the per-store registry in Jones-Systems/lift 8b4201a181df0f8ef5e39c577cd4a1b8a7bb7acf.
// The registry qualifies readback only. Each owner keeps its guarded purge and holds.
const usageChildren = ['usage_charges', 'usage_dispatches', 'usage_economics'];
const owners = {
  'activity-owned-v1': { category: 'activity', tables: activityOwnedTables,
    receipts: "SELECT 1 FROM command_receipts WHERE account_id=? AND operation LIKE 'activity.%' LIMIT 1" },
  'progress-comparison-owned-v1': { category: 'progressComparison', tables: progressComparisonOwnedTables,
    receipts: "SELECT 1 FROM command_receipts WHERE account_id=? AND operation IN ('progressComparison.confirm','progressComparison.withdraw') LIMIT 1" },
  'training-feedback-owned-v1': { category: 'trainingFeedback', tables: feedbackOwnedTables, receipts: null },
  'body-owned-v1': { category: 'body', tables: ['body_manual_measurements', 'body_manual_receipts', ...manualRetentionOwnedTables], receipts: null },
  // Restore recreates the two access-control markers. verifySuppressed checks them
  // separately from payload absence, including when there is no payload left.
  'bug-intake-payload-v1': { category: 'bugIntake', tables: bugIntakeOwnedTables.filter(table => table !== 'bug_intake_suppression'), receipts: null },
  'usage-payload-v1': { category: 'usage_limits', tables: usageOwnedTables.filter(table => table !== 'usage_suppressions' && !usageChildren.includes(table)),
    receipts: null },
} as const;
type Owner = keyof typeof owners;
declare const absenceBrand: unique symbol;
export type SourceLifecycleLocalAbsenceReader = Readonly<{ [absenceBrand]: true }>;
type Binding = Readonly<{ db: Sqlite; adapter: LifecycleAdapter; owner: Owner; category: string }>;
const bindings = new WeakMap<SourceLifecycleLocalAbsenceReader, Binding>();
function held(): never { throw new DomainError(503, 'lifecycle_local_absence_held'); }

// The source26 composition requires the entire installed set. Community stays
// mounted for suppression and deliberately has no local purge qualification.
export function bindSourceClosureReaders(db: Sqlite, adapters: readonly LifecycleAdapter[]): readonly SourceLifecycleLocalAbsenceReader[] {
  const mounted = new Map(adapters.map(adapter => [adapter.category, adapter]));
  const entries = Object.keys(owners) as Owner[];
  if (mounted.size !== adapters.length || mounted.size !== entries.length + 1 || !mounted.has('community')) held();
  const tables = new Set<string>();
  function requireColumn(table: string, column: string): void {
    if (!/^[a-z][a-z0-9_]{0,62}$/.test(table) || tables.has(table) ||
      !db.prepare("SELECT 1 FROM main.sqlite_master WHERE type='table' AND name=?").get(table) ||
      !(db.prepare(`PRAGMA main.table_info(${table})`).all() as { name: string }[]).some(row => row.name === column)) held();
    tables.add(table);
  }
  for (const table of usageChildren) requireColumn(table, 'reservation_id');
  for (const table of ['usage_suppressions', 'bug_intake_suppression']) requireColumn(table, 'account_id');
  return Object.freeze(entries.map(owner => {
    const { category, tables } = owners[owner], adapter = mounted.get(category);
    if (!adapter) held();
    for (const table of tables) requireColumn(table, 'account_id');
    return bindReader(db, adapter, owner);
  }));
}

// The original selectors must not grant the additional readers individually.
export function bindSourceLifecycleLocalAbsenceReader(db: Sqlite, adapter: LifecycleAdapter,
  owner: 'activity-owned-v1' | 'progress-comparison-owned-v1' | 'training-feedback-owned-v1'): SourceLifecycleLocalAbsenceReader {
  if (!['activity-owned-v1', 'progress-comparison-owned-v1', 'training-feedback-owned-v1'].includes(owner)) held();
  return bindReader(db, adapter, owner);
}

// Trusted composition selects an exact owner inventory and adapter; category names alone grant no readback qualification.
function bindReader(db: Sqlite, adapter: LifecycleAdapter, owner: Owner): SourceLifecycleLocalAbsenceReader {
  if (!db.open || !Object.hasOwn(owners, owner) || adapter.category !== owners[owner].category) held();
  const reader = Object.freeze(Object.create(null)) as SourceLifecycleLocalAbsenceReader;
  bindings.set(reader, Object.freeze({ db, adapter, owner, category: adapter.category }));
  return reader;
}
export function sourceLifecycleLocalAbsenceReadback(db: Sqlite, adapters: readonly LifecycleAdapter[], readers: readonly SourceLifecycleLocalAbsenceReader[]) {
  const selected = new Map<string, Binding>();
  for (const reader of readers) {
    const bound = bindings.get(reader);
    if (!bound || bound.db !== db || !adapters.includes(bound.adapter) || bound.adapter.category !== bound.category || selected.has(bound.category)) held();
    selected.set(bound.category, bound);
  }
  return Object.freeze({
    qualified: (category: string) => selected.has(category),
    absent(accountId: string, category: string): boolean {
      const bound = selected.get(category);
      if (!bound || !db.open || !db.inTransaction) return false;
      const owner = owners[bound.owner];
      try {
        // Usage children have no account column. Their non-null foreign keys
        // plus an absent reservation prove no such children remain for the owner.
        if (bound.owner === 'usage-payload-v1' && usageChildren.some(table =>
          db.prepare(`PRAGMA main.foreign_key_check(${table})`).get())) return false;
        return !owner.tables.some(table => prepareCached(db, `SELECT 1 FROM ${table} WHERE account_id=? LIMIT 1`).get(accountId)) &&
          (owner.receipts === null || !prepareCached(db, owner.receipts).get(accountId));
      } catch { return false; }
    },
  });
}
