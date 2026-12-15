import { createHash } from 'node:crypto';
import type { Migration, Sqlite } from '../storage.js';
import { openStorage } from '../storage.js';
import { DomainError } from '../errors.js';
import { prepareCached } from '../lifecycle/guards.js';
import { selectSourceActionReauthenticationMigrations, assertSourceActionReauthenticationSelection,
  assertActionReauthenticationPreflight, sourceActionReauthenticationExpectedHistory } from '../lifecycle/reauthentication-source-migrations.js';
import { assertActionReauthenticationSchema } from '../lifecycle/reauthentication-migration.js';
import { assertProviderRevocationSchema } from '../lifecycle/providers/outbox-migration.js';
import { assertLifecycleEvidenceSchema } from '../lifecycle/evidence-store.js';
import { sourceSubscriptionStatusMigration, assertSubscriptionStatusSchema } from './status-migration.js';
import type { SourceMigrationReceipt } from '../integration/account-modules/migrations.js';

export type SourceSubscriptionStatusSelection = 'selected-subscription-status-27';
export type SourceSubscriptionStatusConfiguration = Readonly<{ mode: 'source-only'; cohort: 'subscription-status-v1' }>;
export function assertSourceSubscriptionStatusConfiguration(c: SourceSubscriptionStatusConfiguration): void {
  if (!c || Object.keys(c).sort().join(',') !== 'cohort,mode' || c.mode !== 'source-only' || c.cohort !== 'subscription-status-v1')
    throw new DomainError(503, 'subscription_status_configuration_required');
}
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const sourceSubscriptionStatusMigrations: readonly Migration[] = Object.freeze(
  [...selectSourceActionReauthenticationMigrations(), Object.freeze({ ...sourceSubscriptionStatusMigration })],
);
export const sourceSubscriptionStatusExpectedHistory: readonly SourceMigrationReceipt[] = Object.freeze([
  ...sourceActionReauthenticationExpectedHistory,
  Object.freeze({ version: sourceSubscriptionStatusMigration.version, checksum: digest(sourceSubscriptionStatusMigration.sql) }),
]);
export function selectSourceSubscriptionStatusMigrations(): readonly Migration[] {
  return sourceSubscriptionStatusMigrations;
}
export function assertSourceSubscriptionStatusSelection(selected: readonly Migration[]): void {
  if (selected.length !== 27 || selected.some((m, i) => {
    const expected = sourceSubscriptionStatusMigrations[i]!;
    if (m.version !== i + 1) return true;
    const sql = m.sql;
    return sql !== expected.sql && digest(sql) !== sourceSubscriptionStatusExpectedHistory[i]!.checksum;
  }))
    throw new Error('subscription_status_selection_invalid');
  assertSourceActionReauthenticationSelection(selected.slice(0, 26));
}
export function assertSourceSubscriptionStatusHistory(rows: readonly {version:number; checksum:string}[], complete = false): void {
  if (rows.length > 27 || (complete && rows.length !== 27))
    throw new Error('subscription_status_history_invalid');
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const expected = sourceSubscriptionStatusExpectedHistory[i]!;
    if (r.version !== expected.version || r.checksum !== expected.checksum)
      throw new Error('subscription_status_history_invalid');
  }
}
export function assertSubscriptionStatusPreflight(db: Sqlite, selected: boolean): void {
  const hasMigrations = !!prepareCached(db, "SELECT 1 FROM sqlite_master WHERE type='table' AND name='form_migrations'").get();
  if (!selected) {
    if (hasMigrations && prepareCached(db, 'SELECT 1 FROM form_migrations WHERE version=27 LIMIT 1').get())
      throw new DomainError(503, 'subscription_status_selection_required');
    return; // Legacy optional reconciliation remains owned by its old cohort.
  }
  const rows = hasMigrations
    ? prepareCached(db, 'SELECT version,checksum FROM form_migrations ORDER BY version').all() as {version:number; checksum:string}[] : [];
  const installed = rows.some(r => r.version === 27);
  assertSourceSubscriptionStatusHistory(rows);
  const schemaRows = prepareCached(db, "SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT GLOB 'sqlite_*'").all() as
    { type: string; name: string; tbl_name: string; sql: string | null }[];
  assertSubscriptionStatusSchema(db, installed, schemaRows);
  assertLifecycleEvidenceSchema(db, rows.length >= 24, schemaRows);
  assertProviderRevocationSchema(db, rows.length >= 25, schemaRows);
  assertActionReauthenticationSchema(db, rows.length >= 26, schemaRows);
  if (installed) return;
  if (rows.length < 26) assertActionReauthenticationPreflight(db, true);
  for (const table of ['account_provider_revocation_intents','account_action_challenges','account_action_proof_consumptions']) {
    if (prepareCached(db, "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table) && prepareCached(db, `SELECT 1 FROM ${table} LIMIT 1`).get())
      throw new DomainError(503, 'subscription_status_upgrade_held');
  }
}
export async function openSourceSubscriptionStatusStorage(path: string, configuration: SourceSubscriptionStatusConfiguration) {
  assertSourceSubscriptionStatusConfiguration(configuration);
  return openStorage(path, selectSourceSubscriptionStatusMigrations(), 'selected-migration-22', 'selected-migration-23',
    'selected-lifecycle-evidence-24', 'selected-provider-revocation-25', 'selected-action-reauthentication-26', 'selected-subscription-status-27');
}
