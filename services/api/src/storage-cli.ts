import Database from 'better-sqlite3';
import { operateClosedStorage, type ClosedStorageInput } from './runtime-modules/storage-operations.js';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { initializeAuthority, prepareAdmission, type InitializeAuthorityInput, type PrepareAdmissionInput } from './runtime-modules/admission.js';
import { parseRuntimeModules, strictJson } from './runtime-modules/configuration.js';
import { assertOrdinaryStorage, backupWithLedger, checkWithLedger, restoreWithLedger, usesAccountDeletion } from './lifecycle/deletion-storage.js';
import { operatorReason, reportCrashes } from './safe-output.js';
import { backupAndVerify, integrity } from './storage.js';

reportCrashes('Storage command failed', operatorReason);
const [action, source, destination, ...extra] = process.argv.slice(2);
if (action === 'authority-init' || action === 'prepare-admission' || action === 'runtime-storage') {
  if (!source || destination || extra.length) throw new Error('One strict JSON input is required');
  const input = strictJson(source) as InitializeAuthorityInput | PrepareAdmissionInput | ClosedStorageInput;
  if (!input || typeof input !== 'object') throw new Error('Object input required');
  parseRuntimeModules(input.configuration, true);
  if (action === 'authority-init') initializeAuthority(input as InitializeAuthorityInput);
  else if(action==='prepare-admission') prepareAdmission(input as PrepareAdmissionInput);
  else await operateClosedStorage(input as ClosedStorageInput);
  process.stdout.write(JSON.stringify({action, prepared:true, listener:false})+'\n');
} else {
const existing = (path: string | undefined) => !!path && isAbsolute(path) && existsSync(path) && statSync(path).isFile() && realpathSync(path) === resolve(path);
const [ledger, ledgerCopy] = extra;
if (!existing(source)) throw new Error('An existing absolute regular non-symlink database is required');
if (![destination, ...extra].every(path => path === undefined || isAbsolute(path)) || !(action === 'check' ? !extra.length
  : action === 'backup' ? destination && (!extra.length || extra.length === 2) : action === 'restore' && destination && extra.length === 1))
  throw new Error('Usage: storage-cli.js check DATABASE [LEDGER] | backup DATABASE NEW_BACKUP [LEDGER NEW_LEDGER_COPY] | restore BACKUP DATABASE LEDGER');
const report = (result: object = {}) => process.stdout.write(JSON.stringify({ action, verified: true, ...result }) + '\n');
if (action === 'restore') {
  if (existsSync(destination!) && !existing(destination)) throw new Error('The database to replace must be a regular non-symlink file');
  report(restoreWithLedger(source!, destination!, ledger!));
} else {
  const db = new Database(source!, { readonly: true, fileMustExist: true });
  try {
    db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000');
    assertOrdinaryStorage(db);
    integrity(db);
    if (action === 'check') report(destination ? checkWithLedger(source!, destination) : {});
    else if (ledger && ledgerCopy) report(await backupWithLedger(db, source!, destination!, ledger, ledgerCopy));
    else if (usesAccountDeletion(db)) throw new Error('Account deletion is on for this database, so back up its ledger too: add LEDGER NEW_LEDGER_COPY');
    else { await backupAndVerify(db, destination!); report(); }
  } finally { db.close(); }
}

}
