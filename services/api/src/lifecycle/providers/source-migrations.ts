import { createHash } from 'node:crypto';
import type { Migration } from '../../storage.js';
import { selectSourceLifecycleEvidenceMigrations, assertSourceLifecycleEvidenceSelection,
  sourceLifecycleEvidenceExpectedHistory } from '../source-migrations.js';
import { sourceProviderRevocationMigration } from './outbox-migration.js';
import type { SourceMigrationHistoryDigests, SourceMigrationReceipt } from '../../integration/account-modules/migrations.js';
const digest = (sql: string) => createHash('sha256').update(sql).digest('hex');
const sourceProviderRevocationMigrations: readonly Migration[] = Object.freeze(
  [...selectSourceLifecycleEvidenceMigrations(), Object.freeze({ ...sourceProviderRevocationMigration })],
);
export const sourceProviderRevocationExpectedHistory: readonly SourceMigrationReceipt[] = Object.freeze([
  ...sourceLifecycleEvidenceExpectedHistory,
  Object.freeze({ version: sourceProviderRevocationMigration.version, checksum: digest(sourceProviderRevocationMigration.sql) }),
]);
export function selectSourceProviderRevocationMigrations(_digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  return sourceProviderRevocationMigrations;
}
export function assertSourceProviderRevocationSelection(selected: readonly Migration[]): void {
  if (selected.length !== 25 || selected.some((entry, index) => {
    const expected = sourceProviderRevocationMigrations[index]!;
    if (entry.version !== index + 1) return true;
    const sql = entry.sql;
    return sql !== expected.sql && digest(sql) !== sourceProviderRevocationExpectedHistory[index]!.checksum;
  }))
    throw new Error('provider_revocation_selection_invalid');
  assertSourceLifecycleEvidenceSelection(selected.slice(0, 24));
}
export function assertSourceProviderRevocationHistory(applied: readonly { version: number; checksum: string }[], complete = false,
  _digests?: SourceMigrationHistoryDigests): void {
  if (applied.length > 25 || (complete && applied.length !== 25))
    throw new Error('provider_revocation_history_invalid');
  for (let index = 0; index < applied.length; index++) {
    const entry = applied[index]!;
    const expected = sourceProviderRevocationExpectedHistory[index]!;
    if (entry.version !== expected.version || entry.checksum !== expected.checksum)
      throw new Error('provider_revocation_history_invalid');
  }
}
