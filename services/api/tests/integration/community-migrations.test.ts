import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, join } from 'node:path';
import { migrations, openStorage, hash, schemaAfter, schemaOf, type Migration, type Sqlite } from '../../src/storage.js';
import { copySeededStorageTemplate } from '../template-db.js';
import { composeAccountMigrations } from '../../src/lifecycle/composition.js';
import { activityMigration } from '../../src/activity/migration.js';
import { communityMigration } from '../../src/community/migration.js';
import { communityExtensionMigration } from '../../src/community/extension-migration.js';
import { communityBlockHistorySql } from '../../src/community/block-history.js';
import { featureBoardMigrationVersion, featureBoardMigrationSql } from '../../src/community/board/migration.js';
import { featureBoardCorrectionMigrationSql } from '../../src/community/board/correction-migration.js';
import { selectAccountModuleMigrations } from '../../src/integration/account-modules/migrations.js';
import { install } from './account-modules/fixture.js';

import { lifecycleMigration } from '../../src/lifecycle/migration.js';
import { mascotPreferencesMigration } from '../../src/lifecycle/preferences-migration.js';
import { usageMigrationVersion, usageMigrationSql } from '../../src/usage-limits/migration.js';
import { bugIntakeMigrationSql } from '../../src/bug-intake/migration.js';
import { communityRemovalSnapshotsMigrationSql } from '../../src/community/removal-snapshots.js';

const historical13 = [...migrations, activityMigration, communityMigration, lifecycleMigration,
  mascotPreferencesMigration, communityExtensionMigration, { version: featureBoardMigrationVersion, sql: featureBoardMigrationSql }];
const historical15 = [...historical13, { version: usageMigrationVersion, sql: usageMigrationSql },
  { version: 15, sql: bugIntakeMigrationSql }];

const additions = { extension: communityExtensionMigration,
  board: { version: featureBoardMigrationVersion, sql: featureBoardMigrationSql } };
const composed16 = composeAccountMigrations(activityMigration, communityMigration, additions);

async function copyStorageCheckpoint(targetPath: string, version: 13 | 15 | 16 | 19, list: readonly Migration[]): Promise<void> {
  await copySeededStorageTemplate(targetPath, `community-migrations-${version}`, async templatePath => {
    const buildRoot = mkdtempSync(join(homedir(), '.form-community-migrations-seed-'));
    chmodSync(buildRoot, 0o700);
    try {
      const workPath = join(buildRoot, 'main.sqlite');
      if (version === 15) await copyStorageCheckpoint(workPath, 13, historical13);
      else if (version === 16) await copyStorageCheckpoint(workPath, 15, historical15);
      else if (version === 19) await copyStorageCheckpoint(workPath, 16, composed16);
      const { db } = await openStorage(workPath, list);
      db.close();
      copyFileSync(workPath, templatePath);
      chmodSync(templatePath, 0o600);
    } finally {
      rmSync(buildRoot, { recursive: true, force: true });
    }
  });
}

test('additive composition retains the exact original migrations and preserves SQL1–15 and appends exact Community16', () => {
  const baseline = composeAccountMigrations(activityMigration, communityMigration);
  const composed = composeAccountMigrations(activityMigration, communityMigration, additions);
  assert.deepEqual(composed.map(m => m.version), Array.from({ length: 16 }, (_, i) => i + 1));
  assert.deepEqual(composed.slice(0, 11), baseline);
  for (let i = 0; i < migrations.length; i++) assert.equal(composed[i], migrations[i]);
  assert.equal(composed[11], communityExtensionMigration);
  assert.equal(composed[12]?.sql, featureBoardMigrationSql);
  assert.deepEqual(composed.slice(0, 15), historical15);
  assert.deepEqual(composed.slice(0, 15).map(m => hash(m.sql)), historical15.map(m => hash(m.sql)));
  assert.equal(composed[15]?.sql, communityRemovalSnapshotsMigrationSql);
  assert.equal(Buffer.byteLength(composed[15]!.sql), 1072);
  assert.equal(hash(composed[15]!.sql), '5bdc7d61c9647576b1302ca5ff469d9702f065e35b32c6462d833e468e34c23d');
});

test('historical13/15 upgrade to current16 and every current16 storage reopens without migration replay', async () => {
  const parent = resolve('.scratch');
  mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-migrations-'));
  let db: Sqlite | undefined;
  const cleanup = () => { if (db?.open) db.close(); rmSync(root, { recursive: true, force: true }); };
  const interrupted = () => { cleanup(); process.exit(130); };
  const terminated = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  try {
    const selected = composed16;
    for (const [version, initial] of [[13, historical13], [15, historical15], [16, selected]] as const) {
      const path = join(root, `synthetic-${initial.length}.sqlite`);
      await copyStorageCheckpoint(path, version, initial);
      const first = await openStorage(path, initial); db = first.db;
      const before = db.prepare('SELECT version,checksum,applied_at FROM form_migrations ORDER BY version').all();
      assert.equal(before.length, initial.length);
      db.close(); db = undefined;
      const upgraded = await openStorage(path, selected); db = upgraded.db;
      assert.equal(upgraded.migrationBackups.length, 16 - initial.length);
      assert.deepEqual(db.prepare('SELECT version,checksum,applied_at FROM form_migrations WHERE version<=? ORDER BY version').all(initial.length), before);
      const current = db.prepare('SELECT version,checksum,applied_at FROM form_migrations ORDER BY version').all();
      assert.equal(current.length, 16);
      assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='community_removal_snapshots'").get());
      db.close(); db = undefined;
      const reopened = await openStorage(path, selected); db = reopened.db;
      assert.deepEqual(reopened.migrationBackups, []);
      assert.deepEqual(db.prepare('SELECT version,checksum,applied_at FROM form_migrations ORDER BY version').all(), current);
      assert.deepEqual(db.pragma('foreign_key_check'), []);
      assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
      db.close(); db = undefined;
    }
  } finally {
    process.off('SIGINT', interrupted); process.off('SIGTERM', terminated); cleanup();
  }
});

test('additive composition rejects missing, empty or misordered module slots', () => {
  for (const input of [
    { ...additions, extension: { version: 13, sql: 'SELECT 1' } },
    { ...additions, board: { version: 12, sql: 'SELECT 1' } },
    { ...additions, board: { version: 13, sql: '  ' } },
  ]) assert.throws(() => composeAccountMigrations(activityMigration, communityMigration, input));
  assert.throws(() => composeAccountMigrations(activityMigration, communityMigration,
    { extension: communityExtensionMigration } as typeof additions));
});

test('actual16-schema SQL applies atomically and preserves Community foreign-key integrity', () => {
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys=ON');
    db.transaction(() => {
      for (const migration of composeAccountMigrations(activityMigration, communityMigration, additions))
        db.exec(migration.sql);
    })();
    assert.deepEqual(db.pragma('foreign_key_check'), []);
    assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'community_%'")
      .all() as { name: string }[];
    assert.ok(tables.some(row => row.name === 'community_board_features'));
    assert.ok(tables.some(row => row.name === 'community_match_enrollments'));
    assert.ok(tables.some(row => row.name === 'community_removal_snapshots'));
    assert.equal(tables.filter(row => row.name.startsWith('community_board_')).length, 9);
    for (const { name } of tables) {
      const links = db.pragma(`foreign_key_list('${name}')`) as { table: string }[];
      assert.ok(links.every(link => link.table.startsWith('community_')), name);
    }
  } finally { db.close(); }
});

test('selected storage upgrades19 to exact20 once and rejects reopening with an older prefix', async () => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-correction-migrations-'));
  let db: Sqlite | undefined;
  const cleanup = () => { if (db?.open) db.close(); rmSync(root, { recursive: true, force: true }); };
  const interrupt = () => { cleanup(); process.exit(130); }, terminate = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupt); process.once('SIGTERM', terminate);
  try {
    const base = composed16;
    const previous = selectAccountModuleMigrations({ mode: 'source-only', modules: 'usage-bug-training-feedback-and-source-prescription' }, base);
    const selected = selectAccountModuleMigrations({ mode: 'source-only', modules: 'usage-bug-training-feedback-source-prescription-and-board-correction' }, base);
    const path = join(root, 'synthetic.sqlite');
    await copyStorageCheckpoint(path, 19, previous);
    const initial = await openStorage(path, previous); db = initial.db;
    const before = db.prepare('SELECT version,checksum,applied_at FROM form_migrations ORDER BY version').all();
    assert.equal(before.length, 19);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name='community_board_correction_events'").get(), undefined);
    db.close(); db = undefined;
    const upgraded = await openStorage(path, selected); db = upgraded.db;
    assert.equal(upgraded.migrationBackups.length, 1);
    assert.deepEqual(db.prepare('SELECT version,checksum,applied_at FROM form_migrations WHERE version<=19 ORDER BY version').all(), before);
    assert.deepEqual(db.prepare('SELECT version,checksum FROM form_migrations WHERE version=20').get(), { version: 20, checksum: hash(featureBoardCorrectionMigrationSql) });
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='community_board_correction_events'").get());
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='community_board_correction_immutable'").get());
    const history = db.prepare('SELECT * FROM form_migrations ORDER BY version').all(); db.close(); db = undefined;
    await assert.rejects(openStorage(path, previous), /Unknown or modified migration history/);
    const reopened = await openStorage(path, selected); db = reopened.db;
    assert.deepEqual(reopened.migrationBackups, []); assert.deepEqual(db.prepare('SELECT * FROM form_migrations ORDER BY version').all(), history);
    assert.deepEqual(db.pragma('foreign_key_check'), []); assert.equal(db.pragma('integrity_check', { simple: true }), 'ok');
  } finally { process.off('SIGINT', interrupt); process.off('SIGTERM', terminate); cleanup(); }
});

test('owner deletion upgrades block-history storage once and bars both older Community servers', async t => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-owner-upgrade-'));
  const path = join(root, 'synthetic.sqlite');
  const selected = composeAccountMigrations(activityMigration, communityMigration, additions);
  let db: Sqlite = new Database(path);
  t.after(() => { if (db.open) db.close(); rmSync(root, { recursive: true, force: true }); });
  install(db, selected);
  db.exec(communityBlockHistorySql);
  const before = db.prepare('SELECT * FROM form_migrations ORDER BY version').all();
  db.exec(`INSERT INTO community_groups VALUES('g','Group','a','active',1,1,'2026-10-01',NULL);
    INSERT INTO community_members VALUES('g','a','m','Author','owner','active',1,1,'2026-10-01',NULL);
    INSERT INTO community_posts VALUES('p','g',1,'a',1,1,'win',NULL,'Text','published','community-v1','2026-10-01','2026-10-31');
    INSERT INTO community_reactions VALUES('p','b',1,'thanks',1,3,'2026-10-02')`);
  const reactions = db.prepare('SELECT * FROM community_reactions').all();
  db.close();
  const upgraded = await openStorage(path, selected); db = upgraded.db;
  assert.equal(db.pragma('user_version', { simple: true }), 2);
  assert.equal(upgraded.migrationBackups.length, 1);
  const backup = new Database(upgraded.migrationBackups[0]!, { readonly: true });
  try {
    assert.equal(backup.pragma('user_version', { simple: true }), 1);
    assert.deepEqual(backup.prepare('SELECT * FROM community_reactions').all(), reactions);
  } finally { backup.close(); }
  assert.deepEqual(db.prepare('SELECT * FROM form_migrations ORDER BY version').all(), before);
  // The v1 server requires user_version 1 and every original reaction index. Pre-v1 ignores the version.
  assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name='community_reaction_account'").get(), undefined);
  db.exec("DELETE FROM community_posts WHERE id='p'");
  db.close();
  const reopened = await openStorage(path, selected); db = reopened.db;
  assert.deepEqual(reopened.migrationBackups, []);
  assert.deepEqual(db.prepare('SELECT * FROM community_reactions').all(), reactions);
  assert.deepEqual(db.pragma('foreign_key_check'), []);
  assert.throws(() => db.exec("INSERT INTO community_reactions VALUES('missing','b',1,'cheer',1,1,'2026-10-03')"), /community_reaction_post_missing/);
  assert.throws(() => db.exec("UPDATE community_reactions SET post_id='other'"), /community_reaction_post_immutable/);
  db.pragma('user_version = 1'); db.close();
  await assert.rejects(openStorage(path, selected), /community_reactions is missing or changed/);
});

test('block history prevents a legacy server from opening retained content after unblock', async t => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-downgrade-'));
  const path = join(root, 'synthetic.sqlite');
  const selected = composed16;
  let db: Sqlite | undefined;
  t.after(() => { if (db?.open) db.close(); rmSync(root, { recursive: true, force: true }); });
  await copyStorageCheckpoint(path, 16, selected);
  db = (await openStorage(path, selected)).db;
  db.prepare("INSERT INTO community_blocks VALUES('pair','a','b',2,0,?,?)")
    .run('2026-10-01T00:00:00.000Z', '2026-10-02T00:00:00.000Z');
  db.close();
  db = (await openStorage(path, selected)).db;
  // The legacy startup guard requires every SQL1–16 object and column, but accepts extra columns.
  const installed = new Map(schemaOf(db).map(part => [part.name, part.columns]));
  const missing = schemaAfter(selected).filter(({ name, columns }) =>
    !installed.has(name) || columns.some(column => !installed.get(name)!.includes(column)));
  assert.deepEqual(missing.map(part => part.name), ['community_blocks_subject', 'community_reaction_account']);
  assert.equal(db.pragma('user_version', { simple: true }), 2);
  assert.equal(db.prepare('SELECT unblocked_at FROM community_blocks').pluck().get(), '2026-10-02T00:00:00.000Z');
  db.pragma('user_version = 3'); db.close();
  await assert.rejects(openStorage(path, selected), /Unknown Community schema version/);
});

test('the earlier column-only build acquires the downgrade barrier once and retains its cutoff', async t => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-block-upgrade-'));
  const path = join(root, 'synthetic.sqlite');
  const selected = composeAccountMigrations(activityMigration, communityMigration, additions);
  let db: Sqlite = new Database(path);
  t.after(() => { if (db.open) db.close(); rmSync(root, { recursive: true, force: true }); });
  install(db, selected);
  db.exec('ALTER TABLE community_blocks ADD COLUMN unblocked_at TEXT');
  const cutoff = '2026-10-03T00:00:00.000Z';
  db.prepare("INSERT INTO community_blocks VALUES('pair','a','b',2,0,?,?)").run('2026-10-01T00:00:00.000Z', cutoff);
  db.close();
  const upgrade = await openStorage(path, selected); db = upgrade.db;
  assert.equal(upgrade.migrationBackups.length, 1);
  assert.equal(db.pragma('user_version', { simple: true }), 2);
  db.close();
  const next = await openStorage(path, selected); db = next.db;
  assert.deepEqual(next.migrationBackups, []);
  assert.equal(db.prepare('SELECT unblocked_at FROM community_blocks').pluck().get(), cutoff);
  db.exec('CREATE INDEX community_blocks_subject ON community_blocks(subject_account_id,active)');
  db.close();
  await assert.rejects(openStorage(path, selected), /community_blocks is missing or changed/);
});

test('existing Community storage gains a nullable unblock time once without rewriting SQL12, block revisions or history', async t => {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true });
  const root = mkdtempSync(join(parent, 'community-blocks-'));
  const path = join(root, 'synthetic.sqlite');
  const selected = composeAccountMigrations(activityMigration, communityMigration, additions);
  let db: Sqlite = new Database(path);
  t.after(() => { if (db.open) db.close(); rmSync(root, { recursive: true, force: true }); });
  db.exec('CREATE TABLE form_migrations(version INTEGER PRIMARY KEY, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)');
  for (const migration of selected) {
    db.exec(migration.sql);
    db.prepare('INSERT INTO form_migrations VALUES(?,?,?)').run(migration.version, hash(migration.sql), '2026-10-01T00:00:00.000Z');
  }
  const history = db.prepare('SELECT * FROM form_migrations ORDER BY version').all();
  const at = '2026-10-02T00:00:00.000Z';
  db.prepare("INSERT INTO community_blocks VALUES('old','a','b',2,0,?),('current','b','a',1,1,?)").run(at, at);
  db.close();
  const upgraded = await openStorage(path, selected); db = upgraded.db;
  assert.equal(upgraded.migrationBackups.length, 1);
  const backup = new Database(upgraded.migrationBackups[0]!, { readonly: true });
  try {
    assert.deepEqual(backup.prepare('SELECT * FROM form_migrations ORDER BY version').all(), history);
    assert.equal(backup.prepare("SELECT count(*) FROM pragma_table_info('community_blocks') WHERE name='unblocked_at'").pluck().get(), 0);
    assert.equal(backup.prepare('SELECT count(*) FROM community_blocks').pluck().get(), 2);
  } finally { backup.close(); }
  assert.deepEqual(db.prepare('SELECT * FROM form_migrations ORDER BY version').all(), history);
  assert.deepEqual(db.prepare('SELECT id,revision,active,unblocked_at FROM community_blocks ORDER BY id').all(),
    [{ id: 'current', revision: 1, active: 1, unblocked_at: null }, { id: 'old', revision: 2, active: 0, unblocked_at: null }]);
  db.prepare("UPDATE community_blocks SET unblocked_at=? WHERE id='old'").run(at); db.close();
  const reopened = await openStorage(path, selected); db = reopened.db;
  assert.deepEqual(reopened.migrationBackups, []);
  assert.equal(db.prepare("SELECT unblocked_at FROM community_blocks WHERE id='old'").pluck().get(), at);
  db.exec('ALTER TABLE community_blocks ADD COLUMN unexpected TEXT'); db.close();
  await assert.rejects(openStorage(path, selected), /community_blocks is missing or changed/);
});
