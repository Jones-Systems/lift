const { createHash } = require('node:crypto');
const { withInfoPlist, withPodfileProperties, withXcodeProject } = require('expo/config-plugins');
const { swiftPackage } = require('./package.json');

const owner = 'FormFacebookSignIn';
const privacy = {
  FacebookAutoLogAppEventsEnabled: false,
  FacebookAdvertiserIDCollectionEnabled: false,
  FacebookSKAdNetworkReportEnabled: false,
  FacebookCodelessDebugLogEnabled: false,
  FBSDKAemAutoSetupEnabled: false,
  FBSDKAutoAppLinkEnabled: false,
  FBSDKAutoLogMetaDataEnabled: false,
  FBSDKAutoLogProductImprovementEnabled: false,
  FacebookLoggingBehavior: [],
};

function readClient(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Form Facebook sign-in expects an options object.');
  }
  const keys = Object.keys(options);
  if (!keys.length) return null;
  const { appId, clientToken } = options;
  if (keys.length !== 2 || !keys.includes('appId') || !keys.includes('clientToken')
      || typeof appId !== 'string' || !/^[1-9][0-9]{0,19}$/.test(appId)
      || typeof clientToken !== 'string' || !/^[0-9a-fA-F]{32}$/.test(clientToken)) {
    throw new Error('Supply only a public Facebook appId and clientToken for Limited Login.');
  }
  return { appId, clientToken, scheme: 'fb' + appId };
}

function provision(plist, client, name) {
  const keys = [owner, 'FacebookAppID', 'FacebookClientToken', 'FacebookDisplayName', ...Object.keys(privacy)];
  if (plist[owner] === true) {
    for (const key of keys) delete plist[key];
    if (plist.CFBundleURLTypes) {
      plist.CFBundleURLTypes = plist.CFBundleURLTypes.filter(type => type.CFBundleURLName !== owner);
      if (!plist.CFBundleURLTypes.length) delete plist.CFBundleURLTypes;
    }
  }
  if (!client) return;
  const types = plist.CFBundleURLTypes ?? [];
  if (keys.some(key => key in plist) || 'FacebookUrlSchemeSuffix' in plist || 'FacebookDomainPart' in plist
      || types.some(type => type.CFBundleURLName === owner || type.CFBundleURLSchemes?.some(
        scheme => [client.scheme, 'fbapi', 'fb-messenger-share-api'].includes(scheme.toLowerCase())))) {
    throw new Error('Form Facebook sign-in conflicts with an existing configuration.');
  }
  Object.assign(plist, privacy, {
    [owner]: true,
    FacebookAppID: client.appId,
    FacebookClientToken: client.clientToken,
    FacebookDisplayName: name,
    CFBundleURLTypes: [...types, { CFBundleURLName: owner, CFBundleURLSchemes: [client.scheme] }],
  });
}

// React Native's spm_dependency makes the SDK visible to the static Expo pod.
// The app must also link the package so Xcode embeds Meta's dynamic frameworks.
function linkPackage(project, enabled) {
  const objects = project.hash.project.objects;
  const { firstProject } = project.getFirstProject();
  // Stable object IDs let an incremental prebuild remove only our own references.
  const objectId = comment => createHash('sha256').update(owner + ':' + comment).digest('hex').slice(0, 24).toUpperCase();
  function reference(parent, key, comment, entry) {
    const id = objectId(comment);
    const section = objects[entry.isa];
    if (!enabled && section?.[id]) {
      delete section[id];
      delete section[id + '_comment'];
      parent[key] = parent[key].filter(item => item.value !== id);
      if (!parent[key].length && key !== 'files') delete parent[key];
      if (!Object.keys(section).length) delete objects[entry.isa];
    }
    if (enabled) {
      const records = objects[entry.isa] ??= {};
      records[id] = entry;
      records[id + '_comment'] = comment;
      const references = parent[key] ??= [];
      if (!references.some(item => item.value === id)) references.push({ value: id, comment });
    }
    return id;
  }

  const packages = objects.XCRemoteSwiftPackageReference ?? {};
  const packageId = objectId('facebook-ios-sdk');
  if (!enabled && !packages[packageId]) return;
  if (enabled && Object.entries(packages).some(([id, item]) =>
    id !== packageId && item.repositoryURL?.includes('/facebook-ios-sdk'))) {
    throw new Error('Form Facebook sign-in conflicts with an existing Swift package.');
  }
  const apps = firstProject.targets.filter(({ value }) =>
    objects.PBXNativeTarget[value]?.productType?.replaceAll('"', '') === 'com.apple.product-type.application');
  if (apps.length !== 1) throw new Error('Form Facebook sign-in requires exactly one iOS application target.');
  const target = objects.PBXNativeTarget[apps[0].value];
  const frameworks = target.buildPhases.map(({ value }) => objects.PBXFrameworksBuildPhase?.[value]).find(Boolean);
  if (!frameworks) throw new Error('Form Facebook sign-in requires an iOS frameworks build phase.');
  const pkg = reference(firstProject, 'packageReferences', 'facebook-ios-sdk', {
    isa: 'XCRemoteSwiftPackageReference', repositoryURL: JSON.stringify(swiftPackage.url),
    requirement: { kind: 'exactVersion', version: swiftPackage.version },
  });
  for (const productName of swiftPackage.products) {
    const productRef = reference(target, 'packageProductDependencies', productName, {
      isa: 'XCSwiftPackageProductDependency', package: pkg, productName,
    });
    reference(frameworks, 'files', productName + ' in Frameworks', { isa: 'PBXBuildFile', productRef });
  }
}

module.exports = function withFormFacebookSignIn(config, options = {}) {
  const client = readClient(options);
  config = withPodfileProperties(config, mod => {
    if (client) mod.modResults['form.facebookSignIn'] = 'true';
    else delete mod.modResults['form.facebookSignIn'];
    return mod;
  });
  config = withInfoPlist(config, mod => {
    provision(mod.modResults, client, config.name || 'Form');
    return mod;
  });
  return withXcodeProject(config, mod => {
    linkPackage(mod.modResults, client !== null);
    return mod;
  });
};
