import Database from 'better-sqlite3';
import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import type { DisableRecord, SuppressionLedger } from './types.js';

export const suppressionLedgerSchema = `
CREATE TABLE suppression_authority(identity TEXT PRIMARY KEY, sequence INTEGER NOT NULL CHECK(sequence>=0));
CREATE TABLE suppression_records(sequence INTEGER PRIMARY KEY, account_id TEXT NOT NULL UNIQUE, auth_user_id TEXT NOT NULL UNIQUE,
 epoch INTEGER NOT NULL CHECK(epoch>0), request_id TEXT NOT NULL UNIQUE, disabled_at_ms INTEGER NOT NULL);
CREATE TRIGGER suppression_retained BEFORE DELETE ON suppression_records BEGIN SELECT RAISE(ABORT,'suppression_retained'); END;
CREATE TRIGGER suppression_immutable BEFORE UPDATE ON suppression_records BEGIN SELECT RAISE(ABORT,'suppression_immutable'); END;
CREATE TRIGGER suppression_sequence BEFORE UPDATE ON suppression_authority WHEN NEW.identity<>OLD.identity OR NEW.sequence<>OLD.sequence+1
 BEGIN SELECT RAISE(ABORT,'suppression_sequence'); END;
CREATE TRIGGER suppression_authority_retained BEFORE DELETE ON suppression_authority BEGIN SELECT RAISE(ABORT,'suppression_authority_retained'); END;
`;
type Row = { sequence: number; account_id: string; auth_user_id: string; epoch: number; request_id: string; disabled_at_ms: number };
const record = (r: Row): DisableRecord => ({ sequence: r.sequence, accountId: r.account_id, authUserId: r.auth_user_id,
  epoch: r.epoch, requestId: r.request_id, disabledAtMs: r.disabled_at_ms });
const normalizeLedgerSql = (sql: string) => sql.trim().replace(/\s+/g, ' ').replace(/;$/, '');
const expectedLedgerSchemaEntries: ReadonlyMap<string, Readonly<{ raw: string; normalized: string }>> = (() => {
  const map = new Map<string, Readonly<{ raw: string; normalized: string }>>();
  for (const match of suppressionLedgerSchema.matchAll(/CREATE TABLE (\w+)[\s\S]*?\);|CREATE TRIGGER (\w+)[\s\S]*?END;/g)) {
    const raw = match[0].trim().replace(/;$/, '');
    map.set((match[1] ?? match[2])!, Object.freeze({ raw, normalized: normalizeLedgerSql(match[0]) }));
  }
  return map;
})();
const expectedLedgerAutoIndexes: ReadonlySet<string> = new Set([
  'sqlite_autoindex_suppression_authority_1',
  'sqlite_autoindex_suppression_records_1',
  'sqlite_autoindex_suppression_records_2',
  'sqlite_autoindex_suppression_records_3',
]);
const expectedAuthorityColumns = Object.freeze([
  ['identity', 'TEXT', 0, 1],
  ['sequence', 'INTEGER', 1, 0],
] as const);
const expectedRecordsColumns = Object.freeze([
  ['sequence', 'INTEGER', 0, 1],
  ['account_id', 'TEXT', 1, 0],
  ['auth_user_id', 'TEXT', 1, 0],
  ['epoch', 'INTEGER', 1, 0],
  ['request_id', 'TEXT', 1, 0],
  ['disabled_at_ms', 'INTEGER', 1, 0],
] as const);
function matchTableColumns(
  columns: readonly { name: string; type: string; notnull: number; pk: number; dflt_value: unknown }[],
  expected: readonly (readonly [string, string, number, number])[],
): boolean {
  if (columns.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    const col = columns[i]!;
    const exp = expected[i]!;
    if (col.dflt_value !== null || col.name !== exp[0] || col.type !== exp[1] || col.notnull !== exp[2] || col.pk !== exp[3]) return false;
  }
  return true;
}

type ValidatedSchemaState = {
  schemaVersion: number;
  dataVersion: number;
  totalChanges: number;
  dev: bigint;
  ino: bigint;
  size: bigint;
  mtimeNs: bigint;
  ctimeNs: bigint;
};
const validatedLedgerSchemas = new WeakMap<ExistingSuppressionLedger, ValidatedSchemaState>();

/** Other users could otherwise read who left, or put another file in the ledger's place. */
export function assertLedgerFolder(folder: string): void {
  if ((statSync(folder).mode & 0o077) !== 0)
    throw new Error('Other users can open the folder of the account deletion ledger. Keep the ledger in a folder of its own and run chmod 700 on that folder.');
}
/** Every deletion is written here first, so a server that can only read it could delete nobody. */
export function assertLedgerChangeable(path: string): void {
  try { accessSync(path, constants.R_OK | constants.W_OK); accessSync(dirname(path), constants.W_OK | constants.X_OK); }
  catch { throw new Error('The user that runs the server must be able to change the account deletion ledger and make files in its folder.'); }
}
export function assertLedgerCustody(path: string): void {
  if (!isAbsolute(path) || realpathSync(path) !== resolve(path) || !statSync(path).isFile())
    throw new Error('The account deletion ledger must be a regular file, named by an absolute path without symbolic links.');
  if ((statSync(path).mode & 0o077) !== 0) throw new Error('Other users can open the account deletion ledger. Run chmod 600 on that file.');
  assertLedgerFolder(dirname(path));
}

// Custody/provisioning is root-owned. This opens only an explicitly bound existing authority; it never creates one.
export class ExistingSuppressionLedger implements SuppressionLedger {
  private readonly db: Database.Database;
  private floor: number;
  private readonly inode: number;
  private readonly device: number;
  private readonly resolvedPath: string;
  private readonly parentDir: string;
  private readonly stmtAuthority: Database.Statement;
  private readonly stmtMax: Database.Statement;
  private readonly stmtLookup: Database.Statement;
  private readonly stmtLookupUser: Database.Statement;
  private readonly stmtInventory: Database.Statement;
  private readonly stmtSchema: Database.Statement;
  private readonly stmtTableInfoAuthority: Database.Statement;
  private readonly stmtTableInfoRecords: Database.Statement;
  private readonly stmtForEachRecord: Database.Statement;
  private readonly stmtVersions: Database.Statement;
  constructor(private readonly path: string, private readonly identity: string, minimumSequence: number, readonly = false) {
    const resolvedPath = resolve(path), parentDir = dirname(path);
    if (!identity || !Number.isSafeInteger(minimumSequence) || minimumSequence < 0) throw new Error('The account deletion ledger needs its ID.');
    assertLedgerCustody(path);
    const initial = statSync(path);
    this.inode = initial.ino; this.device = initial.dev;
    this.resolvedPath = resolvedPath; this.parentDir = parentDir;
    this.db = new Database(path, { fileMustExist: true, readonly }); this.floor = minimumSequence;
    try {
      if (!readonly) this.db.pragma('journal_mode = DELETE'); // EXTRA also saves the end of each transaction to disk, so a power cut cannot undo a closure the database already has.
      this.db.pragma('synchronous = EXTRA'); this.db.pragma('busy_timeout = 5000');
      this.stmtAuthority = this.db.prepare('SELECT identity,sequence FROM suppression_authority');
      this.stmtMax = this.db.prepare('SELECT COALESCE(MAX(sequence),0) AS sequence,COUNT(*) AS count FROM suppression_records');
      this.stmtLookup = this.db.prepare('SELECT * FROM suppression_records WHERE account_id=?');
      this.stmtLookupUser = this.db.prepare('SELECT * FROM suppression_records WHERE auth_user_id=?');
      this.stmtInventory = this.db.prepare('SELECT count(*) n,COALESCE(max(length(CAST(sql AS BLOB))),0) bytes FROM sqlite_schema');
      this.stmtSchema = this.db.prepare('SELECT type,name,sql FROM sqlite_schema ORDER BY name');
      this.stmtTableInfoAuthority = this.db.prepare('PRAGMA table_info(suppression_authority)');
      this.stmtTableInfoRecords = this.db.prepare('PRAGMA table_info(suppression_records)');
      this.stmtForEachRecord = this.db.prepare(`SELECT sequence,epoch,disabled_at_ms,
        CASE WHEN length(CAST(account_id AS BLOB)) BETWEEN 1 AND 256 THEN account_id ELSE NULL END account_id,
        CASE WHEN length(CAST(auth_user_id AS BLOB)) BETWEEN 1 AND 256 THEN auth_user_id ELSE NULL END auth_user_id,
        CASE WHEN length(CAST(request_id AS BLOB)) BETWEEN 1 AND 256 THEN request_id ELSE NULL END request_id
        FROM suppression_records ORDER BY sequence`);
      this.stmtVersions = this.db.prepare('SELECT (SELECT * FROM pragma_schema_version) AS sv, (SELECT * FROM pragma_data_version) AS dv, total_changes() AS tc');
      this.currentSequence();
    }
    catch (error) { this.db.close(); throw error; }
  }
  currentSequenceVerified(): number {
    const row = this.stmtAuthority.all() as { identity: string; sequence: number }[];
    const max = this.stmtMax.get() as { sequence: number; count: number };
    const value = row[0];
    if (row.length !== 1 || !value || value.identity !== this.identity || !Number.isSafeInteger(value.sequence) || value.sequence < this.floor ||
      value.sequence !== max.sequence || max.count !== max.sequence) throw new Error('What the ledger lists has changed outside the server.');
    this.floor = value.sequence; return value.sequence;
  }
  currentSequence(): number {
    const file = statSync(this.path, { throwIfNoEntry: false });
    if (!file || realpathSync(this.path) !== this.resolvedPath || file.ino !== this.inode || file.dev !== this.device ||
      !file.isFile() || (file.mode & 0o077) !== 0 || (statSync(this.parentDir).mode & 0o077) !== 0)
      throw new Error('The ledger was moved, replaced or opened to other users.');
    return this.currentSequenceVerified();
  }
  lookupVerified(accountId: string): DisableRecord | null {
    const row = this.stmtLookup.get(accountId) as Row | undefined;
    return row ? record(row) : null;
  }
  lookup(accountId: string): DisableRecord | null {
    this.currentSequence();
    return this.lookupVerified(accountId);
  }
  lookupUser(authUserId: string): DisableRecord | null {
    this.currentSequence();
    const row = this.stmtLookupUser.get(authUserId) as Row | undefined;
    return row ? record(row) : null;
  }
  recordDisable(input: Omit<DisableRecord, 'sequence'>): DisableRecord {
    if (!input.accountId || !input.authUserId || !input.requestId || !Number.isSafeInteger(input.epoch) || input.epoch < 1 ||
      !Number.isSafeInteger(input.disabledAtMs) || input.disabledAtMs < 0) throw new Error('Invalid suppression evidence');
    return this.db.transaction(() => {
      const sequence = this.currentSequence(); const prior = this.lookupVerified(input.accountId);
      if (prior) {
        if (prior.authUserId !== input.authUserId || prior.epoch !== input.epoch || prior.requestId !== input.requestId)
          throw new Error('Suppression evidence conflict');
        return prior;
      }
      this.db.prepare('UPDATE suppression_authority SET sequence=? WHERE identity=? AND sequence=?').run(sequence + 1, this.identity, sequence);
      this.db.prepare('INSERT INTO suppression_records VALUES(?,?,?,?,?,?)')
        .run(sequence + 1, input.accountId, input.authUserId, input.epoch, input.requestId, input.disabledAtMs);
      return { ...input, sequence: sequence + 1 };
    }).immediate();
  }
  reconcileRestore(apply: (entry: DisableRecord) => void): number {
    const before = this.currentSequence();
    for (const row of this.db.prepare('SELECT * FROM suppression_records ORDER BY sequence').iterate()) apply(record(row as Row));
    const after = this.currentSequence();
    if (before !== after) throw new Error('Suppression changed during restore admission');
    return after;
  }
  validateSchema(): void {
    const stat = statSync(this.path, { bigint: true });
    const versions = this.stmtVersions.get() as { sv: number; dv: number; tc: number };
    const cached = validatedLedgerSchemas.get(this);
    if (cached && cached.schemaVersion === versions.sv && cached.dataVersion === versions.dv &&
      cached.totalChanges === versions.tc && cached.dev === stat.dev && cached.ino === stat.ino &&
      cached.size === stat.size && cached.mtimeNs === stat.mtimeNs && cached.ctimeNs === stat.ctimeNs) {
      return;
    }
    validatedLedgerSchemas.delete(this);
    const inventory = this.stmtInventory.get() as { n: number; bytes: number };
    if (inventory.n !== 10 || inventory.bytes > 65536) throw new Error('Suppression schema bounds');
    const actual = this.stmtSchema.all() as { type: string; name: string; sql: string | null }[];
    let matchedExpected = 0;
    let matchedAuto = 0;
    for (let i = 0; i < actual.length; i++) {
      const row = actual[i]!;
      if (row.sql === null && row.type === 'index' && expectedLedgerAutoIndexes.has(row.name)) {
        matchedAuto++;
        continue;
      }
      const exp = expectedLedgerSchemaEntries.get(row.name);
      if (!exp || !row.sql || (row.sql !== exp.raw && normalizeLedgerSql(row.sql) !== exp.normalized))
        throw new Error('Suppression schema mismatch');
      matchedExpected++;
    }
    if (matchedExpected !== expectedLedgerSchemaEntries.size || matchedAuto !== expectedLedgerAutoIndexes.size ||
      this.db.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Suppression schema/integrity mismatch');
    const authCols = this.stmtTableInfoAuthority.all() as { name: string; type: string; notnull: number; pk: number; dflt_value: unknown }[];
    const recCols = this.stmtTableInfoRecords.all() as { name: string; type: string; notnull: number; pk: number; dflt_value: unknown }[];
    if (!matchTableColumns(authCols, expectedAuthorityColumns) || !matchTableColumns(recCols, expectedRecordsColumns))
      throw new Error('Suppression columns mismatch');
    validatedLedgerSchemas.set(this, {
      schemaVersion: versions.sv,
      dataVersion: versions.dv,
      totalChanges: versions.tc,
      dev: stat.dev,
      ino: stat.ino,
      size: stat.size,
      mtimeNs: stat.mtimeNs,
      ctimeNs: stat.ctimeNs,
    });
  }
  forEachRecord(apply: (entry: DisableRecord) => void, maximum = 100000, verified = false): void {
    this.validateSchema(); const sequence = verified ? this.currentSequenceVerified() : this.currentSequence();
    if (sequence > maximum) throw new Error('Suppression traversal capacity');
    let expected = 1;
    for (const row of this.stmtForEachRecord.iterate() as Iterable<Row>) {
      const entry = record(row);
      if (entry.sequence !== expected++ || !entry.accountId || !entry.authUserId || !entry.requestId ||
        !Number.isSafeInteger(entry.epoch) || entry.epoch < 1 || !Number.isSafeInteger(entry.disabledAtMs) || entry.disabledAtMs < 0) throw new Error('Suppression record invalid');
      apply(Object.freeze(entry));
    }
    if (expected - 1 !== sequence) throw new Error('Suppression traversal changed');
  }
  close(): void { if (this.db.open) this.db.close(); }
}
