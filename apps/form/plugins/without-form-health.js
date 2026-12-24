// Leaves the form-health module, and with it HealthKit, out of the generated iOS project. Nothing the app mounts
// uses it. The exclusion lives in the Podfile because package.json autolinking options apply to every build profile.
const { withPodfile } = require('expo/config-plugins');

const linked = /^([ \t]*)use_expo_modules!(?:\(exclude: \['form-health'\]\))?[ \t]*$/gm;

module.exports = function withoutFormHealth(config) {
  return withPodfile(config, mod => {
    if (mod.modResults.contents.match(linked)?.length !== 1) {
      throw new Error('Form release build: expected one plain use_expo_modules! call in the Podfile.');
    }
    mod.modResults.contents = mod.modResults.contents.replace(linked, "$1use_expo_modules!(exclude: ['form-health'])");
    return mod;
  });
};
