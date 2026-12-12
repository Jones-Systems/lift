import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import shipConfig from './ship-config.cjs';

const app = path.resolve(import.meta.dirname, '..');
const readJson = file => JSON.parse(readFileSync(file, 'utf8'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

function nativeConfig(config) {
  const { web, extra = {}, ios, userInterfaceStyle, ...other } = config;
  const { buildNumber, ...nativeIos } = ios;
  const { apiBaseUrl, buildSha, experimentKey, slotId, formVariant, formVariantName, ...nativeExtra } = extra;
  return { ...other, userInterfaceStyle, ios: nativeIos, extra: nativeExtra };
}

function sourceFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name.startsWith('.') || ['node_modules', 'build', 'Pods'].includes(entry.name)) return [];
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(file);
    if (entry.isSymbolicLink()) throw new Error('Native fingerprint requires regular source files.');
    return entry.isFile() && !/\.md$/i.test(entry.name) ? [file] : [];
  });
}

export function nativeFingerprint(env = process.env, appDir = app) {
  const { expo } = readJson(path.join(appDir, 'app.json'));
  const resolved = shipConfig.formShipConfig(expo, env);
  const { packages } = readJson(path.join(appDir, 'package-lock.json'));
  const productionDependencies = Object.fromEntries(Object.entries(packages)
    .filter(([key, entry]) => key !== '' && !entry.dev));
  const inputs = {
    'app.json (native config)': nativeConfig(expo),
    'Expo config (resolved native fields)': nativeConfig(resolved),
    'package-lock.json (runtime dependency graph)': { direct: packages[''].dependencies, packages: productionDependencies },
  };
  const configs = readdirSync(appDir).filter(name => /^app\.config\.(?:js|ts|cjs|mjs)$/.test(name));
  const files = [...configs.map(name => path.join(appDir, name)), path.join(appDir, 'scripts/ship-config.cjs'),
    ...sourceFiles(path.join(appDir, 'modules')), ...sourceFiles(path.join(appDir, 'plugins'))];
  if (resolved.icon) files.push(path.resolve(appDir, resolved.icon));
  for (const file of files) inputs[path.relative(appDir, file)] = sha256(readFileSync(file));
  return {
    fingerprint: sha256(JSON.stringify(canonical(inputs))),
    nativeInputs: Object.keys(inputs).sort(),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(nativeFingerprint()));
}
