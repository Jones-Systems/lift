// Release policy for app.json. Expo loads app.config.ts, which applies this file through scripts/ship-config.cjs;
// that file also owns names, identifiers and build stamps. Signing settings never belong here.
//
// FORM_BUILD_PROFILE        development (default: app.json unchanged) | release
// FORM_FREE_RELEASE         true only for a release paired with the email-only, ungated site and service
// EXPO_PUBLIC_FORM_API_URL  API origin inlined into the JavaScript bundle. A release fails here unless it is a
//                           public HTTPS origin, instead of shipping an app that falls back to loopback.
'use strict';

// Explicit, because the Expo prebuild template's Info.plist otherwise keeps its own NSAllowsLocalNetworking.
const RELEASE_ATS = { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false };

// Sources and the matching App Store answers are in BUILD.md, "Release configuration".
const RELEASE_PRIVACY = {
  NSPrivacyTracking: false,
  NSPrivacyTrackingDomains: [],
  NSPrivacyAccessedAPITypes: Object.entries({
    UserDefaults: 'CA92.1', FileTimestamp: 'C617.1', SystemBootTime: '35F9.1', DiskSpace: 'E174.1',
  }).map(([category, reason]) => ({
    NSPrivacyAccessedAPIType: `NSPrivacyAccessedAPICategory${category}`,
    NSPrivacyAccessedAPITypeReasons: [reason],
  })),
  NSPrivacyCollectedDataTypes: [
    'EmailAddress', 'Name', 'PhoneNumber', 'UserID', 'Fitness', 'Health', 'OtherDataTypes',
  ].map(type => ({
    NSPrivacyCollectedDataType: `NSPrivacyCollectedDataType${type}`,
    NSPrivacyCollectedDataTypeLinked: true,
    NSPrivacyCollectedDataTypeTracking: false,
    NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
  })),
};

function fail(message) {
  throw new Error(`Form app config: ${message}`);
}

// Used by prebuild and by the release checker, which must never open an overlay.
function freeReleaseIssues(env) {
  if (env.FORM_FREE_RELEASE === undefined || env.FORM_FREE_RELEASE === 'false') return [];
  if (env.FORM_FREE_RELEASE !== 'true') return ['Set FORM_FREE_RELEASE to true or false.'];
  const issues = [];
  if (env.FORM_BUILD_PROFILE !== 'release') issues.push('FORM_FREE_RELEASE requires FORM_BUILD_PROFILE=release.');
  if (env.FORM_PRIVATE_OVERLAY_FILE) issues.push('Remove FORM_PRIVATE_OVERLAY_FILE for a free release.');
  if (!env.FORM_SITE_URL) issues.push('Set FORM_SITE_URL for a free release.');
  if (env.EXPO_PUBLIC_FORM_MEMBERSHIP) issues.push('Remove EXPO_PUBLIC_FORM_MEMBERSHIP for a free release.');
  for (const feature of ['APPLE_HEALTH', 'GUIDED_PHOTOS', 'ADAPTIVE_COACH', 'ADAPTIVE_CHANGES', 'ACTIVITY']) {
    const key = 'EXPO_PUBLIC_FORM_' + feature;
    if (env[key] && env[key] !== '0') issues.push(`Disable ${key} for a free release.`);
  }
  return issues;
}

function requirePublicOrigin(value) {
  if (!value) fail('a release build requires EXPO_PUBLIC_FORM_API_URL');
  let url;
  try { url = new URL(value); } catch { fail('EXPO_PUBLIC_FORM_API_URL is not a valid URL'); }
  if (url.protocol !== 'https:') fail('a release build requires an https: EXPO_PUBLIC_FORM_API_URL');
  if (value.replace(/\/$/, '') !== url.origin) {
    fail('EXPO_PUBLIC_FORM_API_URL must be an exact origin without credentials, path, query or fragment');
  }
  // A dotted name ending in a letter label excludes localhost, bare host names and every IP literal.
  if (!/\.[a-z][a-z0-9-]*$/.test(url.hostname) || /\.(?:local|localhost|internal|ts\.net)$/.test(url.hostname)) {
    fail('a release build requires a public host name in EXPO_PUBLIC_FORM_API_URL');
  }
}

function formAppConfig(base, env = process.env) {
  const issues = freeReleaseIssues(env);
  if (issues.length) fail(issues.join(' '));
  const profile = env.FORM_BUILD_PROFILE || 'development';
  if (profile !== 'development' && profile !== 'release') fail('FORM_BUILD_PROFILE must be development or release');
  const config = structuredClone(base);
  if (profile === 'development') return config;
  requirePublicOrigin(env.EXPO_PUBLIC_FORM_API_URL);
  config.slug = 'form';
  const { NSLocalNetworkUsageDescription, NSHealthShareUsageDescription, ...infoPlist } = config.ios.infoPlist;
  config.ios.infoPlist = { ...infoPlist, NSAppTransportSecurity: { ...RELEASE_ATS } };
  config.ios.privacyManifests = structuredClone(RELEASE_PRIVACY);
  config.plugins = [...config.plugins, './plugins/without-form-health.js'];
  if (env.FORM_FREE_RELEASE === 'true') {
    config.extra = { ...config.extra, freeRelease: true };
    config.ios.usesAppleSignIn = false;
    config.plugins = config.plugins.filter(plugin => ![
      'expo-apple-authentication', './modules/form-google-sign-in/app.plugin.js',
      './modules/form-facebook-sign-in/app.plugin.js', './plugins/withIOSWebRTC',
    ].includes(plugin)).map(plugin => plugin === 'expo-secure-store'
      ? [plugin, { faceIDPermission: false }] : plugin);
    config.plugins.unshift('./plugins/withFreeRelease.js');
    config.ios.infoPlist.NSCameraUsageDescription =
      'Form uses the camera when you choose to check a movement. Analysis stays on this device.';
    const manifest = config.ios.privacyManifests;
    manifest.NSPrivacyCollectedDataTypes = manifest.NSPrivacyCollectedDataTypes.filter(
      item => item.NSPrivacyCollectedDataType !== 'NSPrivacyCollectedDataTypePhoneNumber');
  }
  return config;
}

module.exports = ({ config }) => formAppConfig(config);
module.exports.formAppConfig = formAppConfig;
module.exports.freeReleaseIssues = freeReleaseIssues;
