import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer as listen, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { unknownSettings } from '../src/startup-settings.js';

// Real server processes on temporary folders, with made-up accounts.
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const secret = 'synthetic-startup-check-secret-over-32-characters', password = 'synthetic-startup-password-1', email = 'thistledown@synthetic.invalid';

async function freePort(): Promise<number> {
  const probe = listen().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo; probe.close(); await once(probe, 'close'); return port;
}
type Extra = Record<string, string | undefined>;
async function place(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-startup-check-')), port = await freePort(), base = `http://127.0.0.1:${port}`;
  t.after(() => { for (const folder of [root, join(root, 'data'), join(root, 'ledger')]) if (existsSync(folder)) chmodSync(folder, 0o700); rmSync(root, { recursive: true, force: true }); });
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  const env = (extra: Extra): NodeJS.ProcessEnv => ({ FORM_DATABASE_PATH: dbPath, BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, FORM_PORT: String(port),
    FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: [email] }), FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath }), ...extra });
  const run = (extra: Extra, ...args: string[]) => new Promise<{ code: unknown; stdout: string; stderr: string }>(resolve =>
    execFile(process.execPath, [cli, ...args], { env: env(extra), encoding: 'utf8', timeout: 20_000 }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr })));
  const serve = async (extra: Extra = {}) => {
    const child = spawn(process.execPath, [cli], { stdio: ['ignore', 'pipe', 'pipe'], env: env(extra) }); t.after(() => { child.kill('SIGKILL'); });
    let stdout = '', stderr = ''; child.stdout.on('data', text => { stdout += text; }); child.stderr.on('data', text => { stderr += text; });
    for (let tries = 0; !stdout.includes('\n'); tries++) { assert.ok(tries < 300 && child.exitCode === null, stderr || 'the server never said it was ready'); await delay(50); }
    return { stdout: () => stdout, stderr: () => stderr, kill: async () => { const exited = once(child, 'exit'); child.kill('SIGKILL'); await exited; }, stop: async () => { const exited = once(child, 'exit'); child.kill('SIGTERM'); assert.deepEqual(await exited, [0, null], stderr); } };
  };
  return { root, port, base, dbPath, ledgerPath, run, serve };
}
/** Every file with its contents. SQLite may leave an empty log beside a database that was only read. */
const contents = (root: string): Record<string, string> => Object.fromEntries((readdirSync(root, { recursive: true }) as string[]).sort()
  .filter(name => !/-(wal|shm)$/.test(name) && statSync(join(root, name)).isFile()).map(name => [name, readFileSync(join(root, name)).toString('base64')]));

test('the check refuses whatever the server refuses, for the same reason, and changes nothing', { timeout: 180_000 }, async t => {
  const f = await place(t), stranger = await place(t);
  /** Puts one fault in place, asks the check and then the server, and takes the fault away. */
  const refused = async (what: string, reason: RegExp, fault: () => (() => void) | void, extra: Extra = {}) => {
    const undo = fault();
    try {
      const before = contents(f.root), check = await f.run(extra, '--check-config');
      assert.equal(check.code, 1, `${what}: the check said ${check.stdout}`); assert.equal(check.stdout, '');
      assert.deepEqual(contents(f.root), before, `${what}: the check changed a file`);
      const said = check.stderr.replace('Form startup config preflight failed: ', ''); assert.match(said, reason, what);
      const start = await f.run(extra);
      assert.equal(start.code, 1, what); assert.equal(start.stdout, '', `${what}: the server said it was ready`);
      // The ledger's own line comes before listening.
      assert.equal(start.stderr.replace(/^Account deletion ledger .*\n/, '').replace(/^Form (did not start|listener failed): /, ''), said, what);
      assert.doesNotMatch(said, new RegExp(`${secret}|${f.root}|synthetic`), 'no key, path or address');
    } finally { undo?.(); }
  };
  await refused('not set up', /is not set up for this database.*--set-up-account-deletion/, () => {});
  assert.deepEqual(readdirSync(f.root), []);
  for (const each of [f, stranger]) assert.equal((await each.run({}, '--set-up-account-deletion', '--first-time')).code, 0);
  const good = await f.run({}, '--check-config'); assert.equal(good.code, 0, good.stderr); assert.equal(good.stderr, '');
  assert.equal(existsSync(f.dbPath), false, 'the check leaves making the database to the server');
  await (await f.serve()).stop();

  const away = (path: string) => { renameSync(path, `${path}.away`); return () => { rmSync(path, { recursive: true, force: true }); renameSync(`${path}.away`, path); }; };
  const mode = (path: string, value: number) => { const old = statSync(path).mode & 0o777; chmodSync(path, value); return () => chmodSync(path, old); };
  await refused('missing ledger', /ledger is missing\. Restore it/, () => away(f.ledgerPath));
  await refused('ledger from another server', /does not match this database/, () => { const undo = away(f.ledgerPath); cpSync(stranger.ledgerPath, f.ledgerPath); return undo; });
  await refused('open ledger folder', /folder of the account deletion ledger.*chmod 700/, () => mode(dirname(f.ledgerPath), 0o755));
  await refused('open ledger file', /can open the account deletion ledger\. Run chmod 600/, () => mode(f.ledgerPath, 0o644));
  await refused('damaged ledger', /ledger cannot be read/, () => { const undo = away(f.ledgerPath); writeFileSync(f.ledgerPath, 'not a ledger '.repeat(50), { mode: 0o600 }); return undo; });
  await refused('database is a folder', /regular non-symlink file/, () => { const undo = away(f.dbPath); mkdirSync(f.dbPath); return undo; });
  await refused('database is a link', /regular non-symlink file/, () => { const undo = away(f.dbPath); symlinkSync(`${f.dbPath}.away`, f.dbPath); return undo; });
  await refused('setting taken away', /FORM_ACCOUNT_DELETION must be set/, () => {}, { FORM_ACCOUNT_DELETION: undefined });
  await refused('setting and note taken away', /^FORM_ACCOUNT_DELETION must be set/, () => away(`${f.dbPath}.deletion-ledger.json`), { FORM_ACCOUNT_DELETION: undefined });
  await refused('address of another computer', /^FORM_HOST must be an address of this computer/, () => {}, { FORM_HOST: '192.0.2.7' });
  await refused('address with its port', /^FORM_HOST must be an address of this computer/, () => {}, { FORM_HOST: '127.0.0.1:8766' });
  // Root may use every folder, so these two say nothing there.
  if (process.getuid?.() !== 0) {
    await refused('locked folder', /folder of FORM_DATABASE_PATH cannot be used/, () => mode(dirname(f.dbPath), 0o500));
    await refused('locked database', /must belong to the user/, () => mode(f.dbPath, 0o400));
  }
  await refused('a file where the folder should be', /folder of FORM_DATABASE_PATH cannot be used/, () => {}, { FORM_DATABASE_PATH: join(f.root, 'data', 'main.sqlite', 'more', 'main.sqlite'), FORM_ACCOUNT_DELETION: undefined });
  await refused('database from another version', /Unknown or modified migration history/, () => {
    const edit = (sql: string) => { const db = new Database(f.dbPath); try { db.exec(sql); } finally { db.close(); } };
    edit("INSERT INTO form_migrations VALUES(99,'synthetic','now')"); return () => edit('DELETE FROM form_migrations WHERE version=99');
  });

  // A set-up that works stays valid, also while its server is running and has the port.
  const server = await f.serve();
  try { const running = await f.run({}, '--check-config'); assert.equal(running.code, 0, running.stderr); } finally { await server.stop(); }
  // After a crash the last writes are only in the log. The server takes them in. The check reads them and leaves them there.
  const crashed = await f.serve();
  const joined = await fetch(`${f.base}/api/auth/sign-up/email`, { method: 'POST', headers: { origin: f.base, 'content-type': 'application/json' }, body: JSON.stringify({ email, name: 'Thistle Down', password }) });
  assert.equal(joined.status, 200); await crashed.kill();
  const unfinished = () => [readFileSync(f.dbPath).toString('base64'), readFileSync(`${f.dbPath}-wal`).toString('base64')], left = unfinished(); assert.ok(left[1]);
  const after = await f.run({}, '--check-config'); assert.equal(after.code, 0, after.stderr); assert.deepEqual(unfinished(), left);
});

test('a ledger folder that others can open is refused before set-up makes anything', async t => {
  const f = await place(t); mkdirSync(dirname(f.ledgerPath)); chmodSync(dirname(f.ledgerPath), 0o755);
  const refused = await f.run({}, '--set-up-account-deletion', '--first-time');
  assert.equal(refused.code, 1); assert.match(refused.stderr, /run chmod 700 on that folder/); assert.deepEqual(contents(f.root), {});
  chmodSync(dirname(f.ledgerPath), 0o700);
  assert.equal((await f.run({}, '--set-up-account-deletion', '--first-time')).code, 0);
});

test('the server says when it is ready and where, and why it could not listen', async t => {
  const f = await place(t), off = { FORM_ACCOUNT_DELETION: undefined }, server = await f.serve(off);
  assert.equal(server.stdout(), `Form is ready on http://127.0.0.1:${f.port}\n`); assert.equal((await fetch(`${f.base}/health`)).status, 200);
  const second = await f.run({ ...off, FORM_DATABASE_PATH: join(f.root, 'other', 'main.sqlite') });
  assert.equal(second.code, 1); assert.equal(second.stdout, '');
  assert.equal(second.stderr, `Form listener failed: Port ${f.port} is already in use. Stop the program that uses it, or change FORM_PORT.\n`);
  await server.stop(); assert.equal(server.stderr(), '');
});

test('the log says once that the ledger became unusable, and once that it works again', async t => {
  const f = await place(t); assert.equal((await f.run({}, '--set-up-account-deletion', '--first-time')).code, 0);
  const server = await f.serve(), headers = { origin: f.base, 'content-type': 'application/json' };
  const joined = await fetch(`${f.base}/api/auth/sign-up/email`, { method: 'POST', headers, body: JSON.stringify({ email, name: 'Thistle Down', password }) });
  assert.equal(joined.status, 200); const authorization = `Bearer ${joined.headers.get('set-auth-token')}`;
  const me = async () => (await fetch(`${f.base}/v1/me`, { headers: { authorization } })).status;
  assert.equal(await me(), 200);
  const before = server.stderr();
  chmodSync(dirname(f.ledgerPath), 0o755); for (let i = 0; i < 3; i++) assert.equal(await me(), 503);
  chmodSync(dirname(f.ledgerPath), 0o700); for (let i = 0; i < 3; i++) assert.equal(await me(), 200);
  renameSync(f.ledgerPath, `${f.ledgerPath}.away`); for (let i = 0; i < 2; i++) assert.equal(await me(), 503);
  renameSync(`${f.ledgerPath}.away`, f.ledgerPath); assert.equal(await me(), 200);
  await server.stop();
  const lost = 'The account deletion ledger cannot be used, so the server refuses everyone. Restart it to see what to change. (The ledger was moved, replaced or opened to other users.)';
  const back = 'The account deletion ledger can be used again.';
  assert.equal(server.stderr().slice(before.length), `${[lost, back, lost, back].join('\n')}\n`);
});

test('a misspelled setting is pointed out and never stops the server', async t => {
  const f = await place(t), extra = { FORM_ACCOUNT_DELETION: undefined, FORM_ACOUNT_DELETION: 'planted-value', FORM_HOST: '127.0.0.1' };
  const warning = 'Warning: FORM_ACOUNT_DELETION is not a setting of this server and does nothing. Check its spelling.\n';
  const check = await f.run(extra, '--check-config');
  assert.equal(check.code, 0); assert.equal(check.stderr, warning); assert.equal(JSON.parse(check.stdout).accountDeletionConfigured, false);
  const server = await f.serve(extra); await server.stop(); assert.equal(server.stderr(), warning);
  // Every name the command line reads is known, and a name that could hold something else is not repeated.
  const read = [...new Set(readFileSync(cli, 'utf8').match(/FORM_[A-Z_]+/g))]; assert.ok(read.length > 15);
  assert.deepEqual(unknownSettings(Object.fromEntries(read.map(name => [name, '']))), []);
  assert.deepEqual(unknownSettings({ 'form_port': '1', 'FORM_{"apiKey":"planted"}': '', PATH: '' }), ['form_port', 'A name that starts with FORM_']);
});
