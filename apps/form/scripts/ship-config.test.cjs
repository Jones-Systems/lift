const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, symlinkSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { expo: base } = require('../app.json');
const { formShipConfig } = require('./ship-config.cjs');
const { nativeFingerprint } = require('./native-fingerprint.mjs');
const { leakKind, scanPublicFiles } = require('./public-leak-guard.mjs');
const registryPath = 'src/features/shared/variant-themes.json';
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
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !key.startsWith('FORM_') && key !== 'EXPO_PUBLIC_FORM_VARIANT'));
  return JSON.parse(execFileSync(process.execPath, [
    '-e', "console.log(JSON.stringify(require('expo/config').getConfig(process.cwd(), { isPublicConfig: true }).exp))",
  ], { cwd, env: { ...env, ...settings }, encoding: 'utf8' }));
}

function assertAppIcon(icon) {
  const png = readFileSync(path.resolve(app, icon));
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', icon);
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', icon);
  assert.equal(png.readUInt32BE(16), 1024, icon);
  assert.equal(png.readUInt32BE(20), 1024, icon);
  assert.equal(png[24], 8, icon);
  assert.equal(png[25], 2, `${icon} must be 24-bit RGB without an alpha channel`);
}

const profile = '11111111-2222-3333-4444-555555555555';
const team = ['ABCDE', '12345'].join('');
const identity = '0123456789abcdef0123456789abcdef01234567';

test('default Expo configuration preserves the public static base', () => {
  const config = formShipConfig(base, {});
  assert.deepEqual(config, base);
  assert.deepEqual(config.plugins, base.plugins);
  assert.deepEqual(formShipConfig(base, { FORM_IOS_PROVISIONING_PROFILE: '' }), config);
  assert.deepEqual(formShipConfig(base, {
    FORM_IOS_DEVELOPMENT_TEAM: team, FORM_IOS_CODE_SIGN_IDENTITY: identity,
  }), config);
  assert.deepEqual(formShipConfig(base, { EXPO_PUBLIC_FORM_VARIANT: '' }), base);
  assert.notEqual(config.ios, base.ios);
  assert.equal(config.icon, './assets/icons/form-main.png');
  assertAppIcon(config.icon);
});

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

test('each numbered variant stamps its identity and selects its native appearance and icon', () => {
  const names = ['Quiet Editorial', 'Performance Lab', 'Humanist Studio', 'Grounded Outdoors', 'Bold Block',
    'Precision Grid', 'Motion Color', 'Training Journal', 'Clear Access', 'Luminous Pulse'];
  for (const [index, name] of names.entries()) {
    const id = String(index + 1).padStart(2, '0');
    const appearance = id === '02' || id === '10' ? 'dark' : 'light';
    const icon = `./assets/icons/form-f${index + 1}.png`;
    const config = formShipConfig(base, { EXPO_PUBLIC_FORM_VARIANT: id });
    assert.deepEqual(config, {
      ...base, icon, userInterfaceStyle: appearance, extra: { ...base.extra, formVariant: id, formVariantName: name },
    });
    assertAppIcon(config.icon);
  }
});

test('invalid variant IDs fail with a clear error', () => {
  for (const id of ['1', '00', '11', ' 01', 'exp-10', 'toString', '__proto__']) {
    assert.throws(() => formShipConfig(base, { EXPO_PUBLIC_FORM_VARIANT: id }),
      /EXPO_PUBLIC_FORM_VARIANT must be empty or a two-digit ID from 01 through 10/);
  }
});

test('Metro separates transform caches for distinct numbered build selectors', () => {
  const file = require.resolve('../metro.config.js');
  const original = process.env.EXPO_PUBLIC_FORM_VARIANT;
  const keys = new Set();
  try {
    for (const id of ['', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10']) {
      process.env.EXPO_PUBLIC_FORM_VARIANT = id;
      delete require.cache[file];
      keys.add(require(file).cacheVersion);
    }
    assert.equal(keys.size, 11);
  } finally {
    delete require.cache[file];
    if (original === undefined) delete process.env.EXPO_PUBLIC_FORM_VARIANT;
    else process.env.EXPO_PUBLIC_FORM_VARIANT = original;
  }
});

test('Expo embeds the external API origin and build stamp in its public manifest', t => {
  const overlay = overlayFile(t, { extra: { apiBaseUrl: 'https://training.example' } });
  const manifest = expoManifest(app, { ...overlay, FORM_IOS_BUILD_NUMBER: '123', FORM_SLOT_ID: 'exp-03',
    FORM_BUILD_SHA: 'abc123456789', EXPO_PUBLIC_FORM_VARIANT: '02' });
  assert.deepEqual(manifest.extra, { apiBaseUrl: 'https://training.example', slotId: 'exp-03', buildSha: 'abc123456789',
    formVariant: '02', formVariantName: 'Performance Lab' });
  assert.equal(manifest.ios.buildNumber, '123');
  assert.equal(manifest.userInterfaceStyle, 'dark');
  assert.equal(manifest.icon, './assets/icons/form-f2.png');
});

test('Expo can load the sibling store policy and still resolve an internal Release slot', t => {
  const fixture = path.join(scratch(t), 'apps/form');
  mkdirSync(path.join(fixture, 'scripts'), { recursive: true });
  mkdirSync(path.dirname(path.join(fixture, registryPath)), { recursive: true });
  for (const file of ['app.json', 'app.config.ts', 'package.json', 'scripts/ship-config.cjs', registryPath]) {
    copyFileSync(path.join(app, file), path.join(fixture, file));
  }
  symlinkSync(path.join(app, 'node_modules'), path.join(fixture, 'node_modules'), 'dir');
  writeFileSync(path.join(fixture, 'app.config.js'),
    "exports.formAppConfig = (base, env) => ({ ...base, name: env.FORM_BUILD_PROFILE === 'release' ? 'Store' : base.name });");
  const release = { FORM_BUILD_PROFILE: 'release' };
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
  assert.ok(plain.nativeInputs.includes('assets/icons/form-main.png'));
  const ats = { ios: { infoPlist: { NSAppTransportSecurity: { NSAllowsLocalNetworking: false } } } };
  const changed = nativeFingerprint(overlayFile(t, ats));
  assert.notEqual(changed.fingerprint, plain.fingerprint);
  assert.deepEqual(nativeFingerprint(overlayFile(t, { ...ats, ios: { ...ats.ios, buildNumber: '3' } })), changed);
});

test('native fingerprints distinguish all icon selections and hash the selected PNG bytes', t => {
  const fingerprints = new Set([nativeFingerprint({}).fingerprint]);
  for (let index = 1; index <= 10; index++) {
    const id = String(index).padStart(2, '0');
    const result = nativeFingerprint({ EXPO_PUBLIC_FORM_VARIANT: id });
    assert.deepEqual(result.nativeInputs.filter(file => file.startsWith('assets/icons/')),
      [`assets/icons/form-f${index}.png`]);
    fingerprints.add(result.fingerprint);
  }
  assert.equal(fingerprints.size, 11);

  const fixture = scratch(t);
  for (const dir of ['scripts', 'assets/icons']) mkdirSync(path.join(fixture, dir), { recursive: true });
  for (const file of ['app.json', 'scripts/ship-config.cjs', 'assets/icons/form-main.png']) {
    copyFileSync(path.join(app, file), path.join(fixture, file));
  }
  writeFileSync(path.join(fixture, 'package-lock.json'), '{"packages":{"":{}}}');
  const initial = nativeFingerprint({}, fixture).fingerprint;
  copyFileSync(path.join(app, 'assets/icons/form-f1.png'), path.join(fixture, 'assets/icons/form-main.png'));
  assert.notEqual(nativeFingerprint({}, fixture).fingerprint, initial);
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
