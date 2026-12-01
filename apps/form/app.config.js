// Build-time Expo configuration. app.json stays the static base; this file applies the selected build profile.
//
// FORM_BUILD_PROFILE  development (default) | release
// FORM_IOS_BUNDLE_ID  bundle identifier; defaults to app.json (development) or RELEASE_DEFAULTS (release)
// FORM_URL_SCHEME     URL scheme; same defaults
// EXPO_PUBLIC_FORM_API_URL  API origin inlined into the JavaScript bundle (src/api/client.ts). A release
//                     profile requires an exact HTTPS origin and fails here instead of falling back to loopback.
//
// Development output with no variables set is exactly app.json, so local runs, the hosted simulator workflow
// and native E2E keep their identifiers. Release removes the development-only local-network purpose string and
// replaces App Transport Security with explicit defaults: the Expo prebuild template's Info.plist otherwise keeps
// its own NSAllowsLocalNetworking. Signing, team and provisioning settings never belong here.
'use strict';

const PROFILES = ['development', 'release'];
const RELEASE_DEFAULTS = Object.freeze({ bundleIdentifier: 'com.jonessystems.form', scheme: 'formprivacy' });
const BUNDLE_ID = /^[A-Za-z][A-Za-z0-9-]*(\.[A-Za-z0-9-]+)+$/;
const SCHEME = /^[a-z][a-z0-9+.-]*$/;
const RELEASE_ATS = Object.freeze({ NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false });

function fail(message) {
  throw new Error(`Form app config: ${message}`);
}

function setting(env, name) {
  const value = env[name];
  return value === undefined || value === '' ? undefined : value;
}

function releaseApiOrigin(value) {
  if (value === undefined) fail('a release build requires EXPO_PUBLIC_FORM_API_URL set to the production HTTPS API origin');
  let url;
  try { url = new URL(value); } catch { fail('EXPO_PUBLIC_FORM_API_URL is not a valid URL'); }
  if (url.protocol !== 'https:') fail('a release build requires an https: EXPO_PUBLIC_FORM_API_URL');
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || value.replace(/\/$/, '') !== url.origin)
    fail('EXPO_PUBLIC_FORM_API_URL must be an exact origin (no credentials, path, query or fragment)');
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || /^[\d.]+$/.test(host) || host.startsWith('['))
    fail('a release build requires a public host name, not a loopback, local or IP-literal API origin');
  return url.origin;
}

function formAppConfig(base, env = process.env) {
  const profile = setting(env, 'FORM_BUILD_PROFILE') ?? 'development';
  if (!PROFILES.includes(profile)) fail(`FORM_BUILD_PROFILE must be one of ${PROFILES.join(', ')}`);
  const config = structuredClone(base);
  const release = profile === 'release';
  const bundleIdentifier = setting(env, 'FORM_IOS_BUNDLE_ID') ?? (release ? RELEASE_DEFAULTS.bundleIdentifier : config.ios.bundleIdentifier);
  const scheme = setting(env, 'FORM_URL_SCHEME') ?? (release ? RELEASE_DEFAULTS.scheme : config.scheme);
  if (!BUNDLE_ID.test(bundleIdentifier)) fail('FORM_IOS_BUNDLE_ID must be a reverse-DNS bundle identifier');
  if (!SCHEME.test(scheme)) fail('FORM_URL_SCHEME must be a lowercase URL scheme name');
  config.ios.bundleIdentifier = bundleIdentifier;
  config.scheme = scheme;
  if (release) {
    releaseApiOrigin(setting(env, 'EXPO_PUBLIC_FORM_API_URL'));
    delete config.ios.infoPlist.NSLocalNetworkUsageDescription;
    config.ios.infoPlist.NSAppTransportSecurity = { ...RELEASE_ATS };
  }
  return config;
}

module.exports = ({ config }) => formAppConfig(config);
module.exports.formAppConfig = formAppConfig;
module.exports.RELEASE_DEFAULTS = RELEASE_DEFAULTS;
module.exports.RELEASE_ATS = RELEASE_ATS;
