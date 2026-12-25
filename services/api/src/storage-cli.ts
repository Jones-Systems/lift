import Database from 'better-sqlite3';
import { operateClosedStorage, type ClosedStorageInput } from './runtime-modules/storage-operations.js';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { initializeAuthority, prepareAdmission, type InitializeAuthorityInput, type PrepareAdmissionInput } from './runtime-modules/admission.js';
import { assertRuntimeUser, parseRuntimeModules, strictJson } from './runtime-modules/configuration.js';
import { operatorReason, reportCrashes, writeLine } from './safe-output.js';
import type { LedgerRecord } from './lifecycle/deletion-composition.js';
import { backupWithLedger, checkStorage, restoreToFolder } from './storage-operator.js';
import { canonicalPath } from './runtime-path.js';
import { backupAndVerify } from './storage.js';

reportCrashes('Storage command failed', operatorReason);
const [action, source, given, ...extra] = process.argv.slice(2);
if (action === 'authority-init' || action === 'prepare-admission' || action === 'runtime-storage') {
  if (!source || given || extra.length) throw new Error('One strict JSON input is required');
  const input = strictJson(source) as InitializeAuthorityInput | PrepareAdmissionInput | ClosedStorageInput;
  if (!input || typeof input !== 'object') throw new Error('Object input required');
  const configuration = parseRuntimeModules(input.configuration, true);
  if (configuration) assertRuntimeUser(configuration);
  if (action === 'authority-init') initializeAuthority(input as InitializeAuthorityInput);
  else if(action==='prepare-admission') prepareAdmission(input as PrepareAdmissionInput);
  else await operateClosedStorage(input as ClosedStorageInput);
  process.stdout.write(JSON.stringify({action, prepared:true, listener:false})+'\n');
} else {
const existing = (path: string | undefined) => !!path && isAbsolute(path) && existsSync(path) && statSync(path).isFile() && realpathSync(path) === resolve(path);
const [ledger, ...more] = action === 'check' ? [given, ...extra] : extra;
if (!existing(source)) throw new Error('An existing absolute regular non-symlink database is required');
// A restore says what became of the database used until now, because only that may know of a closure the ledger lacks.
const [how, previous] = more, gone = how === '--previous-gone' && more.length === 1;
// A folder on the way may be a link. The server and the ledger accept only the real path, so that is what is used and printed.
const destination = given && isAbsolute(given) ? canonicalPath(given) : undefined;
const complete = action === 'check' ? !more.length : !!destination &&
  (action === 'backup' ? !more.length : action === 'restore' && !!ledger && (gone || (how === '--previous' && !!previous && more.length === 2)));
if (!complete || (ledger !== undefined && !isAbsolute(ledger)))
  throw new Error('Usage: storage-cli.js check DATABASE [LEDGER] | backup DATABASE NEW_BACKUP | backup DATABASE NEW_FOLDER LEDGER | restore BACKUP NEW_FOLDER LEDGER (--previous DATABASE | --previous-gone)');
let record: LedgerRecord | null;
if (action === 'restore') {
  if (!gone && !existing(previous)) throw new Error('The previous database must be an existing absolute regular non-symlink file. If it no longer exists, say --previous-gone.');
  const { compared, ...restored } = await restoreToFolder(source!, destination!, ledger!, gone ? null : previous!);
  record = restored;
  if (!compared) writeLine(`Not checked, because ${gone ? 'the previous database is gone' : 'there is no note beside the previous database, so it can be an older copy'}: whether an account was closed that this ledger does not list. Such an account would be open again. The ledger ${record.ledger} lists ${record.closedAccounts} closed ${record.closedAccounts === 1 ? 'account' : 'accounts'}. Compare that with the newest number you kept before you start the server.`);
} else if (action === 'backup' && ledger) record = await backupWithLedger(source!, destination!, ledger);
else {
  record = checkStorage(source!, ledger);
  if (action === 'backup') {
    const db = new Database(source!, { readonly: true, fileMustExist: true });
    try { db.pragma('busy_timeout = 5000'); await backupAndVerify(db, destination!); } finally { db.close(); }
  }
}
process.stdout.write(JSON.stringify({ action, verified: true, ...record }) + '\n');

}
