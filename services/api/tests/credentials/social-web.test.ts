import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { createAuth } from '../../src/auth.js';
import { socialProviderConfiguration } from '../../src/configuration.js';
import { tokenPolicy, validateFacebookUser } from '../../src/credentials/facebook.js';
import { credentialAuthProxy } from '../../src/credentials/proxy.js';
import { createServer } from '../../src/server.js';

const provider = { clientId: 'synthetic', clientSecret: 'synthetic-only' };
const email = 'member@synthetic.invalid';

test('strict provider configuration and Facebook registration policy', () => {
  assert.ok(socialProviderConfiguration.safeParse({ google: provider, apple: provider, facebook: { ...provider, disableSignUp: true } }).success);
  for (const facebook of [{ ...provider, scope: [] }, { ...provider, clientSecret: ' ' }, { clientId: 'x' }])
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
