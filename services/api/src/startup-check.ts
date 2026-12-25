import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { errorName } from './safe-output.js';
import { assertBackupFolder, assertDatabasePath } from './runtime-path.js';
import type { PromoDefinition } from './schemas.js';
import { SettingError, StartupError } from './startup-settings.js';

/** Why the server cannot listen, in Form's own words. The address itself is not repeated, because it is a supplied value. */
export function listenerReason(error: unknown, port: number): string {
  const code = errorName(error);
  if (code === 'EADDRINUSE') return `Port ${port} is already in use. Stop the program that uses it, or change FORM_PORT.`;
  if (code === 'EACCES') return `The user that runs the server may not use port ${port}. Change FORM_PORT.`;
  if (['EADDRNOTAVAIL', 'ENOTFOUND', 'EAI_AGAIN', 'EAFNOSUPPORT', 'EINVAL'].includes(code)) return new SettingError('FORM_HOST').message;
  return code;
}

/** Listens for a moment on a free port, so a running server keeps its own. Only a low port can be forbidden, so that one is tried. */
async function assertAddress(hostname: string, port: number): Promise<void> {
  const probe = createServer();
  try { probe.listen({ host: hostname, port: port < 1024 ? port : 0 }); await once(probe, 'listening'); }
  catch (error) { if (errorName(error) !== 'EADDRINUSE') throw new StartupError(listenerReason(error, port)); }
  finally { probe.close(); }
}

/** Everything a start needs beyond settings that read well. Each step is the server's own check and changes nothing. */
export async function checkStartup({ dbPath, hostname, port, accountDeletion, modules, promos }: Readonly<{ dbPath: string; hostname: string; port: number; promos: readonly PromoDefinition[];
  accountDeletion: Readonly<{ ledgerPath: string; acceptRequests: boolean }> | undefined; modules: object | undefined }>): Promise<void> {
  assertDatabasePath(dbPath);
  if (accountDeletion) (await import('./lifecycle/deletion-composition.js')).openAccountDeletion(accountDeletion, dbPath, true).close();
  // Runtime modules keep their own record of the database, which only their owner may open.
  const { newPromos } = await import('./domain.js');
  if (!modules && existsSync(dbPath)) {
    const { checkDatabase, migrations } = await import('./storage.js');
    // An empty file is a database too, and holds no promos yet.
    checkDatabase(dbPath, accountDeletion ? (await import('./runtime-modules/migrations.js')).runtimeMigrations : migrations,
      db => newPromos(db.prepare("SELECT 1 FROM sqlite_master WHERE name='promos'").get() ? db : null, promos));
  } else {
    newPromos(null, promos); if (!modules) assertBackupFolder(dbPath);
  }
  await assertAddress(hostname, port);
}
