import { createHash } from 'node:crypto';
import type { Migration } from '../storage.js';
import { runtimeMigrations } from '../runtime-modules/migrations.js';
import { selectAccountModuleMigrations, appendSourceBodyMeasurementMigration, appendSourceReportedLoadMigration,
  appendSourceManualRetentionMigration, assertSourceManualRetentionSelection, assertSourceReportedLoadSelection,
  assertSourceManualRetentionHistory, assertSourceReportedLoadHistory, SourceMigrationHistoryDigests, type SourceMigrationReceipt } from '../integration/account-modules/migrations.js';
import { sourceLifecycleEvidenceMigration } from './evidence-migration.js';

const digest = (sql: string) => createHash('sha256').update(sql).digest('hex');
const sourceLifecycleEvidenceMigrations: readonly Migration[] = (() => {
  const source20 = selectAccountModuleMigrations({ mode: 'source-only',
    modules: 'usage-bug-training-feedback-source-prescription-and-board-correction' }, runtimeMigrations);
  const source21 = appendSourceBodyMeasurementMigration(source20);
  const source22 = appendSourceReportedLoadMigration(source21);
  const source23 = appendSourceManualRetentionMigration(source22);
  return Object.freeze([...source23, sourceLifecycleEvidenceMigration].map(entry => Object.freeze({ ...entry })));
})();
export const sourceLifecycleEvidenceExpectedHistory: readonly SourceMigrationReceipt[] = Object.freeze(
  sourceLifecycleEvidenceMigrations.map(entry => Object.freeze({ version: entry.version, checksum: digest(entry.sql) })),
);
export function selectSourceLifecycleEvidenceMigrations(_digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  return sourceLifecycleEvidenceMigrations;
}
export function assertSourceLifecycleEvidenceSelection(selected: readonly Migration[]): void {
  if (selected.length !== 24 || selected.some((entry, index) => {
    const expected = sourceLifecycleEvidenceMigrations[index]!;
    if (entry.version !== index + 1) return true;
    const sql = entry.sql;
    return sql !== expected.sql && digest(sql) !== sourceLifecycleEvidenceExpectedHistory[index]!.checksum;
  }))
    throw new Error('lifecycle_evidence_selection_invalid');
  assertSourceManualRetentionSelection(selected.slice(0, 23));
  assertSourceReportedLoadSelection(selected.slice(0, 23));
}
export function assertSourceLifecycleEvidenceHistory(applied: readonly SourceMigrationReceipt[], complete = false,
  _digests?: SourceMigrationHistoryDigests): void {
  if (applied.length > 24 || (complete && applied.length !== 24))
    throw new Error('lifecycle_evidence_history_invalid');
  for (let index = 0; index < applied.length; index++) {
    const entry = applied[index]!;
    const expected = sourceLifecycleEvidenceExpectedHistory[index]!;
    if (entry.version !== expected.version || entry.checksum !== expected.checksum)
      throw new Error('lifecycle_evidence_history_invalid');
  }
}
