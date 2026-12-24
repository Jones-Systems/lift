import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const api = fileURLToPath(new URL('../', import.meta.url));

test('build:server makes a server that starts from this repository alone and reports its release', { timeout: 180_000 }, async t => {
  mkdirSync(join(api, '.scratch'), { recursive: true });
  // The output stays below services/api so the built server finds its installed packages.
  const output = mkdtempSync(join(api, '.scratch/server-build-')), data = mkdtempSync(join(tmpdir(), 'form-server-build-'));
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await once(child, 'exit'); }
    rmSync(output, { recursive: true, force: true }); rmSync(data, { recursive: true, force: true });
  });
  execFileSync('npm', ['run', 'build:server', '--', '--outDir', join(output, 'dist')], { cwd: api, stdio: 'pipe' });
  assert.ok(!existsSync(join(output, 'dist/tests')), 'tests are not part of the server');

  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close(); await once(probe, 'close');
  child = spawn(process.execPath, [join(output, 'dist/src/cli.js')], { stdio: ['ignore', 'ignore', 'pipe'], env: {
    FORM_DATABASE_PATH: join(data, 'main.sqlite'), FORM_BASE_URL: `http://127.0.0.1:${port}`, FORM_PORT: String(port),
    BETTER_AUTH_SECRET: 'synthetic-server-build-secret-over-32-characters', FORM_RELEASE_ID: 'build-test.1' } });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  let health;
  for (let attempt = 0; attempt < 300 && !health; attempt++) {
    assert.equal(child.exitCode, null, stderr);
    health = await fetch(`http://127.0.0.1:${port}/health`).then(response => response.json(), () => undefined);
    if (!health) await delay(100);
  }
  assert.equal(health?.status, 'ok', stderr);
  assert.equal(health.release, 'build-test.1');
  child.kill('SIGTERM');
  assert.deepEqual(await once(child, 'exit'), [0, null], stderr);
});
