import Database from 'better-sqlite3';
import { assertAccountActive, prepareCached } from './lifecycle/guards.js';
import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { canonical, hash } from './canonical.js';
import { exerciseSeed } from './catalog.js';
import { DomainError, errorBody } from './errors.js';
import { assertBackupFolder, assertDatabasePath } from './runtime-path.js';
import { SettingError, StartupError } from './startup-settings.js';
import { inPrivateFolder, publish } from './runtime-modules/files.js';
import { communityExtensionMigration } from './community/extension-migration.js';
import { communityBlockBarrierSql, communityBlockColumnSql, communityBlockHistorySql } from './community/block-history.js';
import { communityOwnerDeletionSql } from './community/owner-deletion-migration.js';
import { phoneMigrationSql } from './phone/migration.js';
import { applePurchaseMigrationSql } from './purchases/migration.js';

export { canonical, hash };
export type Sqlite = Database.Database;
export type Migration = { version: number; sql: string };
export const migrations: readonly Migration[] = [
  { version: 1, sql: `
    CREATE TABLE "user" (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      emailVerified INTEGER NOT NULL, image TEXT, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL);
    CREATE TABLE session (id TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL, token TEXT NOT NULL UNIQUE,
      createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL, ipAddress TEXT, userAgent TEXT,
      userId TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE);
    CREATE INDEX session_user ON session(userId);
    CREATE TABLE account (id TEXT PRIMARY KEY, accountId TEXT NOT NULL, providerId TEXT NOT NULL,
      userId TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, accessToken TEXT, refreshToken TEXT,
      idToken TEXT, accessTokenExpiresAt INTEGER, refreshTokenExpiresAt INTEGER, scope TEXT, password TEXT,
      createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL);
    CREATE INDEX auth_account_user ON account(userId);
    CREATE UNIQUE INDEX auth_provider_subject ON account(providerId, accountId);
    CREATE TABLE verification (id TEXT PRIMARY KEY, identifier TEXT NOT NULL, value TEXT NOT NULL,
      expiresAt INTEGER NOT NULL, createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL);
    CREATE INDEX verification_identifier ON verification(identifier);
    CREATE TABLE rateLimit (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, count INTEGER NOT NULL, lastRequest INTEGER NOT NULL);
    CREATE TABLE form_accounts (id TEXT PRIMARY KEY, auth_user_id TEXT NOT NULL UNIQUE REFERENCES "user"(id), created_at TEXT NOT NULL);
    CREATE TRIGGER immutable_account_mapping BEFORE UPDATE OF id,auth_user_id ON form_accounts
      BEGIN SELECT RAISE(ABORT, 'immutable_account_mapping'); END;
    CREATE TABLE documents (account_id TEXT NOT NULL REFERENCES form_accounts(id), kind TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK(revision >= 0), data TEXT NOT NULL CHECK(json_valid(data)),
      PRIMARY KEY(account_id,kind));
    CREATE TABLE document_revisions (account_id TEXT NOT NULL, kind TEXT NOT NULL, revision INTEGER NOT NULL,
      data TEXT NOT NULL CHECK(json_valid(data)), created_at TEXT NOT NULL,
      PRIMARY KEY(account_id,kind,revision), FOREIGN KEY(account_id,kind) REFERENCES documents(account_id,kind));
    CREATE TABLE exercises (id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
    CREATE TRIGGER immutable_catalog BEFORE UPDATE ON exercises BEGIN SELECT RAISE(ABORT, 'immutable_catalog'); END;
    CREATE TRIGGER retained_catalog BEFORE DELETE ON exercises BEGIN SELECT RAISE(ABORT, 'retained_catalog'); END;
    CREATE TABLE plans (account_id TEXT NOT NULL REFERENCES form_accounts(id), id TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK(revision >= 1), archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN(0,1)),
      data TEXT NOT NULL CHECK(json_valid(data)), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(account_id,id));
    CREATE TABLE plan_revisions (account_id TEXT NOT NULL, plan_id TEXT NOT NULL, revision INTEGER NOT NULL,
      data TEXT NOT NULL CHECK(json_valid(data)), created_at TEXT NOT NULL, PRIMARY KEY(account_id,plan_id,revision),
      FOREIGN KEY(account_id,plan_id) REFERENCES plans(account_id,id));
    CREATE TABLE plan_item_ids (account_id TEXT NOT NULL, plan_id TEXT NOT NULL, id TEXT NOT NULL,
      exercise_id TEXT NOT NULL REFERENCES exercises(id), PRIMARY KEY(account_id,plan_id,id),
      FOREIGN KEY(account_id,plan_id) REFERENCES plans(account_id,id));
    CREATE TABLE workout_sessions (account_id TEXT NOT NULL REFERENCES form_accounts(id), id TEXT NOT NULL,
      plan_id TEXT NOT NULL, plan_revision INTEGER NOT NULL, revision INTEGER NOT NULL CHECK(revision >= 1),
      snapshot TEXT NOT NULL CHECK(json_valid(snapshot)), status TEXT NOT NULL CHECK(status IN('active','completed')),
      started_at TEXT NOT NULL, completed_at TEXT, PRIMARY KEY(account_id,id),
      FOREIGN KEY(account_id,plan_id,plan_revision) REFERENCES plan_revisions(account_id,plan_id,revision));
    CREATE TABLE session_occurrences (account_id TEXT NOT NULL, session_id TEXT NOT NULL, id TEXT NOT NULL,
      item_id TEXT NOT NULL, exercise_id TEXT NOT NULL REFERENCES exercises(id), position INTEGER NOT NULL,
      target TEXT NOT NULL CHECK(json_valid(target)), PRIMARY KEY(account_id,session_id,id),
      UNIQUE(account_id,session_id,position), FOREIGN KEY(account_id,session_id) REFERENCES workout_sessions(account_id,id));
    CREATE TABLE performed_sets (account_id TEXT NOT NULL, session_id TEXT NOT NULL, id TEXT NOT NULL,
      occurrence_id TEXT NOT NULL, set_number INTEGER NOT NULL CHECK(set_number BETWEEN 1 AND 100),
      revision INTEGER NOT NULL CHECK(revision >= 1), reps INTEGER NOT NULL CHECK(reps BETWEEN 0 AND 100),
      weight_kg REAL NOT NULL CHECK(weight_kg BETWEEN 0 AND 500),
      status TEXT NOT NULL CHECK(status IN('draft','confirmed','voided')),
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(account_id,session_id,id),
      UNIQUE(account_id,session_id,occurrence_id,set_number),
      CHECK(status <> 'confirmed' OR reps > 0),
      FOREIGN KEY(account_id,session_id,occurrence_id) REFERENCES session_occurrences(account_id,session_id,id));
    CREATE TABLE set_revisions (account_id TEXT NOT NULL, session_id TEXT NOT NULL, set_id TEXT NOT NULL,
      revision INTEGER NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), created_at TEXT NOT NULL,
      PRIMARY KEY(account_id,session_id,set_id,revision),
      FOREIGN KEY(account_id,session_id,set_id) REFERENCES performed_sets(account_id,session_id,id));
    CREATE TABLE command_receipts (account_id TEXT NOT NULL REFERENCES form_accounts(id), operation TEXT NOT NULL,
      key TEXT NOT NULL, intent_hash TEXT NOT NULL, status INTEGER NOT NULL, result TEXT NOT NULL CHECK(json_valid(result)),
      created_at TEXT NOT NULL, PRIMARY KEY(account_id,operation,key));
    CREATE TABLE promos (code_hash TEXT PRIMARY KEY, definition TEXT NOT NULL CHECK(json_valid(definition)),
      redeemed INTEGER NOT NULL DEFAULT 0 CHECK(redeemed >= 0));
    CREATE TABLE entitlement_grants (account_id TEXT NOT NULL REFERENCES form_accounts(id), id TEXT NOT NULL,
      entitlement TEXT NOT NULL, source TEXT NOT NULL CHECK(source='promo'), source_id TEXT NOT NULL REFERENCES promos(code_hash),
      granted_at TEXT NOT NULL, expires_at TEXT NOT NULL, environment TEXT NOT NULL CHECK(environment='zero_charge'),
      PRIMARY KEY(account_id,id), UNIQUE(account_id,source,source_id));
  ` },
  { version: 2, sql: `
    CREATE INDEX workout_history ON workout_sessions(account_id,started_at DESC,id);
    CREATE INDEX confirmed_sets ON performed_sets(account_id,status,session_id);
    CREATE INDEX active_grants ON entitlement_grants(account_id,expires_at);
    CREATE TRIGGER immutable_plan_history BEFORE UPDATE ON plan_revisions BEGIN SELECT RAISE(ABORT, 'immutable_plan_history'); END;
    CREATE TRIGGER immutable_occurrence BEFORE UPDATE ON session_occurrences BEGIN SELECT RAISE(ABORT, 'immutable_occurrence'); END;
  ` },
  { version: 3, sql: `
    CREATE TABLE transcription_attempts (account_id TEXT NOT NULL REFERENCES form_accounts(id), id TEXT NOT NULL,
      key TEXT NOT NULL, intent_hash TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN('pending','succeeded','failed','unknown')),
      text TEXT, error_code TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY(account_id,id), UNIQUE(account_id,key));
    CREATE TRIGGER immutable_document_history BEFORE UPDATE ON document_revisions BEGIN SELECT RAISE(ABORT, 'immutable_document_history'); END;
    CREATE TRIGGER immutable_set_history BEFORE UPDATE ON set_revisions BEGIN SELECT RAISE(ABORT, 'immutable_set_history'); END;
    CREATE TRIGGER immutable_session_snapshot BEFORE UPDATE OF snapshot,plan_id,plan_revision,account_id,id ON workout_sessions
      BEGIN SELECT RAISE(ABORT, 'immutable_session_snapshot'); END;
  ` },
  { version: 4, sql: `
    ALTER TABLE exercises ADD COLUMN retired INTEGER NOT NULL DEFAULT 0 CHECK(retired IN(0,1));
    DROP TRIGGER immutable_catalog;
    CREATE TRIGGER immutable_catalog BEFORE UPDATE OF id,data ON exercises BEGIN SELECT RAISE(ABORT, 'immutable_catalog'); END;
    CREATE TRIGGER permanent_catalog_retirement BEFORE UPDATE OF retired ON exercises WHEN NEW.retired < OLD.retired
      BEGIN SELECT RAISE(ABORT, 'permanent_catalog_retirement'); END;
  ` },
  { version: 5, sql: phoneMigrationSql },
  { version: 6, sql: applePurchaseMigrationSql },
  { version: 7, sql: `
    UPDATE documents SET data=json_set(data,'$.appMode','basic'),revision=revision+1
      WHERE kind='preferences' AND json_type(data,'$.appMode') IS NULL;
    INSERT INTO document_revisions(account_id,kind,revision,data,created_at)
      SELECT account_id,kind,revision,data,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM documents
      WHERE kind='preferences' AND revision NOT IN
        (SELECT revision FROM document_revisions WHERE account_id=documents.account_id AND kind='preferences');
  ` },
];

function configure(db: Sqlite): void {
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = FULL');
}
export function integrity(db: Sqlite): void {
  if (db.pragma('integrity_check', { simple: true }) !== 'ok' || (db.pragma('foreign_key_check') as unknown[]).length !== 0)
    throw new StartupError('Database integrity verification failed');
}

const MAX_SERIALIZED_BACKUP_BYTES = 64 * 1024 * 1024;
const migrationHashCache = new WeakMap<Migration, { sql: string; digest: string }>();
const catalogSeedRows = Object.freeze(exerciseSeed.map(entry => Object.freeze([entry.id, JSON.stringify(entry)] as const)));
const catalogSeedCheckSql = `SELECT count(*) AS n FROM exercises WHERE id IN (${exerciseSeed.map(() => '?').join(',')})`;
const catalogSeedIds = Object.freeze(exerciseSeed.map(entry => entry.id));

function migrationHash(migration: Migration, sql: string = migration.sql): string {
  const cached = migrationHashCache.get(migration);
  if (cached !== undefined && cached.sql === sql) return cached.digest;
  const digest = hash(sql);
  migrationHashCache.set(migration, { sql, digest });
  return digest;
}

function verifySerializedBackup(verifyBuf: Buffer): void {
  // SQLite's memdb VFS cannot open WAL-marked headers (bytes 18-19 = 2,2) without a shm file;
  // normalize only the transient in-memory verification buffer while leaving destination untouched.
  if (verifyBuf.length >= 100 && verifyBuf[18] === 2 && verifyBuf[19] === 2) {
    verifyBuf[18] = 1;
    verifyBuf[19] = 1;
  }
  const restored = new Database(verifyBuf, { readonly: true });
  try { restored.pragma('foreign_keys = ON'); integrity(restored); }
  finally { restored.close(); }
}

/** The copy gets its name only once it is complete and verified, and never replaces anything. */
export async function backupAndVerify(db: Sqlite, destination: string): Promise<void> {
  if (!isAbsolute(destination) || existsSync(destination)) throw new Error('Backup needs a new absolute destination');
  mkdirSync(dirname(destination), { recursive: true, mode: 0o700 });
  await inPrivateFolder(dirname(destination), async room => {
    const draft = join(room, 'copy.sqlite');
    await db.backup(draft, { progress: () => 0x7fffffff });
    chmodSync(draft, 0o600);
    if (statSync(draft).size <= MAX_SERIALIZED_BACKUP_BYTES) verifySerializedBackup(readFileSync(draft));
    else {
      const restored = new Database(draft, { readonly: true });
      try { restored.pragma('foreign_keys = ON'); integrity(restored); }
      finally { restored.close(); }
    }
    const file = openSync(draft, 'r'); try { fsyncSync(file); } finally { closeSync(file); }
    publish(draft, destination);
  });
}

export type SourceReportedLoadSelection = 'selected-migration-22';
export type SourceManualRetentionSelection = 'selected-migration-23';
export type SourceLifecycleEvidenceSelection = 'selected-lifecycle-evidence-24';
export type SourceProviderRevocationSelection = 'selected-provider-revocation-25';
export type SourceActionReauthenticationSelection = 'selected-action-reauthentication-26';
export type { SourceSubscriptionStatusSelection } from './purchases/status-source-migrations.js';
import type { SourceSubscriptionStatusSelection } from './purchases/status-source-migrations.js';
type SchemaPart = Readonly<{ name: string; table: string; sql: string; columns: readonly string[] }>;
/** Every table, index and trigger in a database, with a table's columns. */
export function schemaOf(db: Sqlite): readonly SchemaPart[] {
  const columns = db.prepare('SELECT name FROM pragma_table_info(?)').pluck();
  return (db.prepare('SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL').all() as { type: string; name: string; tbl_name: string; sql: string }[])
    .map(({ type, name, tbl_name, sql }) => ({ name, table: tbl_name, sql: sql.replace(/\s+/g, ' '), columns: type === 'table' ? columns.all(name) as string[] : [] }));
}
type CommunitySchema = 'absent' | 'original' | 'unversioned' | 'blockHistory' | 'ownerDeletion';
const needsCommunityUpgrade = (state: CommunitySchema) => state !== 'absent' && state !== 'ownerDeletion';
/** What a new database holds after these migrations. */
export function schemaAfter(applied: readonly Migration[], community: CommunitySchema = 'original'): readonly SchemaPart[] {
  const key = applied.map(migration => migrationHash(migration)).join() + ':' + community, known = schemasAfter.get(key);
  if (known) return known;
  const db = new Database(':memory:');
  try {
    for (const { sql } of applied) db.exec(sql);
    if (community === 'unversioned') db.exec(communityBlockColumnSql);
    if (community === 'blockHistory' || community === 'ownerDeletion') db.exec(communityBlockHistorySql);
    if (community === 'ownerDeletion') db.exec(communityOwnerDeletionSql);
    const schema = schemaOf(db); schemasAfter.set(key, schema); return schema;
  } finally { db.close(); }
}
const schemasAfter = new Map<string, readonly SchemaPart[]>();
// The earlier column-only build must acquire the barrier without losing existing cutoffs.
export function communitySchema(db: Sqlite, applied: readonly Migration[]): CommunitySchema {
  if (!applied.some(m => m.version === communityExtensionMigration.version && m.sql === communityExtensionMigration.sql)) return 'absent';
  const version = db.pragma('user_version', { simple: true });
  const objects = db.prepare(`SELECT tbl_name,name,sql FROM sqlite_master
    WHERE tbl_name IN ('community_blocks','community_reactions') AND sql IS NOT NULL`).all() as { tbl_name: string; name: string; sql: string }[];
  const matches = (state: CommunitySchema, table: string) => {
    const actual = new Map(objects.filter(row => row.tbl_name === table).map(row => [row.name, row.sql.replace(/\s+/g, ' ')]));
    const expected = schemaAfter([communityExtensionMigration], state).filter(part => part.table === table);
    return actual.size === expected.length && expected.every(part => actual.get(part.name) === part.sql);
  };
  let state: CommunitySchema;
  switch (version) {
    case 0: state = matches('unversioned', 'community_blocks') ? 'unversioned' : 'original'; break;
    case 1: state = 'blockHistory'; break;
    case 2: state = 'ownerDeletion'; break;
    default: throw new StartupError('Unknown Community schema version. Restore a backup.');
  }
  if (!matches(state, 'community_blocks'))
    throw new StartupError('This database is not complete: community_blocks is missing or changed. Restore a backup.');
  if (!matches(state, 'community_reactions'))
    throw new StartupError('This database is not complete: community_reactions is missing or changed. Restore a backup.');
  return state;
}
/** The server would start without some of these and then fail while somebody uses it. */
function assertNothingMissing(db: Sqlite, applied: readonly Migration[], community: CommunitySchema): void {
  if (!applied.length) return;
  const actual = new Map(schemaOf(db).map(part => [part.name, part.columns]));
  for (const { name, columns } of schemaAfter(applied, community)) {
    const present = actual.get(name), column = present && columns.find(each => !present.includes(each));
    if (!present || column) throw new StartupError(`This database is not complete: ${name} ${present ? `has no ${column}` : 'is missing'}. Restore a backup.`);
  }
}
/** What was applied to this database, which must be exactly what this server knows. Nothing it made may be missing. */
async function appliedMigrations(db: Sqlite, selected: readonly Migration[]) {
  const existing = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='form_migrations'").get();
  if (!existing && holdsTables(db)) throw new StartupError('This is not a Form database.');
  const applied = existing ? db.prepare('SELECT version,checksum FROM form_migrations ORDER BY version').all() as { version: number; checksum: string }[] : [];
  for (const record of applied) {
    const source = selected.find(x => x.version === record.version);
    if (source && record.checksum === migrationHash(source)) continue;
    // Activity and account deletion both add these tables, and each must stay set up, because it holds the record of closed accounts.
    const { runtimeMigrations } = await import('./runtime-modules/migrations.js');
    if (!source && runtimeMigrations.some(known => known.version === record.version && migrationHash(known) === record.checksum)) {
      const { ledgerBindingTable } = await import('./lifecycle/account-deletion.js');
      throw db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(ledgerBindingTable)
        ? new SettingError('FORM_ACCOUNT_DELETION', 'set, because account deletion was set up for this database')
        : new SettingError('FORM_RUNTIME_MODULES', 'set, because this database has used Activity. To keep Activity off, add "activity":"off" to it');
    }
    throw new StartupError('Unknown or modified migration history');
  }
  const history = selected.filter(x => applied.some(y => y.version === x.version));
  const community = communitySchema(db, history);
  assertNothingMissing(db, history, community);
  return { applied, community };
}
const holdsTables = (db: Sqlite) => !!prepareCached(db, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 1").get();
export async function migrate(db: Sqlite, dbPath: string, selected: readonly Migration[] = migrations,
  sourceReportedLoad?: SourceReportedLoadSelection, sourceManualRetention?: SourceManualRetentionSelection,
  sourceLifecycleEvidence?: SourceLifecycleEvidenceSelection, sourceProviderRevocation?: SourceProviderRevocationSelection,
  sourceActionReauthentication?: SourceActionReauthenticationSelection,
  sourceSubscriptionStatus?: SourceSubscriptionStatusSelection): Promise<string[]> {
  // Each explicit source selection owns its finite coordinated history.
  if ((sourceReportedLoad !== undefined && sourceReportedLoad !== 'selected-migration-22') ||
    (sourceManualRetention !== undefined && sourceManualRetention !== 'selected-migration-23') ||
    (sourceLifecycleEvidence !== undefined && sourceLifecycleEvidence !== 'selected-lifecycle-evidence-24') ||
    (sourceProviderRevocation !== undefined && sourceProviderRevocation !== 'selected-provider-revocation-25') ||
    (sourceActionReauthentication !== undefined && sourceActionReauthentication !== 'selected-action-reauthentication-26') ||
    (sourceSubscriptionStatus !== undefined && sourceSubscriptionStatus !== 'selected-subscription-status-27'))
    throw new Error('Invalid source migration selection');
  if (db.inTransaction) throw new Error('Migration requires an outer transaction boundary');
  const statusValidation = await import('./purchases/status-source-migrations.js');
  if (sourceSubscriptionStatus) {
    if (sourceSubscriptionStatus !== 'selected-subscription-status-27' || !sourceActionReauthentication) throw new Error('Invalid source migration selection');
    statusValidation.assertSourceSubscriptionStatusSelection(selected);
  } else if (selected.some(entry => entry.version >= 27)) throw new Error('Explicit subscription-status selection required');
  const actionValidation = await import('./lifecycle/reauthentication-source-migrations.js');
  if (sourceActionReauthentication) {
    if (!sourceReportedLoad || !sourceManualRetention || !sourceLifecycleEvidence || !sourceProviderRevocation)
      throw new Error('Explicit source22 through source25 selections required');
    actionValidation.assertSourceActionReauthenticationSelection(sourceSubscriptionStatus ? selected.slice(0, 26) : selected);
  } else if (selected.some(entry => entry.version >= 26)) throw new Error('Explicit action-reauthentication selection required');
  if (sourceSubscriptionStatus) statusValidation.assertSubscriptionStatusPreflight(db, true);
  else { statusValidation.assertSubscriptionStatusPreflight(db, false); actionValidation.assertActionReauthenticationPreflight(db, !!sourceActionReauthentication); }
  const actionSchemaValidation = await import('./lifecycle/reauthentication-migration.js');
  const providerValidation = sourceProviderRevocation ? await import('./lifecycle/providers/source-migrations.js') : undefined;
  if (providerValidation) {
    if (!sourceReportedLoad || !sourceManualRetention || !sourceLifecycleEvidence) throw new Error('Explicit source22, source23 and source24 selections required');
    providerValidation.assertSourceProviderRevocationSelection(sourceActionReauthentication ? selected.slice(0, 25) : selected);
  } else if (selected.some(entry => entry.version >= 25)) throw new Error('Explicit provider-revocation selection required');
  const evidenceValidation = sourceLifecycleEvidence ? await import('./lifecycle/source-migrations.js') : undefined;
  if (evidenceValidation) {
    if (!sourceReportedLoad || !sourceManualRetention) throw new Error('Explicit source22 and source23 selections required');
    evidenceValidation.assertSourceLifecycleEvidenceSelection(providerValidation ? selected.slice(0, 24) : selected);
  } else if (selected.some(entry => entry.version === 24)) throw new Error('Explicit lifecycle-evidence selection required');
  const historicalSelection = evidenceValidation ? selected.slice(0, 23) : selected;
  const sourceValidation = sourceReportedLoad || sourceManualRetention
    ? await import('./integration/account-modules/migrations.js') : undefined;
  if (sourceManualRetention) {
    sourceValidation!.assertSourceManualRetentionSelection(historicalSelection);
    if (selected.some(entry => entry.version === 22) !== !!sourceReportedLoad) throw new Error('Explicit reported-load selection required');
  } else if (selected.some(entry => entry.version === 23)) throw new Error('Explicit manual-retention selection required');
  if (sourceReportedLoad) sourceValidation!.assertSourceReportedLoadSelection(historicalSelection);
  else if (!sourceManualRetention && selected.some((entry, index) => entry.version !== index + 1))
    throw new Error('Migration sequence must be contiguous');
  const { applied, community } = await appliedMigrations(db, selected);
  if (sourceSubscriptionStatus) statusValidation.assertSourceSubscriptionStatusHistory(applied);
  else if (sourceActionReauthentication) actionValidation.assertSourceActionReauthenticationHistory(applied);
  else if (providerValidation) providerValidation.assertSourceProviderRevocationHistory(applied);
  else if (evidenceValidation) evidenceValidation.assertSourceLifecycleEvidenceHistory(applied);
  else if (sourceManualRetention) sourceValidation!.assertSourceManualRetentionHistory(applied);
  else if (sourceReportedLoad) sourceValidation!.assertSourceReportedLoadHistory(applied);
  const pending = selected.filter(x => !applied.some(y => y.version === x.version));
  const evidenceSchemaValidation = evidenceValidation ? await import('./lifecycle/evidence-store.js') : undefined;
  evidenceSchemaValidation?.assertLifecycleEvidenceSchema(db, applied.some(entry => entry.version === 24));
  const providerSchemaValidation = providerValidation ? await import('./lifecycle/providers/outbox-migration.js') : undefined;
  providerSchemaValidation?.assertProviderRevocationSchema(db, applied.some(entry => entry.version === 25));
  if (pending.some(entry => entry.version === 23)) {
    const { manualRetentionOwnedTables } = await import('./body/manual-retention-migration.js');
    if (manualRetentionOwnedTables.some(table => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)))
      throw new Error('Unnumbered manual-retention tables cannot be adopted');
  }
  const backups: string[] = [];
  let hasTables = holdsTables(db);
  if (pending.length) assertBackupFolder(dbPath);
  for (const migration of pending) {
    if (migration.version === 27) statusValidation.assertSubscriptionStatusPreflight(db, true);
    if (migration.version === 26) actionValidation.assertActionReauthenticationPreflight(db, true);
    if (hasTables) {
      const path = join(dirname(dbPath), 'backups', `before-${migration.version}-${randomUUID()}.sqlite`);
      await backupAndVerify(db, path); backups.push(path);
    }
    if (migration.version === 27) statusValidation.assertSubscriptionStatusPreflight(db, true);
    const sql = migration.sql;
    db.transaction(() => {
      if (migration.version === 27) statusValidation.assertSubscriptionStatusPreflight(db, true);
    if (migration.version === 26) actionValidation.assertActionReauthenticationPreflight(db, true);
      db.exec('CREATE TABLE IF NOT EXISTS form_migrations (version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)');
      db.exec(sql);
      if (migration.version === 24) evidenceSchemaValidation!.assertLifecycleEvidenceSchema(db, true);
      if (migration.version === 25) providerSchemaValidation!.assertProviderRevocationSchema(db, true);
      if (migration.version === 26) actionSchemaValidation.assertActionReauthenticationSchema(db, true);
      prepareCached(db, 'INSERT INTO form_migrations VALUES (?,?,?)').run(migration.version, migrationHash(migration, sql), new Date().toISOString());
      if (migration.version === 27) {
        statusValidation.assertSourceSubscriptionStatusHistory(prepareCached(db, 'SELECT version,checksum FROM form_migrations ORDER BY version').all() as {version:number;checksum:string}[], true);
        statusValidation.assertSubscriptionStatusPreflight(db, true);
      }
      integrity(db);
    }).immediate();
    hasTables = true;
  }
  const currentCommunity = pending.length ? communitySchema(db, selected) : community;
  // Source-only evidence cohorts (24–27) seal the complete schema and do not mount Community.
  // Changing sqlite_master on reopen would invalidate existing lifecycle and subscription evidence.
  if (!sourceLifecycleEvidence && needsCommunityUpgrade(currentCommunity)) {
    // A numbered upgrade already saved a verified pre-upgrade copy on this open.
    if (!backups.length) {
      assertBackupFolder(dbPath);
      const path = join(dirname(dbPath), 'backups', `before-community-owner-deletion-${randomUUID()}.sqlite`);
      await backupAndVerify(db, path); backups.push(path);
    }
    db.transaction(() => {
      const state = communitySchema(db, selected);
      if (state === 'original') db.exec(communityBlockHistorySql);
      if (state === 'unversioned') db.exec(communityBlockBarrierSql);
      if (needsCommunityUpgrade(state)) db.exec(communityOwnerDeletionSql);
      if (communitySchema(db, selected) !== 'ownerDeletion') throw new StartupError('Community owner deletion upgrade failed.');
      integrity(db);
    }).immediate();
  }
  const finalHistory = prepareCached(db, 'SELECT version,checksum FROM form_migrations ORDER BY version').all() as { version: number; checksum: string }[];
  if (evidenceValidation) {
    if (providerValidation) {
      if (sourceActionReauthentication) {
        actionValidation.assertSourceActionReauthenticationHistory(sourceSubscriptionStatus ? finalHistory.slice(0, 26) : finalHistory, true);
        actionSchemaValidation.assertActionReauthenticationSchema(db, true);
      }
      providerValidation.assertSourceProviderRevocationHistory(sourceActionReauthentication ? finalHistory.slice(0, 25) : finalHistory, true);
      providerSchemaValidation!.assertProviderRevocationSchema(db, true);
    }
    evidenceValidation.assertSourceLifecycleEvidenceHistory(providerValidation ? finalHistory.slice(0, 24) : finalHistory, true);
    const { assertLifecycleEvidenceSchema } = await import('./lifecycle/evidence-store.js');
    assertLifecycleEvidenceSchema(db, true);
  } else {
    if (sourceManualRetention) sourceValidation!.assertSourceManualRetentionHistory(finalHistory, true);
    if (sourceReportedLoad) sourceValidation!.assertSourceReportedLoadHistory(finalHistory, true);
  }
  if (sourceSubscriptionStatus) statusValidation.assertSubscriptionStatusPreflight(db, true);
  if (pending.length === 0) integrity(db);
  return backups;
}

/** Opens a database only to look at it. A read-only connection leaves an empty log beside a closed database, which it may not
 *  remove. So a closed one is opened normally, never written to, and SQLite takes its log away again. */
export function openToRead(path: string): Sqlite {
  const closed = !['-wal', '-journal'].some(suffix => existsSync(path + suffix));
  const db = new Database(path, { fileMustExist: true, readonly: !closed });
  if (closed) db.pragma('query_only = ON');
  return db;
}

/** The checks on an existing database that need no change to it, for the operator before a start. */
export async function checkDatabase(dbPath: string, selected: readonly Migration[], also: (db: Sqlite) => void): Promise<void> {
  const db = openToRead(dbPath);
  try {
    const { applied, community } = await appliedMigrations(db, selected);
    if (applied.length < selected.length || needsCommunityUpgrade(community)) assertBackupFolder(dbPath);
    integrity(db); also(db);
  } finally { db.close(); }
}

export async function openStorage(dbPath: string, selected: readonly Migration[] = migrations,
  sourceReportedLoad?: SourceReportedLoadSelection, sourceManualRetention?: SourceManualRetentionSelection,
  sourceLifecycleEvidence?: SourceLifecycleEvidenceSelection, sourceProviderRevocation?: SourceProviderRevocationSelection,
  sourceActionReauthentication?: SourceActionReauthenticationSelection,
  sourceSubscriptionStatus?: SourceSubscriptionStatusSelection, overwriteDeleted = false): Promise<{ db: Sqlite; migrationBackups: string[] }> {
  const statusValidation = await import('./purchases/status-source-migrations.js');
  if (sourceSubscriptionStatus) {
    if (sourceSubscriptionStatus !== 'selected-subscription-status-27' || !sourceActionReauthentication) throw new Error('Invalid source migration selection');
    statusValidation.assertSourceSubscriptionStatusSelection(selected);
  } else if (selected.some(entry => entry.version >= 27)) throw new Error('Explicit subscription-status selection required');
  const actionValidation = await import('./lifecycle/reauthentication-source-migrations.js');
  if (sourceActionReauthentication !== undefined || selected.some(entry => entry.version >= 26)) {
    if (sourceActionReauthentication !== 'selected-action-reauthentication-26' || sourceProviderRevocation !== 'selected-provider-revocation-25')
      throw new Error('Invalid source migration selection');
    actionValidation.assertSourceActionReauthenticationSelection(sourceSubscriptionStatus ? selected.slice(0, 26) : selected);
  }
  if (sourceProviderRevocation !== undefined || selected.some(entry => entry.version >= 25)) {
    if (sourceProviderRevocation !== 'selected-provider-revocation-25' || sourceLifecycleEvidence !== 'selected-lifecycle-evidence-24' ||
      sourceReportedLoad !== 'selected-migration-22' || sourceManualRetention !== 'selected-migration-23') throw new Error('Invalid source migration selection');
    const validation = await import('./lifecycle/providers/source-migrations.js');
    validation.assertSourceProviderRevocationSelection(sourceActionReauthentication ? selected.slice(0, 25) : selected);
  }
  if (sourceLifecycleEvidence !== undefined || selected.some(entry => entry.version === 24)) {
    if (sourceLifecycleEvidence !== 'selected-lifecycle-evidence-24' || sourceReportedLoad !== 'selected-migration-22' ||
      sourceManualRetention !== 'selected-migration-23') throw new Error('Invalid source migration selection');
    const validation = await import('./lifecycle/source-migrations.js');
    validation.assertSourceLifecycleEvidenceSelection(sourceProviderRevocation ? selected.slice(0, 24) : selected);
  }
  assertDatabasePath(dbPath);
  mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
  if (existsSync(dbPath)) {
    const probe = new Database(dbPath, { readonly: true, fileMustExist: true });
    try { if (sourceSubscriptionStatus) statusValidation.assertSubscriptionStatusPreflight(probe, true);
      else { statusValidation.assertSubscriptionStatusPreflight(probe, false); actionValidation.assertActionReauthenticationPreflight(probe, !!sourceActionReauthentication); } } finally { probe.close(); }
  }
  const db = new Database(dbPath);
  try {
    chmodSync(dbPath, 0o600); configure(db);
    // Before migrations too, because a restored database can hold the rows of a closed account.
    if (overwriteDeleted) db.pragma('secure_delete = ON');
    const migrationBackups = await migrate(db, dbPath, selected, sourceReportedLoad, sourceManualRetention, sourceLifecycleEvidence, sourceProviderRevocation, sourceActionReauthentication, sourceSubscriptionStatus);
    const seeded = (prepareCached(db, catalogSeedCheckSql).get(...catalogSeedIds) as { n: number }).n;
    if (seeded < catalogSeedRows.length) {
      const insertExercise = prepareCached(db, 'INSERT INTO exercises(id,data) VALUES (?,?) ON CONFLICT(id) DO NOTHING');
      db.transaction(() => {
        for (const [id, data] of catalogSeedRows) insertExercise.run(id, data);
      }).immediate();
    }
    return { db, migrationBackups };
  } catch (error) { db.close(); throw error; }
}

/** What a request did under its key. A saved refusal has the status and body of its error reply. */
export type CommandResult = { status: 200 | 201 | DomainError['status']; body: unknown };
/** Does a request once per key. An error whose code is in `refusals` is saved too, as the final answer for its key. */
export function command(db: Sqlite, accountId: string, operation: string, key: string | undefined, intent: unknown,
  authorize: () => void, effect: () => CommandResult, refusals?: ReadonlySet<string>): CommandResult {
  if (!key || !/^[A-Za-z0-9_.:-]{1,128}$/.test(key)) throw new DomainError(400, 'idempotency_key_required');
  return db.transaction(() => {
    assertAccountActive(db, accountId);
    authorize();
    const fingerprint = hash(canonical(intent));
    const receipt = prepareCached(db, 'SELECT intent_hash,status,result FROM command_receipts WHERE account_id=? AND operation=? AND key=?')
      .get(accountId, operation, key) as { intent_hash: string; status: CommandResult['status']; result: string } | undefined;
    if (receipt) {
      if (receipt.intent_hash !== fingerprint) throw new DomainError(409, 'idempotency_mismatch');
      return { status: receipt.status, body: JSON.parse(receipt.result) as unknown };
    }
    let result: CommandResult;
    try { result = refusals ? db.transaction(effect)() : effect(); } // Its own transaction, so a refusal leaves none of the effect behind.
    catch (error) {
      if (!(error instanceof DomainError && refusals?.has(error.code))) throw error;
      result = { status: error.status, body: errorBody(error, true) };
    }
    prepareCached(db, 'INSERT INTO command_receipts VALUES (?,?,?,?,?,?,?)')
      .run(accountId, operation, key, fingerprint, result.status, JSON.stringify(result.body), new Date().toISOString());
    return result;
  }).immediate();
}
