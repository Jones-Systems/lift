import type { TestContext } from 'node:test';
import { randomUUID } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { initializeAuthority, RuntimeOwner } from '../../src/runtime-modules/admission.js';
import { ledgerSchemaDigest } from '../../src/runtime-modules/currentness.js';
import { canonicalPath, fileDigest } from '../../src/runtime-modules/files.js';
import { createServer } from '../../src/server.js';
import { copySeededStorageTemplateWithState } from '../template-db.js';
import { deployment, emails, origin, secret, users, type Deployment, type User } from './fixture.js';

export type ProvisionedRuntimeState = {
  authorityId: string;
  ledgerBase64: string;
  admission: Record<string, unknown>;
  witness: Record<string, unknown>;
};

type SeededRuntimeState = ProvisionedRuntimeState & {
  users: readonly [User, User];
};

export function hydrateAuthorityFiles(d: Deployment, state: ProvisionedRuntimeState): void {
  const uid = d.configuration.ownerUid;
  d.configuration = { ...d.configuration, authorityId: state.authorityId };
  const authorityDir = d.configuration.authorityDirectory;
  mkdirSync(authorityDir, { mode: 0o700 });
  chmodSync(authorityDir, 0o700);
  const ledgerPath = join(authorityDir, 'ledger.sqlite');
  writeFileSync(ledgerPath, Buffer.from(state.ledgerBase64, 'base64'), { mode: 0o600 });
  chmodSync(ledgerPath, 0o600);
  const witnessPath = join(authorityDir, 'currentness.json');
  writeFileSync(
    witnessPath,
    JSON.stringify({
      ...state.witness,
      directory: canonicalPath(authorityDir, uid, true),
      ledger: canonicalPath(ledgerPath, uid),
    }),
    { mode: 0o600 },
  );
  chmodSync(witnessPath, 0o600);
  const admissionPath = join(authorityDir, 'admission.json');
  writeFileSync(
    admissionPath,
    JSON.stringify({
      ...state.admission,
      mainPath: d.path,
      main: canonicalPath(d.path, uid),
      closedDigest: fileDigest(d.path, uid),
    }),
    { mode: 0o600 },
  );
  chmodSync(admissionPath, 0o600);
}

export async function hydrateProvisionedDeployment(d: Deployment): Promise<void> {
  const uid = d.configuration.ownerUid;
  const state = await copySeededStorageTemplateWithState<ProvisionedRuntimeState>(
    d.path,
    'runtime-modules-provisioned-16',
    async templatePath => {
      const buildRoot = mkdtempSync(join(homedir(), '.form-runtime-provisioned-seed-'));
      chmodSync(buildRoot, 0o700);
      try {
        mkdirSync(join(buildRoot, 'backups'), { mode: 0o700 });
        const mainPath = join(buildRoot, 'main.sqlite');
        copyFileSync(d.path, mainPath);
        chmodSync(mainPath, 0o600);
        const authorityDirectory = join(buildRoot, 'authority');
        const authorityId = randomUUID();
        const configuration = { ...d.configuration, authorityDirectory, authorityId };
        initializeAuthority({
          configuration,
          mainPath,
          expectedMainDigest: fileDigest(mainPath, uid),
          operationId: randomUUID(),
          expectedAbsence: true,
          expectedSchemaDigest: ledgerSchemaDigest,
        });
        const owner = new RuntimeOwner(configuration, mainPath);
        const server = await createServer({
          dbPath: mainPath,
          baseURL: origin,
          secret,
          registration: { mode: 'allowlist', emails: [...emails] },
          runtimeOwner: owner,
        });
        await server.close();
        copyFileSync(mainPath, templatePath);
        chmodSync(templatePath, 0o600);
        return {
          authorityId,
          ledgerBase64: readFileSync(join(authorityDirectory, 'ledger.sqlite')).toString('base64'),
          admission: JSON.parse(readFileSync(join(authorityDirectory, 'admission.json'), 'utf8')) as Record<string, unknown>,
          witness: JSON.parse(readFileSync(join(authorityDirectory, 'currentness.json'), 'utf8')) as Record<string, unknown>,
        };
      } finally {
        rmSync(buildRoot, { recursive: true, force: true });
      }
    },
  );
  hydrateAuthorityFiles(d, state);
}

export async function provisionedRuntimeDeployment(t: TestContext): Promise<Deployment> {
  const d = await deployment(t);
  await hydrateProvisionedDeployment(d);
  return d;
}

export async function hydrateSeededDeployment(d: Deployment): Promise<readonly [User, User]> {
  const uid = d.configuration.ownerUid;
  const state = await copySeededStorageTemplateWithState<SeededRuntimeState>(
    d.path,
    'runtime-modules-seeded-users-16',
    async templatePath => {
      const buildRoot = mkdtempSync(join(homedir(), '.form-runtime-seeded-users-'));
      chmodSync(buildRoot, 0o700);
      try {
        mkdirSync(join(buildRoot, 'backups'), { mode: 0o700 });
        const mainPath = join(buildRoot, 'main.sqlite');
        copyFileSync(d.path, mainPath);
        chmodSync(mainPath, 0o600);
        const authorityDirectory = join(buildRoot, 'authority');
        const authorityId = randomUUID();
        const configuration = { ...d.configuration, authorityDirectory, authorityId };
        initializeAuthority({
          configuration,
          mainPath,
          expectedMainDigest: fileDigest(mainPath, uid),
          operationId: randomUUID(),
          expectedAbsence: true,
          expectedSchemaDigest: ledgerSchemaDigest,
        });
        const owner = new RuntimeOwner(configuration, mainPath);
        const server = await createServer({
          dbPath: mainPath,
          baseURL: origin,
          secret,
          registration: { mode: 'allowlist', emails: [...emails] },
          runtimeOwner: owner,
        });
        let seeded: [User, User];
        try {
          const [a, b] = await users(server);
          seeded = [a, b];
        } finally {
          await server.close();
        }
        copyFileSync(mainPath, templatePath);
        chmodSync(templatePath, 0o600);
        return {
          users: seeded,
          authorityId,
          ledgerBase64: readFileSync(join(authorityDirectory, 'ledger.sqlite')).toString('base64'),
          admission: JSON.parse(readFileSync(join(authorityDirectory, 'admission.json'), 'utf8')) as Record<string, unknown>,
          witness: JSON.parse(readFileSync(join(authorityDirectory, 'currentness.json'), 'utf8')) as Record<string, unknown>,
        };
      } finally {
        rmSync(buildRoot, { recursive: true, force: true });
      }
    },
  );
  hydrateAuthorityFiles(d, state);
  const [a, b] = state.users;
  return [
    { token: a.token, actor: Object.freeze({ ...a.actor }) },
    { token: b.token, actor: Object.freeze({ ...b.actor }) },
  ] as const;
}

export async function seededRuntimeDeployment(t: TestContext): Promise<{ d: Deployment; seededUsers: readonly [User, User] }> {
  const d = await deployment(t);
  const seededUsers = await hydrateSeededDeployment(d);
  return { d, seededUsers };
}
