import { withSignupCode } from './signup-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Run the setup commands against the compiled API. Use a real path, as the ledger requires, even if the system's
// temporary directory is a symlink. A stand-in records systemd commands and we start the server from the generated unit.
const api = fileURLToPath(new URL('../../', import.meta.url)), guide = readFileSync(join(api, 'first-server.md'), 'utf8');
const section = (title: string) => { const text = guide.split(/^## /m).find(part => part.startsWith(title)); assert.ok(text, `no section ${title}`);
  return [...text.matchAll(/^```sh\n([\s\S]*?)^```$/gm)].map(match => match[1]!); };

test('the first-server guide sets up, starts, backs up and restores the compiled API', { timeout: 60_000 }, async t => {
  const home = mkdtempSync(join(realpathSync(tmpdir()), 'form-first-server-')), bin = join(home, 'bin'), asked = join(home, 'asked');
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

  const preflight = spawnSync('sh', ['-ec', 'set -a; . ~/lift/server.env; node dist/src/cli.js --check-config'], { cwd: api, env, encoding: 'utf8', timeout: 30_000 });
  assert.equal(preflight.status, 1);
  assert.match(preflight.stderr, /not set up for this database.*--set-up-account-deletion/);
  const [setUp, check] = run(section('3.')[0]!).trim().split('\n').map(line => JSON.parse(line));
  for (const name of ['valid', 'credentialMailConfigured', 'accountDeletionConfigured', 'starterPlanEnabled', 'trustedProxyConfigured']) assert.equal(check[name], true, name);
  assert.equal(check.registration, 'allowlist');
  assert.equal(check.runtimeModulesConfigured, false);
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
    assert.match(output, new RegExp(`^Form is ready on http://127\\.0\\.0\\.1:${port}$`, 'm')); assert.match(output, /^Account deletion ledger \S+ lists 0 closed accounts\./m);
    return async () => { const exited = once(child, 'exit'); child.kill('SIGTERM'); assert.deepEqual(await exited, [0, null], output); };
  };
  const stop = await start();
  assert.ok(health!.includes('http://127.0.0.1:8766/health'));
  const ready = JSON.parse(run(health!.replace(':8766/', `:${port}/`)));
  assert.equal(ready.status, 'ok');
  assert.equal(ready.service, 'form-api');
  const post = async (path: string, body: object, token?: string) => { const reply = await fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.7', ...(token ? { authorization: `Bearer ${token}` } : { origin: 'https://lift.example.com' }) } });
    return { status: reply.status, token: reply.headers.get('set-auth-token') }; };
  const account = { email: 'you@example.com', password: 'synthetic-guide-password-1' };
  const synthetic = { db: join(home, 'lift', 'data', 'form.sqlite'), secret: /^BETTER_AUTH_SECRET='([^']+)'/m.exec(written)![1]! };
  const signup = await post('/api/auth/sign-up/email', await withSignupCode(synthetic, { ...account, name: 'Synthetic Owner' }));
  assert.equal(signup.status, 200);
  assert.ok(signup.token);
  const reply = await fetch(`http://127.0.0.1:${port}/v1/me/settings`, { headers: { authorization: `Bearer ${signup.token}` } });
  assert.equal(reply.status, 200);
  const lifecycle = JSON.parse(await reply.text()).stagedAccountLifecycle;
  assert.equal(lifecycle.wholeAccountDeletionComplete, true);
  assert.equal(lifecycle.export, false, 'the CLI enables account deletion without enabling export');

  const backups = join(home, 'lift/backups'), expired = [join(backups, '2020-01-01-000000'), join(backups, '.unfinished-made-up')];
  for (const folder of expired) { mkdirSync(folder, { recursive: true, mode: 0o700 }); writeFileSync(join(folder, 'database.sqlite'), ''); utimesSync(folder, 0, 0); }
  assert.equal(JSON.parse(run(section('5.')[0]!)).verified, true, 'a backup while the server runs');
  const [backup, ...others] = readdirSync(backups);
  assert.deepEqual(others, [], 'only the new backup is left');
  for (const file of ['database.sqlite', 'ledger/closed-accounts.sqlite']) assert.ok(existsSync(join(backups, backup!, file)), file);
  await stop();
  const [restore, startLift] = section('Putting a backup back');
  assert.doesNotMatch(restore!, /start lift/, 'the owner can compare the ledger number before the server starts');
  // The other way in, for a lost database: it warns, and the server is still stopped.
  const before = readFileSync(settings, 'utf8'), gone = restore!.replace('--previous "$FORM_DATABASE_PATH"', '--previous-gone');
  assert.notEqual(gone, restore); const lost = spawnSync('sh', ['-e'], { cwd: api, env, input: gone, encoding: 'utf8' });
  assert.equal(lost.status, 0, lost.stderr); assert.match(lost.stderr, /^Not checked, .* lists 0 closed accounts\./m);
  assert.doesNotMatch(readFileSync(asked, 'utf8'), /start lift/);
  writeFileSync(settings, before); rmSync(dirname(JSON.parse(lost.stdout).database), { recursive: true });
  const restored = JSON.parse(run(restore!)); run(startLift!);
  assert.equal(restored.verified, true);
  assert.equal(statSync(settings).mode & 0o077, 0, 'restoring keeps the settings private');
  assert.deepEqual(readdirSync(dirname(settings)).filter(name => name.startsWith('server.env.')), []);
  assert.ok(readFileSync(settings, 'utf8').includes(`FORM_DATABASE_PATH='${restored.database}'\n`), 'the server and the daily backup use the restored database');
  const stopAgain = await start();
  assert.equal((await post('/api/auth/sign-in/email', account)).status, 200, 'the account is in the restored database');
  rmSync(join(home, 'lift/data'), { recursive: true });
  assert.equal(JSON.parse(run('~/lift/backup.sh')).verified, true, 'the next daily backup copies the restored database');
  assert.equal(readdirSync(backups).length, 2, 'successive backups have distinct destinations');
  assert.ok(existsSync(join(backups, backup!, 'database.sqlite')), 'the original backup is still available');
  await stopAgain();
  assert.deepEqual(readFileSync(asked, 'utf8').trim().split('\n'), ['systemctl --user daemon-reload', 'systemctl --user enable --now lift', 'loginctl enable-linger',
    'systemctl --user daemon-reload', 'systemctl --user enable --now lift-backup.timer', 'systemctl --user stop lift', 'systemctl --user stop lift', 'systemctl --user start lift']);
});

test('the guide names only settings the server knows, and keeps usage limits off', () => {
  const known = readFileSync(join(api, 'src/startup-settings.ts'), 'utf8');
  for (const [name] of section('2.')[0]!.matchAll(/\b(FORM|BETTER)_[A-Z_]+(?==)/g)) assert.ok(known.includes(`  ${name}:`), name);
  assert.doesNotMatch(section('2.')[0]!, /FORM_USAGE_LIMITS/);
});
