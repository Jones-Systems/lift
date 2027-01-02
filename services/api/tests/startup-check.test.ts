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

/** Puts one fault in place, asks the check and then the server, and takes the fault away. */
const refusals = (f: Awaited<ReturnType<typeof place>>) => async (what: string, reason: RegExp, fault: () => (() => void) | void, extra: Extra = {}) => {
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
    assert.doesNotMatch(said, new RegExp(`${secret}|${f.root}|synthetic|PLANTED`), 'no key, path or address');
  } finally { undo?.(); }
};
/** Moves a file or folder out of the way until it is taken back. */
const away = (path: string) => { renameSync(path, `${path}.away`); return () => { rmSync(path, { recursive: true, force: true }); renameSync(`${path}.away`, path); }; };
const mode = (path: string, value: number) => { const old = statSync(path).mode & 0o777; chmodSync(path, value); return () => chmodSync(path, old); };
/** Changes a copy of a stopped server's database, and puts the original back afterwards. */
const altered = (path: string, sql: string) => { const undo = away(path); cpSync(`${path}.away`, path); const db = new Database(path); try { db.pragma('foreign_keys = OFF'); db.exec(sql); } finally { db.close(); } return undo; };

test('the check refuses whatever the server refuses, for the same reason, and changes nothing', { timeout: 180_000 }, async t => {
  const f = await place(t), stranger = await place(t);
  const refused = refusals(f);
  await refused('not set up', /is not set up for this database.*--set-up-account-deletion/, () => {});
  assert.deepEqual(readdirSync(f.root), []);
  await refused('no place for the first copies', /folder backups beside FORM_DATABASE_PATH cannot be used/, () => { mkdirSync(dirname(f.dbPath)); writeFileSync(join(dirname(f.dbPath), 'backups'), ''); return () => rmSync(dirname(f.dbPath), { recursive: true }); }, { FORM_ACCOUNT_DELETION: undefined });
  for (const each of [f, stranger]) assert.equal((await each.run({}, '--set-up-account-deletion', '--first-time')).code, 0);
  const good = await f.run({}, '--check-config'); assert.equal(good.code, 0, good.stderr); assert.equal(good.stderr, '');
  assert.equal(existsSync(f.dbPath), false, 'the check leaves making the database to the server');
  await (await f.serve()).stop();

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
  await refused('an empty address, which would listen on every one', /^FORM_HOST must be an address of this computer/, () => {}, { FORM_HOST: '' });
  // Root may use every folder, so these two say nothing there.
  if (process.getuid?.() !== 0) {
    await refused('locked folder', /folder of FORM_DATABASE_PATH cannot be used/, () => mode(dirname(f.dbPath), 0o500));
    await refused('locked database', /must belong to the user/, () => mode(f.dbPath, 0o400));
    await refused('locked ledger', /must be able to change the account deletion ledger/, () => mode(f.ledgerPath, 0o400));
    await refused('locked ledger folder', /must be able to change the account deletion ledger/, () => mode(dirname(f.ledgerPath), 0o500));
  }
  await refused('a database path that ends in a slash', /^FORM_DATABASE_PATH must be an absolute path to the database file/, () => {}, { FORM_DATABASE_PATH: `${join(f.root, 'data', 'other.sqlite')}/`, FORM_ACCOUNT_DELETION: undefined });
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

test('the check also refuses what only the database can show, and the server names the cause', { timeout: 180_000 }, async t => {
  const f = await place(t), refused = refusals(f), promo = { code: 'PLANTED-CODE', entitlement: 'form_plus', days: 30, maxRedemptions: 5, expiresAt: '2099-01-01T00:00:00.000Z' };
  const off = { FORM_ACCOUNT_DELETION: undefined }, promos = (...list: object[]) => ({ ...off, FORM_PROMOS: JSON.stringify(list) });
  await refused('one code with two meanings', /^FORM_PROMOS gives promo 2 other terms/, () => {}, promos(promo, { ...promo, days: 31 }));
  rmSync(dirname(f.dbPath), { recursive: true, force: true });
  await (await f.serve(promos(promo))).stop();
  await refused('a promo with other terms', /^FORM_PROMOS gives promo 1 other terms/, () => {}, promos({ ...promo, days: 60 }));
  for (const list of [[promo, promo], []]) assert.equal((await f.run(promos(...list), '--check-config')).code, 0);
  await refused('a missing history', /not a Form database/, () => altered(f.dbPath, 'DROP TABLE form_migrations'), off);
  await refused('a missing table', /not complete: verification is missing/, () => altered(f.dbPath, 'DROP TABLE verification'), off);
  await refused('a missing trigger', /not complete: immutable_plan_history is missing/, () => altered(f.dbPath, 'DROP TRIGGER immutable_plan_history'), off);
  await refused('a missing column', /not complete: plans has no updated_at/, () => altered(f.dbPath, 'ALTER TABLE plans DROP COLUMN updated_at'), off);

  // Turning account deletion on upgrades this database, and each upgrade first keeps a copy.
  assert.equal((await f.run({}, '--set-up-account-deletion', '--first-time')).code, 0);
  const backups = join(dirname(f.dbPath), 'backups');
  await refused('a file where the copies should go', /folder backups beside FORM_DATABASE_PATH cannot be used/, () => { const undo = away(backups); writeFileSync(backups, ''); return undo; });
  if (process.getuid?.() !== 0) await refused('a locked folder for the copies', /folder backups beside FORM_DATABASE_PATH cannot be used/, () => mode(backups, 0o500));
  const names = readdirSync(dirname(f.dbPath)).sort(); assert.equal((await f.run({}, '--check-config')).code, 0);
  assert.deepEqual(readdirSync(dirname(f.dbPath)).sort(), names, 'no log is left beside a database that was closed');
  await (await f.serve()).stop();
  // With nothing left to upgrade, the folder is not needed.
  const undo = mode(backups, 0o500); try { assert.equal((await f.run({}, '--check-config')).code, 0); await (await f.serve()).stop(); } finally { undo(); }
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

test('web settings are opt-in, preflight is redacted and the manifest host leaves API routes intact', async t => {
  const f = await place(t), root = join(f.root, 'web');
  mkdirSync(root);
  writeFileSync(join(root, 'index.html'), 'Web home');
  writeFileSync(join(root, 'live-manifest.json'), JSON.stringify({ version: 1, files: ['index.html'], routes: { '/': 'index.html' } }));
  const extra = {
    FORM_ACCOUNT_DELETION: undefined, FORM_WEB_ROOT: root,
    FORM_SOCIAL_PROVIDERS: JSON.stringify({ facebook: { clientId: 'synthetic-facebook', clientSecret: secret } }),
    FORM_WEB_TEST_COMMERCE: JSON.stringify({
      mode: 'persistent-test', livemode: false, stripeAccount: 'acct_synthetic', secretKey: 'sk_test_' + 'a'.repeat(24),
      webhookSecret: 'whsec_' + 'b'.repeat(24), prices: { week: 'price_w', month: 'price_m', year: 'price_y' },
      successUrl: 'https://synthetic.invalid/success', cancelUrl: 'https://synthetic.invalid/cancel',
      authorityDirectory: join(f.root, 'authority'), backupDirectory: join(f.root, 'backup'),
    }),
  };
  const check = await f.run(extra, '--check-config');
  assert.equal(check.code, 0, check.stderr);
  assert.equal(check.stderr, '');
  const status = JSON.parse(check.stdout);
  assert.equal(status.facebookConfigured, true);
  assert.equal(status.webRootConfigured, true);
  assert.equal(status.formPlusRequired, true);
  const standalone = await f.run({ FORM_ACCOUNT_DELETION: undefined, FORM_REQUIRE_SUBSCRIPTION: 'true' }, '--check-config');
  assert.equal(standalone.code, 0, standalone.stderr);
  assert.equal(JSON.parse(standalone.stdout).formPlusRequired, true);
  assert.deepEqual(status.webTestCommerce, { configured: true, chargesEnabled: false, missing: [] });
  assert.doesNotMatch(check.stdout, /synthetic|sk_test_|whsec_|price_/);
  assert.ok(!check.stdout.includes(root));
  const server = await f.serve(extra);
  try {
    assert.equal(await (await fetch(f.base)).text(), 'Web home');
    assert.equal((await fetch(f.base + '/live-manifest.json')).status, 404);
    assert.equal((await fetch(f.base + '/health')).status, 200);
    const capabilities = await (await fetch(f.base + '/v1/capabilities')).json();
    assert.deepEqual(capabilities.authentication.facebook, { status: 'configured_unverified' });
    assert.equal(capabilities.purchases.chargesEnabled, false);
    assert.equal((await fetch(f.base + '/v1/me')).status, 401);
  } finally { await server.stop(); }
  const refuse = refusals(f);
  await refuse('bad web root', /FORM_WEB_ROOT/, () => {}, { ...extra, FORM_WEB_ROOT: 'PLANTED' });
  await refuse('bad subscription switch', /FORM_REQUIRE_SUBSCRIPTION/, () => {}, { ...extra, FORM_REQUIRE_SUBSCRIPTION: '"yes"' });
  await refuse('bad commerce', /FORM_WEB_TEST_COMMERCE/, () => {}, { ...extra, FORM_WEB_TEST_COMMERCE: '{"PLANTED":true}' });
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
  // The README's table has one row for each of them.
  const readme = readFileSync(fileURLToPath(new URL('../../README.md', import.meta.url)), 'utf8');
  const rows = [...readme.matchAll(/^\| `(FORM_[A-Z_]+)` \|/gm)].map(match => match[1]!);
  assert.deepEqual(rows.sort(), read.sort());
  assert.deepEqual(unknownSettings({ 'form_port': '1', 'FORM_{"apiKey":"planted"}': '', PATH: '' }), ['form_port', 'A name that starts with FORM_']);
});

test('CLI export is opt-in and independent of accepting new deletions', async t => {
  const f = await place(t);
  const enabled = { FORM_ACCOUNT_EXPORT: 'true', FORM_REGISTRATION: '{"mode":"open"}',
    FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: f.ledgerPath, acceptRequests: false }) };
  await refusals(f)('unavailable library', /FORM_LIBRARY_ROOT/, () => {}, {
    FORM_ACCOUNT_DELETION: undefined, FORM_LIBRARY_ROOT: join(f.root, 'missing'),
  });
  await refusals(f)('export without storage', /FORM_ACCOUNT_EXPORT/, () => {}, { ...enabled, FORM_ACCOUNT_DELETION: undefined });
  await refusals(f)('invalid export switch', /FORM_ACCOUNT_EXPORT/, () => {}, { ...enabled, FORM_ACCOUNT_EXPORT: '1' });
  assert.equal((await f.run(enabled, '--set-up-account-deletion', '--first-time')).code, 0);
  const check = await f.run(enabled, '--check-config');
  assert.equal(check.code, 0, check.stderr);
  assert.equal(JSON.parse(check.stdout).accountExportEnabled, true);
  assert.equal(JSON.parse(check.stdout).registration, 'open');
  const headers = { origin: f.base, 'content-type': 'application/json', authorization: '' };
  const post = (path: string, data: object) => fetch(f.base + path, { method: 'POST', headers, body: JSON.stringify(data) });
  for (const on of [false, true]) {
    const server = await f.serve({ ...enabled, FORM_ACCOUNT_EXPORT: on ? 'true' : undefined });
    try {
      if (!on) {
        const signup = await post('/api/auth/sign-up/email', { email, name: 'Member', password });
        assert.equal(signup.status, 200);
        headers.authorization = 'Bearer ' + signup.headers.get('set-auth-token');
        assert.equal((await fetch(f.base + '/v1/me', { headers })).status, 200);
      }
      const settings = await (await fetch(f.base + '/v1/me/settings', { headers })).json();
      assert.equal(settings.stagedAccountLifecycle.export, on);
      assert.equal(settings.capabilities.accountDeletion.supported, false);
      const grant = await post('/v1/me/account-action-grants', { purpose: 'account_export', password });
      assert.equal(grant.status, on ? 201 : 501);
      if (on) {
        const response = await post('/v1/me/account-export', { grant: (await grant.json()).grant });
        assert.equal(response.status, 200, await response.text());
        assert.match(response.headers.get('content-disposition') ?? '', /attachment/);
      }
    } finally { await server.stop(); }
  }
});

test('free release requires a matching site and refuses paid or conflicting settings at check and startup', async t => {
  const f = await place(t), root = join(f.root, 'web'), refused = refusals(f);
  const extra = { FORM_WEB_ROOT: root, FORM_FREE_RELEASE: 'true', FORM_STARTER_FIRST_PLAN: 'true',
    FORM_REGISTRATION: '{"mode":"open"}', FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath: f.ledgerPath, acceptRequests: true }) };
  mkdirSync(root);
  writeFileSync(join(root, 'index.html'), 'Home');
  const writeManifest = (freeRelease?: true) => writeFileSync(join(root, 'live-manifest.json'),
    JSON.stringify({ version: 1, freeRelease, files: ['index.html'], routes: { '/': 'index.html', '/app/*': 'index.html' } }));
  writeManifest();
  await refused('paid site', /FORM_WEB_ROOT/, () => {}, extra);
  writeManifest(true);
  await refused('wrong server', /FORM_WEB_ROOT/, () => {}, { ...extra, FORM_FREE_RELEASE: undefined });
  await refused('invalid switch', /FORM_FREE_RELEASE must be true or false/, () => {}, { ...extra, FORM_FREE_RELEASE: 'yes' });
  await refused('paid gate', /FORM_REQUIRE_SUBSCRIPTION/, () => {}, { ...extra, FORM_REQUIRE_SUBSCRIPTION: 'true' });
  await refused('preview', /Remove FORM_PROMOS and FORM_PLUS_PREVIEW_ACCOUNT_IDS/, () => {},
    { ...extra, FORM_PLUS_PREVIEW_ACCOUNT_IDS: '["11111111-1111-4111-8111-111111111111"]' });
  assert.equal((await f.run(extra, '--set-up-account-deletion', '--first-time')).code, 0);
  const check = await f.run(extra, '--check-config');
  assert.equal(check.code, 0, check.stderr);
  const status = JSON.parse(check.stdout);
  assert.equal(status.freeRelease, true);
  assert.equal(status.formPlusRequired, false);
  assert.equal(status.accountDeletionAccepting, true);
  assert.equal(status.webRootConfigured, true);
  const service = await f.serve(extra);
  try {
    const home = await fetch(f.base + '/app/coach');
    assert.match(home.headers.get('permissions-policy')!, /microphone=\(\)/);
    assert.equal(await home.text(), 'Home');
    assert.equal((await fetch(f.base + '/v1/capabilities')).status, 200);
  } finally { await service.stop(); }
});
