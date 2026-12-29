const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const variant = process.env.EXPO_PUBLIC_FORM_VARIANT;
config.resolver.assetExts.push('bin');

// Production Babel transforms inline the selector. One checkout can ship all
// ten slots, so the transform cache must distinguish their embedded values.
if (variant) config.cacheVersion = `${config.cacheVersion}:form-variant=${variant}`;

const studio = process.env.EXPO_PUBLIC_FORM_STUDIO;
if (studio) config.cacheVersion = `${config.cacheVersion}:form-studio=${studio}`;

const edition = process.env.EXPO_PUBLIC_FORM_EDITION;
if (edition) config.cacheVersion = `${config.cacheVersion}:form-edition=${edition}`;

if (process.env.EXPO_PUBLIC_FORM_INSPECTION === '1') config.cacheVersion += ':form-inspection';

module.exports = config;
