const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const variant = process.env.EXPO_PUBLIC_FORM_VARIANT;

// Production Babel transforms inline the selector. One checkout can ship all
// ten slots, so the transform cache must distinguish their embedded values.
if (variant) config.cacheVersion = `${config.cacheVersion}:form-variant=${variant}`;

// The 3D figure's mesh ships as one binary file.
config.resolver.assetExts.push('bin');

module.exports = config;
