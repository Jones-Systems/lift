import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { access, mkdtemp, rm, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { buildLiveSite } from './build.mjs';

const cwd = fileURLToPath(new URL('../../../services/api/', import.meta.url));
const cli = join(cwd, 'dist/src/cli.js');
try {
  await access(cli);
} catch {
  throw new Error('Build services/api with npm run build:server before launching the live site.');
}
const base = 'http://127.0.0.1:8766',
  email = 'member@example.test';
const password = randomBytes(18).toString('base64url');
const scratch = await mkdtemp(join(await realpath(homedir()), '.form-live-'));
const output = join(scratch, 'site');
let child;
const stop = () => child?.kill('SIGTERM');
try {
  await buildLiveSite({ output });
  child = spawn(process.execPath, [cli], {
    cwd,
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      PATH: process.env.PATH,
      HOME: homedir(),
      FORM_HOST: '127.0.0.1',
      FORM_PORT: '8766',
      FORM_BASE_URL: base,
      FORM_WEB_ROOT: output,
      FORM_DATABASE_PATH: join(scratch, 'form.sqlite'),
      FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: [email] }),
      FORM_PROMOS: JSON.stringify([{ code: 'FORM30', entitlement: 'form_plus', days: 30, maxRedemptions: 1,
        expiresAt: new Date(Date.now() + 86400000).toISOString() }]),
      BETTER_AUTH_SECRET: randomBytes(48).toString('hex'),
      FORM_STARTER_FIRST_PLAN: 'true',
    },
  });
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  const closed = once(child, 'close');
  const lines = createInterface({ input: child.stdout });
  lines.on('line', (line) => {
    console.log(line);
    if (line === 'Form is ready on ' + base)
      seed().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
        stop();
      });
  });
  async function seed() {
    const response = await fetch(base + '/api/auth/sign-up/email', {
      method: 'POST',
      redirect: 'error',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Member', email, password, rememberMe: false }),
    });
    if (!response.ok) throw new Error('Synthetic signup failed (' + response.status + ')');
    if (!(await fetch(base + '/', { redirect: 'error' })).ok)
      throw new Error('The API did not serve the live site.');
    console.log(`Open ${base}/login/\nSynthetic email: ${email}\nTemporary password: ${password}\nRedeem FORM30 to open the workspace.`);
  }
  const [code] = await closed;
  if (code) process.exitCode = code;
} finally {
  process.off('SIGINT', stop);
  process.off('SIGTERM', stop);
  await rm(scratch, { recursive: true, force: true });
}
