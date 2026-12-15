import { createHash } from 'node:crypto';
import type { Migration, Sqlite } from '../storage.js';
import { DomainError } from '../errors.js';
import { prepareCached } from './guards.js';
import { selectSourceProviderRevocationMigrations, assertSourceProviderRevocationSelection,
  sourceProviderRevocationExpectedHistory } from './providers/source-migrations.js';
import { sourceActionReauthenticationMigration, assertActionReauthenticationSchema } from './reauthentication-migration.js';
import type { SourceMigrationHistoryDigests, SourceMigrationReceipt } from '../integration/account-modules/migrations.js';

const digest = (sql: string) => createHash('sha256').update(sql).digest('hex');
const sourceActionReauthenticationMigrations: readonly Migration[] = Object.freeze(
  [...selectSourceProviderRevocationMigrations(), Object.freeze({ ...sourceActionReauthenticationMigration })],
);
export const sourceActionReauthenticationExpectedHistory: readonly SourceMigrationReceipt[] = Object.freeze([
  ...sourceProviderRevocationExpectedHistory,
  Object.freeze({ version: sourceActionReauthenticationMigration.version, checksum: digest(sourceActionReauthenticationMigration.sql) }),
]);
export function selectSourceActionReauthenticationMigrations(_digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  return sourceActionReauthenticationMigrations;
}
export function assertSourceActionReauthenticationSelection(selected: readonly Migration[]): void {
  if (selected.length !== 26 || selected.some((entry, index) => {
    const expected = sourceActionReauthenticationMigrations[index]!;
    if (entry.version !== index + 1) return true;
    const sql = entry.sql;
    return sql !== expected.sql && digest(sql) !== sourceActionReauthenticationExpectedHistory[index]!.checksum;
  }))
    throw new Error('action_reauthentication_selection_invalid');
  assertSourceProviderRevocationSelection(selected.slice(0, 25));
}
export function assertSourceActionReauthenticationHistory(applied: readonly { version: number; checksum: string }[], complete = false,
  _digests?: SourceMigrationHistoryDigests): void {
  if (applied.length > 26 || (complete && applied.length !== 26))
    throw new Error('action_reauthentication_history_invalid');
  for (let index = 0; index < applied.length; index++) {
    const entry = applied[index]!;
    const expected = sourceActionReauthenticationExpectedHistory[index]!;
    if (entry.version !== expected.version || entry.checksum !== expected.checksum)
      throw new Error('action_reauthentication_history_invalid');
  }
}
// Schema-bound Source25 intents cannot be adopted across the new all-schema digest.
export function assertActionReauthenticationPreflight(db: Sqlite, selected: boolean): void {
  const exists = !!prepareCached(db, "SELECT 1 FROM sqlite_master WHERE type='table' AND name='form_migrations'").get();
  if (!selected) {
    const installed = exists && !!prepareCached(db, 'SELECT 1 FROM form_migrations WHERE version=26 LIMIT 1').get();
    assertActionReauthenticationSchema(db, false);
    if (installed) throw new DomainError(503, 'action_reauthentication_selection_required');
    return;
  }
  const history = exists ? prepareCached(db, 'SELECT version,checksum FROM form_migrations ORDER BY version').all() as
    { version: number; checksum: string }[] : [];
  const installed = history.some(row => row.version === 26);
  assertActionReauthenticationSchema(db, installed);
  assertSourceActionReauthenticationHistory(history);
  if (!installed && prepareCached(db, "SELECT 1 FROM sqlite_master WHERE type='table' AND name='account_provider_revocation_intents'").get() &&
    prepareCached(db, 'SELECT 1 FROM account_provider_revocation_intents LIMIT 1').get())
    throw new DomainError(503, 'action_reauthentication_upgrade_held');
}
