import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { chmodSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer as createSocket, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import type { createGroundedAnswerHost } from '../src/integration/grounded-answer.js';
import type { StandardCoachingConfiguration } from '../src/integration/standard-coaching/composition.js';
import { createStandardTurnUsageBinding } from '../src/integration/standard-coaching/usage-binding.js';
import { openAccountDeletion, setUpAccountDeletion } from '../src/lifecycle/deletion-composition.js';
import { lifecyclePolicy } from '../src/lifecycle/service.js';
import { createServer, type FormServer } from '../src/server.js';
import { usageOwnedTables } from '../src/usage-limits/index.js';
import { createStandardWireCodec } from '../src/voice-coaching/standard/wire-codec.js';
import { usageSettings } from './usage-limits/policy-fixture.js';

// Made-up accounts on a temporary database, with FORM_USAGE_LIMITS and FORM_ACCOUNT_DELETION on together.
const secret = 'synthetic-limits-and-deletion-secret-over-32-chars', password = 'synthetic-limits-password-1';
const emails = ['first@synthetic.invalid', 'second@synthetic.invalid'];
const limits = { maxAudioBytes: 128, maxEnvelopeBytes: 4096, maxTextCharacters: 128 }, codec = createStandardWireCodec(limits);
const question = codec.encodeRequest({ audio: new Uint8Array([1, 2, 3]), mediaType: 'audio/wav' });
type Send = (path: string, init: RequestInit) => Response | Promise<Response>;

function files(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'form-limits-deletion-')); chmodSync(root, 0o700);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'data'), { mode: 0o700 });
  const dbPath = join(root, 'data', 'main.sqlite'), ledgerPath = join(root, 'ledger', 'closed.sqlite');
  // The set-up may also ask which kind it is.
  (setUpAccountDeletion as (...input: unknown[]) => unknown)({ ledgerPath }, dbPath, 'first-time');
  return { dbPath, ledgerPath };
}
function client(base: string, send: Send) {
  const request = async (path: string, token?: string, value?: unknown, key?: string) => {
    const response = await send(path, { method: value === undefined ? 'GET' : 'POST', headers: { origin: base, ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(value === undefined ? {} : { 'content-type': 'application/json' }), ...(key ? { 'idempotency-key': key } : {}) },
      ...(value === undefined ? {} : { body: JSON.stringify(value) }) });
    const text = await response.text();
    return { status: response.status, value: text ? JSON.parse(text) : null, headers: response.headers };
  };
  return { request,
    async join(email: string) {
      const reply = await request('/api/auth/sign-up/email', undefined, { email, name: 'Synthetic Person', password });
      assert.equal(reply.status, 200, JSON.stringify(reply.value));
      const token = reply.headers.get('set-auth-token')!;
      return { token, accountId: (await request('/v1/me', token)).value.accountId as string };
    },
    left: async (token: string) => (await request('/v1/usage', token)).value.metrics.coach_messages.remaining as number,
    async erase(token: string) {
      const requestId = randomUUID(), intent = { policyVersion: lifecyclePolicy, confirmation: 'delete_whole_account' };
      const opened = await request('/v1/me/deletion-requests', token, { ...intent, requestId, statusSecret: randomBytes(32).toString('base64url') }, 'delete');
      if (opened.status >= 300) return opened;
      const { grant } = (await request('/v1/me/account-action-grants', token, { purpose: 'account_delete', password })).value;
      return request(`/v1/me/deletion-requests/${requestId}/confirm`, token, { ...intent, grant });
    } };
}
const usageRows = (db: Database.Database, accountId: string) => usageOwnedTables.filter(table => table !== 'usage_suppressions'
  && (db.pragma(`table_info(${table})`) as { name: string }[]).some(column => column.name === 'account_id'))
  .reduce((total, table) => total + (db.prepare(`SELECT count(*) FROM ${table} WHERE account_id=?`).pluck().get(accountId) as number), 0);

test('the real start-up turns limits and account deletion on together', { timeout: 60_000 }, async t => {
  const { dbPath, ledgerPath } = files(t), probe = createSocket().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo; await new Promise(resolve => probe.close(resolve));
  const base = `http://127.0.0.1:${port}`, { request, join: signUp, left, erase } = client(base, (path, init) => fetch(base + path, init));
  const start = async () => {
    const child = spawn(process.execPath, [fileURLToPath(new URL('../src/cli.js', import.meta.url))], { stdio: ['ignore', 'pipe', 'pipe'], env: {
      FORM_DATABASE_PATH: dbPath, BETTER_AUTH_SECRET: secret, FORM_BASE_URL: base, FORM_PORT: String(port), FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails }),
      FORM_USAGE_LIMITS: JSON.stringify(usageSettings()), FORM_ACCOUNT_DELETION: JSON.stringify({ ledgerPath }) } });
    t.after(() => { child.kill('SIGKILL'); });
    let output = ''; child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { output += chunk; });
    for (let i = 0; ; i++) {
      try { await fetch(`${base}/v1/usage`); break; } catch { assert.ok(i < 300 && child.exitCode === null, output); await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    return async () => { const exited = once(child, 'exit'); child.kill('SIGTERM'); assert.deepEqual(await exited, [0, null], output); return output; };
  };
  let stop = await start();
  const one = await signUp(emails[0]!), two = await signUp(emails[1]!);
  assert.equal(await left(one.token), 2);
  assert.equal((await request('/v1/me/settings', one.token)).value.capabilities.accountDeletion.supported, true);
  assert.equal((await erase(one.token)).value.complete, true);
  assert.equal((await request('/v1/usage', one.token)).status, 401);
  await stop(); stop = await start();
  assert.equal(await left(two.token), 2, 'the other account keeps its limits, and signs in as before');
  assert.doesNotMatch(await stop(), /unfinished/);
});

async function coaching(t: TestContext) {
  const { dbPath, ledgerPath } = files(t), base = 'http://127.0.0.1:47835';
  const speech = { audio: new Uint8Array([82, 73, 70, 70]), mediaType: 'audio/wav' as const };
  const gate: { complete?: Promise<void>; entered?: () => void } = {};
  const host = { configured: true, answer(received: unknown, _request: unknown, assertCurrent: (actor: unknown) => void) {
    assertCurrent(received); return { status: 'informative' }; } } as unknown as ReturnType<typeof createGroundedAnswerHost>;
  const configuration: StandardCoachingConfiguration = { company: 'Synthetic', accounting: 'server_ledger', limits, deadlineMs: 30_000, forTurn: (_scope, turn, ledger) => ({
    assertCurrent() {},
    grounding: { host, request: { retrieval: { query: 'FLE-S01', topic: 'EXU-B5', access: 'full', limit: 1 },
      context: { revision: 'synthetic:1', facts: [], supersedesRevision: null } }, maxTextCharacters: 32_000, maxProviderTextBytes: 200_000,
      assertAuthorized(received) { received.assertCurrent(); }, assertDisclosureAllowed(received) { received.assertCurrent(); } },
    provider: { company: 'Synthetic', enabled: true, transcribe: async () => ({ kind: 'succeeded', value: 'question' }), synthesize: async () => ({ kind: 'succeeded', value: speech }),
      complete: async () => { gate.entered?.(); await gate.complete; return { kind: 'succeeded', value: 'reply' }; } },
    ...createStandardTurnUsageBinding({ ledger: ledger!, turn, subjectId: 'synthetic-subject' }),
  }) };
  let server: FormServer | undefined, close = () => {};
  const stop = async (how: 'close' | 'stop' = 'close') => { if (server?.db.open) await (how === 'stop' ? server.stop(0) : server.close()); close(); };
  t.after(() => stop('stop'));
  const start = async () => {
    const settings = usageSettings(), deletion = openAccountDeletion({ ledgerPath, acceptRequests: true }, dbPath); close = deletion.close;
    const [capability] = Object.values(settings.policy.operations).map(operation => operation!.capability);
    server = await createServer({ dbPath, baseURL: base, secret, registration: { mode: 'allowlist', emails }, ...deletion.server,
      usageLimits: { ...settings, grants: { ...settings.grants, everyone: [capability!] } }, sourceStandardCoaching: configuration });
  };
  await start();
  const send: Send = (path, init) => server!.handleRequest(new Request(base + path, init), '192.0.2.41');
  const ask = (token: string, key?: string) => send('/v1/coaching/standard/turn', { method: 'POST', body: question, headers: { origin: base,
    authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json;accounting=delivered', ...(key ? { 'idempotency-key': key } : {}) } });
  /** What an earlier version of the server would find. */
  const unfinished = () => { const db = new Database(dbPath, { readonly: true }); try {
    return db.prepare("SELECT count(*) FROM usage_reservations WHERE state NOT IN ('settled','released')").pluck().get(); } finally { db.close(); } };
  return { ...client(base, send), ask, gate, start, stop, unfinished, get db() { return server!.db; } };
}

async function joinCoaching(api: Awaited<ReturnType<typeof coaching>>, email: string) {
  const person = await api.join(email), path = '/v1/me/ai-permissions';
  const [choice] = (await api.request(path, person.token)).value.choices;
  assert.equal((await api.request(path, person.token, { accountId: person.accountId,
    feature: 'standard', revision: 0, version: choice.version, allowed: true })).status, 200);
  return person;
}

test('a charged answer is deleted with its account, and a running turn holds a deletion only until it ends', async t => {
  const f = await coaching(t), one = await joinCoaching(f, emails[0]!), two = await joinCoaching(f, emails[1]!);
  for (const person of [one, two]) assert.equal(codec.decodeResult(await (await f.ask(person.token, 'key-first-001')).text()).accounting, 'delivered');
  assert.equal(await f.left(one.token), 1);
  let release!: () => void; f.gate.complete = new Promise(resolve => { release = resolve; });
  const entered = new Promise<void>(resolve => { f.gate.entered = resolve; });
  const running = f.ask(one.token, 'key-second-01'); await entered;
  assert.equal((await f.erase(one.token)).status, 501, 'an account with a question at a provider is not closed');
  release(); assert.equal((await running).status, 200); await (await running).text();
  assert.equal((await f.erase(one.token)).value.complete, true);
  for (const table of ['documents', 'document_revisions']) {
    assert.deepEqual(f.db.prepare(`SELECT account_id FROM ${table} WHERE kind='ai-permission:standard'`).all(), [{ account_id: two.accountId }]);
  }
  assert.equal(usageRows(f.db, one.accountId), 0); assert.ok(usageRows(f.db, two.accountId) > 0);
  assert.equal(await f.left(two.token), 1);
});

test('stopping the server finishes its own turns, so an earlier version finds none that would block a deletion', async t => {
  const f = await coaching(t), one = await joinCoaching(f, emails[0]!);
  // The answer is read, but its charge cannot be saved.
  f.db.exec("CREATE TEMP TRIGGER synthetic_failure BEFORE UPDATE OF state ON usage_reservations WHEN NEW.state='settled' BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END");
  assert.equal(codec.decodeResult(await (await f.ask(one.token, 'key-unsaved-1')).text()).review?.reply, 'reply');
  assert.equal(f.unfinished(), 1);
  await f.stop();
  assert.equal(f.unfinished(), 0);
  await f.start();
  assert.equal(await f.left(one.token), 2);
  // The command line stops through `stop`, which does not wait for ever: one question is at a provider, one answer is half sent.
  const reader = (await f.ask(one.token, 'key-half-sent')).body!.getReader(); await reader.read();
  let release!: () => void; f.gate.complete = new Promise(resolve => { release = resolve; });
  const entered = new Promise<void>(resolve => { f.gate.entered = resolve; });
  const running = f.ask(one.token, 'key-running-1'); await entered;
  assert.equal(f.unfinished(), 2);
  await f.stop('stop');
  assert.equal(f.unfinished(), 0);
  release(); assert.doesNotMatch(await (await running).text(), /"reply"/); await assert.rejects(reader.read());
  delete f.gate.complete;
  await f.start();
  assert.equal(await f.left(one.token), 2, 'neither was charged');
  assert.equal((await f.erase(one.token)).value.complete, true);
});
