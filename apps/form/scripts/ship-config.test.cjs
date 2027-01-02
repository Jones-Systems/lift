const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync, symlinkSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { expo: base } = require('../app.json');
const { formShipConfig } = require('./ship-config.cjs');
const { nativeFingerprint } = require('./native-fingerprint.mjs');
const { leakKind, scanPublicFiles } = require('./public-leak-guard.mjs');
const app = path.resolve(__dirname, '..');
const repo = path.resolve(app, '../..');

function insideDir(parent, child) {
  const rel = path.relative(parent, child);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function outsideScratchBase() {
  const repoReal = realpathSync(repo);
  for (const baseDir of [tmpdir(), '/tmp', path.dirname(repoReal)]) {
    try {
      const candidate = realpathSync(baseDir);
      if (!insideDir(repoReal, candidate)) return candidate;
    } catch { /* try next candidate */ }
  }
  return path.dirname(repoReal);
}

function scratch(t) {
  const dir = mkdtempSync(path.join(outsideScratchBase(), 'form-ship-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function overlayFile(t, overlay) {
  const file = path.join(scratch(t), 'overlay.json');
  writeFileSync(file, JSON.stringify(overlay));
  return { FORM_PRIVATE_OVERLAY_FILE: file };
}

function expoManifest(cwd, settings) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('FORM_')));
  return JSON.parse(execFileSync(process.execPath, [
    '-e', "console.log(JSON.stringify(require('expo/config').getConfig(process.cwd(), { isPublicConfig: true }).exp))",
  ], { cwd, env: { ...env, ...settings }, encoding: 'utf8' }));
}

test('default Expo configuration preserves the public static base', () => {
  const config = formShipConfig(base, {});
  assert.deepEqual(config, base);
  assert.notEqual(config.ios, base.ios);
});

test('Expo embeds the external API origin and build stamp in its public manifest', t => {
  const overlay = overlayFile(t, { extra: { apiBaseUrl: 'https://training.example' } });
  const manifest = expoManifest(app, { ...overlay, FORM_IOS_BUILD_NUMBER: '123', FORM_SLOT_ID: 'exp-03',
    FORM_BUILD_SHA: 'abc123456789' });
  assert.deepEqual(manifest.extra, { apiBaseUrl: 'https://training.example', slotId: 'exp-03', buildSha: 'abc123456789' });
  assert.equal(manifest.ios.buildNumber, '123');
});

test('a public https site address reaches the manifest, and any other address stops the build', () => {
  assert.deepEqual(expoManifest(app, { FORM_SITE_URL: 'https://form.example' }).extra, { siteUrl: 'https://form.example' });
  for (const value of ['http://form.example', 'https://form.example/privacy', 'https://localhost', 'https://192.0.2.1', 'https://host.local', 'form.example']) {
    assert.throws(() => formShipConfig(base, { FORM_SITE_URL: value }), /^Error: Form app config: FORM_SITE_URL/, value);
  }
});

test('Expo can load the sibling store policy and still resolve an internal Release slot', t => {
  const fixture = path.join(scratch(t), 'apps/form');
  for (const file of ['app.json', 'app.config.ts', 'package.json', 'scripts/ship-config.cjs',
    'modules/form-google-sign-in/app.plugin.js', 'modules/form-facebook-sign-in/app.plugin.js',
    'modules/form-facebook-sign-in/package.json', 'plugins/withLocalNotificationsOnly.js', 'plugins/withIOSWebRTC.js']) {
    mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    copyFileSync(path.join(app, file), path.join(fixture, file));
  }
  symlinkSync(path.join(app, 'node_modules'), path.join(fixture, 'node_modules'), 'dir');
  writeFileSync(path.join(fixture, 'app.config.js'),
    "exports.formAppConfig = (base, env) => ({ ...base, name: env.FORM_BUILD_PROFILE === 'release' ? 'Store' : base.name });");
  const release = { FORM_BUILD_PROFILE: 'release', FORM_SITE_URL: 'https://form.example' };
  assert.equal(expoManifest(fixture, release).name, 'Store');
  assert.equal(expoManifest(fixture, { ...release, ...overlayFile(t, { name: 'Internal' }) }).name, 'Internal');
});

test('external overlay works for internal Release builds and environment overrides win', t => {
  const overlay = {
    name: 'Form Trial',
    scheme: 'formtrial',
    ios: { bundleIdentifier: 'org.example.form.trial', buildNumber: '100', infoPlist: {
      ITSAppUsesNonExemptEncryption: true,
      NSAppTransportSecurity: { NSAllowsLocalNetworking: false, NSExceptionDomains: {
        'service.example': { NSExceptionMinimumTLSVersion: 'TLSv1.2' },
      } },
    } },
    extra: { apiBaseUrl: 'https://training.example', slotId: 'exp-01', experimentKey: 'trial', buildSha: 'abcdef012345' },
  };
  const env = overlayFile(t, overlay);
  const config = formShipConfig(base, { ...env, FORM_BUILD_PROFILE: 'release' });
  assert.deepEqual(config.ios.infoPlist, { ...base.ios.infoPlist, ...overlay.ios.infoPlist });
  assert.deepEqual(config.extra, overlay.extra);
  assert.equal(config.ios.bundleIdentifier, overlay.ios.bundleIdentifier);
  assert.equal(config.ios.buildNumber, '100');

  const stamped = formShipConfig(base, {
    ...env, FORM_IOS_APP_NAME: 'Form Lab', FORM_IOS_URL_SCHEME: 'formlab', FORM_URL_SCHEME: 'legacy',
    FORM_IOS_BUNDLE_ID: 'org.example.form.lab', FORM_IOS_BUILD_NUMBER: '20261205012345',
    FORM_SLOT_ID: 'exp-10', FORM_EXPERIMENT_KEY: 'new', FORM_BUILD_SHA: '012345abcdef',
  });
  assert.equal(stamped.name, 'Form Lab');
  assert.equal(stamped.scheme, 'formlab');
  assert.equal(stamped.ios.bundleIdentifier, 'org.example.form.lab');
  assert.equal(stamped.ios.buildNumber, '20261205012345');
  assert.deepEqual(stamped.extra, { ...overlay.extra, slotId: 'exp-10', experimentKey: 'new', buildSha: '012345abcdef' });
  assert.equal(base.ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
});

test('HTTP overlays require an explicit development host or canonical shared address', t => {
  const config = host => formShipConfig(base, overlayFile(t, { extra: { apiBaseUrl: `http://${host}:8080` } }));
  for (const host of ['localhost', '127.0.0.1', ['example', 'ts', 'net'].join('.'),
    [100, 64, 0, 0].join('.'), [100, 127, 255, 255].join('.')]) {
    assert.doesNotThrow(() => config(host));
  }
  for (const host of ['100.64.example.com', '100.63.255.255', '100.128.0.0', '100.64.999.1',
    '100.64.1.256', '100.64.01.2', '100.64.1', [100, 64, 1, 2, 'example.com'].join('.')]) {
    assert.throws(() => config(host), /apiBaseUrl/);
  }
});

test('overlay schema and path fail closed without displaying values', t => {
  for (const invalid of [null, { plugins: [] }, { ios: { entitlements: {} } },
    { ios: { infoPlist: { ITSAppUsesNonExemptEncryption: 'false' } } },
    { ios: { infoPlist: { NSAppTransportSecurity: { unsupported: true } } } },
    { extra: { apiBaseUrl: 'https://training.example/api' } }, { extra: { slotId: 'exp-11' } },
    JSON.parse('{"__proto__":{"name":"unexpected"}}')]) {
    assert.throws(() => formShipConfig(base, overlayFile(t, invalid)), /^Error: Form app config:/);
  }
  const appJson = path.resolve(__dirname, '../app.json');
  const link = path.join(scratch(t), 'overlay.json');
  symlinkSync(appJson, link);
  for (const file of [appJson, 'overlay.json', link]) {
    assert.throws(() => formShipConfig(base, { FORM_PRIVATE_OVERLAY_FILE: file }), /outside this checkout/);
  }
  assert.throws(() => formShipConfig(base, { FORM_IOS_BUILD_NUMBER: 'invalid' }), /FORM_IOS_BUILD_NUMBER/);
  assert.throws(() => formShipConfig(base, { FORM_SLOT_ID: 'exp-00' }), /FORM_SLOT_ID/);
});

test('native fingerprint stays stable across runtime stamps and changes for native fields', t => {
  const plain = nativeFingerprint({});
  assert.match(plain.fingerprint, /^[a-f0-9]{64}$/);
  assert.ok(plain.nativeInputs.includes('app.config.ts'));
  assert.ok(plain.nativeInputs.includes('package-lock.json (runtime dependency graph)'));
  assert.ok(plain.nativeInputs.some(file => file.endsWith('/FormHealth.podspec')));
  assert.ok(plain.nativeInputs.some(file => file.endsWith('/FormVoiceModule.swift')));
  const env = overlayFile(t, { extra: { apiBaseUrl: 'https://training.example' } });
  assert.deepEqual(nativeFingerprint({ ...env, FORM_IOS_BUILD_NUMBER: '90210', FORM_EXPERIMENT_KEY: 'iteration',
    FORM_SLOT_ID: 'main', FORM_BUILD_SHA: 'abc123def45' }), plain);
  assert.notEqual(nativeFingerprint({ FORM_IOS_BUNDLE_ID: 'org.example.form.trial' }).fingerprint, plain.fingerprint);
  const ats = { ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: false } } } };
  const changed = nativeFingerprint(overlayFile(t, ats));
  assert.notEqual(changed.fingerprint, plain.fingerprint);
  assert.deepEqual(nativeFingerprint(overlayFile(t, { ...ats, ios: { ...ats.ios, buildNumber: '3' } })), changed);
});

test('public guard detects network and signing indicators and checks staged bytes independently', t => {
  const address = second => [100, second, 1, 2].join('.');
  assert.equal(leakKind(address(63)), null);
  assert.equal(leakKind(address(128)), null);
  for (const second of [64, 99, 100, 119, 127]) assert.ok(leakKind(address(second)));
  const host = ['example', 'ts', 'net'].join('.');
  const signingId = ['A1B2C', '3D4E5'].join('');
  for (const value of [host, ['Auth', 'Key', '_trial'].join(''), ['signing', 'p8'].join('.'),
    `DEVELOPMENT_TEAM = ${signingId}`, signingId, `<key>TeamIdentifier</key><string>${signingId}</string>`]) {
    assert.ok(leakKind(value));
  }
  const dir = scratch(t);
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  const file = path.join(dir, 'source.txt');
  git('init', '-q');
  writeFileSync(file, host);
  git('add', '--', 'source.txt');
  writeFileSync(file, 'safe');
  const findings = scanPublicFiles(dir);
  assert.deepEqual(findings, ['Git index: source.txt contains private DNS suffix']);
  assert.ok(findings.every(report => !report.includes(host)));
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Fixture');
  assert.deepEqual(scanPublicFiles(dir), findings, 'an unstaged edit cannot hide a tracked leak');
});

const profile = '11111111-2222-3333-4444-555555555555';
const team = ['ABCDE', '12345'].join('');
const identity = '0123456789abcdef0123456789abcdef01234567';

function signingProject(productType) {
  const project = require('xcode').project('project.pbxproj');
  const targetAttributes = {
    app: { ProvisioningStyle: 'Automatic', CreatedOnToolsVersion: '27.0' },
    tests: { ProvisioningStyle: 'Automatic', TestTargetID: 'app' },
  };
  const buildConfigurations = {
    debug: { buildSettings: { CODE_SIGN_STYLE: 'Automatic', OTHER_SWIFT_FLAGS: 'existing' } },
    release: { buildSettings: { CODE_SIGN_STYLE: 'Automatic' } },
    tests: { buildSettings: { CODE_SIGN_STYLE: 'Automatic' } },
    project: { buildSettings: { CODE_SIGN_STYLE: 'Automatic' } },
  };
  project.hash = { project: { objects: {
    PBXProject: {
      project: { targets: [{ value: 'tests' }, { value: 'app' }], attributes: { TargetAttributes: targetAttributes } },
      project_comment: 'Project object',
    },
    PBXNativeTarget: {
      tests: { productType: '"com.apple.product-type.bundle.unit-test"', buildConfigurationList: 'testList' },
      app: { productType, buildConfigurationList: 'appList' },
      app_comment: 'Form',
    },
    XCConfigurationList: {
      appList: { buildConfigurations: [{ value: 'debug' }, { value: 'release' }] },
      testList: { buildConfigurations: [{ value: 'tests' }] },
    },
    XCBuildConfiguration: buildConfigurations,
  } } };
  return { project, buildConfigurations, targetAttributes };
}

test('manual signing applies to all application configurations and only the application target', async () => {
  const { project, buildConfigurations, targetAttributes } = signingProject('"com.apple.product-type.application"');
  const config = formShipConfig(base, {
    FORM_IOS_PROVISIONING_PROFILE: profile,
    FORM_IOS_DEVELOPMENT_TEAM: team,
    FORM_IOS_CODE_SIGN_IDENTITY: identity,
  });
  assert.deepEqual(config.plugins, base.plugins);
  await config.mods.ios.xcodeproj({ ...config, modResults: project, modRequest: {} });

  const expected = {
    CODE_SIGN_STYLE: 'Manual',
    PROVISIONING_PROFILE_SPECIFIER: `"${profile}"`,
    CODE_SIGN_IDENTITY: `"${identity}"`,
    '"CODE_SIGN_IDENTITY[sdk=iphoneos*]"': `"${identity}"`,
    DEVELOPMENT_TEAM: team,
  };
  assert.deepEqual(buildConfigurations.debug.buildSettings, { ...expected, OTHER_SWIFT_FLAGS: 'existing' });
  assert.deepEqual(buildConfigurations.release.buildSettings, expected);
  assert.deepEqual(buildConfigurations.tests.buildSettings, { CODE_SIGN_STYLE: 'Automatic' });
  assert.deepEqual(buildConfigurations.project.buildSettings, { CODE_SIGN_STYLE: 'Automatic' });
  assert.deepEqual(targetAttributes, {
    app: { ProvisioningStyle: 'Manual', CreatedOnToolsVersion: '27.0', DevelopmentTeam: team },
    tests: { ProvisioningStyle: 'Automatic', TestTargetID: 'app' },
  });
});

test('manual signing defaults to Apple Development and preserves the existing team', async () => {
  const { project, buildConfigurations, targetAttributes } = signingProject('com.apple.product-type.application');
  buildConfigurations.release.buildSettings.DEVELOPMENT_TEAM = team;
  targetAttributes.app.DevelopmentTeam = team;
  const config = formShipConfig(base, { FORM_IOS_PROVISIONING_PROFILE: profile });
  await config.mods.ios.xcodeproj({ ...config, modResults: project, modRequest: {} });

  const settings = buildConfigurations.release.buildSettings;
  assert.equal(settings.CODE_SIGN_IDENTITY, '"Apple Development"');
  assert.equal(settings['"CODE_SIGN_IDENTITY[sdk=iphoneos*]"'], '"Apple Development"');
  assert.equal(settings.DEVELOPMENT_TEAM, team);
  assert.equal(targetAttributes.app.DevelopmentTeam, team);
  assert.equal(buildConfigurations.debug.buildSettings.DEVELOPMENT_TEAM, undefined);
});

test('invalid manual signing values fail even without a provisioning profile', () => {
  const invalid = {
    FORM_IOS_PROVISIONING_PROFILE: ['invalid', ` ${profile}`],
    FORM_IOS_DEVELOPMENT_TEAM: ['invalid', '', team.toLowerCase()],
    FORM_IOS_CODE_SIGN_IDENTITY: ['Apple Distribution', '', `${identity}0`],
  };
  for (const [key, values] of Object.entries(invalid)) {
    for (const value of values) {
      assert.throws(() => formShipConfig(base, { [key]: value }), {
        message: `Form app config: ${key} has an invalid value`,
      });
    }
  }
});

test('signing stays out of the public manifest and only the internal archive adds the Health purpose', t => {
  const signing = { FORM_IOS_PROVISIONING_PROFILE: profile, FORM_IOS_DEVELOPMENT_TEAM: team,
    FORM_IOS_CODE_SIGN_IDENTITY: identity, FORM_SLOT_ID: 'main' };
  assert.deepEqual(formShipConfig(base, { FORM_IOS_PROVISIONING_PROFILE: '' }), base);
  assert.deepEqual(formShipConfig(base, { FORM_IOS_DEVELOPMENT_TEAM: team, FORM_IOS_CODE_SIGN_IDENTITY: identity }), base);
  const internal = expoManifest(app, { ...signing, ...overlayFile(t, {}) });
  assert.equal(internal.icon, './assets/icons/form-main.png');
  assert.match(internal.ios.infoPlist.NSHealthUpdateUsageDescription, /does not write/);
  const store = expoManifest(app, { ...signing, FORM_BUILD_PROFILE: 'release', FORM_SITE_URL: 'https://form.example', EXPO_PUBLIC_FORM_API_URL: 'https://api.example.org' });
  assert.equal(store.ios.infoPlist.NSHealthUpdateUsageDescription, undefined);
  for (const manifest of [store, internal]) {
    for (const value of [profile, team, identity]) assert.ok(!JSON.stringify(manifest).includes(value));
  }
});

test('manual signing refuses a missing or ambiguous application target', async () => {
  for (const count of [0, 2]) {
    const { project } = signingProject('com.apple.product-type.application');
    const targets = project.getFirstProject().firstProject.targets;
    if (count === 0) targets.pop();
    else targets.push({ value: 'app' });
    const config = formShipConfig(base, { FORM_IOS_PROVISIONING_PROFILE: profile });
    await assert.rejects(config.mods.ios.xcodeproj({ ...config, modResults: project, modRequest: {} }),
      /exactly one application target/);
  }
});
