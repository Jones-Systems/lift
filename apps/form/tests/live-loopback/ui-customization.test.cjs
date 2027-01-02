const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { mkdtempSync, realpathSync, rmSync } = require('node:fs');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { loader } = require('../../src/integration/tests/fixtures/authenticated-runtime.cjs');
const api = createRequire(require.resolve('../../../../services/api/package.json'));
const { createAdaptorServer } = api('@hono/node-server');
const { v1, v2 } = api('./tests/fixtures/ui-customization-v2.json');
const client = loader()('api/transport');
const load = loader({ 'api/client.ts': client });
const { FormResources } = load('api/resources');
const { captureAccountSession } = load('integration/accountSession');
const { customizationSession } = load('features/shared/customization/session');
const { resolveTheme } = load('features/shared/customization/resolver');
const { themePresets } = load('features/shared/customization/tokens');
const path = '/v1/me/ui-customization', versioned = path + '?version=2';

test('Studio cookie saves survive restart, conflict resolution, offline reads and workout deferral on two phones', async t => {
  const { createServer } = await import('../../../../services/api/dist/src/server.js');
  const { createTransport } = await import('../../../form-website/live/browser/transport.mjs');
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'layout-sync-'));
  let server;
  const listener = createAdaptorServer({ fetch: (request, env) => server.handleRequest(request, env.incoming.socket.remoteAddress) });
  t.after(async () => {
    if (listener.listening) await new Promise(resolve => listener.close(resolve));
    await server?.close();
    rmSync(root, { recursive: true, force: true });
  });
  listener.listen(0, 'localhost');
  await once(listener, 'listening');
  const baseURL = 'http://localhost:' + listener.address().port;
  const email = 'sync@synthetic.invalid', password = randomBytes(24).toString('hex');
  const options = { baseURL, dbPath: join(root, 'layout.sqlite'), secret: randomBytes(48).toString('hex'),
    registration: { mode: 'allowlist', emails: [email] } };
  server = await createServer(options);
  let cookie = '';
  const studio = createTransport({ fetchImpl: async (url, init) => {
    assert.equal(init.credentials, 'include');
    init.headers.set('origin', baseURL);
    if (cookie) init.headers.set('cookie', cookie);
    const response = await fetch(baseURL + url, init);
    if (!cookie) cookie = response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    return response;
  } });
  const { issueSignupCode } = await import('../../../../services/api/dist/src/credentials/signup.js');
  const otp = await issueSignupCode(server.db, email, options.secret);
  await studio.post('/api/auth/sign-up/email', { name: 'Member', email, password, otp });
  assert.ok(cookie);
  const initial = await studio.get(versioned);
  assert.equal(initial.derived, true);
  await studio.put(versioned, { expectedRevision: initial.revision, config: v2 }, { idempotencyKey: randomUUID() });
  async function device() {
    const transport = new client.FormTransport(baseURL, { load: async () => null, save: async () => {}, clear: async () => {} },
      (url, init) => {
        // Node sends browser Fetch Metadata on sign-in, so the API also requires a matching origin.
        const headers = new Headers(init.headers);
        headers.set('origin', baseURL);
        return fetch(url, { ...init, headers });
      });
    await transport.signIn(email, password);
    const resources = new FormResources(transport);
    const { accountId } = await resources.account();
    const scope = captureAccountSession(resources, { accountId, sessionGeneration: randomUUID(), isCurrentSession: () => true });
    const layouts = [];
    const session = customizationSession(scope.resources, scope.isCurrentSession, config => layouts.push(config), () => {});
    return { layouts, refresh: () => session.refresh('basic'), hold: session.setWorkoutOpen };
  }
  const first = await device();
  await first.refresh();
  assert.deepEqual(first.layouts, [v2]);
  assert.equal(resolveTheme(first.layouts[0].theme).primary, v2.theme.colors.primary);
  await server.close();
  server = await createServer(options);
  const second = await device();
  await second.refresh();
  assert.deepEqual(second.layouts, [v2]);
  first.hold(true);
  const old = await studio.get(path);
  assert.deepEqual(old.config, v1);
  const coach = { ...v1.coach, inputDefault: 'text' };
  await studio.put(path, { expectedRevision: old.revision, config: { ...v1, coach } });
  await assert.rejects(studio.put(versioned, { expectedRevision: old.revision, config: v2 }), { status: 409, code: 'stale_revision' });
  const latest = await studio.get(versioned);
  assert.deepEqual(latest.config, { ...v2, coach });
  const appearance = { experience: 'clinical', figure: 'illustrated', lettering: 'casual' };
  const merged = { ...latest.config, appearance };
  await studio.put(versioned, { expectedRevision: latest.revision, config: merged });
  await first.refresh();
  assert.deepEqual(first.layouts, [v2]);
  first.hold(false);
  assert.deepEqual(first.layouts, [v2, merged]);
  let revision = latest.revision + 1;
  for (const [preset, palette] of Object.entries(themePresets)) {
    const theme = { ...initial.config.theme, preset };
    await studio.patch(versioned, { expectedRevision: revision++, theme });
    await second.refresh();
    const accepted = second.layouts.at(-1);
    assert.deepEqual(accepted, { ...merged, theme });
    assert.equal(resolveTheme(accepted.theme).primary, palette.primary);
  }
  await new Promise(resolve => listener.close(resolve));
  await first.refresh();
  assert.deepEqual(first.layouts, [v2, merged]);
});
