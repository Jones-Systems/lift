import { withSignupCode } from '../signup-fixture.js';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { createAuth, type SocialProviders } from '../../src/auth.js';
import { socialProviderConfiguration } from '../../src/configuration.js';
import { tokenPolicy, validateFacebookUser } from '../../src/credentials/facebook.js';
import { credentialAuthProxy } from '../../src/credentials/proxy.js';
import { createServer, type ServerConfig } from '../../src/server.js';
import { copySeededStorageTemplate } from '../template-db.js';

const provider = { clientId: 'synthetic', clientSecret: 'synthetic-only' };
const email = 'member@synthetic.invalid';
const limited = { ...provider, clientId: '123456789', limitedLogin: true };

test('strict provider configuration and Facebook registration policy', () => {
  assert.ok(socialProviderConfiguration.safeParse({ google: provider, apple: provider, facebook: { ...provider, disableSignUp: true } }).success);
  assert.deepEqual(socialProviderConfiguration.parse({ facebook: limited }), { facebook: limited });
  for (const facebook of [{ ...provider, scope: [] }, { ...provider, clientSecret: ' ' }, { clientId: 'x' },
    { ...limited, limitedLogin: 'true' }, { ...limited, clientId: 'not-an-app-id' }, { ...limited, clientId: ['123'] }])
    assert.equal(socialProviderConfiguration.safeParse({ facebook }).success, false);
  assert.deepEqual(tokenPolicy('facebook'), { data: { accessToken: null, refreshToken: null, idToken: null } });
  assert.deepEqual(tokenPolicy('google'), { data: { idToken: null } });
  assert.equal(tokenPolicy('apple'), undefined);
  for (const address of [null, '', 'invalid', '123@phone.form.invalid'])
    assert.equal(validateFacebookUser(address, 'create-user', () => true)?.error, 'facebook_email_required');
  assert.equal(validateFacebookUser(email, 'link-account', () => true)?.error, 'account_linking_disabled');
  assert.equal(validateFacebookUser(email, 'create-user', () => false)?.error, 'registration_unavailable');
});

test('Facebook redirect validation, callback policy, token-free storage and settings', async t => {
  mkdirSync('.scratch', { recursive: true });
  const root = mkdtempSync(resolve('.scratch/facebook-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const baseURL = 'https://form.invalid', registration = { mode: 'allowlist' as const, emails: [email] };
  const config = { dbPath: join(root, 'synthetic.sqlite'), baseURL, registration, secret: 'synthetic-facebook-test-secret-over-32-chars' };
  const server = await createServer(config);
  t.after(() => server.close());
  const auth = createAuth(server.db, { ...config, trustedOrigins: [baseURL],
    socialProviders: { facebook: provider, google: provider, apple: provider } });
  const context = await auth.$context;
  assert.ok(context.trustedOrigins.includes('https://appleid.apple.com'));
  assert.deepEqual(auth.options.account?.accountLinking, { enabled: false, disableImplicitLinking: true });
  const facebook = context.socialProviders.find(item => item.id === 'facebook');
  assert.ok(facebook);
  let address = email, peer = 1, subject = 'synthetic-user';
  facebook.validateAuthorizationCode = async () => ({ accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' });
  facebook.getUserInfo = async () => ({ user: { name: 'Member', email: address, emailVerified: false }, data: { id: subject } });
  const request = (path: string, body?: unknown, cookie = '') => credentialAuthProxy(new Request(baseURL + '/api/auth' + path, {
    headers: { origin: baseURL, cookie, 'content-type': 'application/json', 'x-form-peer-ip': '192.0.2.' + peer },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  }), { auth, db: server.db, registration, providers: ['facebook', 'google', 'apple'] });
  const start = { provider: 'facebook', callbackURL: '/app/home', errorCallbackURL: baseURL + '/error',
    scopes: ['email', 'public_profile'], disableRedirect: true };
  for (const extra of [{ scopes: ['friends'] }, { additionalParams: { scope: 'friends' } }, { idToken: { token: 'x' } },
    { callbackURL: '//other.invalid' }, { newUserCallbackURL: '/\\other.invalid' }, { callbackURL: '/%2fother.invalid' },
    { errorCallbackURL: 'https://other.invalid' }, { callbackURL: 'https://appleid.apple.com' }])
    await assert.rejects(request('/sign-in/social', { ...start, ...extra }), { code: 'invalid_request' });
  async function callback() {
    peer++;
    const result = await request('/sign-in/social', start);
    assert.equal(result.status, 200, await result.clone().text());
    const state = new URL((await result.json() as { url: string }).url).searchParams.get('state');
    assert.ok(state);
    const cookie = result.headers.getSetCookie().map(item => item.split(';')[0]).join('; ');
    return request('/callback/facebook?' + new URLSearchParams({ state, code: 'synthetic' }), undefined, cookie);
  }
  address = '';
  assert.match((await callback()).headers.get('location') ?? '', /error=facebook_email_required/);
  address = 'other@synthetic.invalid';
  assert.match((await callback()).headers.get('location') ?? '', /error=registration_unavailable/);
  address = email;
  for (let i = 0; i < 2; i++) {
    const response = await callback();
    assert.equal(response.headers.get('location'), start.callbackURL);
    assert.deepEqual(server.db.prepare('SELECT providerId,accessToken,refreshToken,idToken FROM account').all(),
      [{ providerId: 'facebook', accessToken: null, refreshToken: null, idToken: null }]);
    const cookie = response.headers.getSetCookie().map(item => item.split(';')[0]).join('; ');
    const settings = await server.handleRequest(new Request(baseURL + '/v1/me/settings', { headers: { cookie } }), '192.0.2.1');
    assert.equal(settings.status, 200, await settings.clone().text());
    assert.deepEqual((await settings.json() as { identity: { signInMethods: string[] } }).identity.signInMethods, ['facebook']);
  }
  subject = 'another-subject';
  assert.match((await callback()).headers.get('location') ?? '', /error=account_not_linked/);
  assert.deepEqual(server.db.prepare('SELECT accountId FROM account').all(), [{ accountId: 'synthetic-user' }]);
});

const baseURL = 'https://form.invalid', challengePath = '/api/auth/facebook/challenge', signIn = '/api/auth/sign-in/social';
const jwks = 'https://limited.facebook.com/.well-known/oauth/openid/jwks/';
const subject = 'synthetic-facebook-user';
const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
const header = { alg: 'RS256', kid: 'synthetic', typ: 'JWT' };
const publicKey = { ...keys.publicKey.export({ format: 'jwk' }), kid: header.kid, alg: header.alg, use: 'sig' };

function proof(nonce: string, changes: Record<string, unknown> = {}) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const iat = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://www.facebook.com', aud: limited.clientId, sub: subject, jti: 'synthetic-id',
    iat, exp: iat + 3600, email, name: 'Member', nonce, ...changes };
  const input = encode(header) + '.' + encode(claims);
  const token = input + '.' + sign('sha256', Buffer.from(input), keys.privateKey).toString('base64url');
  return { provider: 'facebook', idToken: { token, nonce } };
}

function mockKeys(t: TestContext, onKeys?: () => void) {
  return t.mock.method(globalThis, 'fetch', async (url: Parameters<typeof fetch>[0]) => {
    assert.equal(String(url), jwks);
    onKeys?.();
    return Response.json({ keys: [publicKey] });
  });
}

async function fixture(t: TestContext, socialProviders: SocialProviders = { facebook: limited },
  registration: ServerConfig['registration'] = { mode: 'allowlist', emails: [email] }) {
  mkdirSync('.scratch', { recursive: true });
  const root = mkdtempSync(resolve('.scratch/facebook-'));
  const dbPath = join(root, 'synthetic.sqlite');
  const secret = 'synthetic-facebook-test-secret-over-32-chars';
  let server: Awaited<ReturnType<typeof createServer>> | undefined;
  t.after(async () => {
    try { await server?.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  });
  await copySeededStorageTemplate(dbPath, 'facebook-empty', async path => {
    const seed = await createServer({ dbPath: path, baseURL, secret });
    await seed.close();
  });
  server = await createServer({ dbPath, baseURL, secret, registration, socialProviders });
  let peer = 0;
  async function request(path: string, body?: unknown, headers: Record<string, string> = {}, signal?: AbortSignal,
    address = '192.0.2.' + ++peer) {
    return server!.handleRequest(new Request(baseURL + path, {
      headers: { 'content-type': 'application/json', origin: baseURL, ...headers },
      ...(signal ? { signal } : {}), ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    }), address);
  }
  async function challenge() {
    const result = await request(challengePath, {});
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    assert.equal(result.headers.has('set-auth-token'), false);
    const body = await result.json() as { nonce: string };
    assert.deepEqual(Object.keys(body), ['nonce']);
    const bytes = Buffer.from(body.nonce, 'base64url');
    assert.equal(bytes.length, 32);
    assert.equal(bytes.toString('base64url'), body.nonce);
    return body.nonce;
  }
  async function capability() {
    const response = await request('/v1/capabilities');
    const body = await response.json() as { authentication: { facebook: unknown } };
    return body.authentication.facebook;
  }
  return { server, request, challenge, capability };
}

test('Facebook native challenge and proof require an explicit, standard Limited Login configuration', async t => {
  const fetches = mockKeys(t);
  for (const facebook of [undefined, provider, { ...limited, limitedLogin: false }, { ...limited, enabled: false },
    { ...limited, disableIdTokenSignIn: true }, { ...limited, verifyIdToken: async () => true },
    { ...limited, getUserInfo: async () => null }, { ...limited, mapProfileToUser: () => ({ email }) }]) {
    const f = await fixture(t, facebook ? { facebook } : { google: provider });
    assert.deepEqual(await f.capability(), { status: facebook ? 'configured_unverified' : 'unconfigured' });
    assert.equal((await f.request(challengePath, {})).status, 404);
    assert.equal((await f.request(signIn, proof('A'.repeat(43)))).status, 404);
  }
  assert.equal(fetches.mock.callCount(), 0);
});

test('Facebook requires a fresh provider-bound challenge and refuses Graph tokens, extra fields and mixed redirects', async t => {
  const fetches = mockKeys(t);
  const f = await fixture(t, { facebook: limited, google: provider });
  assert.equal((await f.request(challengePath)).status, 404);
  assert.equal((await f.request(challengePath, { nonce: 'caller-choice' })).status, 422);
  assert.equal((await f.request(challengePath, {}, { origin: 'https://other.invalid' })).status, 403);
  const nonce = await f.challenge(), input = proof(nonce);
  for (const idToken of [{ token: input.idToken.token }, { token: 'opaque', nonce }, { token: 'one.two.', nonce },
    { ...input.idToken, accessToken: 'opaque' }, { ...input.idToken, user: { email } }, { ...input.idToken, nonce: 'short' }])
    assert.equal((await f.request(signIn, { provider: 'facebook', idToken })).status, 422);
  for (const extra of [{ requestSignUp: true }, { callbackURL: '/home' }, { scopes: ['email'] }])
    assert.equal((await f.request(signIn, { ...input, ...extra })).status, 422);
  const google = await (await f.request('/api/auth/google/challenge', {})).json() as { nonce: string };
  assert.equal((await f.request(signIn, proof(google.nonce))).status, 401);
  assert.equal((await f.request(signIn, { ...input, provider: 'google' })).status, 401);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 300_000 });
  assert.equal((await f.request(signIn, input)).status, 401);
  const challengeFromOnePeer = () => f.request(challengePath, {}, {}, undefined, '192.0.2.55');
  for (let i = 0; i < 10; i++) assert.equal((await challengeFromOnePeer()).status, 200);
  assert.equal((await challengeFromOnePeer()).status, 429);
  assert.equal(fetches.mock.callCount(), 0);
});

test('Better Auth verifies Facebook signatures and claims before provisioning, including on failed or cancelled attempts', async t => {
  const controller = new AbortController();
  const fetches = mockKeys(t, () => controller.abort());
  const f = await fixture(t);
  const cancelled = proof(await f.challenge());
  assert.equal((await f.request(signIn, cancelled, {}, controller.signal)).status, 403);
  assert.equal((await f.request(signIn, cancelled)).status, 401);
  const input = proof(await f.challenge());
  const token = input.idToken.token.replace(/\.[^.]+$/, '.AAAA');
  assert.equal((await f.request(signIn, { ...input, idToken: { ...input.idToken, token } })).status, 401);
  assert.equal((await f.request(signIn, input)).status, 401);
  for (const changes of [{ iss: 'https://other.invalid' }, { aud: '999' }, { aud: [limited.clientId] },
    { nonce: 'different' }, { exp: 1 }, { exp: undefined }, { iat: 1 }, { jti: '' }, { sub: '' },
    { email: null }, { email: '123@phone.form.invalid' }, { email: 'uninvited@synthetic.invalid' }]) {
    const response = await f.request(signIn, proof(await f.challenge(), changes));
    assert.ok([401, 403].includes(response.status), JSON.stringify(changes));
    assert.equal(response.headers.has('set-auth-token'), false);
  }
  assert.equal(fetches.mock.callCount(), 1);
  for (const table of ['user', 'account', 'session']) assert.equal(f.server.db.prepare('SELECT 1 FROM "' + table + '"').get(), undefined);
});

test('Facebook Limited Login creates one signed Form session and returns by subject without linking by email or retaining tokens', async t => {
  const fetches = mockKeys(t);
  const f = await fixture(t);
  assert.deepEqual(await f.capability(), { status: 'configured_unverified', nativeChallenge: 'nonce-v1' });
  const input = proof(await f.challenge());
  const responses = await Promise.all([f.request(signIn, input), f.request(signIn, input)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
  const first = responses.find(r => r.status === 200)!;
  const signed = first.headers.get('set-auth-token'); assert.ok(signed);
  const body = await first.json() as { token: string; user: { id: string; emailVerified: boolean } };
  assert.equal(body.user.emailVerified, false);
  const me = (token: string) => f.request('/v1/me', undefined, { authorization: 'Bearer ' + token });
  assert.equal((await me(body.token)).status, 401);
  assert.equal((await me(signed)).status, 200);
  assert.deepEqual(f.server.db.prepare('SELECT userId FROM session').all(), [{ userId: body.user.id }]);
  const accounts = () => f.server.db.prepare('SELECT providerId,accountId,accessToken,refreshToken,idToken FROM account').all();
  const expected = [{ providerId: 'facebook', accountId: subject, accessToken: null, refreshToken: null, idToken: null }];
  assert.deepEqual(accounts(), expected);
  assert.equal((await f.request(signIn, proof(await f.challenge(), { sub: 'different' }))).status, 401);
  const returning = await f.request(signIn, proof(await f.challenge(), { email: 'changed@synthetic.invalid' }));
  assert.equal(returning.status, 200);
  assert.equal((await returning.json() as typeof body).user.id, body.user.id);
  const next = returning.headers.get('set-auth-token'); assert.ok(next); assert.notEqual(next, signed);
  assert.equal((await me(next)).status, 200);
  assert.deepEqual(accounts(), expected);
  assert.equal(fetches.mock.callCount(), 1);
  const controller = new AbortController();
  const context = await f.server.auth.$context;
  context.options.plugins = [...(context.options.plugins ?? []), {
    id: 'synthetic-facebook-cancellation',
    async onResponse(response: Response) { if (response.headers.has('set-auth-token')) controller.abort(); },
  }];
  const cancelled = await f.request(signIn, proof(await f.challenge()), {}, controller.signal);
  assert.equal(cancelled.status, 401);
  assert.equal(cancelled.headers.has('set-auth-token'), false);
  assert.equal(cancelled.headers.has('set-cookie'), false);
  assert.equal(f.server.db.prepare('SELECT id FROM session').all().length, 2);
  assert.equal((await me(signed)).status, 200);
  assert.equal((await me(next)).status, 200);
});

test('Facebook browser redirects and Limited Login return to the same account with both modes enabled', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: Parameters<typeof fetch>[0]) => {
    const url = new URL(String(input));
    calls.push(url.origin + url.pathname);
    if (url.href === jwks) return Response.json({ keys: [publicKey] });
    assert.equal(url.origin, 'https://graph.facebook.com');
    if (url.pathname.endsWith('/oauth/access_token'))
      return Response.json({ access_token: 'synthetic-access', refresh_token: 'synthetic-refresh', token_type: 'Bearer' });
    if (url.pathname === '/debug_token')
      return Response.json({ data: { app_id: limited.clientId, user_id: subject, is_valid: true } });
    assert.equal(url.pathname, '/me');
    return Response.json({ id: subject, email, name: 'Member', picture: { data: { url: 'https://form.invalid/avatar' } } });
  });
  const f = await fixture(t);
  const start = await f.request(signIn, { provider: 'facebook', callbackURL: '/home', disableRedirect: true });
  assert.equal(start.status, 200);
  const target = new URL((await start.json() as { url: string }).url);
  assert.equal(target.origin, 'https://www.facebook.com');
  const state = target.searchParams.get('state'); assert.ok(state);
  const cookie = start.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  const web = await f.request('/api/auth/callback/facebook?' + new URLSearchParams({ state, code: 'synthetic' }), undefined, { cookie });
  assert.equal(web.status, 302);
  assert.equal(web.headers.get('location'), '/home');
  const native = await f.request(signIn, proof(await f.challenge(), { email: 'changed@synthetic.invalid' }));
  assert.equal(native.status, 200);
  assert.equal(calls.at(-1), jwks);
  const user = (await native.json() as { user: { id: string } }).user;
  assert.deepEqual(f.server.db.prepare('SELECT userId FROM session').all(), [{ userId: user.id }, { userId: user.id }]);
  assert.deepEqual(f.server.db.prepare('SELECT accountId,accessToken,refreshToken,idToken FROM account').all(),
    [{ accountId: subject, accessToken: null, refreshToken: null, idToken: null }]);
});

test('Facebook Limited Login respects closed registration, disabled sign-up and existing password ownership', async t => {
  mockKeys(t);
  const closed = await fixture(t, { facebook: limited }, { mode: 'closed' });
  const disabled = await fixture(t, { facebook: { ...limited, disableSignUp: true } });
  for (const f of [closed, disabled]) {
    const response = await f.request(signIn, proof(await f.challenge()));
    assert.ok([401, 403].includes(response.status));
    assert.equal(f.server.db.prepare('SELECT 1 FROM "user"').get(), undefined);
  }
  const f = await fixture(t);
  const signup = await f.request('/api/auth/sign-up/email', await withSignupCode(f.server, { email, name: 'Member', password: 'synthetic-password' }));
  assert.equal(signup.status, 200);
  f.server.db.prepare('UPDATE "user" SET emailVerified=1').run();
  const denied = await f.request(signIn, proof(await f.challenge()));
  assert.equal(denied.status, 401);
  assert.equal(denied.headers.has('set-auth-token'), false);
  assert.deepEqual(f.server.db.prepare('SELECT providerId FROM account').all(), [{ providerId: 'credential' }]);
  assert.equal(f.server.db.prepare('SELECT id FROM session').all().length, 1);
});
