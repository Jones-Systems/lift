// Form schedules workout reminders as local notifications only: no remote push, no APNs server.
// expo-notifications' config plugin (also auto-applied whenever the package is linked) always adds the APNs
// `aps-environment` entitlement, which would need a push-enabled provisioning profile Form does not use.
// This plugin removes only that key from the generated app entitlements, after every other mod has written them.
// No other entitlement or Info.plist key is touched.
const fs = require('fs');
const { IOSConfig, withFinalizedMod } = require('expo/config-plugins');

const plist = require(require.resolve('@expo/plist', { paths: [require.resolve('expo/config-plugins')] }));
const PUSH_ENTITLEMENT = 'aps-environment';

function removePushEntitlement(projectRoot) {
  const files = new Set(['Debug', 'Release']
    .map(buildConfiguration => IOSConfig.Entitlements.getEntitlementsPath(projectRoot, { buildConfiguration }))
    .filter(Boolean));
  for (const file of files) {
    const entitlements = plist.default.parse(fs.readFileSync(file, 'utf8'));
    if (!(PUSH_ENTITLEMENT in entitlements)) continue;
    delete entitlements[PUSH_ENTITLEMENT];
    fs.writeFileSync(file, plist.default.build(entitlements));
  }
  return [...files];
}

const withLocalNotificationsOnly = config => withFinalizedMod(config, ['ios', async mod => {
  removePushEntitlement(mod.modRequest.projectRoot);
  return mod;
}]);

module.exports = withLocalNotificationsOnly;
module.exports.removePushEntitlement = removePushEntitlement;
module.exports.PUSH_ENTITLEMENT = PUSH_ENTITLEMENT;
