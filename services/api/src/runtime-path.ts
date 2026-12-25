import { accessSync, constants, existsSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { StartupError } from './startup-settings.js';

/** The same place without links, also when the last parts of the path do not exist yet. */
export function canonicalPath(path: string): string {
  let existing = resolve(path);
  const suffix: string[] = [];
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing) throw new Error('Runtime path has no existing ancestor');
    suffix.unshift(basename(existing));
    existing = parent;
  }
  return resolve(realpathSync(existing), ...suffix);
}

function contains(root: string, path: string): boolean {
  const child = relative(root, path);
  return child === '' || (child !== '..' && !child.startsWith(`..${sep}`) && !isAbsolute(child));
}

export function assertExternalRuntimeDatabase(dbPath: string, apiPackageRoot: string): void {
  if (!isAbsolute(dbPath)) throw new Error('Runtime database path must be absolute');
  // Such a path names a folder, and nothing could be opened there.
  if (/\/\.{0,2}$/.test(dbPath)) throw new Error('Runtime database path must end in a file name');
  const source = canonicalPath(apiPackageRoot);
  const database = canonicalPath(dbPath);
  if (contains(source, database)) throw new Error('Runtime database must be outside the API source');

  // Form's repository owns services/api. An unrelated HOME dotfiles repository is not the application checkout.
  const parent = dirname(source);
  if (basename(source) === 'api' && basename(parent) === 'services') {
    const checkout = dirname(parent);
    if (existsSync(resolve(checkout, '.git')) && contains(checkout, database)) {
      throw new Error('Runtime database must be outside the Git checkout');
    }
  }
}

const usable = (path: string, mode: number) => { try { accessSync(path, mode); return true; } catch { return false; } };
/** What the server needs of its database path before it makes or opens anything. The operator's check uses it too. */
export function assertDatabasePath(dbPath: string): void {
  if (!isAbsolute(dbPath) || dbPath === ':memory:') throw new StartupError('A durable absolute database path is required');
  if (existsSync(dbPath)) {
    const file = statSync(dbPath), user = process.getuid?.();
    if (!file.isFile() || realpathSync(dbPath) !== resolve(dbPath)) throw new StartupError('Database must be a regular non-symlink file');
    // The server also sets the file's mode, which only its owner may do.
    if (!usable(dbPath, constants.R_OK | constants.W_OK) || (user && file.uid !== user))
      throw new StartupError('The database file must belong to the user that runs the server, and that user must be able to change it.');
  }
  // SQLite's log, the note about account deletion and the copies made before an upgrade are all written beside it.
  let folder = dirname(dbPath);
  while (!existsSync(folder) && dirname(folder) !== folder) folder = dirname(folder);
  if (!statSync(folder).isDirectory() || !usable(folder, constants.W_OK | constants.X_OK))
    throw new StartupError('The folder of FORM_DATABASE_PATH cannot be used. The user that runs the server must be able to make files in it.');
}

/** Every upgrade first keeps a copy here, also while a new database is made. */
export function assertBackupFolder(dbPath: string): void {
  const folder = join(dirname(dbPath), 'backups');
  if (existsSync(folder) && (!statSync(folder).isDirectory() || !usable(folder, constants.W_OK | constants.X_OK)))
    throw new StartupError('The folder backups beside FORM_DATABASE_PATH cannot be used. The server keeps a copy there before it upgrades the database, so its user must be able to make files in it.');
}
