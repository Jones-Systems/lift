const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const withFacebook = require('../../../modules/form-facebook-sign-in/app.plugin.js');

const nonce = Buffer.alloc(32, 0xfb).toString('base64url');
const proof = 'synthetic.payload.signature';
const filename = join(__dirname, '../facebookSignIn.ts');
const compiled = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
});

function adapter(native, { platform = 'ios', expoGo = false } = {}) {
  const exports = {}, probes = [], listeners = new Set(), timers = new Set();
  const AppState = {
    currentState: 'active',
    addEventListener(event, listener) {
      assert.equal(event, 'change');
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
    change(state) {
      this.currentState = state;
      for (const listener of listeners) listener(state);
    },
  };
  new Function('require', 'exports', 'setTimeout', 'clearTimeout', compiled)(name => {
    if (name === 'react-native') return { AppState, Platform: { OS: platform } };
    assert.equal(name, 'expo');
    return {
      isRunningInExpoGo: () => expoGo,
      requireOptionalNativeModule: name => { probes.push(name); return native; },
    };
  }, exports, (callback, delay) => {
    const timer = { callback, delay };
    timers.add(timer);
    return timer;
  }, timer => timers.delete(timer));
  return { ...exports, probes, AppState, listeners, timers };
}

test('Facebook is inert off iOS, in Expo Go and without a fully provisioned module', async () => {
  let calls = 0;
  const ready = { isAvailable: () => true, requestIdentity: () => { calls++; return proof; } };
  for (const env of [{ platform: 'web' }, { platform: 'android' }, { expoGo: true }]) {
    const f = adapter(ready, env);
    assert.equal(f.facebookSignInAvailable(), false);
    await assert.rejects(f.requestFacebookIdentity(nonce), /unavailable/);
    assert.deepEqual(f.probes, []);
  }
  for (const native of [null, { isAvailable: () => true }, { ...ready, isAvailable: () => false },
    { ...ready, isAvailable: () => { throw new Error(proof); } }]) {
    const f = adapter(native);
    assert.equal(f.facebookSignInAvailable(), false);
    await assert.rejects(f.requestFacebookIdentity(nonce), /unavailable/);
  }
  assert.equal(calls, 0);
});

test('only a canonical challenge crosses the bridge and only a bounded identity proof or cancellation returns', async () => {
  const calls = [];
  let result = proof;
  const f = adapter({ isAvailable: () => true, requestIdentity: async value => { calls.push(value); return result; } });
  assert.equal(f.facebookSignInAvailable(), true);
  assert.deepEqual(f.probes, ['FormFacebookSignIn']);
  for (const invalid of [null, '', nonce + '=', nonce.slice(1), nonce.slice(0, -1) + 'B', nonce + '\n']) {
    await assert.rejects(f.requestFacebookIdentity(invalid), /Invalid Facebook sign-in challenge/);
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(await f.requestFacebookIdentity(nonce), { token: proof });
  assert.deepEqual(calls, [nonce]);
  result = null;
  assert.equal(await f.requestFacebookIdentity(nonce), null);
  for (result of [undefined, '', { token: proof }, 'access-token', 'bad..proof', 'x.y.z!', 'a.b.' + 'a'.repeat(15997)]) {
    await assert.rejects(f.requestFacebookIdentity(nonce), /Invalid Facebook sign-in response/);
  }
  assert.equal(f.listeners.size + f.timers.size, 0);
});

test('Facebook errors never carry SDK details and native interruptions remain distinct', async () => {
  for (const code of ['facebook_interrupted', 'other']) {
    const f = adapter({ isAvailable: () => true, requestIdentity: async () => {
      throw Object.assign(new Error(proof), { code });
    } });
    await assert.rejects(f.requestFacebookIdentity(nonce), code === 'facebook_interrupted'
      ? { code, message: 'Facebook sign-in was interrupted.' } : { message: 'Facebook sign-in failed.' });
    assert.equal(f.listeners.size + f.timers.size, 0);
  }
});

test('background and expiry release the screen but keep late SDK replies out of a new attempt', async () => {
  const requests = [];
  const f = adapter({ isAvailable: () => true, requestIdentity: () => {
    const result = Promise.withResolvers();
    requests.push(result);
    return result.promise;
  } });
  const interrupted = { code: 'facebook_interrupted' };
  for (const reason of ['background', 'timeout']) {
    const pending = f.requestFacebookIdentity(nonce);
    const [timer] = f.timers;
    assert.equal(timer.delay, 300_000);
    if (reason === 'background') f.AppState.change('background');
    else timer.callback();
    await assert.rejects(pending, interrupted);
    assert.equal(f.listeners.size + f.timers.size, 0);
    f.AppState.change('active');
    await assert.rejects(f.requestFacebookIdentity(nonce), interrupted);
    assert.equal(requests.length, 1);
    requests.pop().resolve('discard.this.proof');
    await new Promise(setImmediate);
  }
  const fresh = f.requestFacebookIdentity(Buffer.alloc(32, 1).toString('base64url'));
  f.AppState.change('inactive');
  f.AppState.change('active');
  requests.pop().resolve(proof);
  assert.deepEqual(await fresh, { token: proof });
});

const client = { appId: '123456789', clientToken: 'a'.repeat(32) };
const name = 'Form';
const other = { CFBundleURLSchemes: ['example'] };

async function prebuild(options, { plist = { CFBundleURLTypes: [other] }, properties = {}, pbx } = {}) {
  const { mods: { ios } } = withFacebook({ name }, options);
  const apply = async (mod, modResults) => (await mod({ modRequest: {}, modResults })).modResults;
  plist = await apply(ios.infoPlist, plist);
  properties = await apply(ios.podfileProperties, properties);
  // Exercise the real Expo Xcode template and round-trip serialization without installing any SDK.
  const project = require('xcode').project('project.pbxproj');
  project.hash = require('xcode/lib/parser/pbxproj').parse(pbx ?? execFileSync('tar', [
    '-xOzf', join(__dirname, '../../../node_modules/expo/template.tgz'), 'package/ios/HelloWorld.xcodeproj/project.pbxproj',
  ], { encoding: 'utf8' }));
  const updated = await apply(ios.xcodeproj, project);
  return { plist, properties, pbx: updated.writeSync() };
}

test('default prebuild leaves Meta out, enabled prebuild links the exact SDK and disabling removes its entries', async () => {
  assert.ok(require('../../../app.json').expo.plugins.includes('./modules/form-facebook-sign-in/app.plugin.js'));
  const original = await prebuild(undefined, { properties: { 'form.googleSignIn': 'true' } });
  assert.deepEqual(original.plist, { CFBundleURLTypes: [other] });
  assert.deepEqual(original.properties, { 'form.googleSignIn': 'true' });
  assert.doesNotMatch(original.pbx, /facebook/i);
  const enabled = await prebuild(client, structuredClone(original));
  assert.deepEqual(enabled.plist, {
    CFBundleURLTypes: [other, { CFBundleURLName: 'FormFacebookSignIn', CFBundleURLSchemes: ['fb' + client.appId] }],
    FormFacebookSignIn: true, FacebookAppID: client.appId, FacebookClientToken: client.clientToken,
    FacebookDisplayName: name, FacebookLoggingBehavior: [],
    FacebookAutoLogAppEventsEnabled: false, FacebookAdvertiserIDCollectionEnabled: false,
    FacebookCodelessDebugLogEnabled: false, FacebookSKAdNetworkReportEnabled: false,
    FBSDKAemAutoSetupEnabled: false, FBSDKAutoAppLinkEnabled: false,
    FBSDKAutoLogMetaDataEnabled: false, FBSDKAutoLogProductImprovementEnabled: false,
  });
  assert.deepEqual(enabled.properties, { ...original.properties, 'form.facebookSignIn': 'true' });
  const { project } = require('xcode/lib/parser/pbxproj').parse(enabled.pbx);
  const objects = project.objects;
  const root = objects.PBXProject[project.rootObject];
  const app = objects.PBXNativeTarget[root.targets[0].value];
  const [{ value: packageId }] = root.packageReferences;
  const sdk = objects.XCRemoteSwiftPackageReference[packageId];
  assert.equal(JSON.parse(sdk.repositoryURL), 'https://github.com/meta/facebook-ios-sdk.git');
  assert.equal(sdk.requirement.kind, 'exactVersion');
  assert.equal(sdk.requirement.version, '19.1.0');
  const frameworks = app.buildPhases.map(({ value }) => objects.PBXFrameworksBuildPhase[value]).find(Boolean);
  const linked = frameworks.files.map(({ value }) => objects.PBXBuildFile[value].productRef);
  const products = app.packageProductDependencies.map(({ value }) => {
    const product = objects.XCSwiftPackageProductDependency[value];
    assert.equal(product.package, packageId);
    assert.ok(linked.includes(value));
    return product.productName;
  });
  assert.deepEqual(products, ['FacebookCore', 'FacebookLogin']);
  assert.deepEqual(await prebuild(client, structuredClone(enabled)), enabled);
  assert.deepEqual(await prebuild({}, enabled), original);
});

test('incomplete, conflicting or unexpected Facebook settings fail without printing configuration values', async () => {
  for (const options of [
    null, [], { appId: client.appId }, { clientToken: client.clientToken }, { ...client, appId: 123 },
    { ...client, appId: '1x' }, { ...client, clientToken: 'invalid' }, { ...client, appSecret: 'synthetic' },
  ]) {
    assert.throws(() => withFacebook({}, options), error =>
      /options object|public Facebook/.test(error.message) && !error.message.includes(client.clientToken));
  }
  for (const plist of [{ FacebookAppID: 'other' }, { FacebookAutoLogAppEventsEnabled: true },
    { FacebookUrlSchemeSuffix: 'other' }, { CFBundleURLTypes: [{ CFBundleURLSchemes: ['fb' + client.appId] }] }]) {
    await assert.rejects(prebuild(client, { plist }), /conflicts/);
  }
});
