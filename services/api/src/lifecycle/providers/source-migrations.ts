import { createHash } from 'node:crypto';
import type { Migration } from '../../storage.js';
import { selectSourceLifecycleEvidenceMigrations, assertSourceLifecycleEvidenceHistory,
  assertSourceLifecycleEvidenceSelection } from '../source-migrations.js';
import { sourceProviderRevocationMigration } from './outbox-migration.js';
import { SourceMigrationHistoryDigests } from '../../integration/account-modules/migrations.js';
const digest = (sql: string) => createHash('sha256').update(sql).digest('hex');
export function selectSourceProviderRevocationMigrations(digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  return Object.freeze([...selectSourceLifecycleEvidenceMigrations(digests), sourceProviderRevocationMigration].map(entry => Object.freeze({ ...entry })));
}
export function assertSourceProviderRevocationSelection(selected: readonly Migration[]): void {
  const genuine = selectSourceProviderRevocationMigrations();
  if (selected.length !== 25 || selected.some((entry, index) => entry.version !== index + 1 || digest(entry.sql) !== digest(genuine[index]!.sql)))
    throw new Error('provider_revocation_selection_invalid');
  assertSourceLifecycleEvidenceSelection(selected.slice(0, 24));
}
export function assertSourceProviderRevocationHistory(applied: readonly { version: number; checksum: string }[], complete = false,
  digests?: SourceMigrationHistoryDigests): void {
  const genuine = selectSourceProviderRevocationMigrations(digests);
  if (applied.length > 25 || (complete && applied.length !== 25) || applied.some((entry, index) =>
    entry.version !== index + 1 || entry.checksum !== SourceMigrationHistoryDigests.hash(genuine[index]!.sql, digests))) throw new Error('provider_revocation_history_invalid');
  assertSourceLifecycleEvidenceHistory(applied.slice(0, 24), complete, digests);
}
