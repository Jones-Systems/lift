const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; native modules are stubbed.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const out = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const req = name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('.')) return load(resolve(dirname(file), name) + '.ts');
      throw new Error(`Unexpected import ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', out)(req, mod, mod.exports);
    return mod.exports;
  };
  return relative => load(resolve(__dirname, '..', relative));
}
function flagsWith({ os = 'ios', search } = {}) {
  const platform = { OS: os };
  return loader({ 'react-native': { Platform: platform } })('v3/flags.ts');
}
const saved = { env: process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3, window: globalThis.window };
function restore() {
  if (saved.env === undefined) delete process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3; else process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 = saved.env;
  if (saved.window === undefined) delete globalThis.window; else globalThis.window = saved.window;
}

test('v3 is off unless the build flag says 1', () => {
  delete process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3;
  const flags = flagsWith();
  assert.equal(flags.isOnboardingV3Enabled(), false);
  process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 = '0';
  assert.equal(flags.isOnboardingV3Enabled(), false);
  process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 = 'true';
  assert.equal(flags.isOnboardingV3Enabled(), false, 'only the exact string 1 turns it on');
  process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 = '1';
  assert.equal(flags.isOnboardingV3Enabled(), true, 'read at call time, not at load');
  restore();
});

test('on the web, the ?onboarding=v3 query turns it on; native ignores the query', () => {
  delete process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3;
  globalThis.window = { location: { search: '?onboarding=v3' } };
  assert.equal(flagsWith({ os: 'web' }).isOnboardingV3Enabled(), true);
  assert.equal(flagsWith({ os: 'ios' }).isOnboardingV3Enabled(), false);
  globalThis.window = { location: { search: '?onboarding=legacy' } };
  assert.equal(flagsWith({ os: 'web' }).isOnboardingV3Enabled(), false);
  globalThis.window = { get location() { throw new Error('blocked'); } };
  assert.equal(flagsWith({ os: 'web' }).isOnboardingV3Enabled(), false, 'a throwing location never turns it on');
  restore();
});

test('the test override wins over the environment and null returns to it', () => {
  process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3 = '1';
  const flags = flagsWith();
  flags.setOnboardingV3ForTests(false);
  assert.equal(flags.isOnboardingV3Enabled(), false);
  flags.setOnboardingV3ForTests(true);
  assert.equal(flags.isOnboardingV3Enabled(), true);
  flags.setOnboardingV3ForTests(null);
  assert.equal(flags.isOnboardingV3Enabled(), true);
  delete process.env.EXPO_PUBLIC_FORM_ONBOARDING_V3;
  assert.equal(flags.isOnboardingV3Enabled(), false);
  restore();
});

test('every motion flag defaults on and the feature object has exactly the five documented flags', () => {
  const flags = flagsWith();
  assert.deepEqual(flags.DEFAULT_FEATURES, { stageFigureDemos: true, tryRepFigure: true, readyHingeUnfold: true, paperSun: true, figureNod: true });
});
