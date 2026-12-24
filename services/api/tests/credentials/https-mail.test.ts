import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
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
async function mailServer(t: TestContext, reply: { status: number; body?: string } | 'hang' = { status: 200 }) {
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
  const next = () => new Promise<void>(resolve => { arrived = resolve; });
  return { deliveries, hosts, reports, mail, next };
}

const reset = { email: member, otp: '12345678', type: 'forget-password' } as const;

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
  assert.match(String(TextBody), /reset your Form password:\n\n12345678\n\nIt works for 10 minutes\./);
  assert.equal(resend!.path, '/emails'); assert.equal(resend!.headers.authorization, `Bearer ${apiKey}`);
  assert.deepEqual(resend!.body.to, [member]); assert.equal(resend!.body.subject, 'Confirm your new Form email');
  assert.match(String(resend!.body.text), /confirm this email for your Form account:\n\n12345678\n/);
  assert.deepEqual(f.reports, []);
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

test('an emailed code resets the password, ends every session, and never shows which emails have an account', async t => {
  const f = await mailServer(t);
  const root = mkdtempSync(join(tmpdir(), 'credential-mail-'));
  const server = await createServer({ dbPath: join(root, 'synthetic.sqlite'), baseURL: origin, secret,
    registration: { mode: 'allowlist', emails: [member] }, credentialMail: f.mail() });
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
  const signup = await request('/api/auth/sign-up/email', { email: member, password, name: 'Synthetic member' });
  const other = await signIn(password);
  assert.ok(signup.token && other.token);

  const delivered = f.next();
  const known = await request('/api/auth/email-otp/request-password-reset', { email: member });
  await delivered;
  const unknown = await request('/api/auth/email-otp/request-password-reset', { email: stranger });
  assert.equal(known.status, 200); assert.equal(known.text, '{"success":true}'); assert.deepEqual(unknown, known);
  assert.equal(f.deliveries.length, 1); assert.equal(f.deliveries[0]!.body.To, member);
  const code = /\n(\d{8})\n/.exec(String(f.deliveries[0]!.body.TextBody))![1]!;

  assert.equal((await submit(member, code === '00000000' ? '11111111' : '00000000')).status, 400);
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
