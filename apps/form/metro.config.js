// The 3D figure's mesh is one binary file. Metro has to be told that .bin files are assets.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('bin');

module.exports = config;
