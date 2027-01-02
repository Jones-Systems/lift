import { withSignupCode } from './signup-fixture.js';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Hono } from 'hono';
import { createErrorLog } from '../src/error-log.js';
import { DomainError } from '../src/errors.js';
import { createServer } from '../src/server.js';

const prefix = 'Form unexpected error ';
const parse = (line: string) => { assert.ok(line.startsWith(prefix) && !line.includes('\n'), line); return JSON.parse(line.slice(prefix.length)); };

test('an unexpected server error leaves one line without anything private', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-error-log-'));
  const baseURL = 'http://127.0.0.1:47833', email = 'member@synthetic.invalid', password = 'Synthetic-error-log-password-1234';
  const server = await createServer({ dbPath: join(root, 'main.sqlite'), baseURL,
    secret: 'synthetic-error-log-secret-over-32-characters', registration: { mode: 'allowlist', emails: [email] } });
  t.after(() => { server.close(); rmSync(root, { recursive: true, force: true }); });
  const lines: string[] = [];
  t.mock.method(process.stderr, 'write', (text: unknown) => { lines.push(String(text).trimEnd()); return true; });
  const send = (path: string, init: { method?: string; body?: unknown; token?: string } = {}) =>
    server.handleRequest(new Request(baseURL + path, { method: init.method ?? 'GET',
      headers: { origin: baseURL, 'content-type': 'application/json', ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }) }), '192.0.2.10');

  const signup = await send('/api/auth/sign-up/email', { method: 'POST', body: await withSignupCode(server, { name: 'Private Name', email, password }) });
  const token = signup.headers.get('set-auth-token');
  assert.ok(token);
  const { accountId } = await (await send('/v1/me', { token })).json() as { accountId: string };
  const planId = 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb';
  assert.equal((await send(`/v1/plans/${planId}`, { token })).status, 404);
  assert.equal((await send('/v1/me')).status, 401);
  assert.equal(lines.length, 0, 'expected refusals are not logged');

  t.mock.method(server.domain, 'patchPlan', () => {
    throw new TypeError(`${email} ${planId} secret detail`);
  });
  const response = await send(`/v1/plans/${planId}?note=private-query`, { method: 'PATCH', token,
    body: { expectedRevision: 1, name: 'private-body' } });
  const { error } = await response.json() as { error: Record<string, unknown> };
  assert.equal(response.status, 500);
  assert.equal(lines.length, 1);
  const entry = parse(lines[0]!);
  assert.deepEqual(Object.keys(entry).sort(), ['error', 'method', 'reference', 'route', 'time']);
  assert.deepEqual([entry.method, entry.route, entry.error], ['PATCH', '/v1/plans/:planId', 'TypeError']);
  assert.ok(Math.abs(Date.parse(entry.time) - Date.now()) < 60_000);
  assert.match(entry.reference, /^[0-9a-f-]{36}$/);
  assert.deepEqual(error, { code: 'internal_error', message: 'The request could not be completed.', reference: entry.reference });
  for (const value of [email, planId, accountId, token, 'Private Name', 'private-query', 'private-body', 'secret detail'])
    assert.ok(!lines[0]!.includes(value), value);
});

test('/health names the release, or unknown when none is set', async t => {
  const root = mkdtempSync(join(tmpdir(), 'form-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const release of [undefined, '2026.12.24-a1b2c3d']) {
    const server = await createServer({ dbPath: join(root, 'main.sqlite'), baseURL: 'http://127.0.0.1:47834',
      secret: 'synthetic-error-log-secret-over-32-characters', ...(release ? { release } : {}) });
    try {
      const health = await (await server.app.request('/health')).json() as Record<string, unknown>;
      assert.deepEqual([health.status, health.service, health.release], ['ok', 'form-api', release ?? 'unknown']);
    } finally { await server.close(); }
  }
});

test('a feature that answers its own 503 is logged once, with a code instead of the message', async () => {
  const lines: string[] = [], log = createErrorLog({ write: line => lines.push(line) });
  const feature = new Hono();
  feature.onError((error, c) => c.json({}, error instanceof DomainError ? error.status : 503));
  feature.get('/items/:id', () => { throw Object.assign(new Error('private message'), { code: 'SQLITE_BUSY' }); });
  feature.get('/named', () => { throw Object.assign(new Error('x'), { code: 'someone@synthetic.invalid' }); });
  feature.get('/expected', () => { throw new DomainError(503, 'feature_off'); });
  const app = new Hono();
  app.use('*', log.observe);
  app.route('/feature', feature);
  app.get('/returned/:id', c => c.body(null, 500));
  for (const path of ['/feature/items/private-id', '/feature/named', '/feature/expected', '/returned/private-id']) await app.request(path);
  assert.deepEqual(lines.map(parse).map(({ route, error }) => [route, error]),
    [['/feature/items/:id', 'SQLITE_BUSY'], ['/feature/named', 'Error'], ['/returned/:id', 'unknown']]);
});

test('repeated failures are limited, other routes still log, and the next line counts what was skipped', async () => {
  let time = Date.parse('2026-01-01T00:00:00Z');
  const lines: string[] = [], log = createErrorLog({ write: line => lines.push(line), now: () => time });
  const app = new Hono();
  app.use('*', log.observe);
  app.onError((error, c) => c.json({ reference: log.report(c, error) ?? null }, 500));
  app.get('/broken/:id', () => { throw new RangeError('private'); });
  app.get('/other', () => { throw new RangeError('private'); });
  for (let index = 0; index < 100; index++) for (const word of ['a', 'b', 'c']) app.get(`/${word}${index}`, () => { throw new RangeError('private'); });
  const references: unknown[] = [];
  for (let index = 0; index < 500; index++) references.push((await (await app.request(`/broken/${index}`)).json() as { reference: unknown }).reference);
  assert.equal(lines.length, 5);
  assert.deepEqual(references.filter(Boolean), lines.map(line => parse(line).reference));
  await app.request('/other');
  assert.equal(parse(lines.at(-1)!).skippedBefore, 495);
  for (let index = 0; index < 100; index++) for (const word of ['a', 'b', 'c']) await app.request(`/${word}${index}`);
  assert.equal(lines.length, 60);
  time += 60_000;
  await app.request('/broken/later');
  assert.equal(lines.length, 61);
  assert.equal(parse(lines.at(-1)!).route, '/broken/:id');
});
