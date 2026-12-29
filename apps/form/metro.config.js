const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The 3D figure's mesh ships as one binary file.
config.resolver.assetExts.push('bin');

module.exports = config;
