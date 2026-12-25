import Database from 'better-sqlite3';
import { operateClosedStorage, type ClosedStorageInput } from './runtime-modules/storage-operations.js';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { initializeAuthority, prepareAdmission, type InitializeAuthorityInput, type PrepareAdmissionInput } from './runtime-modules/admission.js';
import { assertRuntimeUser, parseRuntimeModules, strictJson } from './runtime-modules/configuration.js';
import { operatorReason, reportCrashes } from './safe-output.js';
import type { LedgerRecord } from './lifecycle/deletion-composition.js';
import { backupWithLedger, checkStorage } from './storage-operator.js';
import { backupAndVerify } from './storage.js';

reportCrashes('Storage command failed', operatorReason);
const [action, source, destination, ...extra] = process.argv.slice(2);
if (action === 'authority-init' || action === 'prepare-admission' || action === 'runtime-storage') {
  if (!source || destination || extra.length) throw new Error('One strict JSON input is required');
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
const [ledger, ...more] = action === 'check' ? [destination, ...extra] : extra;
if (!existing(source)) throw new Error('An existing absolute regular non-symlink database is required');
if (more.length || (ledger !== undefined && !isAbsolute(ledger)) || !(action === 'check' || (action === 'backup' && destination && isAbsolute(destination))))
  throw new Error('Usage: storage-cli.js check DATABASE [LEDGER] | backup DATABASE NEW_BACKUP | backup DATABASE NEW_FOLDER LEDGER');
let record: LedgerRecord | null;
if (action === 'backup' && ledger) record = await backupWithLedger(source!, destination!, ledger);
else {
  record = checkStorage(source!, ledger);
  if (action === 'backup') {
    const db = new Database(source!, { readonly: true, fileMustExist: true });
    try { db.pragma('busy_timeout = 5000'); await backupAndVerify(db, destination!); } finally { db.close(); }
  }
}
process.stdout.write(JSON.stringify({ action, verified: true, ...record }) + '\n');

}
