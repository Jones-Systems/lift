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
const secureCalls = [];
const keychain = new Map();
const SecureStore = {
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'when-unlocked-this-device-only',
  getItemAsync: async (key, options) => { secureCalls.push(['get', key, options]); return keychain.get(key) ?? null; },
  setItemAsync: async (key, value, options) => { secureCalls.push(['set', key, options]); keychain.set(key, value); },
  deleteItemAsync: async (key, options) => { secureCalls.push(['delete', key, options]); keychain.delete(key); },
};
const digested = [];
const Crypto = {
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' }, CryptoEncoding: { HEX: 'hex' },
  digestStringAsync: async (algorithm, text, options) => {
    digested.push([algorithm, text, options]);
    return require('node:crypto').createHash('sha256').update(text).digest('hex');
  },
};
const mod = loader({ 'react-native': { Platform: { OS: 'ios' } }, 'expo-secure-store': SecureStore, 'expo-crypto': Crypto })('v3/handoff.ts');
const { createHandoffStore, sanitizeHandoff, sha256Hex, HANDOFF_KEY } = mod;
const draft = loader({ 'react-native': { Platform: { OS: 'ios' } }, 'expo-secure-store': SecureStore })('draft.ts');

function fakePort() {
  const items = new Map(); const calls = [];
  return { items, calls,
    getItem: async key => { calls.push(['get', key]); return items.get(key) ?? null; },
    setItem: async (key, value) => { calls.push(['set', key]); items.set(key, value); },
    deleteItem: async key => { calls.push(['delete', key]); items.delete(key); } };
}
const T0 = Date.parse('2026-12-02T10:00:00.000Z');
const planCommand = { key: 'first-plan-3f9a.v1', profileRevision: 4, preferencesRevision: 5 };

test('the marker is one this-device-only item holding a digest of the account, never the raw id or an answer', async () => {
  const store = createHandoffStore(draft.deviceSecureItems, () => T0);
  secureCalls.length = 0;
  await store.save('acct_secret_id', { stage: 'plan', planCommand });
  assert.equal(HANDOFF_KEY, 'form.onboarding.handoff.v1');
  assert.deepEqual(secureCalls.at(-1), ['set', 'form.onboarding.handoff.v1', { keychainAccessible: 'when-unlocked-this-device-only' }]);
  const raw = keychain.get(HANDOFF_KEY);
  assert.ok(!raw.includes('acct_secret_id'));
  const parsed = JSON.parse(raw);
  assert.equal(parsed.accountKey, await sha256Hex('acct_secret_id'));
  assert.deepEqual(digested.at(-1).slice(0, 1), ['SHA-256']);
  assert.deepEqual(Object.keys(parsed).sort(), ['accountKey', 'planCommand', 'stage', 'updatedAt', 'version']);
  assert.equal(parsed.updatedAt, new Date(T0).toISOString());
  await store.clear();
  assert.equal(keychain.has(HANDOFF_KEY), false);
});

test('load returns this account’s marker and nothing else', async () => {
  const port = fakePort();
  const store = createHandoffStore(port, () => T0, async text => `${'0'.repeat(63)}${text.length % 10}`);
  await store.save('acct-a', { stage: 'schedule', planId: 'p1', planRevision: 2, weekdays: [7, 3, 5] });
  const loaded = await store.load('acct-a');
  assert.equal(loaded.stage, 'schedule');
  assert.deepEqual(loaded.weekdays, [3, 5, 7], 'weekdays are sorted');
  assert.equal(loaded.planId, 'p1');
  assert.equal(loaded.planRevision, 2);
});

test('a marker for another account is cleared on load', async () => {
  const port = fakePort();
  const digest = async text => (text === 'acct-a' ? 'a' : 'b').repeat(64);
  const store = createHandoffStore(port, () => T0, digest);
  await store.save('acct-a', { stage: 'complete' });
  assert.equal(await store.load('acct-b'), null);
  assert.equal(port.items.has(HANDOFF_KEY), false, 'the other account’s marker is deleted');
  assert.equal(await store.load('acct-a'), null);
});

test('an expired, a far-future, a corrupt or an invalid marker is ignored and cleared', async () => {
  const digest = async () => 'c'.repeat(64);
  const cases = {
    expired: JSON.stringify({ version: 1, accountKey: 'c'.repeat(64), updatedAt: new Date(T0 - draft.DRAFT_MAX_AGE_MS - 1000).toISOString(), stage: 'complete' }),
    future: JSON.stringify({ version: 1, accountKey: 'c'.repeat(64), updatedAt: new Date(T0 + 3 * 24 * 3600 * 1000).toISOString(), stage: 'complete' }),
    corrupt: '{not json',
    invalid: JSON.stringify({ version: 1, accountKey: 'c'.repeat(64), updatedAt: new Date(T0).toISOString(), stage: 'schedule' }),
  };
  for (const [name, text] of Object.entries(cases)) {
    const port = fakePort(); port.items.set(HANDOFF_KEY, text);
    const store = createHandoffStore(port, () => T0, digest);
    assert.equal(await store.load('acct'), null, name);
    assert.equal(port.items.has(HANDOFF_KEY), false, `${name} is cleared`);
  }
  const fresh = fakePort();
  fresh.items.set(HANDOFF_KEY, JSON.stringify({ version: 1, accountKey: 'c'.repeat(64), updatedAt: new Date(T0 - 3600 * 1000).toISOString(), stage: 'complete' }));
  assert.equal((await createHandoffStore(fresh, () => T0, digest).load('acct')).stage, 'complete');
});

test('a throwing read is no marker, and a throwing digest or delete never rejects load', async () => {
  const bad = { getItem: async () => { throw new Error('locked'); }, setItem: async () => {}, deleteItem: async () => {} };
  assert.equal(await createHandoffStore(bad, () => T0).load('acct'), null);
  const port = fakePort();
  port.items.set(HANDOFF_KEY, JSON.stringify({ version: 1, accountKey: 'c'.repeat(64), updatedAt: new Date(T0).toISOString(), stage: 'complete' }));
  const store = createHandoffStore({ ...port, deleteItem: async () => { throw new Error('nope'); } }, () => T0, async () => { throw new Error('digest'); });
  assert.equal(await store.load('acct'), null);
});

test('sanitizeHandoff drops unknown keys and rejects a bad envelope', () => {
  const base = { version: 1, accountKey: 'd'.repeat(64), updatedAt: '2026-12-02T10:00:00.000Z', stage: 'complete' };
  assert.deepEqual(sanitizeHandoff({ ...base, answers: { name: 'Alex' }, extra: 1 }), base);
  for (const bad of [null, [], 'x', { ...base, version: 2 }, { ...base, accountKey: 'nothex' }, { ...base, accountKey: 'D'.repeat(64) },
    { ...base, updatedAt: 'yesterday' }, { ...base, updatedAt: '2026-12-02' }, { ...base, stage: 'done' }]) {
    assert.equal(sanitizeHandoff(bad), null, JSON.stringify(bad));
  }
});

test('sanitizeHandoff validates the plan command, ids, revisions, days and outcome', () => {
  const base = { version: 1, accountKey: 'd'.repeat(64), updatedAt: '2026-12-02T10:00:00.000Z' };
  const good = { ...base, stage: 'plan', planCommand };
  assert.deepEqual(sanitizeHandoff(good).planCommand, planCommand);
  assert.equal(sanitizeHandoff({ ...base, stage: 'plan' }), null, 'a plan stage needs its command');
  for (const bad of [{ key: 'has space', profileRevision: 1, preferencesRevision: 1 }, { key: '', profileRevision: 1, preferencesRevision: 1 },
    { key: 'k'.repeat(129), profileRevision: 1, preferencesRevision: 1 }, { key: 'k', profileRevision: -1, preferencesRevision: 1 },
    { key: 'k', profileRevision: 1.5, preferencesRevision: 1 }, { key: 'k', profileRevision: 1 }, 'k']) {
    assert.equal(sanitizeHandoff({ ...good, planCommand: bad }), null, JSON.stringify(bad));
  }
  assert.equal(sanitizeHandoff({ ...base, stage: 'schedule' }), null, 'a schedule stage needs its plan');
  assert.equal(sanitizeHandoff({ ...base, stage: 'schedule', planId: 'bad id!' }), null);
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', outcome: 'created' }), null, 'a created ready names its plan');
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', outcome: 'unavailable' }).outcome, 'unavailable');
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', outcome: 'maybe', planId: 'p1' }), null);
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', planId: 'p1', planRevision: -1 }), null);
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', planId: 'p1', weekdays: [0] }), null);
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', planId: 'p1', weekdays: [1, 1] }), null);
  assert.equal(sanitizeHandoff({ ...base, stage: 'ready', planId: 'p1', weekdays: [1, 2, 3, 4, 5, 6, 7, 1] }), null);
  assert.deepEqual(sanitizeHandoff({ ...base, stage: 'ready', planId: 'p1', weekdays: [5, 1] }).weekdays, [1, 5]);
});

test('save rejects an invalid marker and an oversized one; nothing is written', async () => {
  const port = fakePort();
  const store = createHandoffStore(port, () => T0, async () => 'e'.repeat(64));
  await assert.rejects(() => store.save('acct', { stage: 'schedule' }), /onboarding_handoff_invalid/);
  assert.equal(port.calls.some(([op]) => op === 'set'), false);
});
