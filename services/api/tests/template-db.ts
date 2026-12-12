import Database from 'better-sqlite3';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Migration } from '../src/storage.js';
import { suppressionLedgerSchema } from '../src/lifecycle/ledger.js';
import { install } from './integration/account-modules/fixture.js';

let templateRoot: string | null = null;
const migratedTemplates = new Map<string, string>();
const seededTemplates = new Map<string, Promise<string>>();
let ledgerTemplate: string | null = null;

function rootDir(): string {
  if (!templateRoot) {
    templateRoot = mkdtempSync(join(tmpdir(), 'form-api-db-templates-'));
    chmodSync(templateRoot, 0o700);
    process.on('exit', () => {
      if (templateRoot) rmSync(templateRoot, { recursive: true, force: true });
    });
  }
  return templateRoot;
}

export function copyMigratedTemplate(targetPath: string, key: string, migrations: readonly Migration[]): void {
  let templatePath = migratedTemplates.get(key);
  if (!templatePath) {
    templatePath = join(rootDir(), `${key}.sqlite`);
    const db = new Database(templatePath);
    try {
      db.pragma('journal_mode = DELETE');
      install(db, migrations);
    } finally {
      db.close();
    }
    chmodSync(templatePath, 0o600);
    migratedTemplates.set(key, templatePath);
  }
  copyFileSync(templatePath, targetPath);
  chmodSync(targetPath, 0o600);
}

export function copyLedgerTemplate(targetPath: string): void {
  if (!ledgerTemplate) {
    const path = join(rootDir(), 'suppression-ledger-empty.sqlite');
    const db = new Database(path);
    try {
      db.pragma('journal_mode = DELETE');
      db.exec(suppressionLedgerSchema);
    } finally {
      db.close();
    }
    chmodSync(path, 0o600);
    ledgerTemplate = path;
  }
  copyFileSync(ledgerTemplate, targetPath);
  chmodSync(targetPath, 0o600);
}

export async function copySeededStorageTemplate(
  targetPath: string,
  key: string,
  build: (templatePath: string) => Promise<void>,
): Promise<void> {
  let pending = seededTemplates.get(key);
  if (!pending) {
    pending = (async () => {
      const dir = join(rootDir(), key);
      mkdirSync(dir, { mode: 0o700 });
      const templatePath = join(dir, 'main.sqlite');
      await build(templatePath);
      chmodSync(templatePath, 0o600);
      return templatePath;
    })();
    seededTemplates.set(key, pending);
  }
  const templatePath = await pending;
  copyFileSync(templatePath, targetPath);
  chmodSync(targetPath, 0o600);
}
