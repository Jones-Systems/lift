import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Runs the commands printed in first-server.md, in order, in a made-up home folder. systemd is replaced by a stand-in that
// writes down what it was asked, and the server is started from the service file the guide made.
const api = fileURLToPath(new URL('../../', import.meta.url)), guide = readFileSync(join(api, 'first-server.md'), 'utf8');
const section = (title: string) => { const text = guide.split(/^## /m).find(part => part.startsWith(title)); assert.ok(text, `no section ${title}`);
  return [...text.matchAll(/^```sh\n([\s\S]*?)^```$/gm)].map(match => match[1]!); };

test('the commands in the first-server guide build a server that starts, backs up and restores', { timeout: 60_000 }, async t => {
  const home = mkdtempSync(join(tmpdir(), 'form-first-server-')), bin = join(home, 'bin'), asked = join(home, 'asked');
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(bin);
  for (const name of ['systemctl', 'loginctl']) writeFileSync(join(bin, name), `#!/bin/sh\necho "${name} $*" >> "${asked}"\n`, { mode: 0o755 });
  const env = { HOME: home, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` };
  const run = (script: string) => { const done = spawnSync('sh', ['-e'], { cwd: api, env, input: script, encoding: 'utf8', timeout: 30_000 });
    assert.equal(done.status, 0, done.stderr + done.stdout); return done.stdout; };
  const probe = createServer().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo; await new Promise(resolve => probe.close(resolve));

  const settings = join(home, 'lift', 'server.env'), [write] = section('2.');
  run(write!);
  const written = readFileSync(settings, 'utf8');
  assert.equal(statSync(settings).mode & 0o077, 0, 'only the owner can read the secret');
  assert.notEqual(spawnSync('sh', ['-e'], { cwd: api, env, input: write }).status, 0, 'the secret is never replaced');
  assert.equal(readFileSync(settings, 'utf8'), written);
  writeFileSync(settings, `${written}FORM_PORT='${port}'\n`);

  const [check, setUp] = run(section('3.')[0]!).trim().split('\n').map(line => JSON.parse(line));
  for (const name of ['valid', 'credentialMailConfigured', 'accountDeletionConfigured', 'starterPlanEnabled', 'trustedProxyConfigured']) assert.equal(check[name], true, name);
  assert.equal(check.usageLimitsConfigured, false); assert.equal(setUp.created, true);

  const [service, health] = section('4.');
  run(service!);
  const unit = Object.fromEntries(readFileSync(join(home, '.config/systemd/user/lift.service'), 'utf8').split('\n').filter(line => line.includes('=')).map(line => line.split(/=(.*)/s)));
  assert.equal(unit.EnvironmentFile, settings);
  const start = async () => {
    const child = spawn('sh', ['-c', `set -a; . "${unit.EnvironmentFile}"; exec ${unit.ExecStart}`], { cwd: unit.WorkingDirectory, env, stdio: ['ignore', 'pipe', 'pipe'] });
    t.after(() => { child.kill('SIGKILL'); });
    let output = ''; for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { output += chunk; });
    for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${port}/health`); break; } catch { assert.ok(i < 300 && child.exitCode === null, output); await new Promise(resolve => setTimeout(resolve, 100)); } }
    return async () => { const exited = once(child, 'exit'); child.kill('SIGTERM'); assert.deepEqual(await exited, [0, null], output); };
  };
  const stop = await start();
  assert.ok(health!.includes('http://127.0.0.1:8766/health'));
  const post = async (path: string, body: object, token?: string) => { const reply = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.7', ...(token ? { authorization: `Bearer ${token}` } : { origin: 'https://lift.example.com' }) } });
    return { status: reply.status, token: reply.headers.get('set-auth-token') }; };
  const account = { email: 'you@example.com', password: 'synthetic-guide-password-1' };
  assert.equal((await post('/api/auth/sign-up/email', { ...account, name: 'Synthetic Owner' })).status, 200);

  assert.equal(JSON.parse(run(section('5.')[0]!)).verified, true, 'a backup while the server runs');
  assert.equal(readdirSync(join(home, 'lift/backups')).length, 1); assert.equal(readdirSync(join(home, 'lift/ledger-copies')).length, 1);
  await stop();
  assert.equal(JSON.parse(run(section('Putting a backup back')[0]!)).verified, true);
  const stopAgain = await start();
  assert.equal((await post('/api/auth/sign-in/email', account)).status, 200, 'the account is in the restored database');
  await stopAgain();
  assert.deepEqual(readFileSync(asked, 'utf8').trim().split('\n'), ['systemctl --user daemon-reload', 'systemctl --user enable --now lift', 'loginctl enable-linger',
    'systemctl --user daemon-reload', 'systemctl --user enable --now lift-backup.timer', 'systemctl --user stop lift', 'systemctl --user start lift']);
});

test('the guide names only settings the server knows, and keeps usage limits off', () => {
  const known = readFileSync(join(api, 'src/startup-settings.ts'), 'utf8');
  for (const [name] of section('2.')[0]!.matchAll(/\b(FORM|BETTER)_[A-Z_]+(?==)/g)) assert.ok(known.includes(`  ${name}:`), name);
  assert.doesNotMatch(section('2.')[0]!, /FORM_USAGE_LIMITS/);
});
