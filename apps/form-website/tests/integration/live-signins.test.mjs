import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { socialProviderConfiguration } from '../../../../services/api/src/configuration.ts';
import { createServer } from '../../../../services/api/src/server.ts';
import { parseWebRootConfiguration } from '../../../../services/api/src/web/index.ts';
import { buildLiveSite } from '../../live/build.mjs';
import { nextPath, redeem, social } from '../../live/browser/auth-billing.mjs';
import { createSession } from '../../live/browser/session.mjs';
import { createTransport } from '../../live/browser/transport.mjs';

const origin = 'https://web.synthetic.invalid';
const providers = ['apple', 'google', 'facebook'];
const methods = ['emailPassword', ...providers];
const address = method => method.toLowerCase() + '@synthetic.invalid';
const onboarding = '/v1/me/onboarding';
const assessments = '/v1/movement-assessments';
const plans = '/v1/plans';
const firstPlan = plans + '/first';
const callback = provider => origin + '/api/auth/callback/' + provider;
const registration = { mode: 'allowlist', emails: methods.map(address) };
const random = () => randomBytes(24).toString('hex');

// Substitute only the provider HTTP endpoints. The actual adapters construct the
// redirects, exchange codes, read profiles and apply Form's registration policy.
function offlineProviders(t) {
  const config = socialProviderConfiguration.parse(Object.fromEntries(providers.map(id =>
    [id, { clientId: 'synthetic-' + id, clientSecret: random() }])));
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const header = { alg: 'RS256', kid: 'synthetic', typ: 'JWT' };
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: header.kid, alg: header.alg, use: 'sig' };
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const tokenEndpoints = {
    apple: 'https://appleid.apple.com/auth/token',
    google: 'https://oauth2.googleapis.com/token',
    facebook: 'https://graph.facebook.com/v24.0/oauth/access_token',
  };
  const codes = new Map();
  const profiles = new Map();
  function issue(provider, email) {
    const code = random();
    codes.set(code, { provider, email });
    return code;
  }
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input);
    if (url.href === 'https://www.googleapis.com/oauth2/v3/certs' ||
        url.href === 'https://appleid.apple.com/auth/keys') return Response.json({ keys: [jwk] });
    if (url.origin === 'https://graph.facebook.com' && url.pathname === '/debug_token') {
      const profile = profiles.get(url.searchParams.get('input_token'));
      return Response.json({ data: { is_valid: !!profile, app_id: config.facebook.clientId, user_id: profile?.id } });
    }
    if (url.origin === 'https://graph.facebook.com' && url.pathname === '/me') {
      const auth = new Headers(init.headers).get('authorization');
      const profile = profiles.get(auth?.replace(/^Bearer /, ''));
      assert.ok(profile);
      return Response.json(profile);
    }
    const form = new URLSearchParams(String(init?.body));
    const code = form.get('code');
    const identity = codes.get(code);
    assert.ok(identity, 'Unexpected outbound request or spent synthetic code');
    codes.delete(code);
    const { provider, email } = identity;
    assert.equal(url.href, tokenEndpoints[provider]);
    assert.equal(form.get('client_id'), config[provider].clientId);
    assert.equal(form.get('redirect_uri'), callback(provider));
    const tokens = { access_token: random(), token_type: 'Bearer', expires_in: 3600 };
    const sub = 'subject-' + email.split('@')[0];
    if (provider === 'facebook') {
      profiles.set(tokens.access_token, { id: sub, email, name: 'Synthetic Facebook',
        picture: { data: { url: origin + '/portrait' } } });
    } else {
      assert.ok(form.get('code_verifier'));
      const iat = Math.floor(Date.now() / 1000);
      const claims = { sub, email, email_verified: true, aud: config[provider].clientId, iat, exp: iat + 3600,
        ...(provider === 'google' ? { iss: 'https://accounts.google.com', name: 'Synthetic Google' }
          : { iss: 'https://appleid.apple.com' }) };
      const body = encode(header) + '.' + encode(claims);
      tokens.id_token = body + '.' + sign('sha256', Buffer.from(body), privateKey).toString('base64url');
    }
    return Response.json(tokens);
  });
  return { config, issue };
}

// One host-only jar per visitor. Navigation is explicit, so no provider URL is
// ever followed. Browser cookie enforcement still needs separate qualification.
function browser(server, peer, cookies = new Map()) {
  async function visit(path, init = {}) {
    const url = new URL(path, origin);
    assert.equal(url.origin, origin);
    const headers = new Headers(init.headers);
    assert.equal(headers.has('authorization'), false);
    if (init.method && init.method !== 'GET' && !headers.has('origin')) headers.set('origin', origin);
    if (cookies.size && (headers.get('origin') ?? origin) === origin)
      headers.set('cookie', [...cookies.values()].join('; '));
    const response = await server.handleRequest(new Request(url, { ...init, headers }), peer);
    for (const item of response.headers.getSetCookie()) {
      const [pair, ...attributes] = item.split(/;\s*/);
      const name = pair.split('=')[0];
      if (attributes.some(a => /^max-age=0$/i.test(a))) cookies.delete(name);
      else {
        const flags = attributes.map(a => a.toLowerCase());
        for (const flag of ['secure', 'httponly', 'samesite=lax', 'path=/']) assert.ok(flags.includes(flag), flag);
        cookies.set(name, pair);
      }
    }
    return response;
  }
  const api = createTransport({ fetchImpl: async (path, init) => {
    assert.equal(init.credentials, 'include');
    assert.equal(init.mode, 'same-origin');
    assert.equal(init.redirect, 'error');
    const response = await visit(path, init);
    assert.equal(response.headers.has('location'), false);
    return response;
  } });
  return { visit, api, session: createSession(api), copy: () => browser(server, peer, new Map(cookies)) };
}

async function socialCallback(client, oauth, provider, email, first) {
  const capabilities = await client.api.get('/v1/capabilities');
  const start = await client.session.change(() => social(client.api, provider, capabilities, origin, '/app/'));
  const params = new URL(start).searchParams;
  assert.equal(params.get('client_id'), oauth.config[provider].clientId);
  assert.equal(params.get('redirect_uri'), callback(provider));
  assert.ok(params.get('state'));
  const body = new URLSearchParams({ state: params.get('state') });
  if (email === null) body.set('error', 'access_denied');
  else body.set('code', oauth.issue(provider, email));
  let target;
  if (provider === 'apple') {
    // Apple's cross-site form POST arrives without the Lax state cookie. The
    // provider adapter redirects to a top-level GET where the jar can send it.
    assert.equal(params.get('response_mode'), 'form_post');
    if (first && email) body.set('user', JSON.stringify({ name: { firstName: 'Synthetic', lastName: 'Apple' }, email }));
    const form = await client.visit(callback(provider), {
      method: 'POST', headers: { origin: 'https://appleid.apple.com' }, body,
    });
    assert.equal(form.status, 302);
    target = form.headers.get('location');
    assert.equal(new URL(target).pathname, '/api/auth/callback/apple');
  } else target = callback(provider) + '?' + body;
  const result = await client.visit(target);
  assert.equal(result.status, 302);
  return new URL(result.headers.get('location'));
}

async function landing(client, method) {
  const page = await client.visit(nextPath('/app/'));
  assert.equal(page.status, 200);
  assert.match(await page.text(), /src="\/assets\/app-shell.mjs"/);
  const me = await client.session.refresh();
  assert.ok(me?.accountId, method);
  const settings = await client.api.get('/v1/me/settings');
  assert.equal(settings.accountId, me.accountId);
  assert.equal(settings.identity.email, address(method));
  if (method === 'apple') assert.equal(me.profile.name, 'Synthetic Apple');
  assert.deepEqual(settings.identity.signInMethods, [method]);
  assert.equal((await client.api.get('/v1/entitlements')).accountId, me.accountId);
  assert.deepEqual(await client.api.get('/v1/me/profile'), me.profile);
  assert.deepEqual(await client.api.get('/v1/me/preferences'), me.preferences);
  assert.deepEqual(await client.api.get(onboarding), me.onboarding);
  assert.deepEqual(await client.api.get(assessments), { items: [] });
  assert.deepEqual((await client.api.get(assessments + '/capabilities')).exercises, []);
  return me;
}

async function createFirstPlan({ api, session }, before) {
  const answers = { age: 30, trainingBackground: 'regular', goals: ['stronger'],
    injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' }) };
  const preferences = { equipment: ['dumbbells'], trainingDaysPerWeek: 2, sessionMinutes: 25 };
  const review = await api.patch(onboarding, {
    expectedRevision: before.onboarding.revision, step: 'review', answers, preferences,
  });
  const completed = await api.post(onboarding + '/complete', { expectedRevision: review.revision });
  assert.equal(completed.status, 'completed');
  const me = await session.refresh();
  assert.equal(me.accountId, before.accountId);
  assert.deepEqual(me.onboarding, completed);
  assert.deepEqual(me.profile, {
    ...before.profile, ...before.onboarding.answers, ...answers, revision: before.profile.revision + 1,
  });
  assert.deepEqual(me.preferences, { ...before.preferences, ...preferences, revision: before.preferences.revision + 1 });
  assert.equal(me.firstPlanPending, true);

  await assert.rejects(api.post(firstPlan, {
    profileRevision: before.profile.revision, preferencesRevision: before.preferences.revision,
  }), { status: 409, code: 'first_plan_confirmation_stale' });
  assert.deepEqual(await api.get(plans), { items: [] });

  const confirmation = { profileRevision: me.profile.revision, preferencesRevision: me.preferences.revision };
  // Every account uses the same key so a receipt shared across accounts would be visible.
  const { plan, provenance } = await api.post(firstPlan, confirmation, { idempotencyKey: 'first-plan' });
  assert.equal(provenance.profileRevision, confirmation.profileRevision);
  assert.equal(provenance.preferencesRevision, confirmation.preferencesRevision);
  assert.ok(plan.items.length > 0);
  assert.ok(plan.minutes <= preferences.sessionMinutes);
  assert.deepEqual(await api.get(plans + '/' + plan.id), plan);
  return plan;
}

async function denied(client) {
  for (const path of ['/v1/me', onboarding, assessments, plans])
    await assert.rejects(client.api.get(path), { status: 401, code: 'unauthenticated' });
  await assert.rejects(client.api.patch(onboarding, { expectedRevision: 0, step: 'name' }),
    { status: 401, code: 'unauthenticated' });
  assert.equal(await client.session.refresh(), null);
  assert.equal(client.session.account, null);
}

async function fixture(t) {
  const oauth = offlineProviders(t);
  const credentials = { name: 'Synthetic Email', email: address('emailPassword'), password: random() };
  const scratch = new URL('../../.scratch/', import.meta.url);
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(join(realpathSync(scratch), 'live-signins-'));
  let server, visitor = 0;
  const open = () => browser(server, '192.0.2.' + ++visitor);
  function cleanup() {
    try { server?.close(); } finally { rmSync(root, { recursive: true, force: true }); }
  }
  const interrupt = () => { try { cleanup(); } finally { process.exit(130); } };
  const terminate = () => { try { cleanup(); } finally { process.exit(143); } };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);
  t.after(() => {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    cleanup();
  });

  const output = join(root, 'site');
  await buildLiveSite({ output });
  const config = { webRoot: parseWebRootConfiguration(output), baseURL: origin,
    dbPath: join(root, 'synthetic.sqlite'), secret: random() };
  async function start(options) {
    server?.close();
    server = await createServer({ ...config, ...options });
    return server;
  }
  async function passwordSignIn(client, credentials, first) {
    if (!first) return client.session.email(credentials);
    const { issueSignupCode } = await import('../../../../services/api/src/credentials/signup.ts');
    const otp = await issueSignupCode(server.db, credentials.email, config.secret);
    return client.session.email({ ...credentials, otp }, true);
  }
  async function signIn(method, first = false) {
    const client = open();
    if (method === 'emailPassword') {
      const result = await passwordSignIn(client, credentials, first);
      assert.ok(result.user.id);
    } else {
      const location = await socialCallback(client, oauth, method, address(method), first);
      assert.equal(location.href, origin + '/app/', method);
    }
    return client;
  }
  async function refusedSocial(provider, email, error) {
    const client = open();
    const location = await socialCallback(client, oauth, provider, email, true);
    assert.equal(location.origin + location.pathname, origin + '/login/', provider);
    assert.equal(location.searchParams.get('error'), error, provider);
    await denied(client);
  }
  return { start, open, passwordSignIn, credentials, socialProviders: oauth.config, signIn, refusedSocial };
}

test('email, Apple, Google and Facebook resume separate drafts and create their own first plans after registration closes', async t => {
  const { start, open, socialProviders, signIn } = await fixture(t);
  await start({ registration, socialProviders });
  const guest = open();
  await denied(guest);
  for (const route of ['login', 'signup']) {
    const page = await guest.visit('/' + route + '/');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /id="email"/);
    assert.match(html, /src="\/assets\/auth-billing.mjs"/);
    for (const provider of providers) assert.ok(html.includes('data-provider="' + provider + '"'));
  }
  const { authentication } = await guest.api.get('/v1/capabilities');
  for (const method of methods) assert.equal(authentication[method].status, 'configured_unverified');
  assert.equal(authentication.emailPassword.registration, 'allowlist');

  const saved = new Map();
  for (const method of methods) {
    const client = await signIn(method, true);
    const me = await landing(client, method);
    assert.equal(me.onboarding.status, 'draft');
    assert.equal(me.onboarding.step, 'welcome');
    assert.deepEqual(me.onboarding.answers, {});
    const answers = { name: 'Draft ' + method };
    const draft = await client.api.patch(onboarding, { expectedRevision: me.onboarding.revision, step: 'name', answers });
    assert.deepEqual(draft.answers, answers);
    saved.set(method, { accountId: me.accountId, draft });
    const copy = client.copy();
    assert.equal((await copy.session.refresh()).accountId, me.accountId);
    await client.session.signOut();
    await denied(copy);
  }
  assert.equal(new Set([...saved.values()].map(record => record.accountId)).size, methods.length);

  const promo = { code: 'FORM30', entitlement: 'form_plus', days: 30, maxRedemptions: methods.length,
    expiresAt: new Date(Date.now() + 86400000).toISOString() };
  await start({ socialProviders, starterFirstPlan: true, promos: [promo] });
  const returning = new Map();
  for (const method of methods) {
    const client = await signIn(method);
    const me = await landing(client, method);
    assert.equal(me.accountId, saved.get(method).accountId);
    assert.deepEqual(me.onboarding, saved.get(method).draft);
    await assert.rejects(client.api.get(plans), { status: 402, code: 'subscription_required' });
    assert.deepEqual((await redeem(client.api, promo.code)).active, ['form_plus']);
    const plan = await createFirstPlan(client, me);
    returning.set(method, { client, plan });
  }
  for (const [method, { client, plan }] of returning) {
    // A previous account's revocation must leave this session alone.
    const me = await client.session.refresh();
    assert.equal(me.accountId, saved.get(method).accountId);
    assert.equal(me.firstPlanPending, undefined);
    for (const [peer, record] of returning) {
      if (peer !== method)
        await assert.rejects(client.api.get(plans + '/' + record.plan.id), { status: 404, code: 'not_found' });
    }
    const other = await signIn(method);
    assert.equal((await other.session.refresh()).accountId, saved.get(method).accountId);
    assert.deepEqual(await other.api.get(plans), { items: [plan] });
    assert.deepEqual(await other.api.get(assessments), { items: [] });
    assert.deepEqual(await other.api.post('/api/auth/revoke-sessions', {}), { status: true });
    await denied(client);
    await denied(other);
  }
});

test('unlisted and closed registrations leave no identity, cookie access or initialized account', async t => {
  const { start, open, credentials, socialProviders, refusedSocial } = await fixture(t);
  for (const mode of ['allowlist', 'closed']) {
    const server = await start({ socialProviders, ...(mode === 'allowlist' ? { registration } : {}) });
    const client = open();
    assert.equal((await client.api.get('/v1/capabilities')).authentication.emailPassword.registration, mode);
    const email = address('unlisted-' + mode);
    await assert.rejects(client.session.email({ ...credentials, email }, true),
      { status: 403, code: mode === 'closed' ? 'registration_closed' : 'registration_unavailable' });
    await denied(client);
    for (const provider of providers) await refusedSocial(provider, email, 'registration_unavailable');
    for (const table of ['user', 'account', 'session', 'form_accounts'])
      assert.equal(server.db.prepare('SELECT 1 FROM "' + table + '"').get(), undefined, table);
  }
});

test('disabled providers, disabled signup, declined consent and matching email cannot grant access', async t => {
  const { start, open, credentials, socialProviders, signIn, refusedSocial } = await fixture(t);
  await start({ registration });
  const disabled = open();
  const capabilities = await disabled.api.get('/v1/capabilities');
  for (const provider of providers) {
    assert.equal(capabilities.authentication[provider].status, 'unconfigured');
    await assert.rejects(social(disabled.api, provider, capabilities, origin, '/app/'), /unconfigured/);
    await assert.rejects(disabled.api.post('/api/auth/sign-in/social', { provider, callbackURL: origin + '/app/' }),
      { status: 404, code: 'not_found' });
    assert.equal((await disabled.visit(callback(provider))).status, 404);
  }
  await denied(disabled);
  const first = await signIn('emailPassword', true);
  const me = await first.session.refresh();
  await first.session.signOut();
  const emailOnly = await signIn('emailPassword');
  assert.equal((await emailOnly.session.refresh()).accountId, me.accountId);
  await emailOnly.session.signOut();

  const returningOnly = Object.fromEntries(providers.map(id => [id, { ...socialProviders[id], disableSignUp: true }]));
  await start({ registration, socialProviders: returningOnly });
  for (const provider of providers) await refusedSocial(provider, address(provider), 'signup_disabled');

  await start({ registration, socialProviders });
  for (const provider of providers) {
    await refusedSocial(provider, null, 'access_denied');
    await refusedSocial(provider, credentials.email, 'account_not_linked');
  }
  const returning = await signIn('emailPassword');
  assert.equal((await returning.session.refresh()).accountId, me.accountId);
  assert.deepEqual((await returning.api.get('/v1/me/settings')).identity.signInMethods, ['emailPassword']);
});

test('five invited testers can choose Skip, complete intake and return to separate plans without checkout', async t => {
  const { offerPreview } = await import('../../live/browser/auth-billing.mjs');
  const { start, open, passwordSignIn, signIn, socialProviders } = await fixture(t);
  const extra = ['fifth', 'standard'].map(name => ({ name, password: random(), email: address(name) }));
  const viaEmail = credentials => async first => {
    const client = open();
    await passwordSignIn(client, credentials, first);
    return client;
  };
  const testers = [...methods.map(method => first => signIn(method, first)), viaEmail(extra[0])];
  const standard = viaEmail(extra[1]);
  await start({ socialProviders, registration: { ...registration, emails: [...registration.emails, ...extra.map(c => c.email)] } });
  const ids = [];
  for (const login of [...testers, standard]) {
    const client = await login(true);
    const me = await client.session.refresh();
    assert.ok(me.accountId);
    ids.push(me.accountId);
    await client.session.signOut();
  }
  assert.equal(new Set(ids).size, 6);
  const config = { socialProviders, plusPreviewAccountIds: ids.slice(0, 5), starterFirstPlan: true };
  await start(config);
  const planIds = [];
  for (const [index, login] of testers.entries()) {
    const client = await login(false);
    const me = await client.session.refresh();
    assert.equal(me.accountId, ids[index]);
    assert.deepEqual((await client.api.get('/v1/entitlements')).active, []);
    assert.deepEqual(await client.api.get('/v1/me/plus-preview'), {
      accountId: me.accountId, eligible: true, skipped: false, requiresPlus: true,
    });
    await assert.rejects(client.api.get(plans), { status: 402, code: 'subscription_required' });
    const button = {}, message = {};
    const panel = { isConnected: true, hidden: true, querySelector: s => s === '#skip-payment' ? button : message };
    let granted;
    const offered = await offerPreview(client.api, me.accountId, panel, value => { granted = value; });
    assert.equal(offered, true);
    await button.onclick();
    assert.equal(granted?.accountId, me.accountId);
    assert.deepEqual(granted.active, ['form_plus']);
    assert.deepEqual(granted.grants.map(g => g.source), ['preview']);
    const plan = await createFirstPlan(client, me);
    planIds.push(plan.id);
    await client.session.signOut();
  }
  assert.equal(new Set(planIds).size, 5);
  await start(config);
  for (const [index, login] of testers.entries()) {
    const { api, session } = await login(false);
    assert.deepEqual(await api.get('/v1/me/plus-preview'), { accountId: ids[index], eligible: true, skipped: true });
    assert.deepEqual((await api.get(plans)).items.map(plan => plan.id), [planIds[index]]);
    await session.signOut();
  }
  const { api } = await standard(false);
  assert.deepEqual(await api.get('/v1/me/plus-preview'), { accountId: ids[5], eligible: false, skipped: false });
  assert.deepEqual((await api.get('/v1/entitlements')).active, []);
});
