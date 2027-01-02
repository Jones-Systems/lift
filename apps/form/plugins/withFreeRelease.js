// Expo automatically registers Apple authentication and notifications when installed.
// Register this mod first so it runs after their entitlements mods, including during introspection.
const { withEntitlementsPlist } = require('expo/config-plugins');
const { PUSH_ENTITLEMENT } = require('./withLocalNotificationsOnly');

module.exports = function withFreeRelease(config) {
  return withEntitlementsPlist(config, mod => {
    delete mod.modResults['com.apple.developer.applesignin'];
    delete mod.modResults[PUSH_ENTITLEMENT];
    return mod;
  });
};
