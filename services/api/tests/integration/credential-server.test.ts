import { withSignupCode } from '../signup-fixture.js';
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
import { CompiledQuery } from 'kysely';
import { authDatabase } from '../../src/auth-database.js';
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
    const response = await request('/api/auth/sign-up/email', await withSignupCode(backend, { name: 'Synthetic member', email, password }), undefined,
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
        try { await (await seed.auth.$context).checkSchema?.(); }
        finally { await seed.close(); }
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

function signedIdentity(payload: Record<string, unknown>) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const input = encode(syntheticRsaHeader) + '.' + encode(payload);
  return input + '.' + sign('sha256', Buffer.from(input), syntheticRsaKeyPair.privateKey).toString('base64url');
}

const apple = { clientId: 'synthetic-web', clientSecret: 'synthetic-only', appBundleIdentifier: 'com.synthetic.form' };
function syntheticApple(t: TestContext, f: Fixture) {
  t.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0]) => {
    assert.equal(String(url), 'https://appleid.apple.com/auth/keys');
    return Response.json({ keys: [syntheticRsaJwk] });
  });
  return (nonce: string, overrides: Record<string, unknown> = {}, user: Record<string, unknown> = {}) => {
    const iat = Math.floor(Date.now() / 1000);
    const token = signedIdentity({ iss: 'https://appleid.apple.com', aud: apple.appBundleIdentifier,
      sub: 'apple-member', email, email_verified: true, nonce, iat, exp: iat + 3600, ...overrides });
    return f.request(socialPath, { provider: 'apple', idToken: { token, nonce, user } });
  };
}

test('native Apple checks the bundle, nonce and allowlisted email from the signed identity', t => fixture(async f => {
  const signIn = syntheticApple(t, f);
  for (const claims of [{ aud: apple.clientId }, { nonce: 'different' }]) {
    const refused = await signIn('first', claims);
    assert.equal(refused.status, 401);
    assert.equal(refused.headers.has('set-auth-token'), false);
  }
  const unlisted = await signIn('unlisted', { email: 'other@synthetic.invalid' }, { email });
  assert.equal(unlisted.status, 403);
  assert.equal(unlisted.body.code, 'registration_unavailable');
  assert.equal(f.backend.db.prepare('SELECT 1 FROM "user"').get(), undefined);
}, { socialProviders: { apple } }));

test('open social registration accepts a new verified address and refuses phone identities', t => fixture(async f => {
  const signIn = syntheticApple(t, f);
  const reserved = await signIn('reserved', { email: 'reserved@phone.form.invalid' });
  assert.equal(reserved.status, 403);
  assert.equal(f.backend.db.prepare('SELECT 1 FROM "user"').get(), undefined);
  const member = await signIn('member', { email: 'new@synthetic.invalid' });
  assert.equal(member.status, 200, member.text);
  assert.ok(member.headers.has('set-auth-token'));
}, { socialProviders: { apple }, registration: { mode: 'open' } }));

test('native Apple resumes onboarding by subject and refuses other identities with the same email', t => fixture(async f => {
  const signIn = syntheticApple(t, f);
  const first = await signIn('signup', {}, { email, name: { firstName: 'Synthetic', lastName: 'Member' } });
  assert.equal(first.status, 200, first.text);
  const signed = first.headers.get('set-auth-token'); assert.ok(signed);
  const me = await f.request('/v1/me', undefined, signed);
  assert.equal(me.status, 200); assert.ok(me.body.accountId);
  assert.equal(me.body.onboarding.status, 'draft'); assert.equal(me.body.onboarding.step, 'welcome');
  const patch = slowRequest(f, signed, 'PATCH', '/v1/me/onboarding',
    { expectedRevision: me.body.onboarding.revision, step: 'name', answers: { name: 'Saved name' } });
  patch.send();
  const saved = await patch.answered;
  assert.equal(saved.status, 200);
  const draft = await saved.json();
  assert.equal(draft.answers.name, 'Saved name');

  const collision = await signIn('collision', { sub: 'another-apple-member' });
  assert.equal(collision.status, 401); assert.equal(collision.headers.has('set-auth-token'), false);
  const duplicate = await f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Member', email, password }));
  assert.equal(duplicate.status, 400); assert.equal(duplicate.body.code, 'SIGN_IN_REQUIRED');
  assert.equal((await f.request('/api/auth/sign-in/email', { email, password })).status, 401);
  assert.equal(f.backend.db.prepare('SELECT count(*) FROM session').pluck().get(), 1);

  const returning = await signIn('returning');
  assert.equal(returning.status, 200, returning.text);
  const next = returning.headers.get('set-auth-token'); assert.ok(next); assert.notEqual(next, signed);
  const resumed = await f.request('/v1/me', undefined, next);
  assert.equal(resumed.status, 200);
  assert.equal(resumed.body.accountId, me.body.accountId);
  assert.deepEqual(resumed.body.onboarding, draft);
  assert.deepEqual(f.backend.db.prepare('SELECT providerId, accountId FROM account').all(),
    [{ providerId: 'apple', accountId: 'apple-member' }]);
}, { socialProviders: { apple } }));

function syntheticGoogle(t: TestContext, onKeys?: () => void) {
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
    return signedIdentity(payload);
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

const other = 'joining@synthetic.invalid';
const twoPeople: Partial<ServerConfig> = { registration: { mode: 'allowlist', emails: [email, other] } };
const signal = () => { let fire = () => {}; const reached = new Promise<void>(resolve => { fire = resolve; }); return { fire, reached }; };
/** Sends only the headers, as a slow phone does. The server asks for the body once it has checked who is calling. */
function slowRequest(f: Fixture, token: string, method: string, path: string, input: unknown, key?: string) {
  const text = JSON.stringify(input);
  const asked = signal();
  let send = () => {};
  const body = new ReadableStream<Uint8Array>({ start(controller) {
    send = () => { controller.enqueue(new TextEncoder().encode(text)); controller.close(); };
  }, pull: asked.fire }, { highWaterMark: 0 });
  const answered = Promise.resolve(f.backend.handleRequest(new Request(baseURL + path, { method, body, duplex: 'half', headers: {
    authorization: `Bearer ${token}`, 'content-type': 'application/json', 'content-length': String(text.length), ...(key ? { 'idempotency-key': key } : {}) },
  } as RequestInit), peerAddress));
  return { asked: asked.reached, send, answered };
}
/** A save is authorized, then its body arrives while someone else's sign-up is hashing a password. The sign-up ends 200 ms later. */
async function saveDuringSignup(f: Fixture, signupFails: boolean, token: string, method: string, path: string, input: unknown, atAnswer = () => {}) {
  const { password: hasher } = await f.backend.auth.$context, { hash } = hasher;
  const hashing = signal(), resumed = signal();
  const { asked, send, answered } = slowRequest(f, token, method, path, input, 'during-signup');
  await asked;
  hasher.hash = async value => {
    hashing.fire(); await resumed.reached;
    if (signupFails) throw new Error('synthetic sign-up failure');
    return hash(value);
  };
  const signup = f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic other', email: other, password }));
  await hashing.reached;
  setTimeout(resumed.fire, 200); send();
  const { status } = await answered; atAnswer();
  assert.equal((await signup).status === 200, !signupFails);
  hasher.hash = hash;
  return status;
}
async function memberWithProfile(f: Fixture) {
  const { token } = await f.signup();
  assert.equal((await f.request('/v1/me', undefined, token)).status, 200);
  return { token, revision: (await f.request('/v1/me/profile', undefined, token)).body.revision as number };
}

test('a save is stored before it is confirmed, even while someone else is signing up', () => fixture(async f => {
  const { token, revision } = await memberWithProfile(f);
  const outside = new Database(f.backend.db.name, { readonly: true });
  let stored: unknown;
  try {
    assert.equal(await saveDuringSignup(f, false, token, 'PATCH', '/v1/me/profile', { expectedRevision: revision, name: 'Saved name' }, () => {
      stored = outside.prepare("SELECT json_extract(data,'$.name') FROM documents WHERE kind='profile'").pluck().get();
    }), 200);
  } finally { outside.close(); }
  assert.equal(stored, 'Saved name');
}, twoPeople));

test("a confirmed save survives someone else's sign-up failing", () => fixture(async f => {
  const { token, revision } = await memberWithProfile(f);
  assert.equal(await saveDuringSignup(f, true, token, 'PATCH', '/v1/me/profile', { expectedRevision: revision, name: 'Saved name' }), 200);
  assert.equal((await f.request('/v1/me/profile', undefined, token)).body.name, 'Saved name');
}, twoPeople));

const span = (value: number, low: number, high: number) => ({ value, low, high });
const firstSaves = [
  ['/v1/body/scans', { schema: 'form.body-scan/v1', method: 'projected_2d_v1', confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
    ranges: { torsoToLeg: span(0.615, 0.55, 0.68), shoulderToHip: span(1.5, 1.31, 1.69), upperArmToForearm: span(1.1, 0.96, 1.24), armSpanToHeight: span(1.01, 0.88, 1.14) },
    femurToTibiaRatio: 1.02, capture: { motion: 'measured', maxTiltDeg: 1.2, shortEdgePx: 3024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
    consentedAt: '2026-12-15T10:00:00.000Z' }],
  ['/v1/movement-assessments', { schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: 'High-bar squat', workoutSessionId: 'session-1',
    exerciseOccurrenceId: 'occurrence-1', setId: 'set-1', setRevision: 2, captureMode: 'post_clip',
    captureProtocol: { cameraView: 'side', fps: 30, trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null, protocolFingerprint: 'side-30-pose-v1' },
    summary: { repCount: 1, validFrameRatio: 0.96, avgBottomKneeAngleDeg: 78, avgBottomThighAngleDeg: -4, avgTorsoLeanDeg: 38, avgEccentricSec: 2.1,
      avgConcentricSec: 1.1, maxHorizontalDriftPct: 3.2, maxHorizontalDriftCm: null, meanConcentricVelocityMs: null, velocityLossPct: 6 },
    reps: [{ repIndex: 1, bottomKneeAngleDeg: 78, bottomThighAngleDeg: -4, torsoLeanDeg: 38, eccentricSec: 2.1, pauseSec: 0.3,
      concentricSec: 1.1, horizontalDriftPct: 2.4, horizontalDriftCm: null, meanVelocityMs: null, status: 'pass' }],
    barPathSummary: [], critique: { strengths: ['Consistent depth'], issues: [], proportionAdjusted: true },
    capability: { depthConsistency: 80, tempoControl: 70, barPathEfficiency: 75, romScore: 88, overallScore: 72 } }],
] as const;
for (const [path, input] of firstSaves) test(`the first save to ${path} is kept when someone else's sign-up fails`, () => fixture(async f => {
  const { token } = await memberWithProfile(f);
  assert.equal(await saveDuringSignup(f, true, token, 'POST', path, input), 201);
  const listed = await f.request(path, undefined, token);
  assert.equal(listed.status, 200, listed.text); assert.equal(listed.body.items.length, 1);
  assert.equal((await f.request(path, input, token, { 'idempotency-key': 'after-signup' })).status, 201);
}, twoPeople));

test('a sign-up that is stuck does not hold up anyone else', () => fixture(async f => {
  const { token, revision } = await memberWithProfile(f);
  const { password: hasher } = await f.backend.auth.$context, { hash } = hasher;
  const hashing = signal(), resumed = signal();
  hasher.hash = async value => { hashing.fire(); await resumed.reached; return hash(value); };
  const stuck = f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic other', email: other, password }));
  await hashing.reached;
  const saving = slowRequest(f, token, 'PATCH', '/v1/me/profile', { expectedRevision: revision, name: 'Saved name' }); saving.send();
  const late = new Promise<string>(resolve => { setTimeout(resolve, 3000, 'still waiting').unref(); });
  const first = await Promise.race([saving.answered.then(({ status }) => status), late]);
  resumed.fire(); assert.equal((await stuck).status, 200);
  assert.equal(first, 200);
}, twoPeople));

test('two sign-ups with one address at once make one account', () => fixture(async f => {
  const proof = await withSignupCode(f.backend, { name: 'Synthetic member', email, password });
  const join = () => f.request('/api/auth/sign-up/email', proof);
  const [first, second] = await Promise.all([join(), join()]);
  assert.equal(first.status, 200, first.text); assert.equal(second.status, 400, second.text);
  assert.equal(second.body.code, 'INVALID_OTP');
  for (const table of ['user', 'account', 'session']) assert.equal(f.backend.db.prepare(`SELECT count(*) FROM "${table}"`).pluck().get(), 1, table);
}));

test('an account is made completely or not at all', t => fixture(async f => {
  const google = syntheticGoogle(t);
  const attempts = {
    email: async () => f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic member', email, password })),
    google: async () => f.request(socialPath, google.proof(await challenge(f))),
  };
  for (const [name, failsAt] of [['email', 'account'], ['email', 'session'], ['google', 'account']] as const) {
    f.backend.db.exec(`CREATE TRIGGER synthetic_failure BEFORE INSERT ON "${failsAt}" BEGIN SELECT RAISE(ABORT,'synthetic failure'); END`);
    assert.notEqual((await attempts[name]()).status, 200, `${name} ${failsAt}`);
    f.backend.db.exec('DROP TRIGGER synthetic_failure');
    for (const table of ['user', 'account', 'session'])
      assert.equal(f.backend.db.prepare(`SELECT count(*) FROM "${table}"`).pluck().get(), 0, `${name} ${failsAt}: ${table}`);
  }
  const joined = await attempts.google(); assert.equal(joined.status, 200, joined.text);
}, googleConfig));

test('an account change stores nothing if what it relied on has changed meanwhile', () => fixture(async f => {
  const { adapter } = await f.backend.auth.$context, { db } = f.backend, { userId } = f.seeded!;
  const where = [{ field: 'id', value: userId }], name = () => db.prepare('SELECT name FROM "user" WHERE id=?').pluck().get(userId);
  await assert.rejects(adapter.transaction(async inside => {
    await inside.update({ model: 'user', where, update: { name: 'First change' } });
    assert.equal((await inside.findOne<{ name: string }>({ model: 'user', where }))?.name, 'First change');
    assert.equal(name(), 'Synthetic member');
    db.prepare('UPDATE "user" SET email=? WHERE id=?').run('changed@synthetic.invalid', userId);
  }), /changed the same sign-in records/);
  assert.equal(name(), 'Synthetic member');
  await adapter.transaction(async inside => { await inside.update({ model: 'user', where, update: { name: 'Second change' } }); });
  assert.equal(name(), 'Second change');
}, {}, { seeded: true }));

test('nothing is confirmed inside a transaction that something else left open', () => fixture(async f => {
  const { adapter } = await f.backend.auth.$context, { db } = f.backend, { userId } = f.seeded!;
  const where = [{ field: 'id', value: userId }], name = () => db.prepare('SELECT name FROM "user" WHERE id=?').pluck().get(userId);
  const open = () => { db.exec('BEGIN IMMEDIATE'); };
  open();
  const refused = await f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic other', email: other, password }));
  assert.ok(refused.status >= 500, refused.text);
  db.exec('ROLLBACK');
  // Opened before the change begins, between two of its statements, and just before its commit.
  for (const [before, between, last] of [[open], [undefined, open], [undefined, undefined, open]]) {
    before?.();
    await assert.rejects(adapter.transaction(async inside => {
      await inside.update({ model: 'user', where, update: { name: 'First change' } }); between?.();
      await inside.update({ model: 'user', where, update: { name: 'Second change' } }); last?.();
    }), /Another transaction is open/);
    db.exec('COMMIT'); assert.equal(name(), 'Synthetic member');
  }
  const joined = await f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic other', email: other, password }));
  assert.equal(joined.status, 200, joined.text);
}, twoPeople, { seeded: true }));

test('an account change cannot begin twice, outlive its connection, or lose the ID of a new row', () => fixture(async f => {
  const { db } = f.backend, driver = authDatabase(db).dialect.createDriver();
  const rename = CompiledQuery.raw('UPDATE "user" SET name=?', ['Changed']), name = () => db.prepare('SELECT name FROM "user"').pluck().get();
  const connection = await driver.acquireConnection();
  await driver.beginTransaction(connection, {}); await connection.executeQuery(rename);
  await assert.rejects(driver.beginTransaction(connection, {}), /already begun/);
  await driver.releaseConnection(connection);
  await assert.rejects(driver.commitTransaction(connection)); assert.equal(name(), 'Synthetic member');
  await driver.beginTransaction(connection, {}); await connection.executeQuery(rename); await driver.commitTransaction(connection);
  assert.equal(name(), 'Changed');
  const insert = 'INSERT INTO rateLimit(id,key,count,lastRequest) VALUES(?,?,1,1)', rows = () => db.prepare("SELECT count(*) FROM rateLimit WHERE id='new'").pluck().get();
  await assert.rejects(connection.executeQuery(CompiledQuery.raw(insert, ['new', 'new'])), /must return its row/); assert.equal(rows(), 0);
  assert.deepEqual((await connection.executeQuery(CompiledQuery.raw(`${insert} RETURNING id`, ['new', 'new']))).rows, [{ id: 'new' }]); assert.equal(rows(), 1);
}, {}, { seeded: true }));

test('while the server stops, only requests it already accepted finish', () => fixture(async f => {
  const { token, revision } = await memberWithProfile(f), { backend } = f;
  const running = slowRequest(f, token, 'PATCH', '/v1/me/profile', { expectedRevision: revision, name: 'Saved name' });
  await running.asked;
  const stopped = backend.stop(5000);
  const late = await backend.app.fetch(new Request(`${baseURL}/api/auth/sign-in/email`, { method: 'POST', body: JSON.stringify({ email, password }),
    headers: { origin: baseURL, 'content-type': 'application/json', 'x-form-peer-ip': peerAddress } }));
  running.send(); assert.equal((await running.answered).status, 200); await stopped;
  assert.equal(late.status, 503);
}));

test('a sign-up stuck in a stopped server does not hold up the same address in the next one', () => fixture(async f => {
  const { password: hasher } = await f.backend.auth.$context, { hash } = hasher;
  const hashing = signal(), resumed = signal();
  hasher.hash = async value => { hashing.fire(); await resumed.reached; return hash(value); };
  const join = async (on: Fixture) => on.request('/api/auth/sign-up/email', await withSignupCode(on.backend, { name: 'Synthetic member', email, password }));
  const stuck = join(f); await hashing.reached; await f.backend.stop(0);
  const next = await createServer({ dbPath: f.backend.db.name, baseURL, secret, registration: { mode: 'allowlist', emails: [email] } });
  const late = new Promise<string>(resolve => { setTimeout(resolve, 3000, 'still waiting').unref(); });
  try { assert.equal(await Promise.race([join(client(next)).then(({ status }) => status), late]), 200); }
  finally { resumed.fire(); assert.notEqual((await stuck).status, 200); await next.stop(0); }
}));

const people = (prefix: string, count: number) => Array.from({ length: count }, (_, index) => `${prefix}-${index}@synthetic.invalid`);
const savers = people('saver', 4), joiners = people('joiner', 24);
test('every confirmed save is stored and every account is complete while many people sign up', () => fixture(async f => {
  const { db } = f.backend;
  const join = async (address: string, peer: string) => f.request('/api/auth/sign-up/email', await withSignupCode(f.backend, { name: 'Synthetic member', email: address, password }), undefined, {}, undefined, peer);
  const accounts = await Promise.all(savers.map(async (address, index) => {
    const joined = await join(address, `198.51.100.${index + 1}`); assert.equal(joined.status, 200, joined.text);
    const token = joined.headers.get('set-auth-token')!;
    return { token, accountId: (await f.request('/v1/me', undefined, token)).body.accountId as string,
      revision: (await f.request('/v1/me/profile', undefined, token)).body.revision as number };
  }));
  const { password: hasher } = await f.backend.auth.$context, { hash } = hasher;
  let hashes = 0, joining = true;
  hasher.hash = async value => { const fails = ++hashes % 3 === 0, hashed = await hash(value); if (fails) throw new Error('synthetic sign-up failure'); return hashed; };
  const outside = new Database(db.name, { readonly: true });
  const stored = outside.prepare("SELECT json_extract(data,'$.name') FROM document_revisions WHERE account_id=? AND kind='profile' AND revision=?").pluck();
  const confirmed: { accountId: string; revision: number; name: string }[] = [], lost: string[] = [];
  const save = async (account: typeof accounts[number], index: number) => {
    for (let count = 0; joining; count++) {
      const name = `Save ${index}-${count}`;
      const { asked, send, answered } = slowRequest(f, account.token, 'PATCH', '/v1/me/profile', { expectedRevision: account.revision, name });
      void asked.then(() => setTimeout(send, count % 7 * 5));
      const response = await answered;
      if (response.status !== 200) { lost.push(`${name} was answered ${response.status}`); return; }
      account.revision = (await response.json() as { revision: number }).revision;
      confirmed.push({ accountId: account.accountId, revision: account.revision, name });
      if (stored.get(account.accountId, account.revision) !== name) lost.push(`${name} at its answer`);
    }
  };
  const signUps = async () => {
    const results = new Map<string, number>();
    try {
      for (let start = 0; start < joiners.length; start += 4) await Promise.all(joiners.slice(start, start + 4).map(async (address, index) => {
        results.set(address, (await join(address, `203.0.113.${start + index + 1}`)).status);
      }));
    } finally { joining = false; }
    return results;
  };
  const joined = signUps(), saving = accounts.map(save);
  try {
    const results = await joined; await Promise.all(saving);
    for (const { accountId, revision, name } of confirmed) if (stored.get(accountId, revision) !== name) lost.push(`${name} afterwards`);
    assert.deepEqual(lost, []);
    assert.ok(confirmed.length >= savers.length * 3, `only ${confirmed.length} saves`);
    assert.equal([...results.values()].filter(status => status === 200).length, 16);
    for (const [address, status] of results) assert.deepEqual(outside.prepare(`SELECT (SELECT count(*) FROM "user" WHERE email=@address) AS users,
      (SELECT count(*) FROM account a JOIN "user" u ON u.id=a.userId WHERE u.email=@address AND a.password IS NOT NULL) AS passwords,
      (SELECT count(*) FROM session s JOIN "user" u ON u.id=s.userId WHERE u.email=@address) AS sessions`).get({ address }),
      status === 200 ? { users: 1, passwords: 1, sessions: 1 } : { users: 0, passwords: 0, sessions: 0 }, address);
  } finally { await Promise.allSettled([joined, ...saving]); outside.close(); }
}, { registration: { mode: 'allowlist', emails: [...savers, ...joiners] } }));

test('settings open for a person whose sign-in provider sent no name, who can then add one', () => fixture(async f => {
  const { token, body } = await f.signup();
  f.backend.db.prepare('UPDATE "user" SET name=? WHERE id=?').run('', body.user.id);
  assert.equal((await f.request('/v1/me', undefined, token)).status, 200);
  const settings = await f.request('/v1/me/settings', undefined, token);
  assert.equal(settings.status, 200, settings.text); assert.equal(settings.body.identity.displayName, '');
  const { revision } = (await f.request('/v1/me/profile', undefined, token)).body;
  const { send, answered } = slowRequest(f, token, 'PATCH', '/v1/me/profile', { expectedRevision: revision, name: 'Added name' }); send();
  assert.equal((await answered).status, 200);
  assert.equal((await f.request('/v1/me/settings', undefined, token)).body.identity.displayName, 'Added name');
}));

test('open signup excludes phone identities and keeps the database-backed ten-per-minute limit', () => fixture(async f => {
  const signup = (email: string) => f.request('/api/auth/sign-up/email', { name: 'Member', email, password });
  assert.equal((await f.request('/v1/capabilities')).body.authentication.emailPassword.registration, 'open');
  assert.equal((await signup('reserved@PHONE.form.invalid')).body.error.code, 'reserved_email');
  const first = await f.signup();
  await f.request('/v1/me', undefined, first.token);
  const settings = await f.request('/v1/me/settings', undefined, first.token);
  assert.deepEqual(settings.body.registration, { mode: 'open' });
  assert.equal(settings.body.stagedAccountLifecycle.export, false);
  assert.deepEqual((await signup(email)).body, { status: 'check_email' });
  assert.equal((await f.request('/api/auth/sign-in/email', { email, password: 'wrong' })).body.code, 'INVALID_EMAIL_OR_PASSWORD');
  for (let attempt = 3; attempt <= 10; attempt++) {
    assert.equal((await signup(`member${attempt}@synthetic.invalid`)).status, 200);
  }
  const limited = await signup('another@synthetic.invalid');
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'TOO_MANY_REQUESTS');
  assert.ok(limited.headers.has('retry-after'));
  assert.ok(f.backend.db.prepare('SELECT 1 FROM rateLimit WHERE count=10').get());
}, { registration: { mode: 'open' }, credentialMail: { status: () => 'verified', dispatch() {} } }));

test('closed signup explains the restriction without requiring a list', () => fixture(async f => {
  const denied = await f.request('/api/auth/sign-up/email', { email, name: 'Member', password });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.error.code, 'registration_closed');
}, { registration: { mode: 'closed' } }));

test('the training clock can advance sixteen weeks over HTTP while the signed session stays live', async () => {
  let time = Date.parse('2024-01-01T10:00:00Z');
  await fixture(async f => {
    const { token } = await f.signup();
    const get = async (path: string) => (await f.request(path, undefined, token)).body;
    const post = async (path: string, body: unknown, key: string) =>
      (await f.request(path, body, token, { 'idempotency-key': key })).body;
    await get('/v1/me');
    const exerciseId = (await get('/v1/exercises')).items[0].id;
    const plan = await post('/v1/plans', { name: 'Training', minutes: 30,
      items: [{ exerciseId, id: 'item', setTarget: 3, repMin: 8, repMax: 10, targetKg: 10 }] }, 'create-plan');
    assert.equal(plan.createdAt, new Date(time).toISOString());
    time += 16 * 7 * 86400000;
    const workout = await post('/v1/workout-sessions', { planId: plan.id, expectedPlanRevision: 1 }, 'start-session');
    assert.equal(workout.startedAt, new Date(time).toISOString());
    time += 1800000;
    const done = await post(`/v1/workout-sessions/${workout.id}/complete`, { expectedRevision: 1 }, 'complete-session');
    assert.equal(done.completedAt, new Date(time).toISOString());
    const schedule = await get('/v1/schedule?from=2024-04-22&to=2024-04-22&zone=UTC');
    assert.equal(schedule.today, '2024-04-22');
    assert.equal((await get('/v1/stats/trends?zone=UTC')).today, schedule.today);
    assert.equal(schedule.days[0].status, 'done');
  }, { clock: () => time });
});
