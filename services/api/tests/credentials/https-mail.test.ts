import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer as createHttpServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../../src/server.js';
import { createCredentialMail, credentialMailConfiguration, type CredentialMailConfiguration } from '../../src/credentials/https-mail.js';

const origin = 'http://127.0.0.1:47833', secret = 'synthetic-only-mail-adapter-secret-1234567';
const apiKey = 'synthetic-mail-key', from = 'codes@synthetic.invalid';
const member = 'member@synthetic.invalid', stranger = 'stranger@synthetic.invalid';
const password = 'Synthetic-original-password', nextPassword = 'Synthetic-replacement-password';
type Delivery = { path: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };

/** A real HTTP mail server on loopback. Only the provider's origin is swapped, so its path, headers and body stay under test. */
async function mailServer(t: TestContext, initial: { status: number; body?: string } | 'hang' = { status: 200 }) {
  let reply = initial;
  const deliveries: Delivery[] = [], hosts: string[] = [], reports: string[] = [];
  let arrived = () => {};
  const listener = createHttpServer(async (request, response) => {
    let text = ''; for await (const chunk of request) text += chunk;
    deliveries.push({ path: request.url!, headers: request.headers, body: JSON.parse(text) }); arrived();
    if (reply !== 'hang') response.writeHead(reply.status, { 'content-type': 'application/json' }).end(reply.body ?? '{}');
  });
  await new Promise<void>(done => listener.listen(0, '127.0.0.1', done));
  t.after(() => { listener.closeAllConnections(); listener.close(); });
  const base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
  const fetcher: typeof fetch = (input, init) => {
    const url = new URL(String(input)); hosts.push(url.origin);
    return fetch(base + url.pathname, init);
  };
  const mail = (config: Partial<CredentialMailConfiguration> = {}, timeoutMs?: number) => createCredentialMail({ apiKey, from, ...config },
    { fetcher, report: line => reports.push(line), ...(timeoutMs ? { timeoutMs } : {}) });
  const next = (count = 1) => new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('No mail reached the synthetic server within 5 seconds')), 5000);
    const target = deliveries.length + count;
    arrived = () => { if (deliveries.length >= target) { clearTimeout(timer); resolve(); } };
  });
  return { deliveries, hosts, reports, mail, next, answer: (value: typeof initial) => { reply = value; } };
}

const reset = { email: member, otp: '12345678', type: 'forget-password' } as const;

test('the old address is told about an email change, without a code or the new address', async t => {
  const f = await mailServer(t);
  await f.mail().emailChanged(member);
  assert.equal(f.deliveries.length, 1);
  const { To, Subject, TextBody } = f.deliveries[0]!.body;
  assert.equal(To, member); assert.equal(Subject, 'Your Form email was changed');
  assert.match(String(TextBody), /this address no longer signs in to Form/); assert.match(String(TextBody), /If you didn’t/);
  assert.doesNotMatch(String(TextBody), /\d|@/);
});

test('each provider receives one authenticated plain-text message at its own HTTPS address', async t => {
  const f = await mailServer(t);
  await f.mail().dispatch(reset);
  await f.mail({ provider: 'resend' }).dispatch({ ...reset, type: 'change-email' });
  assert.deepEqual(f.hosts, ['https://api.postmarkapp.com', 'https://api.resend.com']);
  const [postmark, resend] = f.deliveries;
  assert.equal(postmark!.path, '/email'); assert.equal(postmark!.headers['x-postmark-server-token'], apiKey);
  const { TextBody, ...fields } = postmark!.body;
  assert.deepEqual(fields, { From: `Form <${from}>`, To: member, Subject: 'Your Form password reset code',
    MessageStream: 'outbound', TrackOpens: false, TrackLinks: 'None' });
  assert.match(String(TextBody), /reset your Form password:\n\n12345678\n\nIt works for up to 10 minutes\./);
  assert.equal(resend!.path, '/emails'); assert.equal(resend!.headers.authorization, `Bearer ${apiKey}`);
  assert.deepEqual(resend!.body.to, [member]); assert.equal(resend!.body.subject, 'Confirm your new Form email');
  assert.match(String(resend!.body.text), /confirm this email for your Form account:\n\n12345678\n/);
  assert.deepEqual(f.reports, []);
});

test('sign-up mail includes the code and the sign-in and recovery path without claiming an account exists', async t => {
  const f = await mailServer(t);
  await f.mail().dispatch({ ...reset, type: 'sign-up' });
  const text = String(f.deliveries[0]!.body.TextBody);
  assert.match(text, /create a Form account.*12345678/s);
  assert.match(text, /Already have an account.*Sign in.*Forgot password/);
});

test('a refusal or a stalled provider is tried once and reported without the address, code or key', async t => {
  const refused = await mailServer(t, { status: 422, body: JSON.stringify({ Message: `Inactive ${member}` }) });
  await refused.mail().dispatch(reset);
  assert.equal(refused.deliveries.length, 1);
  assert.deepEqual(refused.reports, ['Form credential mail not accepted: postmark status 422']);
  const stalled = await mailServer(t, 'hang');
  await stalled.mail({ provider: 'resend' }, 200).dispatch(reset);
  assert.equal(stalled.deliveries.length, 1);
  assert.deepEqual(stalled.reports, ['Form credential mail not accepted: resend timeout']);
});

test('mail configuration is strict and defaults only the provider', () => {
  assert.deepEqual(credentialMailConfiguration.parse({ apiKey, from }), { provider: 'postmark', apiKey, from });
  for (const invalid of [{}, { apiKey }, { from }, { apiKey, from, extra: true }, { apiKey, from, provider: 'other' },
    { apiKey: 'line\r\nbreak-key', from }, { apiKey, from: 'Form <codes@synthetic.invalid>' }])
    assert.equal(credentialMailConfiguration.safeParse(invalid).success, false, JSON.stringify(invalid));
});

async function deployment(t: TestContext) {
  const f = await mailServer(t);
  const root = mkdtempSync(join(tmpdir(), 'credential-mail-'));
  const open = (authSecret: string) => createServer({ dbPath: join(root, 'synthetic.sqlite'), baseURL: origin, secret: authSecret,
    registration: { mode: 'allowlist', emails: [member] }, credentialMail: f.mail() });
  let server = await open(secret);
  const restart = async (authSecret = secret) => { await server.close(); server = await open(authSecret); };
  const codeRows = () => server.db.prepare("SELECT id,value FROM verification WHERE identifier LIKE '%-otp-%' ORDER BY createdAt DESC").all() as { id: string; value: string }[];
  const storeAs = (value: string) => server.db.prepare('UPDATE verification SET value=? WHERE id=?').run(value, codeRows()[0]!.id);
  t.after(() => { server.close(); rmSync(root, { recursive: true, force: true }); });
  const request = async (path: string, body?: unknown, options: { token?: string; peer?: string } = {}) => {
    const response = await server.handleRequest(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { origin, 'content-type': 'application/json', ...(options.token ? { authorization: `Bearer ${options.token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), options.peer ?? '192.0.2.10');
    return { status: response.status, text: await response.text(), token: response.headers.get('set-auth-token'), headers: [...response.headers.keys()].sort() };
  };
  const signIn = (secretWord: string) => request('/api/auth/sign-in/email', { email: member, password: secretWord });
  const submit = (email: string, otp: string, peer?: string) =>
    request('/api/auth/email-otp/reset-password', { email, otp, password: nextPassword }, peer ? { peer } : {});
  const signup = await request('/api/auth/sign-up/email', await withSignupCode(server, { email: member, password, name: 'Synthetic member' }));
  const codeIn = (delivery: Delivery) => /\n(\d{8})\n/.exec(String(delivery.body.TextBody))![1]!;
  return { ...f, request, signIn, submit, signup, codeIn, restart, codeRows, storeAs };
}
const wrongFor = (code: string) => code === '00000000' ? '11111111' : '00000000';

test('an emailed code resets the password, ends every session, and never shows which emails have an account', async t => {
  const f = await deployment(t), { request, signIn, submit, signup, codeIn } = f;
  const other = await signIn(password);
  assert.ok(signup.token && other.token);

  const delivered = f.next();
  const known = await request('/api/auth/email-otp/request-password-reset', { email: member });
  await delivered;
  const unknown = await request('/api/auth/email-otp/request-password-reset', { email: stranger });
  assert.equal(known.status, 200); assert.equal(known.text, '{"success":true}'); assert.deepEqual(unknown, known);
  assert.equal(f.deliveries.length, 1); assert.equal(f.deliveries[0]!.body.To, member);
  const code = codeIn(f.deliveries[0]!);

  assert.equal((await submit(member, wrongFor(code))).status, 400);
  assert.equal((await submit(member, code)).status, 200);
  for (const token of [signup.token, other.token]) assert.equal((await request('/v1/me', undefined, { token })).status, 401);
  assert.equal((await signIn(password)).status, 401);
  const renewed = await signIn(nextPassword); assert.equal(renewed.status, 200);
  assert.equal((await request('/v1/me', undefined, { token: renewed.token! })).status, 200);

  // Fresh code for the member, then twelve wrong tries at each address: exhaustion and rate limiting must look the same.
  await request('/api/auth/email-otp/request-password-reset', { email: member });
  const tries = async (email: string, peer: string) => {
    const seen = []; for (let i = 0; i < 12; i++) seen.push(await submit(email, '00000000', peer));
    return seen;
  };
  const forMember = await tries(member, '192.0.2.20'), forStranger = await tries(stranger, '192.0.2.30');
  assert.deepEqual(forMember, forStranger);
  assert.equal(forMember[0]!.status, 400); assert.equal(forMember.at(-1)!.status, 429);
  assert.deepEqual(f.reports, []);
});

for (const attempt of ['refused', 'limited'] as const) test(`a ${attempt} resend leaves the delivered code working with its used attempts`, async t => {
  const f = await deployment(t), ask = (peer: string) => f.request('/api/auth/email-otp/request-password-reset', { email: member }, { peer });
  const first = f.next(); await ask('192.0.2.40'); await first;
  const code = f.codeIn(f.deliveries[0]!);
  assert.equal((await f.submit(member, wrongFor(code))).status, 400);
  if (attempt === 'refused') { f.answer({ status: 422 }); const second = f.next(); await ask('192.0.2.41'); await second; }
  else {
    // Three sends an hour reach the provider; the fourth and fifth are silently withheld.
    for (let i = 1; i < 5; i++) assert.equal((await ask(`192.0.2.${40 + i}`)).text, '{"success":true}');
    assert.equal(f.deliveries.length, 3); assert.ok(f.deliveries.every(delivery => f.codeIn(delivery) === code));
  }
  assert.equal((await f.submit(member, wrongFor(code))).status, 400);
  assert.equal((await f.submit(member, code)).status, 200);
  assert.equal((await f.signIn(nextPassword)).status, 200);
});

test('resending never adds attempts, and an exhausted code is replaced by a different one', async t => {
  const f = await deployment(t), ask = (peer: string) => f.request('/api/auth/email-otp/request-password-reset', { email: member }, { peer });
  const first = f.next(); await ask('192.0.2.50'); await first;
  const code = f.codeIn(f.deliveries[0]!);
  for (let i = 0; i < 2; i++) await f.submit(member, wrongFor(code));
  const second = f.next(); await ask('192.0.2.51'); await second;
  await f.submit(member, wrongFor(code));
  const third = f.next(); await ask('192.0.2.52'); await third;
  const replacement = f.codeIn(f.deliveries[2]!); assert.notEqual(replacement, code);
  assert.equal((await f.submit(member, code)).status, 400);
  assert.equal((await f.submit(member, replacement)).status, 200);
});

test('a refused email-change resend leaves the delivered code working with its used attempts', async t => {
  const f = await deployment(t), token = f.signup.token!, newEmail = 'moved@synthetic.invalid';
  const ask = () => f.request('/api/auth/email-otp/request-email-change', { newEmail, currentPassword: password }, { token });
  const confirm = (otp: string) => f.request('/api/auth/email-otp/change-email', { newEmail, otp }, { token });
  const first = f.next(), asked = await ask(); await first;
  const code = f.codeIn(f.deliveries[0]!);
  assert.equal((await confirm(wrongFor(code))).status, 400);
  f.answer({ status: 422 }); const second = f.next(), again = await ask(); await second;
  assert.deepEqual([again.status, again.text], [asked.status, asked.text]);
  assert.equal(f.codeIn(f.deliveries[1]!), code);
  assert.equal((await confirm(wrongFor(code))).status, 400);
  assert.equal((await confirm(code)).status, 200);
});

/** The same steps for both kinds of code: a password reset and an email change. */
async function codeFlow(t: TestContext, kind: 'reset' | 'email change') {
  const f = await deployment(t), newEmail = 'moved@synthetic.invalid';
  let token = f.signup.token!, peer = 60;
  return { ...f,
    ask: () => kind === 'reset' ? f.request('/api/auth/email-otp/request-password-reset', { email: member }, { peer: `192.0.2.${peer++}` })
      : f.request('/api/auth/email-otp/request-email-change', { newEmail, currentPassword: password }, { token, peer: `192.0.2.${peer++}` }),
    confirm: (otp: string) => kind === 'reset' ? f.submit(member, otp) : f.request('/api/auth/email-otp/change-email', { newEmail, otp }, { token }),
    renewSession: async () => { token = (await f.signIn(password)).token!; } };
}

for (const kind of ['reset', 'email change'] as const) {
  for (const change of ['a changed secret', 'hashed storage'] as const) test(`${kind}: a live code left by ${change} is replaced, not reported as sent`, async t => {
    const f = await codeFlow(t, kind);
    const first = f.next(); await f.ask(); await first;
    const old = f.codeIn(f.deliveries[0]!);
    if (change === 'hashed storage') f.storeAs(`${createHash('sha256').update(old).digest('base64url')}:0`);
    await f.restart(change === 'a changed secret' ? 'another-synthetic-secret-over-32-characters' : secret);
    await f.renewSession();
    assert.equal((await f.confirm(old)).status, 400, 'an unreadable code is refused, not an error');
    const second = f.next(), again = await f.ask(); await second;
    assert.deepEqual([again.status, again.text], [200, '{"success":true}']);
    const code = f.codeIn(f.deliveries[1]!); assert.notEqual(code, old);
    assert.equal((await f.confirm(code)).status, 200);
    assert.equal(f.codeRows().length, 0);
  });

  test(`${kind}: simultaneous first requests send one working code`, async t => {
    const f = await codeFlow(t, kind);
    const both = f.next(2), replies = await Promise.all([f.ask(), f.ask()]); await both;
    assert.deepEqual(replies.map(reply => reply.status), [200, 200]);
    assert.equal(f.codeRows().length, 1);
    const [one, two] = f.deliveries.map(f.codeIn);
    assert.equal(one, two);
    assert.equal((await f.confirm(one!)).status, 200);
  });

  for (const minutes of [29, 31]) test(`${kind}: a code resent every nine minutes ${minutes < 30 ? 'still works' : 'has ended'} after ${minutes}`, async t => {
    const start = Date.now(), at = (minute: number) => t.mock.timers.setTime(start + minute * 60000);
    t.mock.timers.enable({ apis: ['Date'], now: start });
    const f = await codeFlow(t, kind);
    const first = f.next(); await f.ask(); await first;
    const code = f.codeIn(f.deliveries[0]!);
    for (const minute of [9, 18, 27]) { at(minute); assert.equal((await f.ask()).status, 200); }
    at(minutes);
    assert.equal((await f.confirm(code)).status, minutes < 30 ? 200 : 400);
    if (minutes > 30) {
      const before = f.codeRows()[0]!.value.split(':')[0]; await f.ask();
      assert.notEqual(f.codeRows()[0]!.value.split(':')[0], before, 'the next request issues a new code');
      assert.equal(f.codeRows().length, 1, 'and discards the old one');
    }
  });
}
