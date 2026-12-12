import { activityMigration } from '../../activity/migration.js';
import { communityMigration } from '../../community/migration.js';
import { communityExtensionMigration } from '../../community/extension-migration.js';
import { featureBoardMigrationVersion, featureBoardMigrationSql } from '../../community/board/migration.js';
import { featureBoardCorrectionMigrationVersion, featureBoardCorrectionMigrationSql } from '../../community/board/correction-migration.js';
import { composeAccountMigrations } from '../../lifecycle/composition.js';
export { accountBugIntakeMigration as sourceBugIntakeMigration } from '../../lifecycle/composition.js';
import { DomainError } from '../../errors.js';
import { hash, type Migration } from '../../storage.js';
import { progressComparisonMigrationSql } from '../../progress-comparison/migration.js';
import { feedbackMigrationSql } from '../../training-feedback/migration.js';
import { sourceReportedLoadMigration } from '../../source-reported-load-migration.js';
import { sourcePrescriptionMigration } from '../../source-prescription-migration.js';
import { sourceManualRetentionMigration } from '../../body/manual-retention-migration.js';
export { sourceManualRetentionMigration } from '../../body/manual-retention-migration.js';
import { manualMeasurementMigrationSql } from '../../body/manual-measurement-migration.js';

export type SourceAccountModuleConfiguration = Readonly<{ mode: 'source-only'; modules:
  'usage-and-bug-intake' | 'usage-bug-and-training-feedback' | 'usage-bug-training-feedback-and-source-prescription' |
  'usage-bug-training-feedback-source-prescription-and-board-correction' }>;
export const sourceProgressComparisonMigration: Migration = Object.freeze({ version: 17, sql: progressComparisonMigrationSql });
export const sourceFeedbackMigration: Migration = Object.freeze({ version: 18, sql: feedbackMigrationSql });
export const sourceBodyMeasurementMigration: Migration = Object.freeze({ version: 21, sql: manualMeasurementMigrationSql });
const genuineBase = composeAccountMigrations(activityMigration, communityMigration, {
  extension: communityExtensionMigration, board: { version: featureBoardMigrationVersion, sql: featureBoardMigrationSql },
});

export type SourceMigrationReceipt = Readonly<{ version: number; checksum: string }>;
const freezeMigrations = (entries: readonly Migration[]): readonly Migration[] =>
  Object.freeze(entries.map(entry => Object.freeze({ ...entry })));
const checksumsFor = (entries: readonly Migration[]): readonly string[] =>
  Object.freeze(entries.map(entry => hash(entry.sql)));
const featureBoardCorrectionMigration: Migration = Object.freeze({ version: featureBoardCorrectionMigrationVersion, sql: featureBoardCorrectionMigrationSql });
const genuineBaseChecksums = checksumsFor(genuineBase);
const accountModuleMigrationVariants: Readonly<Record<SourceAccountModuleConfiguration['modules'], readonly Migration[]>> = Object.freeze({
  'usage-and-bug-intake': freezeMigrations(genuineBase),
  'usage-bug-and-training-feedback': freezeMigrations([...genuineBase, sourceProgressComparisonMigration, sourceFeedbackMigration]),
  'usage-bug-training-feedback-and-source-prescription': freezeMigrations([
    ...genuineBase, sourceProgressComparisonMigration, sourceFeedbackMigration, sourcePrescriptionMigration,
  ]),
  'usage-bug-training-feedback-source-prescription-and-board-correction': freezeMigrations([
    ...genuineBase, sourceProgressComparisonMigration, sourceFeedbackMigration, sourcePrescriptionMigration, featureBoardCorrectionMigration,
  ]),
});
const genuineFull20 = accountModuleMigrationVariants['usage-bug-training-feedback-source-prescription-and-board-correction'];
const genuineFull20Checksums = checksumsFor(genuineFull20);
const genuine21 = freezeMigrations([...genuineFull20, sourceBodyMeasurementMigration]);
const genuineReportedLoadVariants = Object.freeze({
  '00': freezeMigrations([...genuineFull20, sourceReportedLoadMigration]),
  '10': freezeMigrations([...genuineFull20, sourceBodyMeasurementMigration, sourceReportedLoadMigration]),
  '01': freezeMigrations([...genuineFull20, sourceReportedLoadMigration, sourceManualRetentionMigration]),
  '11': freezeMigrations([...genuineFull20, sourceBodyMeasurementMigration, sourceReportedLoadMigration, sourceManualRetentionMigration]),
});
const genuineReportedLoadChecksums = Object.freeze({
  '00': checksumsFor(genuineReportedLoadVariants['00']),
  '10': checksumsFor(genuineReportedLoadVariants['10']),
  '01': checksumsFor(genuineReportedLoadVariants['01']),
  '11': checksumsFor(genuineReportedLoadVariants['11']),
});
const genuineManualRetentionVariants = Object.freeze({
  '0': freezeMigrations([...genuineFull20, sourceBodyMeasurementMigration, sourceManualRetentionMigration]),
  '1': freezeMigrations([...genuineFull20, sourceBodyMeasurementMigration, sourceReportedLoadMigration, sourceManualRetentionMigration]),
});
const genuineManualRetentionChecksums = Object.freeze({
  '0': checksumsFor(genuineManualRetentionVariants['0']),
  '1': checksumsFor(genuineManualRetentionVariants['1']),
});
const canonicalAccountChecksumByVersion: ReadonlyMap<number, string> = new Map(
  genuineManualRetentionVariants['1'].map((entry, index) => [entry.version, genuineManualRetentionChecksums['1'][index]!]),
);

// Source27 history validation owns a fresh instance for its synchronous call chain.
export class SourceMigrationHistoryDigests {
  readonly #bySql = new Map<string, string>();

  static hash(sql: string, digests?: SourceMigrationHistoryDigests): string {
    if (!digests) return hash(sql);
    const existing = digests.#bySql.get(sql);
    if (existing !== undefined) return existing;
    const checksum = hash(sql);
    digests.#bySql.set(sql, checksum);
    return checksum;
  }
}

export function selectAccountModuleMigrations(configuration: SourceAccountModuleConfiguration, base: readonly Migration[] | undefined,
  digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  if (configuration.mode !== 'source-only' || !Object.hasOwn(accountModuleMigrationVariants, configuration.modules) ||
      Object.keys(configuration).some(key => key !== 'mode' && key !== 'modules'))
    throw new DomainError(503, 'account_modules_configuration_invalid');
  if (!base || base.length !== 16 || genuineBase.length !== 16 ||
      base.some((entry, index) => {
        const expected = genuineBase[index]!;
        if (entry.version !== index + 1) return true;
        const sql = entry.sql;
        return sql !== expected.sql && SourceMigrationHistoryDigests.hash(sql, digests) !== genuineBaseChecksums[index]!;
      }))
    throw new DomainError(503, 'account_modules_migration_prerequisites_required');
  return accountModuleMigrationVariants[configuration.modules];
}

export function appendSourceBodyMeasurementMigration(base: readonly Migration[] | undefined,
  digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  if (!base || base.length !== 20 || genuineFull20.length !== 20 ||
      base.some((entry, index) => {
        const expected = genuineFull20[index]!;
        if (entry.version !== index + 1) return true;
        const sql = entry.sql;
        return sql !== expected.sql && SourceMigrationHistoryDigests.hash(sql, digests) !== genuineFull20Checksums[index]!;
      }))
    throw new DomainError(503, 'body_measurement_migration_prerequisites_required');
  return genuine21;
}

export function assertSourceReportedLoadSelection(selected: readonly Migration[],
  digests: SourceMigrationHistoryDigests | undefined = undefined): void {
  const hasBody = selected.some(entry => entry.version === 21);
  const hasRetention = selected.some(entry => entry.version === 23);
  if (hasRetention && !hasBody)
    throw new DomainError(503, 'source_reported_load_migration_prerequisites_required');
  const key = `${hasBody ? '1' : '0'}${hasRetention ? '1' : '0'}` as keyof typeof genuineReportedLoadVariants;
  const genuine = genuineReportedLoadVariants[key];
  const expectedChecksums = genuineReportedLoadChecksums[key];
  if (selected.length !== genuine.length || selected.some((entry, index) => {
    const expected = genuine[index]!;
    if (entry.version !== expected.version) return true;
    const sql = entry.sql;
    return sql !== expected.sql && SourceMigrationHistoryDigests.hash(sql, digests) !== expectedChecksums[index]!;
  }))
    throw new DomainError(503, 'source_reported_load_migration_prerequisites_required');
}
export function appendSourceReportedLoadMigration(base: readonly Migration[] | undefined,
  digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  const selected = base?.at(-1)?.version === 23
    ? [...base.slice(0, -1), sourceReportedLoadMigration, base.at(-1)!]
    : [...(base ?? []), sourceReportedLoadMigration];
  assertSourceReportedLoadSelection(selected, digests);
  return Object.freeze(selected.map(entry => Object.freeze({ ...entry })));
}
export function assertSourceReportedLoadHistory(applied: readonly SourceMigrationReceipt[], complete = false, _digests?: SourceMigrationHistoryDigests): void {
  const versions = new Set<number>();
  for (let i = 0; i < applied.length; i++) {
    const entry = applied[i]!;
    if (versions.has(entry.version) || canonicalAccountChecksumByVersion.get(entry.version) !== entry.checksum)
      throw new DomainError(503, 'source_reported_load_migration_history_invalid');
    versions.add(entry.version);
  }
  // Only a genuine prefix or the exact optional-Body extension is admissible. Missing prerequisites fail closed.
  const prefix = applied.filter(entry => entry.version <= 21).sort((a, b) => a.version - b.version);
  if (prefix.some((entry, index) => entry.version !== index + 1) ||
      (versions.has(22) && prefix.length < 20) || (versions.has(23) && prefix.length !== 21) || (complete && (!versions.has(22) || prefix.length < 20)))
    throw new DomainError(503, 'source_reported_load_migration_history_invalid');
}

export function assertSourceManualRetentionSelection(selected: readonly Migration[],
  digests: SourceMigrationHistoryDigests | undefined = undefined): void {
  const key = selected.some(entry => entry.version === 22) ? '1' : '0';
  const genuine = genuineManualRetentionVariants[key];
  const expectedChecksums = genuineManualRetentionChecksums[key];
  if (selected.length !== genuine.length || selected.some((entry, index) => {
    const expected = genuine[index]!;
    if (entry.version !== expected.version) return true;
    const sql = entry.sql;
    return sql !== expected.sql && SourceMigrationHistoryDigests.hash(sql, digests) !== expectedChecksums[index]!;
  }))
    throw new DomainError(503, 'body_manual_retention_migration_prerequisites_required');
}
export function appendSourceManualRetentionMigration(base: readonly Migration[] | undefined,
  digests: SourceMigrationHistoryDigests | undefined = undefined): readonly Migration[] {
  const selected = [...(base ?? []), sourceManualRetentionMigration];
  assertSourceManualRetentionSelection(selected, digests);
  return Object.freeze(selected.map(entry => Object.freeze({ ...entry })));
}
export function assertSourceManualRetentionHistory(applied: readonly SourceMigrationReceipt[], complete = false, _digests?: SourceMigrationHistoryDigests): void {
  const versions = new Set<number>();
  for (let i = 0; i < applied.length; i++) {
    const entry = applied[i]!;
    if (versions.has(entry.version) || canonicalAccountChecksumByVersion.get(entry.version) !== entry.checksum)
      throw new DomainError(503, 'body_manual_retention_migration_history_invalid');
    versions.add(entry.version);
  }
  const prefix = applied.filter(entry => entry.version <= 21).sort((a, b) => a.version - b.version);
  if (prefix.some((entry, index) => entry.version !== index + 1) ||
    (versions.has(22) && prefix.length < 20) || (versions.has(23) && prefix.length !== 21) ||
    (complete && (!versions.has(23) || prefix.length !== 21)))
    throw new DomainError(503, 'body_manual_retention_migration_history_invalid');
}
