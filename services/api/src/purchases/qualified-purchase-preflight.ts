import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, existsSync, lstatSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import type { Sqlite } from '../storage.js';
import { backupAndVerify } from '../storage.js';
import { evidenceCanonical } from '../lifecycle/evidence-codec.js';
import { selectSourceSubscriptionStatusMigrations, assertSourceSubscriptionStatusHistory, assertSourceSubscriptionStatusSelection,
  assertSubscriptionStatusPreflight, openSourceSubscriptionStatusStorage } from './status-source-migrations.js';
import { notificationInboxSql, assertNotificationInboxSchema, validateInboxPolicy } from './notification-inbox-schema.js';
import type { InboxPolicy } from './notification-inbox.types.js';
import { allSchemaDigest, validateQualifiedPurchaseConfiguration, validateQualifiedPurchasePolicy, configurationNamespaceCount,
  qualifiedNamespaceKey, readQualifiedStore, QUALIFIED_SCHEMA_VERSION } from './qualified-purchase-context.js';
import { assertQualifiedPurchaseSchema, qualifiedPurchaseSql, genuineSchemaReference, genuinePredecessorSchema, currentSchemaRows } from './qualified-purchase-schema.js';
import type { QualifiedPurchaseConfiguration, QualifiedPurchasePolicy, QualifiedStorage, SyntheticStoreInput } from './qualified-purchase.types.js';

const identity = /^[a-zA-Z0-9_-]{1,128}$/;
const thenable = (value: unknown): boolean =>
  value !== null && (typeof value === 'object' || typeof value === 'function') && 'then' in (value as object);
const reject = (code: string): never => { throw new Error(code); };

type Prepared = Readonly<{
  storeId: string; generation: string; ingress: string; inboxPolicy: InboxPolicy; configuration: QualifiedPurchaseConfiguration;
  policy: QualifiedPurchasePolicy; currentness: SyntheticStoreInput['currentness'];
}>;
/** Validates every explicit input before any path, handle or DDL is touched. No default is ever supplied. */
function prepare(input: SyntheticStoreInput): Prepared {
  if (!input || input.use !== 'isolated-synthetic' || typeof input.storeId !== 'string' || !identity.test(input.storeId) ||
      typeof input.generation !== 'string' || !identity.test(input.generation) || !input.inbox || typeof input.inbox.ingress !== 'string' ||
      !identity.test(input.inbox.ingress) || !input.currentness || typeof input.currentness.check !== 'function' ||
      typeof input.currentness.generation !== 'string' || !identity.test(input.currentness.generation)) return reject('qualified_purchase_input_rejected');
  validateInboxPolicy(input.inbox.policy);
  const configuration = validateQualifiedPurchaseConfiguration(input.configuration);
  const policy = validateQualifiedPurchasePolicy(input.policy);
  configurationNamespaceCount(configuration, policy);
  return Object.freeze({ storeId: input.storeId, generation: input.generation, ingress: input.inbox.ingress, inboxPolicy: input.inbox.policy,
    configuration, policy, currentness: input.currentness });
}

type Phase = 'before-backup' | 'after-backup' | 'under-lock' | 'reopen';
/** The callback is neither operational authority nor producer settlement; only a synchronous literal true passes. */
function attest(db: Sqlite, prepared: Prepared, phase: Phase): void {
  let value: unknown;
  try {
    value = prepared.currentness.check({ db, storeId: prepared.storeId, generation: prepared.generation,
      currentnessGeneration: prepared.currentness.generation, phase });
  } catch { return reject('qualified_purchase_currentness_required'); }
  if (thenable(value) || value !== true) reject('qualified_purchase_currentness_required');
}

function configure(db: Sqlite): void {
  db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000'); db.pragma('journal_mode = WAL'); db.pragma('synchronous = FULL');
}
function assertDurableSettings(db: Sqlite): void {
  if (db.pragma('foreign_keys', { simple: true }) !== 1 || db.pragma('journal_mode', { simple: true }) !== 'wal' ||
      db.pragma('synchronous', { simple: true }) !== 2) reject('qualified_purchase_settings_required');
}

const safeTable = /^[A-Za-z_][A-Za-z0-9_]*$/;
const allowedPopulated = new Set(['form_migrations', 'exercises']);
/**
 * Exact genuine Selected27 and wholly empty application. Wrong, missing, extra or modified receipts, unreceipted or
 * hand-edited objects, partial extensions, any populated table other than the receipt table and the catalog, and any
 * integrity failure all refuse. Nothing is deleted, repaired or reset to make the predicate pass.
 */
export function assertEmptySource27ForQualifiedPurchases(db: Sqlite): void {
  // The failing step is recorded as the error cause so a refusal is attributable without exposing row contents.
  let step = 'handle';
  const check = (name: string, ok: boolean): void => { step = name; if (!ok) reject(name); };
  try {
    check('handle', db.open);
    check('receipts_required', db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='form_migrations'").get() !== undefined);
    step = 'history';
    assertSourceSubscriptionStatusHistory(db.prepare('SELECT version,checksum FROM form_migrations ORDER BY version').all() as { version: number; checksum: string }[], true);
    step = 'selection';
    assertSourceSubscriptionStatusSelection(selectSourceSubscriptionStatusMigrations());
    // Exact genuine predecessor schema first: unreceipted, hand-edited, missing or partial extension objects all differ here.
    const predecessor = genuinePredecessorSchema();
    check('schema_mismatch', JSON.stringify(currentSchemaRows(db)) === predecessor.json);
    // The finite table list is the exact genuine list established above, never caller input.
    for (const name of predecessor.tables) {
      if (allowedPopulated.has(name)) continue;
      check(`populated:${name}`, safeTable.test(name) && db.prepare(`SELECT 1 FROM "${name}" LIMIT 1`).get() === undefined);
    }
    // Existing Source24 through Source27 schema validators and refusals.
    step = 'source_preflight';
    assertSubscriptionStatusPreflight(db, true);
    check('integrity', db.pragma('integrity_check', { simple: true }) === 'ok' && (db.pragma('foreign_key_check') as unknown[]).length === 0);
  } catch { throw new Error('qualified_purchase_empty_source27_required', { cause: step }); }
}

function install(db: Sqlite, prepared: Prepared): void {
  const reference = genuineSchemaReference();
  db.exec(notificationInboxSql);
  db.exec(qualifiedPurchaseSql);
  // Mechanical installation of the unchanged notification inbox schema beside Source27; its fresh-only initializer is never called.
  db.prepare('INSERT INTO notification_inbox_store VALUES(1,?,?,?,?,0,?)')
    .run(prepared.storeId, prepared.generation, JSON.stringify(prepared.inboxPolicy), prepared.ingress, 'isolated-synthetic');
  db.prepare('INSERT INTO qualified_apple_store VALUES(1,?,?,?,?,?,?,?,?)').run(QUALIFIED_SCHEMA_VERSION, 'isolated-synthetic', prepared.storeId,
    prepared.generation, reference.predecessorDigest, reference.extensionDigest, evidenceCanonical(prepared.configuration), evidenceCanonical(prepared.policy));
  const insert = db.prepare('INSERT INTO qualified_apple_namespaces VALUES(?,?,?,?,?)');
  for (const item of prepared.configuration.namespaces) {
    insert.run(qualifiedNamespaceKey(item.namespace), 'Apple', item.namespace.bundleId, item.namespace.environment, item.namespace.appAppleId);
  }
  assertNotificationInboxSchema(db);
  assertQualifiedPurchaseSchema(db);
}

/** One immediate extension transaction: re-attest and re-check the empty predicate under the write lock, then install. */
function extend(db: Sqlite, prepared: Prepared): void {
  db.transaction(() => {
    attest(db, prepared, 'under-lock');
    assertEmptySource27ForQualifiedPurchases(db);
    install(db, prepared);
  }).immediate();
}

const ownedFile = (path: string): void => {
  if (!isAbsolute(path) || path === ':memory:' || resolve(path) !== path) reject('qualified_purchase_path_required');
  if (!existsSync(path) || !lstatSync(path).isFile() || realpathSync(path) !== path) reject('qualified_purchase_path_required');
};
const sidecars = (path: string) => [path, `${path}-wal`, `${path}-shm`, `${path}-journal`];
const closeOnce = (db: Sqlite) => (): void => { if (db.open) db.close(); };

/**
 * Fresh synthetic installation. Requires a new task-owned path with no database, WAL or SHM; creates the exact genuine
 * Selected27 history with the real storage constructor and extends it in one immediate transaction.
 */
export async function openSyntheticQualifiedPurchaseStorage(path: string, input: SyntheticStoreInput): Promise<QualifiedStorage> {
  const prepared = prepare(input);
  if (typeof path !== 'string' || !isAbsolute(path) || resolve(path) !== path || path === ':memory:') return reject('qualified_purchase_path_required');
  if (sidecars(path).some(item => existsSync(item))) return reject('qualified_purchase_fresh_path_required');
  const opened = await openSourceSubscriptionStatusStorage(path, { mode: 'source-only', cohort: 'subscription-status-v1' });
  const db = opened.db;
  try {
    attest(db, prepared, 'before-backup');
    assertEmptySource27ForQualifiedPurchases(db);
    try { extend(db, prepared); }
    catch (error) {
      // An unknown outcome is never retried blindly; the handle closes and exact readback is the only reconciliation.
      db.close();
      throw error;
    }
    return Object.freeze({ ownership: 'owned' as const, db, storeId: prepared.storeId, generation: prepared.generation,
      schemaDigest: allSchemaDigest(db), migrationBackups: Object.freeze([...opened.migrationBackups]), close: closeOnce(db) });
  } catch (error) { if (db.open) db.close(); throw error; }
}

/**
 * Supported existing upgrade: an exactly empty genuine Selected27 fixture opened by the caller. Takes the existing
 * verified backup, repeats every check after the backup and again under BEGIN IMMEDIATE. The borrowed handle is never
 * closed by this function.
 */
export async function upgradeEmptySyntheticQualifiedPurchaseStorage(db: Sqlite, path: string, input: SyntheticStoreInput): Promise<QualifiedStorage> {
  const prepared = prepare(input);
  if (!db || !db.open || db.inTransaction || db.readonly) return reject('qualified_purchase_upgrade_rejected');
  ownedFile(path);
  if (realpathSync(db.name) !== path) return reject('qualified_purchase_upgrade_rejected');
  assertDurableSettings(db);
  attest(db, prepared, 'before-backup');
  assertEmptySource27ForQualifiedPurchases(db);
  const destination = join(dirname(path), 'backups', `before-qualified-purchases-${randomUUID()}.sqlite`);
  await backupAndVerify(db, destination);
  assertDurableSettings(db);
  if (db.inTransaction) return reject('qualified_purchase_upgrade_rejected');
  assertEmptySource27ForQualifiedPurchases(db);
  attest(db, prepared, 'after-backup');
  extend(db, prepared);
  return Object.freeze({ ownership: 'borrowed' as const, db, storeId: prepared.storeId, generation: prepared.generation,
    schemaDigest: allSchemaDigest(db), backups: Object.freeze([destination]) });
}

/** Exact readback and reopen of an already extended store. It never repairs, backfills or migrates policy. */
export function reopenSyntheticQualifiedPurchaseStorage(path: string, input: SyntheticStoreInput): QualifiedStorage {
  const prepared = prepare(input);
  ownedFile(path);
  const db = new Database(path);
  try {
    chmodSync(path, 0o600); configure(db);
    attest(db, prepared, 'reopen');
    assertQualifiedPurchaseSchema(db);
    const record = readQualifiedStore(db);
    const inbox = db.prepare('SELECT ingress,policy_json FROM notification_inbox_store WHERE singleton=1').get() as { ingress: string; policy_json: string } | undefined;
    if (record.storeId !== prepared.storeId || record.generation !== prepared.generation ||
        record.configurationJson !== evidenceCanonical(prepared.configuration) || record.policyJson !== evidenceCanonical(prepared.policy) ||
        !inbox || inbox.ingress !== prepared.ingress || evidenceCanonical(JSON.parse(inbox.policy_json)) !== evidenceCanonical(prepared.inboxPolicy)) reject('qualified_purchase_held');
    return Object.freeze({ ownership: 'owned' as const, db, storeId: record.storeId, generation: record.generation,
      schemaDigest: allSchemaDigest(db), migrationBackups: Object.freeze([] as string[]), close: closeOnce(db) });
  } catch (error) { if (db.open) db.close(); throw error; }
}
