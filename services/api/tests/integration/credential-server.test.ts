import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type FormServer, type ServerConfig } from '../../src/server.js';
import type { SocialProviders } from '../../src/auth.js';
import type { CredentialMailInput, CredentialMailStatus } from '../../src/credentials/mail.js';
import Database from 'better-sqlite3';
import { copySeededStorageTemplate, copySeededStorageTemplateWithState } from '../template-db.js';

const baseURL = 'http://127.0.0.1:47832';
const secret = 'synthetic-credential-server-secret-over-32-characters';
const email = 'member@synthetic.invalid';
const password = 'Synthetic-credential-server-password-1234';
const nextPassword = 'Replacement-credential-server-password-5678';
const peerAddress = '192.0.2.10';
type SeededSignup = { token: string; userId: string };
type Fixture = ReturnType<typeof client>;
function client(backend: FormServer, seeded?: SeededSignup) {
  const request = async (path: string, input?: unknown, token?: string, extra: Record<string, string> = {}, signal?: AbortSignal, peer = peerAddress) => {
    const headers = { origin: baseURL, 'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra };
    const response = await backend.handleRequest(new Request(baseURL + path, {
      method: input === undefined ? 'GET' : 'POST', headers,
      ...(signal ? { signal } : {}),
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    }), peer);
    const text = await response.text();
    return { status: response.status, headers: response.headers, text, body: text ? JSON.parse(text) : null };
  };
  const signup = async () => {
    const response = await request('/api/auth/sign-up/email', { name: 'Synthetic member', email, password }, undefined,
      { 'x-form-peer-ip': '198.51.100.20', 'x-forwarded-for': '198.51.100.21', 'x-real-ip': '198.51.100.22' });
    assert.equal(response.status, 200, response.text);
    const token = response.headers.get('set-auth-token'); assert.ok(token);
    return { ...response, token };
  };
  return { backend, request, signup, seeded };
}
async function fixture(run: (f: Fixture) => Promise<void>, config: Partial<ServerConfig> = {}, options: { seeded?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'credential-server-'));
  chmodSync(root, 0o700);
  const dbPath = join(root, 'synthetic.sqlite');
  let backend: FormServer | undefined;
  const cleanup = () => { try { if (backend?.db.open) backend.close(); } finally { rmSync(root, { recursive: true, force: true }); } };
  const interrupted = () => { cleanup(); process.exit(130); };
  const terminated = () => { cleanup(); process.exit(143); };
  process.once('SIGINT', interrupted); process.once('SIGTERM', terminated);
  try {
    let seeded: SeededSignup | undefined;
    if (options.seeded) {
      seeded = await copySeededStorageTemplateWithState<SeededSignup>(dbPath, 'credential-server-seeded-v1', async templatePath => {
        const seed = await createServer({ dbPath: templatePath, baseURL, secret, registration: { mode: 'allowlist', emails: [email] } });
        try {
          const result = await client(seed).signup();
          return { token: result.token, userId: result.body.user.id as string };
        } finally { await seed.close(); }
      });
    } else {
      await copySeededStorageTemplate(dbPath, 'credential-server-empty-v1', async templatePath => {
        const seed = await createServer({ dbPath: templatePath, baseURL, secret, registration: { mode: 'allowlist', emails: [email] } });
        await seed.close();
      });
    }
    backend = await createServer({ dbPath, baseURL, secret,
      registration: { mode: 'allowlist', emails: [email] }, ...config });
    await run(client(backend, seeded));
  } finally {
    process.off('SIGINT', interrupted); process.off('SIGTERM', terminated); cleanup();
  }
}

test('server denies unregistered auth routes and undefined social providers', () => fixture(async f => {
  const first = f.seeded!;
  for (const path of ['/update-user', '/delete-user', '/list-sessions', '/email-otp/send-verification-otp', '/phone-number/send-otp']) {
    const response = await f.request('/api/auth' + path, { name: 'Unregistered update' }, first.token);
    assert.equal(response.status, 404, path); assert.equal(response.body.error.code, 'not_found');
  }
  for (const path of ['/callback/apple', '/callback/google'])
    assert.equal((await f.request('/api/auth' + path)).status, 404, path);
  assert.equal((await f.request('/api/auth/sign-in/social', { provider: 'apple' })).status, 404);
  assert.equal((await f.request('/api/auth/google/challenge', {})).status, 404);
  const user = f.backend.db.prepare('SELECT name FROM "user" WHERE email=?').get(email) as { name: string };
  assert.equal(user.name, 'Synthetic member');
}, { socialProviders: { apple: undefined } as unknown as SocialProviders }, { seeded: true }));

const googleConfig = { socialProviders: { google: { clientId: 'synthetic-web', clientSecret: 'synthetic-only' } } };
const challengePath = '/api/auth/google/challenge', socialPath = '/api/auth/sign-in/social';
const callbackPath = '/api/auth/callback/google';
const browserSuccess = baseURL + '/signed-in', browserError = baseURL + '/sign-in-error';
const cookieHeader = (headers: Headers) => headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
async function challenge(f: Fixture): Promise<string> {
  const response = await f.request(challengePath, {});
  assert.equal(response.status, 200, response.text);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.has('set-auth-token'), false);
  assert.deepEqual(Object.keys(response.body), ['nonce']);
  const bytes = Buffer.from(response.body.nonce, 'base64url');
  assert.equal(bytes.length, 32); assert.equal(bytes.toString('base64url'), response.body.nonce);
  return response.body.nonce;
}

const syntheticRsaKeyPair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const syntheticRsaHeader = { alg: 'RS256', kid: 'synthetic-key', typ: 'JWT' } as const;
const syntheticRsaJwk = Object.freeze({ ...syntheticRsaKeyPair.publicKey.export({ format: 'jwk' }), kid: syntheticRsaHeader.kid, alg: syntheticRsaHeader.alg, use: 'sig' });

function syntheticGoogle(t: TestContext, onKeys?: () => void) {
  const { privateKey } = syntheticRsaKeyPair;
  const header = syntheticRsaHeader;
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  let exchangeToken: string | undefined;
  const keys = t.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (String(url) === 'https://oauth2.googleapis.com/token') {
      const form = new URLSearchParams(String(init?.body));
      assert.equal(form.get('code'), 'synthetic-code');
      assert.equal(form.get('redirect_uri'), baseURL + callbackPath);
      assert.ok(form.get('code_verifier'));
      assert.ok(exchangeToken);
      return Response.json({ id_token: exchangeToken, access_token: 'synthetic-access', token_type: 'Bearer', expires_in: 3600 });
    }
    assert.equal(String(url), 'https://www.googleapis.com/oauth2/v3/certs');
    onKeys?.();
    return Response.json({ keys: [syntheticRsaJwk] });
  });
  function signToken(overrides: Record<string, unknown>) {
    const iat = Math.floor(Date.now() / 1000);
    const payload = { iss: 'https://accounts.google.com', aud: googleConfig.socialProviders.google.clientId,
      azp: 'synthetic-ios', sub: 'synthetic-subject', name: 'Synthetic member', email, email_verified: true,
      iat, exp: iat + 3600, ...overrides };
    const input = encode(header) + '.' + encode(payload);
    return input + '.' + sign('sha256', Buffer.from(input), privateKey).toString('base64url');
  }
  function proof(nonce: string, overrides: Record<string, unknown> = {}) {
    return { provider: 'google', idToken: { token: signToken({ nonce, ...overrides }), nonce } };
  }
  async function callback(f: Fixture, overrides: Record<string, unknown> = {}, signal?: AbortSignal) {
    const start = await f.request(socialPath, { provider: 'google', callbackURL: browserSuccess,
      errorCallbackURL: browserError, disableRedirect: true });
    assert.equal(start.status, 200, start.text);
    const target = new URL(start.body.url);
    assert.equal(target.origin, 'https://accounts.google.com');
    const state = target.searchParams.get('state'); assert.ok(state);
    const cookie = cookieHeader(start.headers);
    assert.ok(cookie);
    exchangeToken = signToken({ azp: googleConfig.socialProviders.google.clientId, ...overrides });
    try {
      const query = new URLSearchParams({ state, code: 'synthetic-code' });
      return await f.request(callbackPath + '?' + query, undefined, undefined, { cookie }, signal);
    } finally { exchangeToken = undefined; }
  }
  return { proof, keys, callback };
}

function expectBrowserError(response: Awaited<ReturnType<Fixture['request']>>, code: string) {
  assert.equal(response.status, 302, response.text);
  const location = new URL(response.headers.get('location')!);
  assert.equal(location.origin + location.pathname, browserError);
  assert.equal(location.searchParams.get('error'), code);
  assert.equal(response.headers.has('set-auth-token'), false);
}

test('Google browser callbacks verify the exchanged identity and registration before provisioning', t => fixture(async f => {
  const { callback } = syntheticGoogle(t);
  expectBrowserError(await callback(f, { aud: 'wrong-client' }), 'invalid_code');
  expectBrowserError(await callback(f, { email_verified: 'true' }), 'invalid_google_proof');
  expectBrowserError(await callback(f, { email: 'unlisted@synthetic.invalid' }), 'registration_unavailable');
  for (const table of ['user', 'account', 'session']) assert.equal(f.backend.db.prepare('SELECT 1 FROM "' + table + '"').get(), undefined);
}, googleConfig));

test('Google redirects accept verified profiles without a native nonce and recheck returning subjects', t => fixture(async f => {
  const { callback } = syntheticGoogle(t);
  const first = await callback(f);
  assert.equal(first.status, 302); assert.equal(first.headers.get('location'), browserSuccess);
  const token = first.headers.get('set-auth-token'); assert.ok(token);
  const me = await f.request('/v1/me', undefined, undefined, { cookie: cookieHeader(first.headers) });
  assert.equal(me.status, 200); assert.ok(me.body.accountId);
  expectBrowserError(await callback(f, { email_verified: false }), 'invalid_google_proof');
  assert.equal(f.backend.db.prepare('SELECT id FROM session').all().length, 1);
  const returning = await callback(f, { email: 'changed@synthetic.invalid' });
  assert.equal(returning.headers.get('location'), browserSuccess);
  const next = returning.headers.get('set-auth-token'); assert.ok(next); assert.notEqual(next, token);
  assert.equal((await f.request('/v1/me', undefined, next)).body.accountId, me.body.accountId);
  assert.deepEqual(f.backend.db.prepare('SELECT providerId, accountId, idToken FROM account').all(),
    [{ providerId: 'google', accountId: 'synthetic-subject', idToken: null }]);
}, googleConfig));

test('Google proof creates one signed session across concurrent submissions and returns by subject', t => fixture(async f => {
  const { proof, keys } = syntheticGoogle(t);
  assert.deepEqual((await f.request('/v1/capabilities')).body.authentication.google,
    { status: 'configured_unverified', nativeChallenge: 'nonce-v1' });
  const input = proof(await challenge(f));
  const results = await Promise.all([f.request(socialPath, input), f.request(socialPath, input)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 401]);
  assert.equal(keys.mock.callCount(), 1);
  const first = results.find(r => r.status === 200)!;
  assert.equal(results.find(r => r.status === 401)!.headers.has('set-auth-token'), false);
  const signed = first.headers.get('set-auth-token'); assert.ok(signed);
  assert.equal((await f.request('/v1/me', undefined, first.body.token)).status, 401);
  const me = await f.request('/v1/me', undefined, signed);
  assert.equal(me.status, 200); assert.ok(me.body.accountId);
  assert.deepEqual(f.backend.db.prepare('SELECT userId FROM session').all(), [{ userId: first.body.user.id }]);
  assert.deepEqual(f.backend.db.prepare('SELECT idToken FROM account').get(), { idToken: null });
  const fresh = await challenge(f);
  assert.notEqual(fresh, input.idToken.nonce);
  const returning = await f.request(socialPath, proof(fresh, { email: 'changed@synthetic.invalid' }));
  assert.equal(returning.status, 200, returning.text);
  const next = returning.headers.get('set-auth-token'); assert.ok(next);
  assert.equal((await f.request('/v1/me', undefined, next)).body.accountId, me.body.accountId);
  assert.deepEqual(f.backend.db.prepare('SELECT providerId, accountId, idToken FROM account').all(),
    [{ providerId: 'google', accountId: 'synthetic-subject', idToken: null }]);
}, googleConfig));

test('Google challenge requires trusted input, expires at five minutes and limits issuance by peer', t => fixture(async f => {
  const { proof, keys } = syntheticGoogle(t);
  assert.equal((await f.request(challengePath)).status, 404);
  assert.equal((await f.request(challengePath, { nonce: 'caller-choice' })).status, 422);
  assert.equal((await f.request(challengePath, {}, undefined, { origin: 'https://untrusted.invalid' })).status, 403);
  const redirect = await f.request(socialPath, { provider: 'google', callbackURL: baseURL, disableRedirect: true });
  assert.equal(redirect.status, 200);
  assert.equal(new URL(redirect.body.url).origin, 'https://accounts.google.com');
  assert.equal(redirect.headers.has('set-auth-token'), false);
  const input = proof(await challenge(f));
  for (const body of [
    { provider: 'google' }, { provider: 'google', idToken: { token: input.idToken.token } },
    { ...input, idToken: { ...input.idToken, nonce: 'B'.repeat(43) } },
    { ...input, idToken: { ...input.idToken, user: { email } } }, { ...input, requestSignUp: true },
    { ...input, callbackURL: baseURL },
  ]) assert.equal((await f.request(socialPath, body)).status, 422);
  assert.equal((await f.request(socialPath, proof('A'.repeat(43)))).status, 401);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 300_000 });
  assert.equal((await f.request(socialPath, input)).status, 401);
  assert.equal(keys.mock.callCount(), 0);
  for (let i = 0; i < 10; i++) await challenge(f);
  assert.equal((await f.request(challengePath, {}, undefined, { 'x-form-peer-ip': '192.0.2.55' })).status, 429);
}, googleConfig));

test('Google hides the native protocol when ID token sign-in is disabled', () => fixture(async f => {
  assert.deepEqual((await f.request('/v1/capabilities')).body.authentication.google, { status: 'configured_unverified' });
  assert.equal((await f.request(challengePath, {})).status, 404);
}, { socialProviders: { google: { ...googleConfig.socialProviders.google, disableIdTokenSignIn: true } } }));

test('Google proof refuses provider overrides that replace Better Auth verification', () => fixture(async f => {
  assert.deepEqual((await f.request('/v1/capabilities')).body.authentication.google, { status: 'configured_unverified' });
  assert.equal((await f.request(challengePath, {})).status, 404);
  const response = await f.request(socialPath, { provider: 'google', idToken: { token: 'unverified', nonce: 'A'.repeat(43) } });
  assert.equal(response.status, 404);
  assert.equal(response.headers.has('set-auth-token'), false);
}, { socialProviders: { google: { ...googleConfig.socialProviders.google, verifyIdToken: async () => true } } }));

test('Google rejects invalid signatures and claims before provisioning and spends failed challenges', t => fixture(async f => {
  const { proof } = syntheticGoogle(t);
  const input = proof(await challenge(f));
  const [header, payload] = input.idToken.token.split('.');
  const forged = { ...input, idToken: { ...input.idToken, token: [header, payload, 'AAAA'].join('.') } };
  assert.equal((await f.request(socialPath, forged)).status, 401);
  assert.equal((await f.request(socialPath, input)).status, 401);
  for (const overrides of [
    { iss: 'https://untrusted.invalid' }, { aud: 'another-client' }, { exp: 1 }, { exp: undefined },
    { nonce: 'different' }, { sub: '' }, { email_verified: false }, { email_verified: 'false' },
    { email: 'unlisted@synthetic.invalid' },
  ]) {
    f.backend.db.prepare('DELETE FROM rateLimit').run();
    const response = await f.request(socialPath, proof(await challenge(f), overrides));
    assert.ok([401, 403].includes(response.status), JSON.stringify(overrides));
    assert.equal(response.headers.has('set-auth-token'), false);
  }
  for (const table of ['user', 'account', 'session']) assert.equal(f.backend.db.prepare('SELECT 1 FROM "' + table + '"').get(), undefined);
}, googleConfig));

test('Google cancellation during key retrieval does not provision a user or leave a replayable proof', t => fixture(async f => {
  const controller = new AbortController();
  const { proof, keys } = syntheticGoogle(t, () => controller.abort());
  const input = proof(await challenge(f));
  const cancelled = await f.request(socialPath, input, undefined, {}, controller.signal);
  assert.equal(cancelled.status, 403);
  assert.equal(cancelled.headers.has('set-auth-token'), false);
  assert.equal((await f.request(socialPath, input)).status, 401);
  assert.equal(keys.mock.callCount(), 1);
  assert.equal(f.backend.db.prepare('SELECT 1 FROM "user"').get(), undefined);
  assert.equal(f.backend.db.prepare('SELECT 1 FROM session').get(), undefined);
}, googleConfig));

test('late Google cancellation revokes only the just-issued session, including on browser callbacks', t => fixture(async f => {
  const { proof, callback } = syntheticGoogle(t);
  const other = f.seeded!;
  const profile = { email: 'second@synthetic.invalid' };
  const first = await f.request(socialPath, proof(await challenge(f), profile));
  const firstToken = first.headers.get('set-auth-token'); assert.ok(firstToken);
  const me = await f.request('/v1/me', undefined, firstToken);
  assert.equal(me.status, 200); assert.ok(me.body.accountId);
  const original = f.backend.db.prepare('SELECT id FROM session ORDER BY id').all();
  assert.equal(original.length, 2);

  // Abort after real cookie signing, once the new bearer has worked against the server.
  const context = await f.backend.auth.$context;
  let controller: AbortController;
  const issued: string[] = [];
  context.options.plugins = [...(context.options.plugins ?? []), {
    id: 'synthetic-late-cancellation',
    async onResponse(response: Response) {
      const token = response.headers.get('set-auth-token');
      if (!token) return;
      const current = await f.request('/v1/me', undefined, token);
      assert.equal(current.status, 200);
      assert.equal(current.body.accountId, me.body.accountId);
      issued.push(token);
      controller.abort();
    },
  }];
  for (const flow of ['native', 'browser']) {
    controller = new AbortController();
    const cancelled: { status: number; headers: Headers } = flow === 'native'
      ? await f.request(socialPath, proof(await challenge(f), profile), firstToken, {}, controller.signal)
      : await callback(f, profile, controller.signal);
    assert.equal(controller.signal.aborted, true);
    assert.equal(cancelled.status, 401);
    assert.equal(cancelled.headers.has('set-auth-token'), false);
    assert.equal(cancelled.headers.has('set-cookie'), false);
    assert.equal(cancelled.headers.has('location'), false);
    const revoked = issued.pop(); assert.ok(revoked); assert.notEqual(revoked, firstToken);
    assert.equal((await f.request('/v1/me', undefined, revoked)).status, 401);
    assert.equal((await f.request('/v1/me', undefined, firstToken)).status, 200);
    assert.equal((await f.request('/v1/me', undefined, other.token)).status, 200);
    assert.deepEqual(f.backend.db.prepare('SELECT id FROM session ORDER BY id').all(), original);
  }
}, { ...googleConfig, registration: { mode: 'allowlist', emails: [email, 'second@synthetic.invalid'] } }, { seeded: true }));

test('Google cannot create a closed registration or link to a verified password account by email', async t => {
  const { proof, callback } = syntheticGoogle(t);
  await fixture(async f => {
    assert.equal((await f.request(socialPath, proof(await challenge(f)))).status, 403);
    expectBrowserError(await callback(f), 'registration_unavailable');
    assert.equal(f.backend.db.prepare('SELECT 1 FROM "user"').get(), undefined);
  }, { ...googleConfig, registration: { mode: 'closed' } });
  await fixture(async f => {
    const existing = f.seeded!;
    f.backend.db.prepare('UPDATE "user" SET emailVerified=1 WHERE id=?').run(existing.userId);
    const response = await f.request(socialPath, proof(await challenge(f)), existing.token);
    assert.equal(response.status, 401);
    assert.equal(response.headers.has('set-auth-token'), false);
    expectBrowserError(await callback(f), 'account_not_linked');
    assert.equal(f.backend.db.prepare('SELECT id FROM session').all().length, 1);
    assert.deepEqual(f.backend.db.prepare('SELECT providerId FROM account').all(), [{ providerId: 'credential' }]);
    assert.equal((await f.request('/v1/me', undefined, existing.token)).status, 200);
  }, googleConfig, { seeded: true });
});

test('server auth composition preserves bounds, peer IP, unavailable default mail, and forced session replacement on password change', () => fixture(async f => {
  const capabilities = await f.request('/v1/capabilities');
  assert.equal(capabilities.status, 200);
  assert.equal(capabilities.body.authentication.emailPassword.passwordRecovery, 'unconfigured');
  assert.equal(capabilities.body.authentication.emailPassword.emailChange, 'unconfigured');
  const recoveryPromise = f.request('/api/auth/email-otp/request-password-reset', { email });
  const denied = await f.request('/api/auth/sign-up/email', { name: 'Denied', email: 'denied@synthetic.invalid', password });
  assert.equal(denied.status, 403); assert.equal(denied.body.error.code, 'registration_unavailable');
  const extra = await f.request('/api/auth/sign-up/email', { name: 'Extra', email, password, role: 'admin' });
  assert.equal(extra.status, 422);
  const origin = await f.request('/api/auth/sign-up/email', { name: 'Origin', email, password }, undefined, { origin: 'https://untrusted.invalid' });
  assert.equal(origin.status, 403);
  const oversized = await f.request('/api/auth/sign-up/email', { name: 'a'.repeat(65 * 1024), email, password });
  assert.equal(oversized.status, 413); assert.equal(oversized.body.error.code, 'body_too_large');
  const first = await f.signup();
  assert.equal(first.headers.get('cache-control'), 'no-store');
  assert.equal(first.headers.get('x-content-type-options'), 'nosniff');
  const session = f.backend.db.prepare('SELECT ipAddress FROM session WHERE userId=?').get(first.body.user.id) as { ipAddress: string };
  assert.equal(session.ipAddress, peerAddress);
  assert.equal((await f.request('/api/auth/email-otp/request-email-change', { newEmail: 'new@synthetic.invalid', currentPassword: password }, first.token)).status, 501);
  const second = await f.request('/api/auth/sign-in/email', { email, password });
  assert.equal(second.status, 200, second.text);
  const other = second.headers.get('set-auth-token'); assert.ok(other);
  const me = await f.request('/v1/me', undefined, first.token); assert.equal(me.status, 200);
  const changed = await f.request('/api/auth/change-password', {
    currentPassword: password, newPassword: nextPassword, revokeOtherSessions: false,
  }, first.token);
  assert.equal(changed.status, 200, changed.text);
  const replacement = changed.headers.get('set-auth-token'); assert.ok(replacement);
  assert.notEqual(replacement, first.token); assert.notEqual(replacement, other);
  assert.equal((await f.request('/v1/me', undefined, first.token)).status, 401);
  assert.equal((await f.request('/v1/me', undefined, other)).status, 401);
  const current = await f.request('/v1/me', undefined, replacement);
  assert.equal(current.status, 200); assert.equal(current.body.accountId, me.body.accountId);
  const recovery = await recoveryPromise;
  assert.equal(recovery.status, 501); assert.equal(recovery.body.error.code, 'password_recovery_unavailable');
}));

test('server forwards the injected mail port and reports its current status', async () => {
  const sent: CredentialMailInput[] = [];
  let status: CredentialMailStatus = 'configured_unverified';
  let notifyFirst!: () => void;
  const firstSent = new Promise<void>(resolve => { notifyFirst = resolve; });
  await fixture(async f => {
    const first = f.seeded!;
    for (const next of ['configured_unverified', 'verified'] as const) {
      status = next;
      const capabilities = await f.request('/v1/capabilities');
      assert.equal(capabilities.body.authentication.emailPassword.passwordRecovery, next);
      assert.equal(capabilities.body.authentication.emailPassword.emailChange, next);
    }
    const recoveryPromise = f.request('/api/auth/email-otp/request-password-reset', { email });
    await firstSent;
    const changePromise = f.request('/api/auth/email-otp/request-email-change', {
      newEmail: 'new@synthetic.invalid', currentPassword: password,
    }, first.token);
    const [recovery, change] = await Promise.all([recoveryPromise, changePromise]);
    assert.equal(recovery.status, 200, recovery.text); assert.deepEqual(recovery.body, { success: true });
    assert.equal(sent.length, 2); assert.equal(sent[0]!.email, email); assert.equal(sent[0]!.type, 'forget-password');
    assert.match(sent[0]!.otp, /^[0-9]{8}$/); assert.ok(!recovery.text.includes(sent[0]!.otp));
    assert.equal(change.status, 200, change.text);
    assert.equal(sent[1]!.email, 'new@synthetic.invalid'); assert.equal(sent[1]!.type, 'change-email');
  }, { credentialMail: { status: () => status, dispatch: input => { sent.push(input); if (sent.length === 1) notifyFirst(); } } }, { seeded: true });
});

const proxyAddress = '127.0.0.1';
const resetMail = { status: () => 'configured_unverified' as const, dispatch: () => {} };
const askForReset = async (f: Fixture, peer: string, headers: Record<string, string> = {}) =>
  (await f.request('/api/auth/email-otp/request-password-reset', { email }, undefined, headers, undefined, peer)).status;

test('visitors behind the configured proxy get separate limits, and only the proxy can name a visitor', () => fixture(async f => {
  const via = (forwarded: string) => askForReset(f, proxyAddress, { 'x-forwarded-for': forwarded });
  for (let i = 0; i < 3; i++) assert.equal(await via('198.51.100.1'), 200);
  assert.equal(await via('198.51.100.1'), 429);
  assert.equal(await via('198.51.100.2'), 200, 'another visitor keeps their own limit');
  assert.equal(await askForReset(f, `::ffff:${proxyAddress}`, { 'x-forwarded-for': '2001:db8:1::1' }), 200, 'IPv4 proxy on a dual-stack listener');
  assert.equal(await via('203.0.113.9, 198.51.100.1'), 429, 'an invented earlier entry changes nothing');
  assert.equal(await askForReset(f, proxyAddress, { 'x-forwarded-for': '198.51.100.1', 'x-real-ip': '203.0.113.9', 'x-form-peer-ip': '203.0.113.9' }), 429);

  for (let i = 0; i < 3; i++) assert.equal(await askForReset(f, '192.0.2.77', { 'x-forwarded-for': `203.0.113.${i + 20}` }), 200);
  assert.equal(await askForReset(f, '192.0.2.77', { 'x-forwarded-for': '203.0.113.30' }), 429, 'a direct visitor cannot name an address');
  assert.equal(await via('203.0.113.20'), 200, 'and cannot use up another visitor’s limit');

  const signin = await f.request('/api/auth/sign-in/email', { email, password }, undefined, { 'x-forwarded-for': '203.0.113.9, 198.51.100.7' }, undefined, proxyAddress);
  assert.equal(signin.status, 200, signin.text);
  assert.equal((f.backend.db.prepare('SELECT ipAddress FROM session WHERE token=?').get(signin.body.token) as { ipAddress: string }).ipAddress,
    '198.51.100.7', 'the visitor address is stored on the session');

  for (const value of ['unknown', '198.51.100.3:443', '198.51.100.3,']) assert.equal(await via(value), 200);
  assert.equal(await askForReset(f, proxyAddress), 429, 'missing or malformed values share the proxy’s own limit');
}, { credentialMail: resetMail, trustedProxy: { addresses: [proxyAddress] } }, { seeded: true }));

test('the proxy setting can read x-real-ip, and forwarded addresses are ignored without it', async () => {
  await fixture(async f => {
    for (let i = 0; i < 3; i++) assert.equal(await askForReset(f, '::1', { 'x-real-ip': '198.51.100.1', 'x-forwarded-for': `203.0.113.${i}` }), 200);
    assert.equal(await askForReset(f, '::1', { 'x-real-ip': '198.51.100.1' }), 429);
    assert.equal(await askForReset(f, '::1', { 'x-real-ip': '198.51.100.2' }), 200);
  }, { credentialMail: resetMail, trustedProxy: { addresses: ['::1'], header: 'x-real-ip' } }, { seeded: true });
  await fixture(async f => {
    for (let i = 0; i < 3; i++) assert.equal(await askForReset(f, proxyAddress, { 'x-forwarded-for': `198.51.100.${i}` }), 200);
    assert.equal(await askForReset(f, proxyAddress, { 'x-forwarded-for': '198.51.100.9' }), 429);
  }, { credentialMail: resetMail }, { seeded: true });
});

// Known faults, saved before their fixes. Both wait for the account deletion change, which edits the same files.
const other = 'joining@synthetic.invalid';
const twoPeople: Partial<ServerConfig> = { registration: { mode: 'allowlist', emails: [email, other] } };
/**
 * A save is authorized, then its body arrives while someone else's sign-up is hashing a password, as on a slow phone.
 * The save may wait for the sign-up, which goes on shortly afterwards. Reports what a second connection sees at the reply.
 */
async function saveDuringSignup(f: Fixture, signupFails: boolean) {
  const { token } = await f.signup();
  assert.equal((await f.request('/v1/me', undefined, token)).status, 200);
  const { revision } = (await f.request('/v1/me/profile', undefined, token)).body;
  const { password: hasher } = await f.backend.auth.$context, { hash } = hasher;
  const signal = () => { let fire = () => {}; const reached = new Promise<void>(resolve => { fire = resolve; }); return { fire, reached }; };
  const hashing = signal(), resumed = signal(), authorized = signal();
  const { getSession } = f.backend.auth.api;
  f.backend.auth.api.getSession = (async (input: Parameters<typeof getSession>[0]) => {
    try { return await getSession(input); } finally { authorized.fire(); }
  }) as typeof getSession;
  const text = JSON.stringify({ expectedRevision: revision, name: 'Saved name' });
  let sendBody = () => {};
  const body = new ReadableStream<Uint8Array>({ start(controller) {
    sendBody = () => { controller.enqueue(new TextEncoder().encode(text)); controller.close(); };
  } });
  const saving = f.backend.handleRequest(new Request(`${baseURL}/v1/me/profile`, { method: 'PATCH', body, duplex: 'half',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'content-length': String(text.length) } } as RequestInit), peerAddress);
  await authorized.reached; f.backend.auth.api.getSession = getSession;
  hasher.hash = async value => {
    hashing.fire(); await resumed.reached;
    if (signupFails) throw new Error('synthetic sign-up failure');
    return hash(value);
  };
  const signup = f.request('/api/auth/sign-up/email', { name: 'Synthetic other', email: other, password });
  await hashing.reached;
  setTimeout(resumed.fire, 200); sendBody();
  assert.equal((await saving).status, 200);
  const outside = new Database(f.backend.db.name, { readonly: true });
  const stored = outside.prepare("SELECT json_extract(data,'$.name') FROM documents WHERE kind='profile'").pluck().get(); outside.close();
  assert.equal((await signup).status === 200, !signupFails);
  return { stored, later: (await f.request('/v1/me/profile', undefined, token)).body.name };
}

test('a save is stored before it is confirmed, even while someone else is signing up', () => fixture(async f => {
  assert.equal((await saveDuringSignup(f, false)).stored, 'Saved name');
}, twoPeople));

test("a confirmed save survives someone else's sign-up failing", () => fixture(async f => {
  assert.equal((await saveDuringSignup(f, true)).later, 'Saved name');
}, twoPeople));

test('settings open for a person whose sign-in provider sent no name', () => fixture(async f => {
  const { token, body } = await f.signup();
  f.backend.db.prepare('UPDATE "user" SET name=? WHERE id=?').run('', body.user.id);
  assert.equal((await f.request('/v1/me', undefined, token)).status, 200);
  const settings = await f.request('/v1/me/settings', undefined, token);
  assert.equal(settings.status, 200, settings.text);
}));
