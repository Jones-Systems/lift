// The release policy in app.config.js, applied the way Expo loads it (app.config.ts -> scripts/ship-config.cjs).
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { expo: base } = require('../app.json');
const { formShipConfig } = require('./ship-config.cjs');

const app = path.resolve(__dirname, '..');
const RELEASE = { FORM_BUILD_PROFILE: 'release', FORM_SITE_URL: 'https://form.example', EXPO_PUBLIC_FORM_API_URL: 'https://api.example.com' };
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
  assert.equal(config.extra.siteUrl, RELEASE.FORM_SITE_URL);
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
  assert.deepEqual({ ...release, ios }, { ...base, slug: 'form', extra: { ...base.extra, siteUrl: RELEASE.FORM_SITE_URL },
    ios: { ...base.ios, infoPlist: { ...kept,
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false } } },
    plugins: [...base.plugins, './plugins/without-form-health.js'] });
  assert.doesNotMatch(JSON.stringify(release.ios.infoPlist), /private|family|Apple Health/i);
  const withException = structuredClone(base);
  withException.ios.infoPlist.NSAppTransportSecurity.NSExceptionDomains = { 'host.example': { NSExceptionAllowsInsecureHTTPLoads: true } };
  assert.deepEqual(formShipConfig(withException, RELEASE), release);
});

test('a public release needs the site for privacy, terms and support even with a valid API', () => {
  const apiOnly = { FORM_BUILD_PROFILE: 'release', EXPO_PUBLIC_FORM_API_URL: 'https://api.example.com' };
  assert.throws(() => formShipConfig(base, apiOnly), /FORM_SITE_URL/);
  for (const site of ['', '   ', 'http://form.example', 'https://form.example/privacy/']) {
    assert.throws(() => formShipConfig(base, { ...apiOnly, FORM_SITE_URL: site }), /FORM_SITE_URL/);
  }
  assert.equal(formShipConfig(base, { ...apiOnly, FORM_SITE_URL: 'https://form.example' }).extra.siteUrl, 'https://form.example');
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
