import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { stripeNamespace } from '../../checkout/configuration.js';
import { applyStripeWebMigration, assertStripeWebSchema, stripeWebMigration, stripeWebTables } from '../../checkout/migration.js';
import { hasLifecycleSchema, suppressionAuthority } from '../../lifecycle/guards.js';
import { admissionSchema, assertRuntimeOwner, type RuntimeOwner } from '../../runtime-modules/admission.js';
import { assertStrictClosedMain } from '../../runtime-modules/closed-read.js';
import { digestSchema } from '../../runtime-modules/currentness.js';
import { assertIdentity, canonicalPath, fileDigest, JsonFile, syncDirectory, syncFile } from '../../runtime-modules/files.js';
import { migrationDigests } from '../../runtime-modules/migrations.js';
import { backupAndVerify, canonical, hash, integrity, type openStorage, type Sqlite } from '../../storage.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { createCommerceHost, validateCommerceConfiguration, type CommerceBindings, type CommerceConfiguration,
  type CommerceHost } from './index.js';

export type TestCommerceConfiguration = Readonly<{
  mode: 'disposable-test';
  configuration: CommerceConfiguration;
}> & Pick<CommerceBindings, 'stripe' | 'appleStatus'>;

type ServerSelection = Readonly<{
  testCommerce?: TestCommerceConfiguration;
  runtimeOwner?: RuntimeOwner;
  dbPath: string;
  baseURL: string;
  applePurchases?: unknown;
}>;
type Storage = Awaited<ReturnType<typeof openStorage>>;
type Prepare = (storage: Storage, writer: CanonicalAccountWriter,
  hasPromo?: CommerceBindings['hasPromo']) => Promise<CommerceHost | null>;

function hasStripeObjects(db: Sqlite): boolean {
  return !!db.prepare(`SELECT 1 FROM main.sqlite_master WHERE lower(name) GLOB 'stripe_web_*'
    OR lower(tbl_name) GLOB 'stripe_web_*' LIMIT 1`).get();
}

function assertRuntimeStorage(db: Sqlite, owner: RuntimeOwner, writer: CanonicalAccountWriter): void {
  owner.assertComposition(db);
  if (!db.open || db.readonly || db.memory || db.name !== owner.mainPath || db.inTransaction ||
    writer.lifecycleStoreOptions.db !== db || !hasLifecycleSchema(db) || suppressionAuthority(db) !== owner.ledger ||
    db.pragma('foreign_keys', { simple: true }) !== 1 || db.pragma('synchronous', { simple: true }) !== 2 ||
    db.pragma('query_only', { simple: true }) !== 0 || db.pragma('ignore_check_constraints', { simple: true }) !== 0 ||
    db.pragma('journal_mode', { simple: true }) !== 'wal' || db.prepare('SELECT 1 FROM sqlite_temp_master LIMIT 1').get() ||
    db.prepare("SELECT 1 FROM main.sqlite_master WHERE lower(name)='apple_purchase_status_projection'").get() ||
    db.prepare("SELECT 1 FROM pragma_database_list WHERE name NOT IN ('main','temp')").get())
    throw new Error('commerce_storage_held');
  const rows = db.prepare('SELECT version,checksum FROM main.form_migrations ORDER BY version LIMIT ?')
    .all(migrationDigests.length + 1) as { version: number; checksum: string }[];
  if (rows.length !== 16 || rows.length !== migrationDigests.length ||
    rows.some((row, index) => row.version !== index + 1 || row.checksum !== migrationDigests[index]))
    throw new Error('commerce_history_held');
}

// The adapter covers one Stripe account. A second namespace would silently
// escape suppression and cancellation during the owner's restore barrier.
function assertInstalled(db: Sqlite, configuration: CommerceConfiguration): void {
  assertStripeWebSchema(db);
  const namespace = stripeNamespace(configuration.stripe);
  if (stripeWebTables.some(table => db.prepare(`SELECT 1 FROM main.${table} WHERE namespace IS NOT ? LIMIT 1`).get(namespace)) ||
    db.prepare("SELECT 1 FROM main.apple_purchase_owners WHERE bundle_id<>? OR environment<>'Sandbox' LIMIT 1")
      .get(configuration.apple.bundleId)) throw new Error('commerce_namespace_held');
}

// Select before openStorage. Invoke the returned function after attaching the
// main and binding suppression, before building AccountLifecycle in owner.admit.
export function selectTestCommerce(config: ServerSelection): Prepare {
  const { testCommerce: selection, runtimeOwner: owner, dbPath } = config;
  if (selection === undefined) return async ({ db }) => {
    if (hasStripeObjects(db)) throw new Error('commerce_selection_required');
    return null;
  };
  if (!owner || selection?.mode !== 'disposable-test' || config.applePurchases !== undefined ||
    Object.keys(selection).some(key => !['mode', 'configuration', 'stripe', 'appleStatus'].includes(key)) ||
    typeof selection.stripe?.secret !== 'function' || typeof selection.stripe.fetch !== 'function' ||
    !['127.0.0.1', '[::1]', 'localhost'].includes(new URL(config.baseURL).hostname))
    throw new Error('commerce_configuration_invalid');
  assertRuntimeOwner(owner);
  const root = dirname(dbPath);
  const { authorityDirectory, authorityId, ownerUid } = owner.configuration;
  // Only the private disposable runtime fixture owns this layout and its cleanup.
  if (dirname(root) !== homedir() || !/^\.form-runtime-composition-test-[A-Za-z0-9]{6}$/.test(basename(root)) ||
    owner.mainPath !== dbPath || authorityDirectory !== join(root, 'authority')) throw new Error('commerce_isolation_required');
  const configuration = validateCommerceConfiguration(selection.configuration);
  const stripe = Object.freeze({ secret: selection.stripe.secret, fetch: selection.stripe.fetch });
  const status = selection.appleStatus;
  if (status !== undefined && (!status || !Number.isSafeInteger(status.appAppleId) || status.appAppleId <= 0 ||
    typeof status.client?.getAllSubscriptionStatuses !== 'function' ||
    (status.client.getTransactionHistory !== undefined && typeof status.client.getTransactionHistory !== 'function')))
    throw new Error('commerce_configuration_invalid');
  const appleStatus = status && Object.freeze({ appAppleId: status.appAppleId, client: status.client });
  const admission = new JsonFile(join(authorityDirectory, 'admission.json'), ownerUid, admissionSchema);
  const opening = admission.read();
  if (opening.state !== 'opening' || opening.authorityId !== authorityId || opening.mainPath !== dbPath)
    throw new Error('commerce_opening_required');
  const initial = opening.revision === 1 && opening.databaseGeneration === 1 && opening.appliedDigests.length === 7 &&
    owner.fullBarrier && opening.reason === 'explicit_initial_adoption';
  if (!initial && opening.appliedDigests.length !== 16) throw new Error('commerce_recovery_held');
  const directory = join(root, 'backups');
  const backups = canonicalPath(directory, ownerUid, true);
  const archive = join(directory, stripeWebMigration.name);
  const backup = join(archive, 'before.sqlite'), receipt = join(archive, 'binding.json');
  // Keep the rollback proof outside the main so restoring it cannot silently
  // select a different catalog or substitute a different pre-install backup.
  const binding = () => {
    assertStrictClosedMain(backup);
    return hash(canonical([authorityId, stripeWebMigration, configuration, appleStatus?.appAppleId ?? null,
      fileDigest(backup, ownerUid)]));
  };
  let used = false;
  return async (storage, writer, hasPromo) => {
    if (used) throw new Error('commerce_preparation_consumed');
    used = true;
    if (hasPromo !== undefined && typeof hasPromo !== 'function') throw new Error('commerce_bindings_required');
    const { db } = storage;
    const check = () => {
      admission.read();
      assertIdentity(directory, ownerUid, backups, true);
      assertRuntimeStorage(db, owner, writer);
    };
    check();
    if (initial) {
      const assertEmpty = () => {
        if (hasStripeObjects(db) || owner.ledger.currentSequence() !== 0 ||
          db.prepare('SELECT 1 FROM main."user" LIMIT 1').get() || db.prepare('SELECT 1 FROM main.form_accounts LIMIT 1').get())
          throw new Error('commerce_fresh_store_required');
      };
      assertEmpty();
      mkdirSync(archive, { mode: 0o700 });
      syncDirectory(directory);
      const target = canonicalPath(archive, ownerUid, true);
      await backupAndVerify(db, backup);
      check();
      assertIdentity(archive, ownerUid, target, true);
      syncFile(backup, ownerUid);
      JsonFile.create(receipt, ownerUid, digestSchema, binding());
      storage.migrationBackups.push(backup);
      db.transaction(() => {
        assertEmpty();
        applyStripeWebMigration(db);
        assertInstalled(db, configuration);
        integrity(db);
        owner.assertComposition(db);
      }).immediate();
    } else {
      if (!hasStripeObjects(db)) throw new Error('commerce_recovery_held');
      canonicalPath(archive, ownerUid, true);
      if (new JsonFile(receipt, ownerUid, digestSchema).read() !== binding()) throw new Error('commerce_recovery_held');
      assertInstalled(db, configuration);
    }
    const host = createCommerceHost(db, configuration, { owner, writer, stripe,
      ...(appleStatus ? { appleStatus } : {}), ...(hasPromo ? { hasPromo } : {}) });
    if (!host) throw new Error('commerce_configuration_invalid');
    return host;
  };
}
