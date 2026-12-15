import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { enableCompileCache, flushCompileCache, constants as moduleConstants } from 'node:module';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

function prepareCompileCache() {
  const existing = process.env.NODE_COMPILE_CACHE;
  if (existing) return existing;
  const dir = mkdtempSync(join(tmpdir(), 'form-native-smoke-cache-'));
  chmodSync(dir, 0o700);
  const result = enableCompileCache(dir);
  if (result.status === moduleConstants.compileCacheStatus.ENABLED) {
    process.on('exit', () => { rmSync(dir, { recursive: true, force: true }); });
    return result.directory ?? dir;
  }
  rmSync(dir, { recursive: true, force: true });
  return result.directory;
}

const compileCacheDir = prepareCompileCache();
const { startSettingsSmoke, fixtureIdentity } = await import('../scripts/native/settings-smoke.mjs');
flushCompileCache();

async function freePorts(count) {
  const servers = [];
  try {
    for (let i = 0; i < count; i++) {
      const server = createServer();
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
    }
    return servers.map(server => server.address().port);
  } finally {
    await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
  }
}

async function capture(fn) {
  try { return { ok: true, value: await fn() }; }
  catch (error) { return { ok: false, error }; }
}

let allRuns;
function runAllConcurrently() {
  return allRuns ??= (async () => {
    const parent = new URL('../.scratch/', import.meta.url);
    mkdirSync(parent, { recursive: true });
    const before = new Set(readdirSync(parent).filter(x => x.startsWith('native-settings-')));
    const [servePort, expirePort, occupiedPort, sigintPort, sigtermPort] = await freePorts(5);
    const childEnv = compileCacheDir ? { ...process.env, NODE_COMPILE_CACHE: compileCacheDir } : process.env;

    const runServe = () => capture(async () => {
      const fixture = await startSettingsSmoke({ port: servePort });
      let signInStatus, token, me, writeStatus, settings, after, lifecycleStatus;
      try {
        const response = await fetch(fixture.baseURL + '/api/auth/sign-in/email', { method: 'POST',
          headers: { 'content-type': 'application/json', origin: fixture.baseURL }, body: JSON.stringify({ email: fixtureIdentity.email, password: fixtureIdentity.password }) });
        signInStatus = response.status;
        token = response.headers.get('set-auth-token');
        const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
        me = await (await fetch(fixture.baseURL + '/v1/me', { headers })).json();
        const write = await fetch(fixture.baseURL + '/v1/me/preferences', { method: 'PATCH', headers,
          body: JSON.stringify({ expectedRevision: me.preferences.revision, appMode: 'advanced' }) });
        writeStatus = write.status;
        settings = await (await fetch(fixture.baseURL + '/v1/me/settings', { headers })).json();
        after = await (await fetch(fixture.baseURL + '/v1/me', { headers })).json();
        const lifecycle = await fetch(fixture.baseURL + '/v1/me/account-action-grants', { method: 'POST', headers,
          body: JSON.stringify({ purpose: 'account_export', password: fixtureIdentity.password }) });
        lifecycleStatus = lifecycle.status;
      } finally { await fixture.stop(); }
      const ownedRootExists = existsSync(fixture.ownedRoot);
      const closed = await fixture.closed;
      return { baseURL: fixture.baseURL, signInStatus, token, me, writeStatus, settings, after, lifecycleStatus, ownedRootExists, closed };
    });

    const runExpire = () => capture(async () => {
      const fixture = await startSettingsSmoke({ port: expirePort, lifetimeMs: 100 });
      const closed = await fixture.closed;
      return { closed, ownedRootExists: existsSync(fixture.ownedRoot) };
    });

    const runOccupied = () => capture(async () => {
      const server = createServer();
      await new Promise(resolve => server.listen(occupiedPort, '127.0.0.1', resolve));
      let rejection;
      try {
        try { await startSettingsSmoke({ port: server.address().port }); }
        catch (error) { rejection = error; }
      } finally {
        await new Promise(resolve => server.close(resolve));
      }
      return { rejection };
    });

    const runSignal = (signal, port) => capture(async () => {
      const child = spawn(process.execPath, ['--experimental-transform-types', '--import',
        fileURLToPath(new URL('../scripts/integration/source-hook.mjs', import.meta.url)),
        fileURLToPath(new URL('../scripts/native/settings-smoke.mjs', import.meta.url)), String(port), '30'],
        { stdio: ['ignore', 'pipe', 'pipe'], env: childEnv });
      try {
        const exited = once(child, 'exit');
        exited.catch(() => { /* handled via line promise or await exited */ });
        const line = await new Promise((yes, no) => {
          let text = '';
          child.stdout.on('data', bytes => { text += bytes; if (text.includes('\n')) yes(text.split('\n')[0]); });
          child.once('error', no);
          child.once('exit', () => no(new Error('Fixture exited before ready')));
        });
        const ready = JSON.parse(line);
        child.kill(signal);
        const exitStatus = await exited;
        return { ready, exitStatus };
      } finally {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
      }
    });

    const [SIGINT, SIGTERM, serve, expire, occupied] = await Promise.all([
      runSignal('SIGINT', sigintPort), runSignal('SIGTERM', sigtermPort), runServe(), runExpire(), runOccupied(),
    ]);
    const after = new Set(readdirSync(parent).filter(x => x.startsWith('native-settings-')));
    return { before, after, serve, expire, occupied, signals: { SIGINT, SIGTERM } };
  })();
}

function unwrap(entry) {
  if (!entry.ok) throw entry.error;
  return entry.value;
}

test('native fixture serves real Settings on loopback, with persistent mode and no staged lifecycle', async () => {
  const result = unwrap((await runAllConcurrently()).serve);
  assert.equal(result.signInStatus, 200);
  assert.ok(result.token);
  assert.equal(result.me.onboarding.status, 'completed');
  assert.equal(result.me.preferences.appMode, 'basic');
  assert.equal(result.writeStatus, 200);
  assert.equal(result.settings.stagedAccountLifecycle.status, 'unavailable');
  assert.equal(result.after.preferences.appMode, 'advanced');
  assert.equal(result.lifecycleStatus, 501);
  assert.equal(result.ownedRootExists, false);
  assert.deepEqual(result.closed, { clean: true });
  await assert.rejects(fetch(result.baseURL + '/v1/capabilities'));
});

test('native fixture expires and closes its exact synthetic storage', async () => {
  const result = unwrap((await runAllConcurrently()).expire);
  assert.deepEqual(result.closed, { clean: true });
  assert.equal(result.ownedRootExists, false);
});

test('occupied native fixture port fails without retaining its synthetic database', async () => {
  const { before, after, occupied } = await runAllConcurrently();
  const { rejection } = unwrap(occupied);
  await assert.rejects(rejection ? Promise.reject(rejection) : Promise.resolve(), { code: 'EADDRINUSE' });
  assert.deepEqual(after, before);
});

for (const signal of ['SIGINT', 'SIGTERM']) test(`native fixture ${signal} closes listener and owned scratch`, { timeout: 10_000 }, async () => {
  const { before, after, signals } = await runAllConcurrently();
  const { ready, exitStatus } = unwrap(signals[signal]);
  assert.equal(ready.synthetic, true); assert.equal(ready.source.apiSourceSha256.length, 64);
  assert.deepEqual(exitStatus, [0, null]);
  assert.deepEqual(after, before);
  await assert.rejects(fetch(ready.baseURL + '/v1/capabilities'));
});
