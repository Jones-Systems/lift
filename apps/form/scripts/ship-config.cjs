const { existsSync, readFileSync, realpathSync, statSync } = require('node:fs');
const { isIPv4 } = require('node:net');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const root = path.resolve(app, '../..');
const storeConfigPath = path.join(app, 'app.config.js');
// Expo caches the TypeScript config under its transpiled filename after evaluating its imports.
const storePolicy = existsSync(storeConfigPath) ? require(storeConfigPath).formAppConfig : undefined;

const pattern = regex => value => typeof value === 'string' && regex.test(value);
const text = pattern(/^[^\s\x00-\x1f\x7f](?:[^\x00-\x1f\x7f]{0,126}[^\s\x00-\x1f\x7f])?$/u);
const boolean = value => typeof value === 'boolean';
const slot = pattern(/^(?:main|exp-(?:0[1-9]|10))$/);
const dns = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const tls = value => ['TLSv1.0', 'TLSv1.1', 'TLSv1.2', 'TLSv1.3'].includes(value);
const domainException = {
  NSIncludesSubdomains: boolean,
  NSExceptionAllowsInsecureHTTPLoads: boolean,
  NSExceptionMinimumTLSVersion: tls,
  NSExceptionRequiresForwardSecrecy: boolean,
  NSRequiresCertificateTransparency: boolean,
};

function fail(field, condition) {
  throw new Error(`Form app config: ${field} ${condition}`);
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function apiOrigin(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || /\.ts\.net$/.test(url.hostname) ||
      (isIPv4(url.hostname) && /^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(url.hostname));
    return (url.protocol === 'https:' || (url.protocol === 'http:' && local)) &&
      value.replace(/\/$/, '') === url.origin;
  } catch {
    return false;
  }
}

// The site that publishes the privacy, terms and help pages. apps/form-website reads the same FORM_SITE_URL.
function siteOrigin(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && value.replace(/\/$/, '') === url.origin &&
      /\.[a-z][a-z0-9-]*$/i.test(url.hostname) && !/\.(?:local|internal|localhost|ts\.net)$/i.test(url.hostname);
  } catch {
    return false;
  }
}

const schema = {
  name: text,
  scheme: pattern(/^[a-z][a-z0-9+.-]*$/),
  ios: {
    bundleIdentifier: pattern(/^[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)+$/),
    buildNumber: pattern(/^[1-9]\d*(?:\.\d+){0,2}$/),
    infoPlist: {
      ITSAppUsesNonExemptEncryption: boolean,
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: boolean,
        NSAllowsArbitraryLoadsForMedia: boolean,
        NSAllowsArbitraryLoadsInWebContent: boolean,
        NSAllowsLocalNetworking: boolean,
        NSExceptionDomains: value => isRecord(value) && Object.entries(value).every(([host, exception]) => {
          if (!dns.test(host) || host === 'constructor' || host === 'prototype') return false;
          validate(exception, domainException, 'overlay ATS exception');
          return true;
        }),
      },
    },
  },
  extra: {
    apiBaseUrl: apiOrigin,
    siteUrl: siteOrigin,
    slotId: slot,
    experimentKey: text,
    buildSha: pattern(/^[a-f0-9]{7,64}$/i),
  },
};

function validate(value, shape, field) {
  if (typeof shape === 'function') {
    if (!shape(value)) fail(field, 'has an invalid value');
    return;
  }
  if (!isRecord(value)) fail(field, 'must be an object');
  for (const [key, entry] of Object.entries(value)) {
    if (!Object.hasOwn(shape, key)) fail(field, 'contains an unsupported field');
    validate(entry, shape[key], `${field}.${key}`);
  }
}

function insideRepo(file) {
  const relative = path.relative(root, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function readOverlay(file) {
  if (!path.isAbsolute(file) || insideRepo(path.resolve(file))) {
    fail('FORM_PRIVATE_OVERLAY_FILE', 'must be an absolute path outside this checkout');
  }
  let resolved;
  try { resolved = realpathSync(file); } catch { fail('FORM_PRIVATE_OVERLAY_FILE', 'could not be resolved'); }
  if (insideRepo(resolved)) fail('FORM_PRIVATE_OVERLAY_FILE', 'must resolve outside this checkout');
  let overlay;
  try {
    const stat = statSync(resolved);
    if (!stat.isFile() || stat.size > 64 * 1024) throw new Error();
    overlay = JSON.parse(readFileSync(resolved, 'utf8'));
  } catch {
    fail('FORM_PRIVATE_OVERLAY_FILE', 'must be a readable JSON file of at most 64 KiB');
  }
  validate(overlay, schema, 'overlay');
  return overlay;
}

function setting(env, key, validateValue) {
  const value = env[key];
  if (value === undefined || value === '') return undefined;
  validate(value, validateValue, key);
  return value;
}

function assign(target, values) {
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) target[key] = value;
  }
}

function withManualArchiveSigning(config, profile, team, identity) {
  const { withXcodeProject } = require('expo/config-plugins');
  return withXcodeProject(config, mod => {
    const project = mod.modResults;
    const { firstProject } = project.getFirstProject();
    const nativeTargets = project.pbxNativeTargetSection();
    const appTargets = firstProject.targets.filter(({ value }) => {
      const productType = nativeTargets[value]?.productType;
      return productType === 'com.apple.product-type.application' ||
        productType === '"com.apple.product-type.application"';
    });
    if (appTargets.length !== 1) fail('iOS signing', 'requires exactly one application target');
    const [{ value: targetUuid }] = appTargets;
    const { buildConfigurationList } = nativeTargets[targetUuid];
    const { buildConfigurations } = project.pbxXCConfigurationList()[buildConfigurationList];
    const configurations = project.pbxXCBuildConfigurationSection();
    const signingSettings = {
      CODE_SIGN_STYLE: 'Manual',
      PROVISIONING_PROFILE_SPECIFIER: `"${profile}"`,
      CODE_SIGN_IDENTITY: `"${identity}"`,
      '"CODE_SIGN_IDENTITY[sdk=iphoneos*]"': `"${identity}"`,
    };
    assign(signingSettings, { DEVELOPMENT_TEAM: team });
    for (const { value } of buildConfigurations) {
      Object.assign(configurations[value].buildSettings, signingSettings);
    }

    const attributes = firstProject.attributes ??= {};
    const targetAttributes = attributes.TargetAttributes ??= {};
    assign(targetAttributes[targetUuid] ??= {}, { ProvisioningStyle: 'Manual', DevelopmentTeam: team });
    return mod;
  });
}

function formShipConfig(base, env = process.env) {
  const file = env.FORM_PRIVATE_OVERLAY_FILE;
  const overlay = file ? readOverlay(file) : {};
  const config = !file && storePolicy ? storePolicy(base, env) : structuredClone(base);
  const { ios = {}, extra = {} } = overlay;
  assign(config, {
    name: setting(env, 'FORM_IOS_APP_NAME', schema.name) ?? overlay.name,
    scheme: setting(env, 'FORM_IOS_URL_SCHEME', schema.scheme) ??
      setting(env, 'FORM_URL_SCHEME', schema.scheme) ?? overlay.scheme,
  });
  assign(config.ios, {
    bundleIdentifier: setting(env, 'FORM_IOS_BUNDLE_ID', schema.ios.bundleIdentifier) ?? ios.bundleIdentifier,
    buildNumber: setting(env, 'FORM_IOS_BUILD_NUMBER', schema.ios.buildNumber) ?? ios.buildNumber,
  });
  if (ios.infoPlist) config.ios.infoPlist = { ...config.ios.infoPlist, ...ios.infoPlist };
  const siteUrl = setting(env, 'FORM_SITE_URL', schema.extra.siteUrl);
  if (!file && env.FORM_BUILD_PROFILE === 'release' && !siteUrl) {
    fail('FORM_SITE_URL', 'is required for privacy, terms and support in release builds');
  }
  const stamp = { ...extra };
  assign(stamp, {
    siteUrl,
    slotId: setting(env, 'FORM_SLOT_ID', schema.extra.slotId),
    experimentKey: setting(env, 'FORM_EXPERIMENT_KEY', schema.extra.experimentKey),
    buildSha: setting(env, 'FORM_BUILD_SHA', schema.extra.buildSha),
  });
  if (Object.keys(stamp).length > 0) config.extra = { ...config.extra, ...stamp };

  const profile = setting(env, 'FORM_IOS_PROVISIONING_PROFILE',
    pattern(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/));
  const team = env.FORM_IOS_DEVELOPMENT_TEAM;
  if (team !== undefined) validate(team, pattern(/^[A-Z0-9]{10}$/), 'FORM_IOS_DEVELOPMENT_TEAM');
  const identity = env.FORM_IOS_CODE_SIGN_IDENTITY;
  if (identity !== undefined && identity !== 'Apple Development') {
    validate(identity, pattern(/^[0-9A-Fa-f]{40}$/), 'FORM_IOS_CODE_SIGN_IDENTITY');
  }
  if (profile === undefined) return config;

  // Internal archives include the Health module even when the connection is off.
  // Public releases remove that module and its permission descriptions.
  if (file && config.ios.infoPlist?.NSHealthShareUsageDescription) {
    config.ios.infoPlist.NSHealthUpdateUsageDescription ??=
      'Form only reads the Apple Health data you choose to share. It does not write health records.';
  }
  if (stamp.slotId === 'main') config.icon ??= './assets/icons/form-main.png';
  return withManualArchiveSigning(config, profile, team, identity ?? 'Apple Development');
}

module.exports = { formShipConfig };
