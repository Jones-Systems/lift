// The release policy in app.config.js, applied the way Expo loads it (app.config.ts -> scripts/ship-config.cjs).
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { expo: base } = require('../app.json');
const { formShipConfig } = require('./ship-config.cjs');

const app = path.resolve(__dirname, '..');
const RELEASE = { FORM_BUILD_PROFILE: 'release', EXPO_PUBLIC_FORM_API_URL: 'https://api.example.com' };
const node = (args, settings = {}) => {
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !key.startsWith('FORM_') && !key.startsWith('EXPO_PUBLIC_')));
  return execFileSync(process.execPath, args, { cwd: app, env: { ...env, ...settings }, encoding: 'utf8' });
};
const expoConfig = settings => JSON.parse(node(
  ['-e', "console.log(JSON.stringify(require('expo/config').getConfig(process.cwd()).exp))"], settings));

test('development is app.json, with no variables or with the disabled loopback API', () => {
  for (const env of [{}, { FORM_BUILD_PROFILE: '' }, { FORM_BUILD_PROFILE: 'development', EXPO_PUBLIC_FORM_API_URL: 'http://127.0.0.1:9' }]) {
    assert.deepEqual(formShipConfig(base, env), base);
  }
});

test('Expo applies the release policy and the ship identifiers together', () => {
  const config = expoConfig({ ...RELEASE, FORM_IOS_BUILD_NUMBER: '42', FORM_BUILD_SHA: 'abc123456789' });
  assert.equal(config.ios.buildNumber, '42');
  assert.equal(config.extra.buildSha, 'abc123456789');
  assert.equal(config.ios.bundleIdentifier, base.ios.bundleIdentifier, 'the beta uses the existing app record');
  assert.equal(config.scheme, base.scheme, 'the API trusts this scheme as an origin');
  assert.ok(config.ios.privacyManifests);
  assert.equal(formShipConfig(base, { ...RELEASE, FORM_IOS_BUNDLE_ID: 'org.example.form' }).ios.bundleIdentifier, 'org.example.form');
});

test('release drops private-service, Health and HTTP settings and changes nothing else', () => {
  const before = structuredClone(base);
  const release = formShipConfig(base, RELEASE);
  assert.deepEqual(base, before);
  const { NSLocalNetworkUsageDescription, NSHealthShareUsageDescription, ...kept } = base.ios.infoPlist;
  assert.ok(NSLocalNetworkUsageDescription && NSHealthShareUsageDescription);
  const { privacyManifests, ...ios } = release.ios;
  assert.deepEqual({ ...release, ios }, { ...base, slug: 'form',
    ios: { ...base.ios, infoPlist: { ...kept,
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false } } },
    plugins: [...base.plugins, './plugins/without-form-health.js'] });
  assert.doesNotMatch(JSON.stringify(release.ios.infoPlist), /private|family|Apple Health/i);
  const withException = structuredClone(base);
  withException.ios.infoPlist.NSAppTransportSecurity.NSExceptionDomains = { 'host.example': { NSExceptionAllowsInsecureHTTPLoads: true } };
  assert.deepEqual(formShipConfig(withException, RELEASE), release);
});

test('release requires an exact public HTTPS API origin', () => {
  const privateHost = ['example', 'ts', 'net'].join('.');
  for (const origin of [undefined, '', 'not a url', 'http://api.example.com', 'http://127.0.0.1:9', 'https://127.0.0.1',
    `https://${privateHost}`, `https://service.${privateHost}:8443`,
    'https://[::1]', 'https://localhost:8443', 'https://localhost.', 'https://server', 'https://form.local',
    'https://user:pw@api.example.com', 'https://api.example.com/v1', 'https://api.example.com/?x=1']) {
    assert.throws(() => formShipConfig(base, { ...RELEASE, EXPO_PUBLIC_FORM_API_URL: origin }), /^Error: Form app config: /, origin);
  }
  for (const origin of ['https://api.example.com', 'https://api.example.com/', 'https://api.example.com:8443']) {
    assert.doesNotThrow(() => formShipConfig(base, { ...RELEASE, EXPO_PUBLIC_FORM_API_URL: origin }), origin);
  }
  assert.throws(() => formShipConfig(base, { FORM_BUILD_PROFILE: 'production' }), /FORM_BUILD_PROFILE/);
});

test('the privacy manifest declares no tracking and covers every reason category the linked packages declare', () => {
  const manifest = formShipConfig(base, RELEASE).ios.privacyManifests;
  assert.equal(manifest.NSPrivacyTracking, false);
  assert.deepEqual(manifest.NSPrivacyTrackingDomains, []);
  const declared = new Set(manifest.NSPrivacyAccessedAPITypes.map(entry => entry.NSPrivacyAccessedAPIType));
  const { globSync, readFileSync } = require('node:fs');
  const sources = globSync('node_modules/{expo-*,react-native}/**/PrivacyInfo.xcprivacy', { cwd: app });
  assert.ok(sources.length > 0);
  for (const file of sources) {
    for (const [category] of readFileSync(path.join(app, file), 'utf8').matchAll(/NSPrivacyAccessedAPICategory\w+/g)) {
      assert.ok(declared.has(category), `${file} needs ${category}`);
    }
  }
  for (const entry of manifest.NSPrivacyCollectedDataTypes) {
    assert.equal(entry.NSPrivacyCollectedDataTypeLinked, true);
    assert.equal(entry.NSPrivacyCollectedDataTypeTracking, false);
    assert.deepEqual(entry.NSPrivacyCollectedDataTypePurposes, ['NSPrivacyCollectedDataTypePurposeAppFunctionality']);
  }
});

test('the release Podfile excludes form-health and nothing else', async () => {
  const applied = require('../plugins/without-form-health.js')({ name: 'Form', slug: 'form' });
  const patch = contents => applied.mods.ios.podfile({ modRequest: {}, modResults: { contents } })
    .then(result => result.modResults.contents);
  const template = execFileSync('tar', ['-xOzf', path.join(app, 'node_modules/expo/template.tgz'), 'package/ios/Podfile'],
    { encoding: 'utf8' });
  const patched = await patch(template);
  assert.equal(patched, template.replace('use_expo_modules!', "use_expo_modules!(exclude: ['form-health'])"));
  assert.equal(await patch(patched), patched, 'a repeated prebuild is stable');
  await assert.rejects(patch('target "Form" do\nend\n'), /use_expo_modules!/);

  // The same option CocoaPods passes to autolinking.
  const modules = (...extra) => JSON.parse(node(['-e', "require('expo/bin/autolinking')", 'expo-modules-autolinking',
    'resolve', '--platform', 'apple', '--json', ...extra])).modules.map(entry => entry.packageName);
  const all = modules();
  assert.ok(all.includes('form-health'));
  assert.deepEqual(modules('--exclude', 'form-health'), all.filter(name => name !== 'form-health'));
});

test('the release check names independent problems without loading overlays or printing values', () => {
  const { checkRelease } = require('./check-release.cjs');
  const marker = 'private-test-value';
  const report = checkRelease({ FORM_PRIVATE_OVERLAY_FILE: marker, EXPO_PUBLIC_FORM_API_URL: marker,
    FORM_SITE_URL: marker, EXPO_PUBLIC_FORM_MEMBERSHIP: marker, EXPO_PUBLIC_FORM_APPLE_HEALTH: '1' });
  for (const key of ['FORM_BUILD_PROFILE', 'FORM_PRIVATE_OVERLAY_FILE', 'EXPO_PUBLIC_FORM_API_URL', 'FORM_SITE_URL',
    'EXPO_PUBLIC_FORM_MEMBERSHIP', 'EXPO_PUBLIC_FORM_APPLE_HEALTH']) assert.ok(report.missing.some(text => text.includes(key)), key);
  assert.ok(!JSON.stringify(report).includes(marker));
});

test('the release check distinguishes unknown, gated and usable starter APIs', () => {
  const { checkRelease } = require('./check-release.cjs');
  const env = { ...RELEASE, FORM_SITE_URL: 'https://form.example.com', FORM_IOS_BUILD_NUMBER: '12' };
  const server = { check: 'startup-config-preflight', valid: true, registration: 'open', credentialMailConfigured: true,
    starterPlanEnabled: true, accountDeletionConfigured: true, accountExportEnabled: true };
  assert.ok(checkRelease(env).review.some(note => note.includes('unverified')));
  assert.ok(checkRelease(env, { valid: true }).missing.length);
  assert.deepEqual(checkRelease(env, server).missing, []);
  for (const field of ['webRootConfigured', 'formPlusRequired']) {
    const result = checkRelease(env, { ...server, [field]: true, starterPlanEnabled: false,
      accountDeletionConfigured: false, credentialMailConfigured: false, registration: 'closed' });
    for (const term of ['Form Plus', 'FORM_STARTER_FIRST_PLAN', 'account deletion', 'recovery', 'registration'])
      assert.ok(result.missing.some(issue => issue.includes(term)), term);
  }
});

test('release CLI exits nonzero for missing settings or invalid input without echoing values', () => {
  const run = (input, env = {}) => require('node:child_process').spawnSync(
    process.execPath, ['scripts/check-release.cjs', '--server-check'], { cwd: app, env, input, encoding: 'utf8' });
  const marker = 'this-must-never-appear';
  const failed = run(marker, { FORM_SITE_URL: marker, FORM_PRIVATE_OVERLAY_FILE: marker });
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /FORM_SITE_URL/);
  assert.match(failed.stdout, /--check-config/);
  assert.ok(!(failed.stdout + failed.stderr).includes(marker));
  assert.equal(run(JSON.stringify({ check: 'startup-config-preflight', valid: true, registration: 'open',
    starterPlanEnabled: true, credentialMailConfigured: true, accountDeletionConfigured: true }),
  { ...RELEASE, FORM_SITE_URL: 'https://form.example.com' }).status, 0);
});

test('a free release uses email and keeps only the permission copy for available features', () => {
  const env = { ...RELEASE, FORM_SITE_URL: 'https://form.example.com' };
  assert.deepEqual(formShipConfig(base, { ...env, FORM_FREE_RELEASE: 'false' }), formShipConfig(base, env));
  const free = { ...env, FORM_FREE_RELEASE: 'true' };
  assert.throws(() => formShipConfig(base, { ...free, FORM_PRIVATE_OVERLAY_FILE: 'never-open' }), /FORM_FREE_RELEASE/);
  assert.throws(() => formShipConfig(base, { FORM_FREE_RELEASE: 'true' }), /FORM_BUILD_PROFILE/);
  const config = expoConfig(free);
  assert.equal(config.extra.freeRelease, true);
  assert.equal(config.extra.siteUrl, env.FORM_SITE_URL);
  assert.equal(config.ios.usesAppleSignIn, false);
  assert.deepEqual(config.plugins.find(plugin => plugin[0] === 'expo-secure-store'), ['expo-secure-store', { faceIDPermission: false }]);
  assert.doesNotMatch(JSON.stringify(config.plugins), /apple-authentication|google-sign-in|facebook-sign-in|WebRTC/);
  assert.doesNotMatch(JSON.stringify(config.ios.privacyManifests), /PhoneNumber/);
  const plist = config.ios.infoPlist;
  assert.deepEqual(Object.keys(plist).filter(key => key.endsWith('UsageDescription')).sort(), [
    'NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription', 'NSSpeechRecognitionUsageDescription',
  ]);
  assert.doesNotMatch(plist.NSCameraUsageDescription, /photos|scan/i);

  // Expo can apply entitlement mods even for plugins omitted from app.json.
  const generated = JSON.parse(node([require.resolve('expo/bin/cli'), 'config', '--type', 'introspect', '--json'],
    { ...free, EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' }))._internal.modResults.ios;
  assert.deepEqual(generated.entitlements, {});
  const prompts = info => Object.keys(info).filter(key => key.endsWith('UsageDescription')).sort();
  assert.deepEqual(prompts(generated.infoPlist), prompts(plist));
});

test('free release needs matching preflight evidence and rejects paid or hidden features', () => {
  const { checkRelease } = require('./check-release.cjs');
  const env = { ...RELEASE, FORM_SITE_URL: 'https://form.example.com', FORM_FREE_RELEASE: 'true' };
  const server = { check: 'startup-config-preflight', valid: true, freeRelease: true, formPlusRequired: false,
    webRootConfigured: true, registration: 'open', credentialMailConfigured: true, starterPlanEnabled: true,
    accountDeletionConfigured: true, accountDeletionAccepting: true, promosConfigured: false, applePurchasesConfigured: false,
    appleSignInConfigured: false, googleConfigured: false, phoneConfigured: false, grokTranscriptionConfigured: false,
    runtimeModulesConfigured: false };
  assert.deepEqual(checkRelease(env, server).missing, []);
  assert.match(checkRelease(env).missing.join(' '), /--server-check/);
  assert.match(checkRelease({ ...env, FORM_REQUIRE_SUBSCRIPTION: 'true' }, server).missing.join(' '), /FORM_REQUIRE_SUBSCRIPTION/);
  for (const [key, value] of Object.entries({ FORM_FREE_RELEASE: 'yes', EXPO_PUBLIC_FORM_MEMBERSHIP: 'private-value',
    EXPO_PUBLIC_FORM_APPLE_HEALTH: '1', EXPO_PUBLIC_FORM_GUIDED_PHOTOS: '1', EXPO_PUBLIC_FORM_ACTIVITY: '1',
    EXPO_PUBLIC_FORM_ADAPTIVE_COACH: '1', EXPO_PUBLIC_FORM_ADAPTIVE_CHANGES: '1' })) {
    const invalid = { ...env, [key]: value };
    assert.throws(() => formShipConfig(base, invalid), new RegExp(key));
    const issues = checkRelease(invalid, server).missing.join(' ');
    assert.match(issues, new RegExp(key));
    assert.doesNotMatch(issues, /private-value/);
  }
  for (const [field, value] of Object.entries({ freeRelease: undefined, formPlusRequired: true, starterPlanEnabled: false,
    webRootConfigured: false, registration: 'allowlist', credentialMailConfigured: false, accountDeletionAccepting: false,
    applePurchasesConfigured: true, plusPreviewConfigured: true, promosConfigured: true, webTestCommerce: {},
    phoneConfigured: true, googleConfigured: true, appleSignInConfigured: true, facebookConfigured: true,
    runtimeModulesConfigured: true, grokTranscriptionConfigured: true }))
    assert.ok(checkRelease(env, { ...server, [field]: value }).missing.length, field);
  assert.ok(checkRelease({ ...env, FORM_FREE_RELEASE: 'false' }, server).missing.length);
});
