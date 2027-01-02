import { execFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { access, mkdtemp, rm, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { homedir, networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { buildLiveSite } from './build.mjs';

const cwd = fileURLToPath(new URL('../../../services/api/', import.meta.url));
const host = Object.values(networkInterfaces()).flat().find(address =>
  address.internal && address.family === 'IPv4')?.address;
if (!host) throw new Error('Local loopback is required');
const base = 'http://' + host + ':8766';
const email = 'member@example.test';
const fresh = new WeakSet();

export async function prepareDev({ source = false, signal } = {}) {
  const cli = source ? ['--experimental-transform-types', '--import', './scripts/integration/source-hook.mjs',
    'src/cli.ts'] : ['dist/src/cli.js'];
  try {
    await access(join(cwd, cli.at(-1)));
  } catch {
    throw new Error('Build services/api with npm run build:server before launching the live site.');
  }
  const scratch = await mkdtemp(join(await realpath(homedir()), '.form-live-'));
  const cleanup = () => rm(scratch, { recursive: true, force: true });
  try {
    const output = join(scratch, 'site');
    await buildLiveSite({ output });
    const env = Object.freeze({
      PATH: process.env.PATH, HOME: homedir(),
      FORM_HOST: host, FORM_PORT: '8766', FORM_BASE_URL: base, FORM_WEB_ROOT: output,
      FORM_DATABASE_PATH: join(scratch, 'database', 'form.sqlite'),
      FORM_ACCOUNT_EXPORT: 'true',
      FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: join(scratch, 'ledger', 'deletions.sqlite'), acceptRequests: true }),
      FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: [email] }),
      FORM_PROMOS: JSON.stringify([{ code: 'FORM30', entitlement: 'form_plus', days: 30, maxRedemptions: 1,
        expiresAt: new Date(Date.now() + 86400000).toISOString() }]),
      BETTER_AUTH_SECRET: randomBytes(48).toString('hex'),
      FORM_STARTER_FIRST_PLAN: 'true',
    });
    await promisify(execFile)(process.execPath, [...cli, '--set-up-account-deletion', '--first-time'],
      { cwd, env, signal });
    const fixture = Object.freeze({ env, source, cleanup, email, password: randomBytes(18).toString('base64url') });
    fresh.add(fixture);
    return fixture;
  } catch (error) {
    await cleanup();
    throw error;
  }
}

// Only an unconsumed, immutable fixture from this process can be populated.
export function claimFreshDev(fixture) {
  if (!fresh.delete(fixture)) throw new Error('Expected a fresh local dev database');
}

async function run() {
  const controller = new AbortController();
  let child, fixture;
  const stop = () => {
    controller.abort();
    child?.kill('SIGTERM');
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  try {
    const { signal } = controller;
    fixture = await prepareDev({ signal });
    const { password, env } = fixture;
    const sample = process.argv.includes('--sample');
    if (sample) {
      const { seedSampleData } = await import('./sample-data.mjs');
      await seedSampleData(fixture, { signal });
    }
    signal.throwIfAborted();
    child = spawn(process.execPath, ['dist/src/cli.js'], { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
    const closed = once(child, 'close');
    const lines = createInterface({ input: child.stdout });
    lines.on('line', line => {
      console.log(line);
      if (line === 'Form is ready on ' + base) ready().catch(error => {
        console.error(error.message);
        process.exitCode = 1;
        stop();
      });
    });
    async function ready() {
      if (!sample) {
        // Non-sample dev also uses an isolated database without outbound mail.
        const Database = createRequire(join(cwd, 'package.json'))('better-sqlite3');
        const { issueSignupCode } = await import('../../../services/api/dist/src/credentials/signup.js');
        const db = new Database(env.FORM_DATABASE_PATH, { fileMustExist: true });
        let otp;
        try { otp = await issueSignupCode(db, email, env.BETTER_AUTH_SECRET); } finally { db.close(); }
        const response = await fetch(base + '/api/auth/sign-up/email', {
          method: 'POST', redirect: 'error', signal,
          headers: { Origin: base, 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Test Member', email, password, otp, rememberMe: false }),
        });
        if (!response.ok) throw new Error('Synthetic signup failed (' + response.status + ')');
      }
      if (!(await fetch(base + '/', { redirect: 'error', signal })).ok)
        throw new Error('The API did not serve the live site.');
      console.log(`Open ${base}/login/\nSynthetic email: ${email}\nTemporary password: ${password}\n` +
        (sample ? 'Sample training history ready.' : 'Redeem FORM30 to open the workspace.'));
    }
    const [code] = await closed;
    if (code) process.exitCode = code;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    await fixture?.cleanup();
  }
}

// The optional seeder imports the fresh-fixture guard from this module.
// Finish module evaluation before waiting for its dynamic import.
if (import.meta.main) run().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
