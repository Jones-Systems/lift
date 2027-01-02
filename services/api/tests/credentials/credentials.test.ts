import { withSignupCode } from '../signup-fixture.js';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { serve } from '@hono/node-server';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { performance } from 'node:perf_hooks';
import { getMigrations } from 'better-auth/db/migration';
import { createServer } from '../../src/server.js';
import { createAuth } from '../../src/auth.js';
import { credentialAuthProxy, supportedAuthRoute } from '../../src/credentials/proxy.js';
import { bindCredentialMail, inTurn, type CredentialMailInput } from '../../src/credentials/mail.js';
import { phoneEmail } from '../../src/phone/challenges.js';
import { withActiveWrite } from '../../src/lifecycle/guards.js';

const password = 'Synthetic-password-only-1234', nextPassword = 'Another-synthetic-password-1234';
const emails = ['first@synthetic.invalid', 'second@synthetic.invalid'];
async function fixture(t: TestContext, configured = true, options: { realTiming?: boolean; emails?: string[] } = {}) {
  const parent = resolve('.scratch'); mkdirSync(parent, { recursive: true }); const root = mkdtempSync(join(parent, 'credentials-'));
  let backend: Awaited<ReturnType<typeof createServer>> | undefined;
  let auth: ReturnType<typeof createAuth>;
  const registration = { mode: 'allowlist' as const, emails: options.emails ?? emails };
  const waits: number[] = [];
  const wait = options.realTiming ? undefined : async (ms: number) => { waits.push(ms); };
  const listener = serve({ hostname: '127.0.0.1', port: 0, fetch: async request => {
    if (new URL(request.url).pathname.startsWith('/api/auth/')) {
      try { const headers = new Headers(request.headers); headers.set('x-form-peer-ip', '127.0.0.1'); request = new Request(request, { headers }); return await credentialAuthProxy(request, { db: backend!.db, auth, registration, providers: [], ...(wait ? { wait } : {}) }); }
      catch (error) { const e = error as { status?: number; code?: string }; return Response.json({ error: { code: e.code ?? 'internal_error' } }, { status: e.status ?? 500 }); }
    }
    return backend!.handleRequest(request, '127.0.0.1');
  } });
  const dispose = () => { if ('closeAllConnections' in listener) listener.closeAllConnections(); listener.close(); if (backend?.db.open) backend.close(); rmSync(root, { recursive: true, force: true }); };
  const cancel = () => { dispose(); process.exit(130); };
  process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
  t.after(() => { dispose(); process.off('SIGINT', cancel); process.off('SIGTERM', cancel); });
  await new Promise<void>(done => listener.listening ? done() : listener.once('listening', done));
  const base = `http://127.0.0.1:${(listener.address() as AddressInfo).port}`;
  const config = { dbPath: join(root, 'synthetic.sqlite'), baseURL: base, secret: 'synthetic-only-credential-test-secret-123456', registration };
  backend = await createServer(config);
  const sent: CredentialMailInput[] = [], noticed: string[] = [];
  auth = createAuth(backend.db, { ...config, trustedOrigins: [base], ...(configured ? { credentialMail: { status: () => 'verified' as const, dispatch: (input: CredentialMailInput) => { sent.push(input); },
    emailChanged: (previousEmail: string) => { noticed.push(previousEmail); } } } : {}) });
  const request = async (path: string, input?: unknown, token?: string) => {
    const response = await fetch(base + path, { method: input === undefined ? 'GET' : 'POST', headers: { origin: base, 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(input === undefined ? {} : { body: JSON.stringify(input) }) });
    const text = await response.text(); return { status: response.status, headers: response.headers, text, body: text ? JSON.parse(text) : null };
  };
  const signup = async (email = emails[0]!) => { const result = await request('/api/auth/sign-up/email', await withSignupCode(backend!, { email, password, name: 'Synthetic member' })); assert.equal(result.status, 200, result.text); const token = result.headers.get('set-auth-token')!; assert.ok(token); await request('/v1/me', undefined, token); return { ...result, token }; };
  const signin = async (email = emails[0]!, secret = password) => { const result = await request('/api/auth/sign-in/email', { email, password: secret }); assert.equal(result.status, 200, result.text); return result.headers.get('set-auth-token')!; };
  const clearRate = () => backend!.db.prepare('DELETE FROM rateLimit').run();
  return { backend, auth, registration, sent, noticed, waits, request, signup, signin, clearRate, base };
}

test('sign-up and resend disclose nothing until an email code is proved, and sign-in failures match', async t => {
  const f = await fixture(t);
  const signUp = (email: string, otp?: string) => f.request('/api/auth/sign-up/email', { name: 'Synthetic', email, password, otp });
  const answer = (r: Awaited<ReturnType<typeof signUp>>) => [r.status, r.text, r.headers.get('set-cookie'), r.headers.get('set-auth-token')];
  const address = emails[0]!, other = emails[1]!;
  const fresh = await signUp(address);
  assert.deepEqual(answer(fresh), [200, '{"status":"check_email"}', null, null]);
  assert.equal(f.backend.db.prepare('SELECT count(*) FROM "user"').pluck().get(), 0);
  const code = f.sent[0]!.otp;
  assert.equal(f.sent[0]!.type, 'sign-up');
  assert.deepEqual(answer(await signUp(address.toUpperCase())), answer(fresh));
  assert.equal(f.sent[1]!.otp, code);
  assert.deepEqual(answer(await signUp(other, code)), answer(await signUp(address, wrongFor(code))));
  const joined = await signUp(address, code);
  assert.ok(joined.headers.has('set-auth-token'));
  const retry = await signUp(address);
  assert.deepEqual(answer(retry), answer(fresh));
  assert.equal(f.sent.length, 3);
  assert.equal((await signUp(address, code)).status, 400);
  const existing = await signUp(address, f.sent.at(-1)!.otp);
  assert.equal(existing.status, 400); assert.equal(existing.body.code, 'SIGN_IN_REQUIRED');
  assert.equal(existing.headers.has('set-auth-token'), false);
  assert.equal(f.backend.db.prepare('SELECT count(*) FROM session').pluck().get(), 1);
  const failed = (email: string) => f.request('/api/auth/sign-in/email', { email, password: nextPassword });
  const wrong = await failed(address);
  assert.equal(wrong.status, 401);
  assert.deepEqual(answer(wrong), answer(await failed(other)));
  assert.ok(f.waits.length >= 6);
});

test('sign-up codes expire, keep their attempt count across resends and respect the mail budget', async t => {
  const f = await fixture(t), email = emails[0]!;
  const signup = (otp?: string) => f.request('/api/auth/sign-up/email', { name: 'Synthetic', email, password, otp });
  const codeRow = () => f.backend.db.prepare('SELECT value,expiresAt FROM verification WHERE identifier=?')
    .get('signup-otp-' + email) as { value: string; expiresAt: number };
  await signup();
  const code = f.sent[0]!.otp;
  assert.doesNotMatch(codeRow().value, new RegExp(code));
  assert.equal((await signup(wrongFor(code))).status, 400);
  const used = codeRow();
  await signup();
  assert.deepEqual(codeRow(), used);
  for (let n = 0; n < 2; n++) assert.equal((await signup(wrongFor(code))).status, 400);
  assert.equal((await signup(code)).status, 400);
  await signup();
  assert.equal(f.sent.length, 3);
  assert.deepEqual((await signup()).body, { status: 'check_email' });
  assert.equal(f.sent.length, 3);
  f.backend.db.prepare('UPDATE verification SET expiresAt=0 WHERE identifier=?').run('signup-otp-' + email);
  assert.equal((await signup(f.sent[2]!.otp)).status, 400);
  assert.equal(f.backend.db.prepare('SELECT count(*) FROM "user"').pluck().get(), 0);
});

test('sign-up, resend and failed sign-in have the same minimum response time with and without an account', async t => {
  const f = await fixture(t, true, { realTiming: true });
  await f.signup();
  for (const email of emails) {
    for (const signup of [true, true, false]) {
      const start = performance.now();
      const response = signup ? await f.request('/api/auth/sign-up/email', { name: 'Synthetic', email, password })
        : await f.request('/api/auth/sign-in/email', { email, password: nextPassword });
      assert.ok(performance.now() - start >= 700);
      assert.equal(response.status, signup ? 200 : 401);
      assert.ok(!response.headers.has('set-cookie') && !response.headers.has('set-auth-token'));
    }
  }
});

test('auth allowlist and unchanged auth schema, unconfigured recovery is independent of account', async t => {
  const f = await fixture(t, false); await f.signup();
  for (const email of emails) {
    const result = await f.request('/api/auth/sign-up/email', { email, name: 'Synthetic', password });
    assert.equal(result.status, 501);
    assert.equal(result.body.code, 'registration_mail_unavailable');
    assert.ok(!result.headers.has('set-cookie') && !result.headers.has('set-auth-token'));
  }
  assert.equal(f.backend.db.prepare('SELECT count(*) FROM "user"').pluck().get(), 1);
  assert.ok(await f.signin());
  for (const path of ['/sign-in/email-otp', '/email-otp/send-verification-otp', '/email-otp/verify-email', '/email-otp/check-verification-otp', '/forget-password/email-otp', '/request-password-reset', '/reset-password', '/reset-password/token', '/change-email', '/update-user', '/delete-user', '/delete-user/token', '/list-sessions', '/link-social', '/unlink-account', '/set-password', '/verify-password', '/phone-number/send-otp', '/phone-number/request-password-reset'])
    assert.equal((await f.request('/api/auth' + path, {})).status, 404, path);
  const a = await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
  const b = await f.request('/api/auth/email-otp/request-password-reset', { email: 'unknown@synthetic.invalid' });
  assert.equal(a.status, 501); assert.equal(a.text, b.text); assert.equal(f.sent.length, 0);
  assert.ok(f.waits.length > 0 && f.waits.every(ms => ms > 0 && ms <= 700));
  const schema = await getMigrations(f.auth.options); for (const key of ['toBeCreated', 'toBeAdded', 'unsafeChanges', 'schemaProblems'] as const) assert.equal(schema[key].length, 0);
});

test('reset is uniform for unknown, provider-only and phone principals; eligibility prevents credential creation', async t => {
  const f = await fixture(t, true, { realTiming: true }); await f.signup(); const second = await f.signup(emails[1]);
  f.backend.db.prepare("UPDATE account SET providerId='google',password=NULL WHERE userId=?").run(second.body.user.id);
  const phoneUser = randomUUID();
  f.backend.db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt,phoneNumber,phoneNumberVerified) VALUES(?,?,?,0,?,?,?,1)').run(phoneUser, 'Synthetic phone member', phoneEmail('+12025550123'), Date.now(), Date.now(), '+12025550123');
  for (const email of [emails[0], 'unknown@synthetic.invalid', emails[1], phoneEmail('+12025550123')]) {
    f.clearRate(); const started = performance.now(); const result = await f.request('/api/auth/email-otp/request-password-reset', { email });
    assert.equal(result.status, 200); assert.equal(result.text, '{"success":true}'); assert.ok(performance.now() - started >= 700);
  }
  assert.equal(f.sent.length, 1); assert.equal(f.sent[0]!.email, emails[0]);
  const invalid = await f.request('/api/auth/email-otp/reset-password', { email: emails[1], otp: '12345678', password: nextPassword });
  assert.equal(invalid.status, 400); assert.equal(invalid.body.code, 'INVALID_OTP');
  assert.equal((f.backend.db.prepare("SELECT count(*) n FROM account WHERE userId=? AND providerId='credential'").get(second.body.user.id) as { n: number }).n, 0);
});

test('reset is single use, revokes all sessions and rejects an admitted late write', async t => {
  const f = await fixture(t), first = await f.signup(), second = await f.signin();
  const me = await f.request('/v1/me', undefined, first.token);
  const session = await f.auth.api.getSession({ headers: new Headers({ authorization: `Bearer ${first.token}` }) }); assert.ok(session);
  const mapping = f.backend.db.prepare('SELECT id FROM form_accounts WHERE auth_user_id=?').get(session.user.id) as { id: string };
  const actor = { accountId: mapping.id, authUserId: session.user.id, sessionId: session.session.id, epoch: 0 };
  assert.equal(withActiveWrite(f.backend.db, actor, () => 'committed-before'), 'committed-before');
  await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
  const input = { email: emails[0], otp: f.sent[0]!.otp, password: nextPassword };
  assert.equal((await f.request('/api/auth/email-otp/reset-password', input)).status, 200);
  assert.equal((await f.request('/v1/me', undefined, first.token)).status, 401); assert.equal((await f.request('/v1/me', undefined, second)).status, 401);
  let wrote = false; assert.throws(() => withActiveWrite(f.backend.db, actor, () => { wrote = true; }), { code: 'account_session_invalid' }); assert.equal(wrote, false);
  assert.equal((await f.request('/api/auth/email-otp/reset-password', input)).body.code, 'INVALID_OTP');
  const replacement = await f.signin(emails[0], nextPassword); assert.equal((await f.request('/v1/me', undefined, replacement)).body.accountId, me.body.accountId);
});

test('three incorrect codes lock out a correct fourth code, then consume; expiry uses injected clock', async t => {
  const f = await fixture(t); await f.signup(); await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
  const code = f.sent[0]!.otp, wrong = code === '00000000' ? '11111111' : '00000000';
  for (let i = 0; i < 3; i++) { const result = await f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: wrong, password: nextPassword }); assert.equal(result.status, 400); assert.equal(result.body.code, 'INVALID_OTP'); }
  const row = f.backend.db.prepare("SELECT value FROM verification WHERE identifier LIKE '%forget-password%'").get() as { value: string }; assert.ok(row.value.endsWith(':3')); assert.ok(!row.value.includes(code));
  const fourth = await f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: code, password: nextPassword }); assert.equal(fourth.status, 400); assert.equal(fourth.body.code, 'INVALID_OTP');
  assert.equal(f.backend.db.prepare("SELECT 1 FROM verification WHERE identifier LIKE '%forget-password%'").get(), undefined);
  f.clearRate(); await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 601000 });
  const expired = await f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: f.sent.at(-1)!.otp, password: nextPassword });
  assert.equal(expired.status, 400); assert.equal(expired.body.code, 'INVALID_OTP'); t.mock.timers.reset();
  assert.equal((await f.request('/api/auth/sign-in/email', { email: emails[0], password: nextPassword })).status, 401);
});

test('password change forces session replacement even when opt-out is submitted', async t => {
  const f = await fixture(t), first = await f.signup(), other = await f.signin();
  assert.equal((await f.request('/api/auth/change-password', { currentPassword: 'wrong-password', newPassword: nextPassword }, first.token)).status, 400);
  const changed = await f.request('/api/auth/change-password', { currentPassword: password, newPassword: nextPassword, revokeOtherSessions: false }, first.token);
  assert.equal(changed.status, 200, changed.text); const replacement = changed.headers.get('set-auth-token'); assert.ok(replacement);
  assert.equal((await f.request('/v1/me', undefined, first.token)).status, 401); assert.equal((await f.request('/v1/me', undefined, other)).status, 401);
  assert.equal((await f.request('/v1/me', undefined, replacement)).status, 200);
});

test('email change reauthenticates, hides occupied targets, preserves account and settings', async t => {
  const f = await fixture(t), first = await f.signup(), other = await f.signin(); await f.signup(emails[1]);
  const before = await f.request('/v1/me/settings', undefined, first.token);
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', { newEmail: 'new@synthetic.invalid', currentPassword: 'wrong-password' }, first.token)).body.code, 'INVALID_PASSWORD');
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', { newEmail: phoneEmail('+12025550123'), currentPassword: password }, first.token)).status, 422);
  const occupied = await f.request('/api/auth/email-otp/request-email-change', { newEmail: emails[1], currentPassword: password }, first.token);
  assert.equal(occupied.status, 200); assert.equal(f.sent.length, 0);
  const issued = await f.request('/api/auth/email-otp/request-email-change', { newEmail: 'new@synthetic.invalid', currentPassword: password }, first.token);
  assert.equal(issued.status, 200, issued.text); assert.equal(issued.text, occupied.text);
  assert.equal((await f.request('/api/auth/email-otp/change-email', { newEmail: 'new@synthetic.invalid', otp: '00000000' }, first.token)).status, 400);
  assert.deepEqual(f.noticed, []);
  const changed = await f.request('/api/auth/email-otp/change-email', { newEmail: 'new@synthetic.invalid', otp: f.sent[0]!.otp }, first.token);
  assert.equal(changed.status, 200, changed.text);
  // Only the address the account just left is told, once, so a change nobody made is noticed.
  assert.deepEqual(f.noticed, [emails[0]]);
  const after = await f.request('/v1/me/settings', undefined, first.token);
  // The app tells people exactly this: the new address is confirmed and other devices stay signed in.
  assert.equal(before.body.identity.emailVerified, false); assert.equal(after.body.identity.emailVerified, true);
  assert.equal((await f.request('/v1/me', undefined, other)).status, 200);
  assert.equal(after.body.accountId, before.body.accountId); assert.equal(after.body.identity.email, 'new@synthetic.invalid'); assert.equal(after.body.identity.displayName, before.body.identity.displayName);
});

test('mail dispatch is bounded, synchronous failures are silent, and reauthentication has its own rate budget', async t => {
  const f = await fixture(t), first = await f.signup();
  for (let i = 0; i < 4; i++) { f.clearRate(); assert.equal((await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] })).status, 200); }
  assert.equal(f.sent.length, 3);
  const throwingMail = bindCredentialMail(f.backend.db, { status: () => 'verified', dispatch: () => { throw new Error('synthetic delivery failure'); } });
  assert.doesNotThrow(() => throwingMail.dispatch({ email: emails[0]!, otp: '12345678', type: 'forget-password' }));
  f.clearRate(); const failed = await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] }); assert.equal(failed.text, '{"success":true}');
  assert.ok(f.waits.length > 0 && f.waits.every(ms => ms > 0 && ms <= 700));
  f.clearRate();
  for (let i = 0; i < 3; i++) assert.equal((await f.request('/api/auth/email-otp/request-email-change', { newEmail: 'new@synthetic.invalid', currentPassword: 'wrong-password' }, first.token)).status, 400);
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', { newEmail: 'new@synthetic.invalid', currentPassword: password }, first.token)).status, 429);
});


test('auth route allowlist rejects inherited object names and unsupported methods', () => {
  for (const path of ['/toString', '/constructor', '/__proto__', '/hasOwnProperty', '/unknown']) {
    assert.equal(supportedAuthRoute('POST', path, []), false, path);
    assert.equal(supportedAuthRoute('GET', path, []), false, path);
  }
  for (const path of ['/phone-number/challenge', '/phone-number/resend', '/phone-number/verify'])
    assert.equal(supportedAuthRoute('POST', path, []), true, path);
  assert.equal(supportedAuthRoute('GET', '/get-session', []), true);
  assert.equal(supportedAuthRoute('GET', '/sign-in/email', []), false);
  assert.equal(supportedAuthRoute('POST', '/sign-in/social', []), false);
  assert.equal(supportedAuthRoute('POST', '/sign-in/social', ['apple']), true);
  assert.equal(supportedAuthRoute('GET', '/callback/apple', ['apple']), true);
  assert.equal(supportedAuthRoute('POST', '/callback/apple', ['apple']), true);
  assert.equal(supportedAuthRoute('GET', '/callback/google', ['apple']), false);
});

test('settings distinguish mail configuration from credential-account support', async t => {
  const f = await fixture(t, false), first = await f.signup();
  let settings = (await f.request('/v1/me/settings', undefined, first.token)).body;
  assert.deepEqual(settings.capabilities.changePassword, { supported: true, status: 'available' });
  assert.deepEqual(settings.capabilities.passwordRecovery, { supported: false, status: 'unconfigured' });
  assert.deepEqual(settings.capabilities.changeEmail, { supported: false, status: 'unconfigured' });
  for (const status of ['configured_unverified', 'verified'] as const) {
    bindCredentialMail(f.backend.db, { status: () => status, dispatch: () => {} });
    settings = (await f.request('/v1/me/settings', undefined, first.token)).body;
    assert.deepEqual(settings.capabilities.passwordRecovery, { supported: true, status });
    assert.deepEqual(settings.capabilities.changeEmail, { supported: true, status });
  }
  f.backend.db.prepare("UPDATE account SET providerId='google',password=NULL WHERE userId=?").run(first.body.user.id);
  settings = (await f.request('/v1/me/settings', undefined, first.token)).body;
  assert.deepEqual(settings.capabilities.changePassword, { supported: false, status: 'unavailable' });
  assert.deepEqual(settings.capabilities.changeEmail, { supported: false, status: 'verified' });
  assert.deepEqual(settings.capabilities.passwordRecovery, { supported: false, status: 'verified' });
});

test('credential mutation schemas reject extra fields and email change requires the current session', async t => {
  const f = await fixture(t), first = await f.signup();
  const request = { newEmail: 'new@synthetic.invalid', currentPassword: password };
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', request)).status, 401);
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', { ...request, accountId: first.body.user.id }, first.token)).status, 422);
  assert.equal((await f.request('/api/auth/email-otp/change-email', { newEmail: request.newEmail, otp: '12345678', currentPassword: password }, first.token)).status, 422);
  assert.equal((await f.request('/api/auth/change-password', { currentPassword: password, newPassword: nextPassword, userId: first.body.user.id }, first.token)).status, 422);
  assert.equal((await f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: '1234', password: nextPassword })).status, 422);
  assert.equal(f.sent.length, 0);
});

const askReset = '/api/auth/email-otp/request-password-reset', useReset = '/api/auth/email-otp/reset-password';
const askChange = '/api/auth/email-otp/request-email-change', useChange = '/api/auth/email-otp/change-email';
type Fixture = Awaited<ReturnType<typeof fixture>>;
const codes = (f: Fixture) => f.backend.db.prepare("SELECT * FROM verification WHERE identifier LIKE '%-otp-%' ORDER BY identifier").all() as { identifier: string; value: string }[];
const wrongFor = (code: string) => code === '00000000' ? '11111111' : '00000000';

test('replacing unreadable codes gives no extra attempts and never resets the request limits', async t => {
  const f = await fixture(t); await f.signup(); f.clearRate();
  const spoil = () => f.backend.db.prepare("UPDATE verification SET value='unreadable:' || substr(value,-1)").run();
  const ask = () => f.request(askReset, { email: emails[0] });
  const attempt = (otp: string) => f.request(useReset, { email: emails[0], otp, password: nextPassword });
  await ask(); await attempt(wrongFor(f.sent[0]!.otp)); spoil(); await ask();
  const code = f.sent[1]!.otp; assert.notEqual(code, f.sent[0]!.otp);
  assert.equal((await attempt(f.sent[0]!.otp)).status, 400, 'the replaced code is gone, and trying it is counted');
  for (let i = 0; i < 2; i++) assert.equal((await attempt(wrongFor(code))).status, 400);
  assert.equal((await attempt(code)).status, 400, 'a replacement allows three attempts in total');

  // Keep spoiling, asking and guessing from one address: 3 requests and 10 checks per 15 minutes, including those above.
  let asked = 2, checked = 5, issued = 0;
  for (let i = 0; i < 12; i++) {
    spoil(); const before = codes(f)[0]?.value;
    if ((await ask()).status === 200) asked++;
    if (codes(f)[0] && codes(f)[0]!.value !== before) issued++;
    if ((await attempt('00000000')).status !== 429) checked++;
  }
  assert.deepEqual({ asked, checked, issued }, { asked: 3, checked: 10, issued: 1 });
});

test('a reset request touches only that person’s reset code', async t => {
  const f = await fixture(t), first = await f.signup(); await f.signup(emails[1]); f.clearRate();
  const newEmail = 'new@synthetic.invalid';
  await f.request(askReset, { email: emails[0] });
  await f.request(askChange, { newEmail, currentPassword: password }, first.token);
  await f.request(askReset, { email: emails[1] });
  const other = (mine: string) => codes(f).filter(row => row.identifier !== `forget-password-otp-${mine}`);
  for (const email of [emails[0]!, emails[1]!, 'unknown@synthetic.invalid', newEmail]) for (const state of ['live', 'unreadable', 'exhausted']) {
    if (state !== 'live') f.backend.db.prepare('UPDATE verification SET value=? WHERE identifier=?').run(state === 'unreadable' ? 'unreadable:0' : 'unreadable:3', `forget-password-otp-${email}`);
    const before = other(email); f.clearRate();
    assert.equal((await f.request(askReset, { email })).status, 200);
    assert.deepEqual(other(email), before, `${email} ${state}`);
  }
  assert.equal(codes(f).length, 3);
  const changed = await f.request(useChange, { newEmail, otp: f.sent.find(mail => mail.type === 'change-email')!.otp }, first.token);
  assert.equal(changed.status, 200, changed.text);
});

test('two people whose email changes would spell the same stored key cannot share a code', async t => {
  const pair = ['a@x.invalid', 'a@x.invalid-m.invalid'], alone = 'c@mail.my-company.invalid', f = await fixture(t, true, { emails: [...pair, alone] });
  const one = await f.signup(pair[0]), two = await f.signup(pair[1]);
  for (const [token, newEmail] of [[one.token, 'm.invalid-b@y.invalid'], [two.token, 'b@y.invalid']] as const) {
    f.clearRate();
    assert.equal((await f.request(askChange, { newEmail, currentPassword: password }, token)).status, 422);
    assert.equal((await f.request(useChange, { newEmail, otp: '12345678' }, token)).status, 422);
  }
  assert.equal(f.sent.length, 0); assert.equal(codes(f).length, 0);
  f.clearRate(); const { token } = await f.signup(alone);
  assert.equal((await f.request(askChange, { newEmail: 'ordinary-name@some-host.invalid', currentPassword: password }, token)).status, 200, 'hyphens alone are fine');
  assert.equal(f.sent.length, 1);
});

/** Calls the proxy directly so a test can hold Better Auth's handler and record the order of work. */
function direct(f: Fixture) {
  const events: string[] = [], holds: Promise<void>[] = [];
  const auth = { ...f.auth, handler: async (request: Request) => {
    events.push('handler'); await holds.shift(); const response = await f.auth.handler(request); events.push('handled'); return response;
  } } as unknown as typeof f.auth;
  const send = async (path: string, body: unknown, turnWaitMs = 5000) => {
    try {
      const response = await credentialAuthProxy(new Request(f.base + path, { method: 'POST', body: JSON.stringify(body),
        headers: { origin: f.base, 'content-type': 'application/json', 'x-form-peer-ip': '192.0.2.1' } }),
      { db: f.backend.db, auth, registration: f.registration, providers: [], turnWaitMs, wait: async () => { events.push('wait'); } });
      events.push('reply'); return { status: response.status, text: await response.text(), headers: [...response.headers.keys()].sort() };
    } catch (error) { events.push('reply'); return { status: (error as { status: number }).status, text: (error as { code: string }).code, headers: [] }; }
  };
  const hold = () => { let release = () => {}; holds.push(new Promise<void>(done => { release = done; })); return () => release(); };
  /** Resolves once the given number of requests have reached the handler and any others have had time to queue. */
  const reached = async (count: number) => {
    while (events.filter(event => event === 'handler').length < count) await new Promise<void>(done => setImmediate(done));
    for (let i = 0; i < 20; i++) await new Promise<void>(done => setImmediate(done));
  };
  return { events, send, hold, reached };
}

test('addresses with and without an account get the same reply after the same work, and mail is never waited for', async t => {
  const f = await fixture(t); await f.signup();
  const seen = [];
  for (const email of [emails[0]!, 'unknown@synthetic.invalid']) {
    const { events, send, hold, reached } = direct(f); f.clearRate();
    // This delivery never finishes, so any reply that waited for it would hang.
    bindCredentialMail(f.backend.db, { status: () => 'verified', dispatch: () => new Promise<void>(() => {}) as unknown as void });
    const replies = [await send(askReset, { email }), await send(useReset, { email, otp: '00000000', password: nextPassword })];
    // A second request for the same address waits its turn, whether or not the account exists.
    const release = hold(), first = send(askReset, { email }), second = send(useReset, { email, otp: '00000000', password: nextPassword });
    await reached(3); events.push('released'); release(); replies.push(await first, await second);
    const stuck = hold(), held = send(askReset, { email }); await reached(5);
    const busy = await send(useReset, { email, otp: '00000000', password: nextPassword }, 50); stuck(); replies.push(busy, await held);
    seen.push({ events, replies });
  }
  assert.deepEqual(seen[0], seen[1]);
  assert.deepEqual(seen[0]!.events.slice(0, 8), ['handler', 'handled', 'wait', 'reply', 'handler', 'handled', 'wait', 'reply']);
  assert.deepEqual(seen[0]!.events.slice(8, 12), ['handler', 'released', 'handled', 'handler'], 'the second waits for the first');
  assert.deepEqual(seen[0]!.replies.map(reply => reply.status), [200, 400, 200, 400, 503, 200]);
});

test('a request that never settles keeps its turn; later ones are refused in time and never run', async t => {
  const f = await fixture(t); await f.signup(); await f.signup(emails[1]); f.clearRate();
  const { events, send, hold, reached } = direct(f), release = hold();
  const stuck = send(askReset, { email: emails[0] }); await reached(1);
  for (let i = 0; i < 2; i++) assert.deepEqual(await send(askReset, { email: emails[0]!.toUpperCase() }, 50), { status: 503, text: 'credential_request_busy', headers: [] });
  assert.equal(events.filter(event => event === 'handler').length, 1, 'the refused requests never reached Better Auth');
  assert.equal((await send(askReset, { email: emails[1] })).status, 200, 'another person is not held up');
  release(); assert.equal((await stuck).status, 200);
  assert.equal((await send(askReset, { email: emails[0] })).status, 200);
  assert.equal(events.filter(event => event === 'handler').length, 3);
  assert.equal(codes(f).filter(row => row.identifier.endsWith(emails[0]!)).length, 1);
  assert.equal(new Set(f.sent.filter(mail => mail.email === emails[0]).map(mail => mail.otp)).size, 1);

  // An expired request leaves the queue without disturbing those still waiting behind it.
  const ran: string[] = []; let finish = () => {};
  const running = inTurn(f.backend.db, 'queue', () => new Promise<void>(done => { finish = done; }));
  const expired = assert.rejects(inTurn(f.backend.db, 'queue', async () => { ran.push('expired'); }, 5), { status: 503 });
  const waiting = inTurn(f.backend.db, 'queue', async () => { ran.push('waiting'); }, 5000);
  await expired; finish(); await running; await waiting;
  assert.deepEqual(ran, ['waiting']);
});

test('a sign-in checked against the old password cannot outlive a password reset or change', async t => {
  const f = await fixture(t), first = await f.signup();
  const context = await f.auth.$context, verify = context.password.verify;
  // Holds one sign-in after its password was found correct, while the account's password is replaced.
  const overtaken = async (replace: () => Promise<void>, secret: string) => {
    let checked = () => {}, resume = () => {};
    const reached = new Promise<void>(done => { checked = done; }), held = new Promise<void>(done => { resume = done; });
    context.password.verify = async input => { context.password.verify = verify; const valid = await verify(input); checked(); await held; return valid; };
    const late = f.request('/api/auth/sign-in/email', { email: emails[0], password: secret });
    await reached; await replace(); resume();
    return late;
  };
  const reset = await overtaken(async () => {
    await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
    assert.equal((await f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: f.sent[0]!.otp, password: nextPassword })).status, 200);
  }, password);
  assert.equal((await f.request('/v1/me', undefined, first.token)).status, 401);
  const count = () => (f.backend.db.prepare('SELECT count(*) n FROM session').get() as { n: number }).n;
  assert.deepEqual({ status: reset.status, code: reset.body.code, token: reset.headers.get('set-auth-token'), sessions: count() },
    { status: 401, code: 'INVALID_EMAIL_OR_PASSWORD', token: null, sessions: 0 });

  const current = await f.signin(emails[0], nextPassword); let replacement = '';
  const changed = await overtaken(async () => {
    const result = await f.request('/api/auth/change-password', { currentPassword: nextPassword, newPassword: password }, current);
    assert.equal(result.status, 200, result.text); replacement = result.headers.get('set-auth-token')!;
  }, nextPassword);
  assert.equal(changed.status, 401, changed.text); assert.equal(count(), 1);
  assert.equal((await f.request('/v1/me', undefined, replacement)).status, 200);
  assert.ok(await f.signin(emails[0], password));
});

test('a password change already being checked cannot replace the password set by a later reset', async t => {
  const f = await fixture(t), first = await f.signup(), chosen = 'Password-chosen-by-reset-1234';
  await f.request('/api/auth/email-otp/request-password-reset', { email: emails[0] });
  const context = await f.auth.$context, verify = context.password.verify;
  let checked = () => {}, resume = () => {};
  const reached = new Promise<void>(done => { checked = done; }), held = new Promise<void>(done => { resume = done; });
  context.password.verify = async input => { context.password.verify = verify; const valid = await verify(input); checked(); await held; return valid; };
  const change = f.request('/api/auth/change-password', { currentPassword: password, newPassword: nextPassword }, first.token);
  await reached;
  const reset = f.request('/api/auth/email-otp/reset-password', { email: emails[0], otp: f.sent[0]!.otp, password: chosen });
  // Without the fix the reset finishes here; with it, the reset waits for the change.
  await Promise.race([reset, new Promise(done => setTimeout(done, 1000))]); resume();
  await change; assert.equal((await reset).status, 200);
  assert.equal((await f.request('/api/auth/sign-in/email', { email: emails[0], password: chosen })).status, 200);
  assert.equal((await f.request('/api/auth/sign-in/email', { email: emails[0], password: nextPassword })).status, 401);
});
