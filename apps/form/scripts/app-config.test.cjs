// Evaluates app.config.js the way Expo does (app.json's `expo` object as `config`) for development and release env.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const app = path.join(__dirname, '..');
const base = require(path.join(app, 'app.json')).expo;
const appConfig = require(path.join(app, 'app.config.js'));
const { formAppConfig, RELEASE_DEFAULTS, RELEASE_ATS } = appConfig;
const RELEASE = { FORM_BUILD_PROFILE: 'release', EXPO_PUBLIC_FORM_API_URL: 'https://api.form.example' };
const APPROVED_REASONS = {
  NSPrivacyAccessedAPICategoryUserDefaults: ['CA92.1'],
  NSPrivacyAccessedAPICategoryFileTimestamp: ['C617.1'],
  NSPrivacyAccessedAPICategorySystemBootTime: ['35F9.1'],
  NSPrivacyAccessedAPICategoryDiskSpace: ['E174.1'],
};

test('development output with no variables is exactly app.json, through the Expo entry point', () => {
  const before = structuredClone(base);
  assert.deepEqual(formAppConfig(base, {}), base);
  assert.deepEqual(formAppConfig(base, { FORM_BUILD_PROFILE: '' }), base);
  assert.deepEqual(base, before, 'the base config is not mutated');
  const names = ['FORM_BUILD_PROFILE', 'FORM_IOS_BUNDLE_ID', 'FORM_URL_SCHEME'];
  const saved = names.map(name => [name, process.env[name]]);
  try {
    for (const name of names) delete process.env[name];
    assert.deepEqual(appConfig({ config: base }), base);
  } finally {
    for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
  }
  // The simulator workflow and public checks build development with the disabled loopback API.
  assert.deepEqual(formAppConfig(base, { EXPO_PUBLIC_FORM_API_URL: 'http://127.0.0.1:9' }), base);
});

test('development keeps the local-network purpose string and ATS local networking', () => {
  const plist = formAppConfig(base, {}).ios.infoPlist;
  assert.equal(typeof plist.NSLocalNetworkUsageDescription, 'string');
  assert.equal(plist.NSAppTransportSecurity.NSAllowsLocalNetworking, true);
});

test('identifiers come from build variables in both profiles', () => {
  const env = { FORM_IOS_BUNDLE_ID: 'org.example.form.qa', FORM_URL_SCHEME: 'formqa' };
  for (const profile of [{}, RELEASE]) {
    const config = formAppConfig(base, { ...profile, ...env });
    assert.equal(config.ios.bundleIdentifier, 'org.example.form.qa');
    assert.equal(config.scheme, 'formqa');
  }
  const release = formAppConfig(base, RELEASE);
  assert.equal(release.ios.bundleIdentifier, RELEASE_DEFAULTS.bundleIdentifier);
  assert.equal(release.scheme, RELEASE_DEFAULTS.scheme);
  assert.notEqual(release.ios.bundleIdentifier, base.ios.bundleIdentifier, 'release does not reuse the development identifier');
});

test('malformed profiles and identifiers fail at config time', () => {
  for (const env of [{ FORM_BUILD_PROFILE: 'production' }, { FORM_IOS_BUNDLE_ID: 'form' },
    { FORM_IOS_BUNDLE_ID: 'com.example/form' }, { FORM_URL_SCHEME: 'Form' }, { FORM_URL_SCHEME: 'form://' }])
    assert.throws(() => formAppConfig(base, env), /^Error: Form app config: /, JSON.stringify(env));
});

test('release removes the local-network purpose string and every ATS exception', () => {
  const plist = formAppConfig(base, RELEASE).ios.infoPlist;
  assert.equal('NSLocalNetworkUsageDescription' in plist, false);
  // Explicit ATS defaults override the prebuild template's own NSAllowsLocalNetworking.
  assert.deepEqual(plist.NSAppTransportSecurity, { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false });
  assert.deepEqual(RELEASE_ATS, plist.NSAppTransportSecurity);
  assert.doesNotMatch(JSON.stringify(plist), /NSExceptionDomains|NSLocalNetworkUsage|NSAllowsArbitraryLoadsIn/);
  // Unrelated purpose strings and export compliance stay as configured.
  assert.equal(plist.ITSAppUsesNonExemptEncryption, false);
  assert.equal(plist.NSMicrophoneUsageDescription, base.ios.infoPlist.NSMicrophoneUsageDescription);
  // A host exception added to the base (as private deployments may) is removed too.
  const withException = structuredClone(base);
  withException.ios.infoPlist.NSAppTransportSecurity.NSExceptionDomains = { 'host.example': { NSExceptionAllowsInsecureHTTPLoads: true } };
  assert.deepEqual(formAppConfig(withException, RELEASE).ios.infoPlist.NSAppTransportSecurity, RELEASE_ATS);
});

test('release requires an exact public HTTPS API origin', () => {
  assert.throws(() => formAppConfig(base, { FORM_BUILD_PROFILE: 'release' }), /requires EXPO_PUBLIC_FORM_API_URL/);
  for (const origin of ['http://api.form.example', 'http://127.0.0.1:9', 'https://127.0.0.1', 'https://[::1]',
    'https://localhost:8443', 'https://form.local', 'https://user:pw@api.form.example', 'https://api.form.example/v1',
    'https://api.form.example/?x=1', 'not a url'])
    assert.throws(() => formAppConfig(base, { ...RELEASE, EXPO_PUBLIC_FORM_API_URL: origin }), /^Error: Form app config: /, origin);
  for (const origin of ['https://api.form.example', 'https://api.form.example/', 'https://api.form.example:8443'])
    assert.doesNotThrow(() => formAppConfig(base, { ...RELEASE, EXPO_PUBLIC_FORM_API_URL: origin }), origin);
});

test('privacy manifest: no tracking, approved reasons, linked app-functionality data only', () => {
  for (const env of [{}, RELEASE]) {
    const manifest = formAppConfig(base, env).ios.privacyManifests;
    assert.ok(manifest, 'ios.privacyManifests is present');
    assert.equal(manifest.NSPrivacyTracking, false);
    assert.deepEqual(manifest.NSPrivacyTrackingDomains ?? [], []);
    const declared = manifest.NSPrivacyAccessedAPITypes.map(entry => entry.NSPrivacyAccessedAPIType);
    assert.deepEqual([...declared].sort(), Object.keys(APPROVED_REASONS).sort());
    for (const entry of manifest.NSPrivacyAccessedAPITypes) {
      assert.ok(entry.NSPrivacyAccessedAPITypeReasons.length > 0, `${entry.NSPrivacyAccessedAPIType} has a reason code`);
      assert.deepEqual(entry.NSPrivacyAccessedAPITypeReasons, APPROVED_REASONS[entry.NSPrivacyAccessedAPIType]);
    }
    const types = manifest.NSPrivacyCollectedDataTypes.map(entry => entry.NSPrivacyCollectedDataType);
    assert.equal(new Set(types).size, types.length);
    for (const type of ['EmailAddress', 'Name', 'UserID', 'Fitness'])
      assert.ok(types.includes(`NSPrivacyCollectedDataType${type}`), type);
    for (const entry of manifest.NSPrivacyCollectedDataTypes) {
      assert.equal(entry.NSPrivacyCollectedDataTypeLinked, true);
      assert.equal(entry.NSPrivacyCollectedDataTypeTracking, false);
      assert.deepEqual(entry.NSPrivacyCollectedDataTypePurposes, ['NSPrivacyCollectedDataTypePurposeAppFunctionality']);
    }
  }
});
