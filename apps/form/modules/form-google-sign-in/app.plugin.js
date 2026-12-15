const { withInfoPlist, withPodfileProperties } = require('expo/config-plugins');

const clientId = /^[0-9]{1,20}-[a-z0-9]{1,42}\.apps\.googleusercontent\.com$/;
const owner = 'FormGoogleSignIn';

function readClients(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Form Google sign-in expects an options object.');
  }
  const keys = Object.keys(options);
  if (!keys.length) return null;
  const { iosClientId, webClientId } = options;
  if (keys.length !== 2 || !keys.includes('iosClientId') || !keys.includes('webClientId')
      || typeof iosClientId !== 'string' || !clientId.test(iosClientId)
      || typeof webClientId !== 'string' || !clientId.test(webClientId)
      || iosClientId === webClientId || iosClientId.split('-')[0] !== webClientId.split('-')[0]) {
    throw new Error('Supply only distinct public iosClientId and webClientId values from the same Google project.');
  }
  return { iosClientId, webClientId, scheme: iosClientId.split('.').reverse().join('.') };
}

module.exports = function withFormGoogleSignIn(config, options = {}) {
  const clients = readClients(options);
  config = withPodfileProperties(config, mod => {
    if (clients) mod.modResults['form.googleSignIn'] = 'true';
    else delete mod.modResults['form.googleSignIn'];
    return mod;
  });
  return withInfoPlist(config, mod => {
    const plist = mod.modResults;
    // A subsequent prebuild can reuse an earlier generated plist. Only undo our own registration.
    if (plist[owner] === true) {
      delete plist[owner];
      delete plist.GIDClientID;
      delete plist.GIDServerClientID;
      if (plist.CFBundleURLTypes) {
        plist.CFBundleURLTypes = plist.CFBundleURLTypes.filter(type => type.CFBundleURLName !== owner);
        if (!plist.CFBundleURLTypes.length) delete plist.CFBundleURLTypes;
      }
    }
    if (!clients) return mod;
    if ('GIDClientID' in plist || 'GIDServerClientID' in plist || owner in plist) {
      throw new Error('Form Google sign-in conflicts with an existing client configuration.');
    }
    const types = plist.CFBundleURLTypes ?? [];
    if (types.some(type => type.CFBundleURLName === owner)) {
      throw new Error('Form Google sign-in conflicts with an existing URL registration.');
    }
    if (!types.some(type => type.CFBundleURLSchemes?.includes(clients.scheme))) {
      plist.CFBundleURLTypes = [...types, { CFBundleURLName: owner, CFBundleURLSchemes: [clients.scheme] }];
    }
    plist[owner] = true;
    plist.GIDClientID = clients.iosClientId;
    plist.GIDServerClientID = clients.webClientId;
    return mod;
  });
};
