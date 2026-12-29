import { withSignupCode } from './signup-fixture.js';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import { createErrorLog } from '../src/error-log.js';
import { createServer } from '../src/server.js';

const prefix = 'Form unexpected error ';
const parse = (line: string) => { assert.ok(line.startsWith(prefix), line); return JSON.parse(line.slice(prefix.length)); };
const planted = 'no such table: PLANTED-SQL planted@synthetic.invalid PLANTED-TOKEN';
const email = 'member@synthetic.invalid', password = 'Synthetic-safe-output-password-1234';
const secret = 'synthetic-safe-output-secret-over-32-characters';

/** Records everything the process prints, including through console, while a real server handles requests. */
async function authFixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-safe-output-')), baseURL = 'http://127.0.0.1:47835';
  const server = await createServer({ dbPath: join(root, 'main.sqlite'), baseURL, secret, registration: { mode: 'allowlist', emails: [email] } });
  t.after(() => { server.close(); rmSync(root, { recursive: true, force: true }); });
  const send = (path: string, body?: unknown, token?: string) => server.handleRequest(new Request(baseURL + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { origin: baseURL, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), '192.0.2.11');
  const signup = await send('/api/auth/sign-up/email', await withSignupCode(server, { name: 'Synthetic member', email, password }));
  const token = signup.headers.get('set-auth-token');
  assert.ok(token);
  const printed: string[] = [], stdout = process.stdout.write.bind(process.stdout);
  t.mock.method(process.stderr, 'write', (text: unknown) => { printed.push(String(text)); return true; });
  // The test runner reports through stdout, so that output is recorded and still passed on.
  t.mock.method(process.stdout, 'write', (text: string) => { printed.push(String(text)); return stdout(text); });
  const fail = (matches: RegExp, error: Error) => {
    const prepare = server.db.prepare.bind(server.db);
    return t.mock.method(server.db, 'prepare', (sql: string) => { if (matches.test(sql)) throw error; return prepare(sql); });
  };
  return { send, token, printed, fail };
}

test('an error inside sign-in or a session check becomes one safe line, whichever way Better Auth prints it', async t => {
  const { send, token, printed, fail } = await authFixture(t);
  const signIn = () => send('/api/auth/sign-in/email', { email, password });
  const cases = [
    { name: 'sign-in, database text', matches: /from "account"/i, error: Object.assign(new Error(planted), { code: 'SQLITE_ERROR' }),
      request: signIn, route: '/api/auth/*', code: 'SQLITE_ERROR' },
    { name: 'sign-in, other text', matches: /from "account"/i, error: new RangeError('odd value PLANTED planted@synthetic.invalid'),
      request: signIn, route: '/api/auth/*', code: 'RangeError' },
    { name: 'session check', matches: /from "session"/i, error: new RangeError(planted),
      request: () => send('/v1/plans/private-plan-id', undefined, token), route: '/v1/plans/:planId', code: 'RangeError' },
  ];
  for (const { name, matches, error, request, route, code } of cases) {
    printed.length = 0;
    const mock = fail(matches, error);
    const response = await request();
    mock.mock.restore();
    assert.equal(response.status, 500, name);
    assert.doesNotMatch(await response.text(), /planted/i, name);
    const text = printed.join('');
    for (const value of ['PLANTED', 'planted@', email, password, token, 'private-plan-id'])
      assert.ok(!text.includes(value), `${name} printed ${value}`);
    const lines = text.split('\n').filter(line => line.startsWith(prefix));
    assert.equal(lines.length, 1, `${name}: ${text}`);
    assert.deepEqual([parse(lines[0]!).route, parse(lines[0]!).error], [route, code], name);
  }
});

test('a refused sign-in prints nothing about the person', async t => {
  const { send, printed } = await authFixture(t);
  for (const input of [{ email, password: 'Wrong-password-PLANTED-1' }, { email: 'planted@synthetic.invalid', password }])
    assert.equal((await send('/api/auth/sign-in/email', input)).status, 401);
  assert.doesNotMatch(printed.join(''), /planted|member@|Better Auth/i);
});

test('console is closed only inside a library call', async t => {
  const seen: string[] = [], log = createErrorLog({ write: line => seen.push(line) });
  const direct = t.mock.method(process.stderr, 'write', () => true);
  const app = new Hono();
  app.get('/auth/:id', c => log.quietly(c, async () => {
    await Promise.resolve();
    console.error('User not found', { email: 'planted@synthetic.invalid' });
    console.warn('failed', new RangeError(planted));
    return c.body(null, 204);
  }));
  await app.request('/auth/private-id');
  assert.equal(direct.mock.callCount(), 0);
  assert.deepEqual(seen.map(parse).map(({ route, error }) => [route, error]), [['/auth/:id', 'RangeError']]);
  console.error('Form listener failed');
  assert.equal(direct.mock.callCount(), 1);
});

test('a crash, a failed start and a storage command print no private error message', t => {
  const root = mkdtempSync(join(tmpdir(), 'form-crash-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (file: string, args: string[], imports: string[] = [], env: Record<string, string> = {}) => {
    const command = fileURLToPath(new URL(`../src/${file}.js`, import.meta.url));
    const child = spawnSync(process.execPath, [...imports, command, ...args], { env, encoding: 'utf8', timeout: 15_000, killSignal: 'SIGKILL' });
    assert.ifError(child.error);
    assert.equal(child.status, 1, child.stderr);
    assert.doesNotMatch(child.stdout + child.stderr, /planted/i);
    assert.equal(child.stderr.split('\n').length, 2, child.stderr);
    const [, opening, json] = /^(.*?) (\{.*\})\n$/.exec(child.stderr) ?? [];
    return { opening, ...JSON.parse(json!) as { error: string; at?: string } };
  };
  const settings = { FORM_DATABASE_PATH: join(root, 'main.sqlite'), FORM_BASE_URL: 'http://127.0.0.1:47836',
    FORM_PORT: '47836', BETTER_AUTH_SECRET: secret };
  // Waits up to three seconds for the crash handler, then fails outside any request. The message also imitates a source line.
  const message = JSON.stringify(`${planted}\n    at x (/dist/src/planted.js:1:1)`);
  const later = (how: string) => ['--import', 'data:text/javascript,' + encodeURIComponent(`
    let waits = 0;
    const timer = setInterval(() => {
      if (!process.listenerCount('uncaughtException') && ++waits < 600) return;
      clearInterval(timer);
      const error = new TypeError(${message});
      ${how}
    }, 5);`)];
  for (const how of ['throw error;', 'Promise.reject(error);']) {
    const crash = run('cli', [], later(how), settings);
    assert.deepEqual([crash.opening, crash.error, crash.at], ['Form stopped', 'TypeError', undefined]);
  }
  const broken = join(root, 'broken.sqlite');
  writeFileSync(broken, planted.repeat(100), { mode: 0o600 });
  const start = run('cli', [], [], { ...settings, FORM_DATABASE_PATH: broken });
  assert.deepEqual([start.opening, start.error], ['Form stopped', 'SQLITE_NOTADB']);
  assert.match(start.at ?? '', /^src\/[\w./-]+\.js:\d+$/);
  assert.equal(run('storage-cli', ['authority-init', '{"configuration":"\\qPLANTED"}']).error, 'SyntaxError');
  assert.match(run('storage-cli', ['neither', broken]).error, /^Usage: storage-cli\.js/);
  assert.match(run('storage-cli', ['authority-init', JSON.stringify({ configuration: { version: 1, mode: 'private-modules', authorityDirectory: join(root, 'authority'),
    authorityId: '7d2d1f0e-6b0c-4f5e-9a55-0d6d2f8f3c11', ownerUid: 1001, publicLifecycle: 'disabled', communityLimiter: 'bounded-single-process-v1' } })]).error, /ownerUid has to be 1000/);
});
