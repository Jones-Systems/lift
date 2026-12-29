// Read-only public iPhone release check. Restrict inputs to release fields and never print their values.
'use strict';
const { formShipConfig } = require('./ship-config.cjs');
const { expo: base } = require('../app.json');

function checkRelease(env, server) {
  const missing = [], review = [];
  if (env.FORM_BUILD_PROFILE !== 'release') missing.push('Set FORM_BUILD_PROFILE to release.');
  if (env.FORM_PRIVATE_OVERLAY_FILE) missing.push('Remove FORM_PRIVATE_OVERLAY_FILE. It bypasses the public release policy.');
  const api = env.EXPO_PUBLIC_FORM_API_URL, site = env.FORM_SITE_URL;
  // Use the same validators as Expo. Probe each independently so the first invalid input cannot hide the next.
  const valid = settings => {
    try { formShipConfig(base, settings); return true; } catch { return false; }
  };
  if (!api || !valid({ FORM_BUILD_PROFILE: 'release', EXPO_PUBLIC_FORM_API_URL: api, FORM_SITE_URL: 'https://form.example.com' }))
    missing.push('Set EXPO_PUBLIC_FORM_API_URL to the public HTTPS API origin.');
  if (!site || !valid({ FORM_SITE_URL: site })) missing.push('Set FORM_SITE_URL to the public HTTPS origin for privacy, terms and support.');
  if (env.EXPO_PUBLIC_FORM_APPLE_HEALTH === '1') missing.push('Disable EXPO_PUBLIC_FORM_APPLE_HEALTH. The release omits HealthKit.');
  if (env.EXPO_PUBLIC_FORM_MEMBERSHIP) missing.push('Remove EXPO_PUBLIC_FORM_MEMBERSHIP. This client supports sandbox purchases only.');
  if (!env.FORM_IOS_BUILD_NUMBER) review.push('Verify the default iOS build number has not already been used.');
  else if (!valid({ FORM_IOS_BUILD_NUMBER: env.FORM_IOS_BUILD_NUMBER })) missing.push('Correct FORM_IOS_BUILD_NUMBER.');
  if (env.FORM_IOS_BUNDLE_ID && !valid({ FORM_IOS_BUNDLE_ID: env.FORM_IOS_BUNDLE_ID }))
    missing.push('Correct FORM_IOS_BUNDLE_ID.');
  if (env.FORM_SLOT_ID && env.FORM_SLOT_ID !== 'main') review.push('Verify the build is intended for the selected experimental slot.');
  if (env.EXPO_PUBLIC_FORM_ADAPTIVE_COACH === '1' || env.EXPO_PUBLIC_FORM_GUIDED_PHOTOS === '1' || env.EXPO_PUBLIC_FORM_ACTIVITY === '1')
    review.push('Verify the enabled optional features, permissions and privacy disclosures on a device.');
  if (!base.icon) review.push('Verify the final archive includes the main app icon.');
  if (server === undefined) review.push('API settings unverified. Supply the sanitized API --check-config result with --server-check.');
  else if (server?.check !== 'startup-config-preflight' || server.valid !== true)
    missing.push('Supply a successful API --check-config result.');
  else {
    if (server.registration !== 'open') missing.push('Check registration. This API does not offer open sign-up.');
    if (server.starterPlanEnabled !== true) missing.push('Enable FORM_STARTER_FIRST_PLAN for eligible accounts.');
    if (server.credentialMailConfigured !== true) missing.push('Configure credential mail for password recovery.');
    if (server.accountDeletionConfigured !== true) missing.push('Configure in-app account deletion.');
    if (server.accountExportEnabled !== true) review.push('Account export is not enabled.');
    if (server.webRootConfigured || server.formPlusRequired) missing.push('The API requires Form Plus for workouts. Confirm access for a new account.');
    if (server.plusPreviewConfigured || server.promosConfigured || server.webTestCommerce)
      review.push('Check invitation, promotion and test checkout paths before release.');
    if (server.appleSignInConfigured !== true) review.push('Apple sign-in is not configured. Confirm the sign-in options shown.');
  }
  return { missing, review };
}

module.exports = { checkRelease };

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--server-check')) {
    console.error('Usage: node scripts/check-release.cjs [--server-check < sanitized-api-check.json]');
    process.exitCode = 2;
  } else {
    let server;
    if (args.length) {
      try { server = JSON.parse(require('node:fs').readFileSync(0, 'utf8')) ?? null; }
      catch { server = null; }
    }
    const { missing, review } = checkRelease(process.env, server);
    console.log('Public iPhone release settings');
    for (const issue of missing) console.log('Missing or incompatible  ' + issue);
    for (const note of review) console.log('Review  ' + note);
    if (!missing.length) console.log('No blocking settings found in the supplied inputs.');
    console.log('This check does not inspect a signed archive or contact the service.');
    if (missing.length) process.exitCode = 1;
  }
}
