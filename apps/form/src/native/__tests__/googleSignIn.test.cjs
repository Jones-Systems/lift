const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const withGoogle = require('../../../modules/form-google-sign-in/app.plugin.js');

const nonce = Buffer.alloc(32, 0xfb).toString('base64url');
const token = 'synthetic.payload.signature';
function compile(file) {
  const filename = join(__dirname, file);
  return transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  });
}
function load(source, dependencies) {
  const exports = {};
  new Function('require', 'exports', source)(name => {
    assert.ok(Object.hasOwn(dependencies, name), name);
    return dependencies[name];
  }, exports);
  return exports;
}
const compiled = compile('../googleSignIn.ts');
const apiSource = compile('../../api/googleSignIn.ts');
const transport = load(compile('../../api/transport.ts'), {});
const authentication = { apple: { status: 'configured_unverified' },
  google: { status: 'configured_unverified', nativeChallenge: 'nonce-v1' } };

function adapter(native, { platform = 'ios', expoGo = false } = {}) {
  const exports = {};
  const probes = [];
  const listeners = new Set(), timers = new Set();
  const AppState = {
    currentState: 'active',
    addEventListener(event, callback) {
      assert.equal(event, 'change');
      listeners.add(callback);
      return { remove: () => listeners.delete(callback) };
    },
    change(state) {
      this.currentState = state;
      for (const listener of listeners) listener(state);
    },
  };
  function schedule(callback, delay) {
    const timer = { callback, delay };
    timers.add(timer);
    return timer;
  }
  new Function('require', 'exports', 'setTimeout', 'clearTimeout', compiled)(name => {
    if (name === 'react-native') return { AppState, Platform: { OS: platform } };
    assert.equal(name, 'expo');
    return {
      isRunningInExpoGo: () => expoGo,
      requireOptionalNativeModule: moduleName => { probes.push(moduleName); return native; },
    };
  }, exports, schedule, timer => timers.delete(timer));
  return { ...exports, probes, AppState, listeners, timers };
}

test('Google is inert off iOS, in Expo Go, and with absent, incomplete or unconfigured modules', async () => {
  let requests = 0;
  const requestIdentity = async () => { requests++; return token; };
  const ready = { isAvailable: () => true, requestIdentity };
  for (const env of [{ platform: 'web' }, { platform: 'android' }, { expoGo: true }]) {
    const google = adapter(ready, env);
    assert.equal(google.googleSignInAvailable(), false);
    await assert.rejects(google.requestGoogleIdentity(nonce), /unavailable/);
    assert.deepEqual(google.probes, []);
  }
  for (const native of [null, { isAvailable: () => true }, { isAvailable: () => false, requestIdentity },
    { isAvailable: () => { throw new Error('synthetic'); }, requestIdentity }]) {
    const google = adapter(native);
    assert.equal(google.googleSignInAvailable(), false);
    await assert.rejects(google.requestGoogleIdentity(nonce), /unavailable/);
  }
  assert.equal(requests, 0);
});

test('Google forwards the unchanged canonical nonce only on request and exposes only an ID token or cancellation', async () => {
  const calls = [];
  const google = adapter({
    isAvailable: () => true,
    requestIdentity: async value => { calls.push(value); return calls.length === 1 ? token : null; },
  });
  assert.equal(google.googleSignInAvailable(), true);
  assert.deepEqual(google.probes, ['FormGoogleSignIn']);
  for (const invalid of [null, '', nonce + '=', nonce.slice(1), nonce.slice(0, 42) + 'B', nonce.replace(/./, '/')]) {
    await assert.rejects(google.requestGoogleIdentity(invalid), /challenge/);
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(await google.requestGoogleIdentity(nonce), { token });
  const another = Buffer.alloc(32, 0xff).toString('base64url');
  assert.equal(await google.requestGoogleIdentity(another), null);
  assert.deepEqual(calls, [nonce, another]);
});

test('Google rejects malformed proofs and never forwards raw errors or treats rejected calls as cancellations', async () => {
  for (const value of [undefined, '', 'opaque', 'a..b', token + ' ', 'a.b.' + 'x'.repeat(16000), { token }]) {
    const google = adapter({ isAvailable: () => true, requestIdentity: async () => value });
    await assert.rejects(google.requestGoogleIdentity(nonce), { message: 'Invalid Google sign-in response.' });
  }
  const google = adapter({ isAvailable: () => true, requestIdentity: async () => {
    throw Object.assign(new Error(token), { code: -5 });
  } });
  await assert.rejects(google.requestGoogleIdentity(nonce), { message: 'Google sign-in failed.' });
});

// Exercise the actual bridge adapter and exchange boundary without provider or network access.
function signInFixture() {
  const requests = [], exchanged = [];
  const google = adapter({
    isAvailable: () => true,
    requestIdentity(value) {
      const result = Promise.withResolvers();
      requests.push({ nonce: value, ...result });
      return result.promise;
    },
  });
  let sequence = 0;
  const formApi = {
    usesHttps: true,
    captureAuthContext: () => ({ isCurrent: () => true }),
    googleChallenge: async () => ({ nonce: Buffer.alloc(32, ++sequence).toString('base64url') }),
    signInIdentity: async (provider, proof) => { exchanged.push({ provider, ...proof }); },
  };
  const api = load(apiSource, {
    '../native/googleSignIn': google,
    './client': { ApiError: transport.ApiError, formApi },
    './resources': { formResources: { capabilities: async () => ({ authentication }) } },
    './transport': transport,
    'expo-apple-authentication': { isAvailableAsync: async () => true },
  });
  return { ...google, ...api, requests, exchanged, formApi };
}

test('a lock releases the sign-in screen even if Google never completes, without starting a second session', async t => {
  const f = signInFixture();
  const React = require('react');
  const root = require('test-renderer').createRoot();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'IS_REACT_ACT_ENVIRONMENT');
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  t.after(async () => {
    try { await React.act(async () => root.unmount()); }
    finally {
      if (previous) Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previous);
      else delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    }
  });
  const buttons = Promise.withResolvers();
  let buttonLoads = 0;
  const { AuthFlow } = load(compile('../../features/auth/AuthFlow.tsx'), {
    react: React, 'react/jsx-runtime': require('react/jsx-runtime'),
    'react-native': { AppState: f.AppState, View: 'View' },
    '../../integration/authSession': load(compile('../../integration/authSession.ts'), { '../api/transport': transport }),
    '../../api/client': transport, '../../api/transport': transport, '../../api/phoneSignIn': {},
    '../shared/BuildInfo': { BuildInfo: () => null, isDisabledApiBase: () => false },
    '../shared/commands': {}, '../shared/tokens': { t: { space: {} } },
    '../shared/copy': load(compile('../../features/shared/copy.ts'), { '../../api/client': transport }),
    '../shared/BuildInfo': { BuildInfo: () => null, isDisabledApiBase: () => false },
    '../shared/ui': new Proxy({}, { get: (_, name) => name }),
    './authForm': load(compile('../../features/auth/authForm.ts'), {}),
    './authMotion': {},
    './NativeSignInButtons': { loadNativeSignInButtons: () => { buttonLoads++; return buttons.promise; } },
  });
  const apple = Promise.withResolvers();
  let authenticated = 0;
  const entry = {
    resources: { api: f.formApi },
    identity: { google: f.signInWithGoogle, apple: () => apple.promise },
    notice: 'You were signed out.',
    onAuthenticated: () => authenticated++,
  };
  const show = authentication => React.act(async () => {
    root.render(React.createElement(AuthFlow, { ...entry, capabilities: { authentication } }));
  });
  const nodes = type => root.container.queryAll(node => node.type === type);
  const props = type => nodes(type)[0].props;
  const press = provider => React.act(async () => { void props('NativeButtons').onPress(provider); });
  await show({ ...authentication, google: { status: authentication.google.status } });
  assert.equal(buttonLoads, 0);
  assert.equal(props('OutlineAction').testID, 'a-signin-apple');
  await show(authentication);
  assert.equal(buttonLoads, 1);
  assert.equal(props('Title').text, 'Step onto the mat.');
  assert.equal(props('Notice').captureId, 'a-signin-notice');
  assert.equal(nodes('NativeButtons').length, 0);
  assert.equal(nodes('OutlineAction').length, 1);
  assert.equal(props('OutlineAction').testID, 'a-signin-apple');
  assert.equal(props('PlainAction').captureId, 'a-signin-email-link');
  await React.act(async () => { buttons.resolve('NativeButtons'); });
  assert.equal(nodes('OutlineAction').length, 0);
  await press('google');
  assert.equal(nodes('Notice').length, 0);
  assert.equal(props('NativeButtons').active, 'google');
  assert.equal(f.requests.length, 1);
  await React.act(async () => { f.AppState.change('background'); f.AppState.change('active'); });
  assert.equal(props('NativeButtons').active, null);
  assert.equal(nodes('Notice').length, 1);
  assert.equal(props('Notice').captureId, 'a-signin-error');
  assert.match(props('Notice').text, /interrupted.*email.*reopen/i);
  assert.equal(f.listeners.size, 1); // Only the root auth lifecycle remains.
  assert.equal(f.timers.size, 0);
  await press('google');
  assert.equal(f.requests.length, 1);
  assert.equal(props('NativeButtons').active, null);
  assert.equal(authenticated, 0);
  assert.deepEqual(f.exchanged, []);
  await press('apple');
  assert.equal(props('NativeButtons').active, 'apple');
  await React.act(async () => { apple.resolve(); });
  assert.equal(authenticated, 1);
});

test('a missing lifecycle signal and missing SDK reply are bounded by the challenge lifetime', async () => {
  const f = signInFixture();
  const pending = f.signInWithGoogle();
  await new Promise(setImmediate);
  const [expiry] = f.timers;
  assert.equal(expiry.delay, 300_000);
  expiry.callback();
  await assert.rejects(pending, { code: 'google_interrupted' });
  assert.equal(f.listeners.size, 0);
  assert.equal(f.timers.size, 0);
  await assert.rejects(f.signInWithGoogle(), { code: 'google_interrupted' });
  assert.equal(f.requests.length, 1);
  assert.deepEqual(f.exchanged, []);
});

test('discard a late Google proof, then accept only a fresh attempt across normal inactive and active events', async () => {
  const f = signInFixture();
  const first = f.signInWithGoogle();
  await new Promise(setImmediate);
  const [staleListener] = f.listeners, [staleDeadline] = f.timers;
  f.AppState.change('background');
  f.AppState.change('active');
  await assert.rejects(first, { code: 'google_interrupted' });
  f.requests[0].resolve('discard.this.proof');
  await new Promise(setImmediate);
  assert.deepEqual(f.exchanged, []);

  const second = f.signInWithGoogle();
  await new Promise(setImmediate);
  assert.equal(f.requests.length, 2);
  assert.notEqual(f.requests[1].nonce, f.requests[0].nonce);
  staleListener('background');
  staleDeadline.callback();
  f.AppState.change('inactive');
  f.AppState.change('active');
  await assert.rejects(f.signInWithGoogle(), { code: 'google_interrupted' });
  assert.equal(f.requests.length, 2);
  f.requests[1].resolve(token);
  await second;
  assert.deepEqual(f.exchanged, [{ provider: 'google', nonce: f.requests[1].nonce, token }]);
  assert.equal(f.listeners.size, 0);
  assert.equal(f.timers.size, 0);
});

test('native interruption stays distinct from cancellation without exposing SDK details', async () => {
  const f = signInFixture();
  const pending = f.signInWithGoogle();
  await new Promise(setImmediate);
  f.requests[0].reject(Object.assign(new Error(token), { code: 'google_interrupted' }));
  await assert.rejects(pending, { code: 'google_interrupted', message: 'Google sign-in was interrupted.' });
  assert.deepEqual(f.exchanged, []);
  assert.equal(f.listeners.size, 0);
  assert.equal(f.timers.size, 0);
});

const clients = {
  iosClientId: '1234567890-syntheticios.apps.googleusercontent.com',
  webClientId: '1234567890-syntheticweb.apps.googleusercontent.com',
};
const scheme = 'com.googleusercontent.apps.1234567890-syntheticios';

// Run Expo's real mod chain in memory, without filesystem providers or a generated iOS project.
async function prebuild(options, { plist = {}, properties = {} } = {}) {
  const { mods } = withGoogle({}, options);
  return {
    plist: (await mods.ios.infoPlist({ modResults: plist, modRequest: {} })).modResults,
    properties: (await mods.ios.podfileProperties({ modResults: properties, modRequest: {} })).modResults,
  };
}

test('Google provisioning is opt-in, repeatable and reversible without disturbing other iOS URL handlers', async () => {
  const original = {
    plist: { CFBundleURLTypes: [{ CFBundleURLSchemes: ['example'] }], unrelated: true },
    properties: { existing: 'true' },
  };
  assert.deepEqual(await prebuild(undefined, structuredClone(original)), original);
  const configured = await prebuild(clients, structuredClone(original));
  assert.deepEqual(configured, {
    plist: {
      unrelated: true, FormGoogleSignIn: true,
      GIDClientID: clients.iosClientId, GIDServerClientID: clients.webClientId,
      CFBundleURLTypes: [...original.plist.CFBundleURLTypes, { CFBundleURLName: 'FormGoogleSignIn', CFBundleURLSchemes: [scheme] }],
    },
    properties: { existing: 'true', 'form.googleSignIn': 'true' },
  });
  assert.deepEqual(await prebuild(clients, structuredClone(configured)), configured);
  assert.deepEqual(await prebuild({}, configured), original);
  const shared = { plist: { CFBundleURLTypes: [{ CFBundleURLSchemes: ['example', scheme] }] }, properties: {} };
  const reused = await prebuild(clients, structuredClone(shared));
  assert.deepEqual(reused.plist.CFBundleURLTypes, shared.plist.CFBundleURLTypes);
  assert.deepEqual(await prebuild(undefined, reused), shared);
});

test('Google provisioning rejects incomplete, ambiguous or extra inputs without exposing their values', async () => {
  for (const options of [
    null, [], { iosClientId: clients.iosClientId }, { webClientId: clients.webClientId },
    { ...clients, webClientId: clients.iosClientId }, { ...clients, webClientId: '123-other.apps.googleusercontent.com' },
    { ...clients, iosClientId: clients.iosClientId + '.example' }, { ...clients, webClientId: '\n' + clients.webClientId },
    { ...clients, clientSecret: 'synthetic' }, { ...clients, scheme: 'example' },
  ]) {
    assert.throws(() => withGoogle({}, options), error =>
      /options object|public iosClientId and webClientId/.test(error.message) && !error.message.includes('synthetic'));
  }
  await assert.rejects(prebuild(clients, { plist: { GIDClientID: 'other' } }), /conflicts/);
});
