const { createHash } = require('node:crypto');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');

// Jest keys a cached transform on the source file, this config and the Babel plugin paths, but not
// on installed versions or what a Babel config file holds. This adds those to the key, so a
// dependency or Babel change never reuses old output. A hand edit inside node_modules still needs
// `npm run test:renderer -- --no-cache`.
const transformInputs = createHash('sha256');
for (const name of ['package.json', 'package-lock.json', 'node_modules/.package-lock.json', '.babelrc',
  ...['.babelrc', 'babel.config'].flatMap(base => ['js', 'cjs', 'mjs', 'json', 'cts', 'ts', 'mts'].map(ext => `${base}.${ext}`))]) {
  const file = path.join(__dirname, name);
  if (existsSync(file)) transformInputs.update(`${name}\0`).update(readFileSync(file)).update('\0');
}

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/renderer/**/*.test.tsx'],
  setupFilesAfterEnv: ['<rootDir>/tests/renderer/setup.ts'],
  globals: { LIFT_TRANSFORM_INPUTS: transformInputs.digest('hex') },
  resolver: '<rootDir>/tests/renderer/resolver.cjs',
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|react-native-svg))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
};
