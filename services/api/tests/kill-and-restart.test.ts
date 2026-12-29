import { withSignupCode } from './signup-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

// The real server is killed at random moments, while it starts and while people save, train, sign up and change their password.
// More rounds: KILL_ROUNDS=20 node --test dist/tests/kill-and-restart.test.js
const rounds = Number(process.env.KILL_ROUNDS ?? 2), limit = 20, password = 'Synthetic-kill-password-1234';
const people = ['one', 'two', 'three', 'four', 'five'].map(name => `${name}@synthetic.invalid`);
const newcomers = Array.from({ length: 90 }, (_, index) => `new-${index}@synthetic.invalid`);
type Reply = { status: number; body: Record<string, unknown>; token: string | null };
type Person = { email: string; token: string; accountId: string };
type Command = { person: Person; path: string; key: string; body: unknown; reply?: Reply };

test('nothing confirmed is lost or repeated, and nobody is locked out, when the server is killed', { timeout: 60_000 + rounds * 20_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-kill-')), dbPath = join(root, 'main.sqlite'); t.after(() => { rmSync(root, { recursive: true, force: true }); });
  const probe = createServer().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo, base = `http://127.0.0.1:${port}`; probe.close(); await once(probe, 'close');
  let address = 0;
  const send = async (method: string, path: string, { body, token, key }: { body?: unknown; token?: string; key?: string } = {}): Promise<Reply> => {
    const response = await fetch(base + path, { method, headers: { origin: base, 'x-real-ip': `198.51.${address >> 8}.${address++ & 255}`,
      ...(token ? { authorization: `Bearer ${token}` } : {}), ...(key ? { 'idempotency-key': key } : {}), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as Reply['body'], token: response.headers.get('set-auth-token') };
  };
  const good = async (reply: Promise<Reply>): Promise<Reply> => { const value = await reply; assert.ok(value.status < 300, `${value.status} ${JSON.stringify(value.body)}`); return value; };
  /** Undefined means the server was killed before it answered. */
  const attempt = (reply: Promise<Reply>): Promise<Reply | undefined> => reply.catch(() => undefined);
  const launch = () => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../src/cli.js', import.meta.url))], { stdio: ['ignore', 'ignore', 'pipe'], env: {
      FORM_DATABASE_PATH: dbPath, FORM_BASE_URL: base, FORM_PORT: String(port), BETTER_AUTH_SECRET: 'synthetic-kill-secret-over-32-characters',
      FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: [...people, ...newcomers] }),
      FORM_TRUSTED_PROXY: JSON.stringify({ addresses: ['127.0.0.1'], header: 'x-real-ip' }),
      FORM_PROMOS: JSON.stringify([{ code: 'SYNTHETIC', entitlement: 'form_plus', days: 30, maxRedemptions: limit, expiresAt: '2099-01-01T00:00:00Z' }]) } });
    let errors = ''; child.stderr.on('data', (text: Buffer) => { errors += text.toString(); });
    const ended = once(child, 'close'); t.after(() => { child.kill('SIGKILL'); });
    return { errors: () => errors, running: () => child.exitCode === null, end: async (signal: 'SIGKILL' | 'SIGTERM') => { child.kill(signal); return (await ended)[0] as number | null; } };
  };
  /** Kills one server somewhere in its start, the first time with an empty folder, and then waits for the next one. */
  const start = async () => {
    const interrupted = launch(); await delay(Math.random() * 1500); assert.equal(interrupted.errors(), ''); await interrupted.end('SIGKILL');
    const server = launch();
    while ((await attempt(send('GET', '/health')))?.status !== 200) {
      if (!server.running()) assert.fail(`the server did not start: ${server.errors()}`);
      await delay(50);
    }
    return server;
  };
  const signIn = (email: string, secret = password) => send('POST', '/api/auth/sign-in/email', { body: { email, password: secret } });
  const synthetic = { db: dbPath, secret: 'synthetic-kill-secret-over-32-characters' };
  const signUp = async (email: string) => send('POST', '/api/auth/sign-up/email', { body: await withSignupCode(synthetic, { name: 'Synthetic', email, password }) });
  const run = (command: Command) => send('POST', command.path, { body: command.body, token: command.person.token, key: command.key });

  let server = await start(); const crowd: Person[] = [];
  for (const email of people) {
    const { token } = await good(signUp(email)); assert.ok(token);
    crowd.push({ email, token, accountId: String((await good(send('GET', '/v1/me', { token }))).body.accountId) });
  }
  const [one, two, three, four, five] = crowd as [Person, Person, Person, Person, Person];
  const exerciseId = ((await good(send('GET', '/v1/exercises', { token: one.token }))).body.items as { id: string }[])[0]!.id;
  const planned = (name: string) => ({ name, minutes: 30, items: [{ id: 'item', exerciseId, setTarget: 20, repMin: 8, repMax: 12, targetKg: 10 }] });
  const saves: { person: Person; revision: number; name: string }[] = [], commands: Command[] = [], arrivals = new Map<string, Reply | undefined>();
  const joined: Person[] = []; let unanswered = 0, passwords = [password], changed = 0;

  for (let round = 0; round < rounds; round++) {
    let running = true, count = 0;
    const command = async (person: Person, path: string, body: unknown): Promise<Reply | undefined> => {
      const sent: Command = { person, path, key: `k-${commands.length}`, body }; commands.push(sent);
      const reply = await attempt(run(sent)); if (reply) sent.reply = reply;
      return reply;
    };
    const saving = async (person: Person) => {
      let { revision } = (await good(send('GET', '/v1/me/profile', { token: person.token }))).body as { revision: number };
      while (running) {
        const name = `Save ${round}-${count++}`, reply = await attempt(send('PATCH', '/v1/me/profile', { token: person.token, body: { expectedRevision: revision, name } }));
        if (!reply) return void unanswered++;
        assert.equal(reply.status, 200, JSON.stringify(reply.body)); revision = reply.body.revision as number; saves.push({ person, revision, name });
      }
    };
    const planning = async (person: Person) => { while (running) await command(person, '/v1/plans', planned(`Plan ${round}-${count++}`)); };
    const training = async (person: Person) => {
      while (running) {
        const plan = await command(person, '/v1/plans', planned(`Trained ${round}-${count++}`)); if (!plan) return;
        const session = await command(person, '/v1/workout-sessions', { planId: plan.body.id, expectedPlanRevision: plan.body.revision }); if (!session) return;
        const { id, occurrences } = session.body as { id: string; occurrences: { id: string }[] }; let revision = session.body.revision as number;
        for (let setNumber = 1; setNumber <= 6 && running; setNumber++) {
          const set = await command(person, `/v1/workout-sessions/${id}/sets`, { occurrenceId: occurrences[0]!.id, setNumber, expectedRevision: revision, reps: 10, weightKg: 10, status: 'confirmed' });
          if (!set) return; revision = set.body.sessionRevision as number;
        }
        if (!await command(person, `/v1/workout-sessions/${id}/complete`, { expectedRevision: revision })) return;
      }
    };
    const changing = async (person: Person) => {
      while (running) {
        const currentPassword = passwords[0]!, newPassword = `${password}-${round}-${count++}`; passwords = [currentPassword, newPassword];
        const reply = await attempt(send('POST', '/api/auth/change-password', { token: person.token, body: { currentPassword, newPassword } })); if (!reply) return void unanswered++;
        assert.equal(reply.status, 200, JSON.stringify(reply.body)); assert.ok(reply.token); person.token = reply.token; passwords = [newPassword]; changed++;
      }
    };
    const arriving = async (offset: number) => {
      for (const email of newcomers.filter((_, index) => index % rounds === round && Math.floor(index / rounds) % 2 === offset)) {
        if (!running) return;
        const reply = await attempt(signUp(email)); arrivals.set(email, reply); if (!reply) return;
        assert.equal(reply.status, 200, JSON.stringify(reply.body)); assert.ok(reply.token);
        await command({ email, token: reply.token, accountId: '' }, '/v1/promo-redemptions', { code: 'SYNTHETIC' });
      }
    };
    const work = Promise.all([saving(one), saving(two), planning(three), training(four), changing(five), arriving(0), arriving(1)]);
    work.catch(() => {});
    await delay(300 + Math.random() * 900); assert.equal(server.errors(), '');
    const died = server.end('SIGKILL'); running = false; await died; await work;
    server = await start();

    // What was sent without an answer is sent again, as the app does, and what was answered must be answered the same again.
    for (const sent of commands.filter(x => !x.reply)) { sent.reply = await run(sent); unanswered++; }
    for (const sent of commands.filter((_, index) => index % 7 === round % 7)) assert.deepEqual((await run(sent)).body, sent.reply!.body, sent.path);
    // An unanswered password change happened or did not. Exactly one of the two passwords works.
    const working: { secret: string; token: string }[] = [];
    for (const secret of passwords) { const reply = await signIn(five.email, secret); if (reply.status === 200) working.push({ secret, token: reply.token! }); }
    assert.equal(working.length, 1, `${working.length} of ${passwords.length} passwords work`); passwords = [working[0]!.secret]; five.token = working[0]!.token;
    for (const [email, reply] of arrivals) if (!joined.some(person => person.email === email)) {
      // An unanswered sign-up may have been stored just in time. Then signing in works. Otherwise signing up again does.
      const again = await signIn(email), entry = again.status === 200 ? again : reply ? again : await signUp(email);
      assert.equal(entry.status, 200, `${email} is locked out: ${JSON.stringify(entry.body)}`);
      if (reply) assert.equal((await send('GET', '/v1/me', { token: reply.token! })).status, 200, 'the first sign-in still works');
      const me = await good(send('GET', '/v1/me', { token: entry.token! })); joined.push({ email, token: entry.token!, accountId: String(me.body.accountId) });
    }
  }
  assert.equal(await server.end('SIGTERM'), 0, server.errors());

  const db = new Database(dbPath); t.after(() => { db.close(); });
  assert.equal(db.pragma('integrity_check', { simple: true }), 'ok'); assert.deepEqual(db.pragma('foreign_key_check'), []);
  const stored = db.prepare("SELECT json_extract(data,'$.name') FROM document_revisions WHERE account_id=? AND kind='profile' AND revision=?").pluck();
  assert.deepEqual(saves.filter(save => stored.get(save.person.accountId, save.revision) !== save.name), [], 'confirmed saves that are gone');
  const tables = { plans: '/v1/plans', workout_sessions: '/v1/workout-sessions', performed_sets: '/sets', entitlement_grants: '/v1/promo-redemptions' };
  const done = (path: string) => commands.filter(sent => sent.path.endsWith(path) && sent.reply!.status < 300).length;
  assert.deepEqual(commands.filter(sent => sent.reply!.status >= 300 && sent.path !== tables.entitlement_grants).map(sent => [sent.path, sent.reply]), []);
  assert.ok(done(tables.entitlement_grants) <= limit);
  for (const [table, path] of Object.entries(tables)) assert.equal(db.prepare(`SELECT count(*) FROM ${table}`).pluck().get(), done(path), table);
  const parts = db.prepare(`SELECT (SELECT count(*) FROM account a WHERE a.userId=u.id AND a.password IS NOT NULL) AS passwords,
    (SELECT count(*) FROM form_accounts f WHERE f.auth_user_id=u.id) AS accounts FROM "user" u`).all() as { passwords: number; accounts: number }[];
  assert.equal(parts.length, crowd.length + joined.length); assert.deepEqual(parts.filter(user => user.passwords !== 1 || user.accounts !== 1), []);
  t.diagnostic(`${rounds * 2 + 1} kills, ${saves.length} saves, ${commands.length} commands, ${joined.length} sign-ups, ${changed} password changes, ${unanswered} without an answer`);
});
