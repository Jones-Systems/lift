const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const variant = process.env.EXPO_PUBLIC_FORM_VARIANT;

// Production Babel transforms inline the selector. One checkout can ship all
// ten slots, so the transform cache must distinguish their embedded values.
if (variant) config.cacheVersion = `${config.cacheVersion}:form-variant=${variant}`;

module.exports = config;
