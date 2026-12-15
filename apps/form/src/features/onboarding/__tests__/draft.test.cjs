const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

// Transpile the actual TypeScript modules in memory; the secure store is a recording fake.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const out = transpileCached(ts, file, readFileSync(file, 'utf8'), {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    });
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
const draftModule = loader({ 'react-native': { Platform: { OS: 'ios' } }, 'expo-secure-store': SecureStore })('draft.ts');
const { createDraftStore, createCommitmentStore, createFlowRecorder, clearOnboardingDeviceState, encodeDraft, sanitizeDraft,
  makeCommitment, weekOf, localDate, deviceSecureItems, DRAFT_KEY, COMMITMENT_KEY, DRAFT_MAX_AGE_MS } = draftModule;

function fakePort() {
  const items = new Map(); const calls = [];
  return { items, calls,
    getItem: async key => { calls.push(['get', key]); return items.get(key) ?? null; },
    setItem: async (key, value) => { calls.push(['set', key]); items.set(key, value); },
    deleteItem: async key => { calls.push(['delete', key]); items.delete(key); } };
}
const T0 = Date.parse('2026-12-01T09:00:00.000Z');
const draft = (extra = {}) => ({
  version: 1, updatedAt: '2020-01-01T00:00:00.000Z', screen: 'days',
  answers: { name: 'Rowan Test', goals: ['stronger'], trainingBackground: 'new', age: 52, heightCm: null,
    injury: { areas: ['knee'], worsening: 'no', skipped: false } },
  preferences: { equipment: ['dumbbells', 'bodyweight'], trainingDaysPerWeek: 3, sessionMinutes: 35, heightUnit: 'cm', loadUnit: 'kg' },
  weekdays: [6, 2, 4],
  ...extra,
});

test('the draft is one this-device-only secure-store item with no account in its key', async () => {
  const store = createDraftStore(deviceSecureItems, () => T0);
  await store.save(draft());
  assert.deepEqual(secureCalls.at(-1), ['set', 'form.onboarding.draft.v1', { keychainAccessible: 'when-unlocked-this-device-only' }]);
  assert.equal(DRAFT_KEY, 'form.onboarding.draft.v1');
  const loaded = await store.load();
  assert.equal(loaded.updatedAt, new Date(T0).toISOString());
  assert.deepEqual(loaded.weekdays, [2, 4, 6]);
  assert.deepEqual(loaded.answers.injury, { areas: ['knee'], worsening: 'no', skipped: false });
  await store.clear();
  assert.deepEqual(secureCalls.at(-1), ['delete', 'form.onboarding.draft.v1', { keychainAccessible: 'when-unlocked-this-device-only' }]);
  assert.equal(keychain.size, 0);
});

test('the snapshot never holds a free-text note or any unknown field', async () => {
  const port = fakePort();
  const store = createDraftStore(port, () => T0);
  await store.save(draft({
    notes: { trainingContext: 'Synthetic context note', injury: 'Synthetic injury note' },
    accountId: 'acct-1',
    answers: { ...draft().answers, trainingContext: 'Synthetic context note', injuryHistory: 'Synthetic injury note',
      injury: { areas: ['knee'], worsening: 'no', skipped: false, note: 'Synthetic injury note' } },
  }));
  const text = port.items.get(DRAFT_KEY);
  assert.doesNotMatch(text, /Synthetic|acct-1|note|trainingContext|injuryHistory/);
  assert.deepEqual(Object.keys(JSON.parse(text)).sort(), ['answers', 'preferences', 'screen', 'updatedAt', 'version', 'weekdays']);
  assert.deepEqual(Object.keys(JSON.parse(text).answers.injury).sort(), ['areas', 'skipped', 'worsening']);
});

test('invalid values are left out and an invalid envelope is refused', async () => {
  const cleaned = sanitizeDraft(draft({ weekdays: [1, 1], answers: { name: 'x'.repeat(101), goals: ['stronger', 'build-muscle', 'independent', 'less-pain'],
    age: 12, heightCm: 300, weightKg: 80, trainingBackground: 'expert' },
  preferences: { equipment: ['kettlebell'], trainingDaysPerWeek: 7, sessionMinutes: 30, heightUnit: 'in', loadUnit: 'st' } }));
  assert.deepEqual(cleaned.answers, { weightKg: 80 });
  assert.deepEqual(cleaned.preferences, {});
  assert.equal(cleaned.weekdays, undefined);
  assert.equal(sanitizeDraft({ ...draft(), version: 2 }), null);
  assert.equal(sanitizeDraft({ ...draft(), screen: 'coach' }), null);
  await assert.rejects(createDraftStore(fakePort(), () => T0).save({ ...draft(), screen: 'coach' }), TypeError);
});

test('a snapshot is ignored and removed after seven days, and when dated ahead of the clock', async () => {
  const port = fakePort();
  let now = T0;
  const store = createDraftStore(port, () => now);
  await store.save(draft());
  now = T0 + DRAFT_MAX_AGE_MS;
  assert.ok(await store.load());
  now = T0 + DRAFT_MAX_AGE_MS + 1;
  assert.equal(await store.load(), null);
  assert.equal(port.items.has(DRAFT_KEY), false);
  now = T0 + 2 * 24 * 60 * 60 * 1000;
  await store.save(draft());
  now = T0;
  assert.equal(await store.load(), null);
  port.items.set(DRAFT_KEY, '{not json');
  assert.equal(await store.load(), null);
  assert.equal(port.items.has(DRAFT_KEY), false);
});

test('the snapshot stays under two kilobytes, even at its largest', async () => {
  const port = fakePort();
  const screens = ['welcome', 'try', 'name', 'goals', 'experience', 'equipment', 'days', 'length', 'body', 'work-around',
    'work-around-check', 'work-around-pause', 'week', 'commit', 'save', 'building', 'ready', 'reminders'];
  const largest = draft({
    screen: 'work-around-pause',
    answers: { name: '\u0001'.repeat(100), goals: ['less-pain', 'keep-up-family', 'independent'], trainingBackground: 'returning',
      age: 120, heightCm: 259.99999999999997, weightKg: 499.99999999999994,
      injury: { areas: ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip', 'knee', 'ankle-foot', 'other'], worsening: 'unsure', skipped: false } },
    preferences: { equipment: ['dumbbells', 'barbell', 'machines', 'bands', 'bodyweight'], trainingDaysPerWeek: 5, sessionMinutes: 60, heightUnit: 'ft-in', loadUnit: 'lb' },
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    metrics: { furthest: 'reminders', skipped: screens, seconds: Object.fromEntries(screens.map(s => [s, 86400])) },
  });
  await createDraftStore(port, () => T0).save(largest);
  const stored = port.items.get(DRAFT_KEY);
  assert.ok(Buffer.byteLength(stored, 'utf8') < 2048, `${Buffer.byteLength(stored, 'utf8')} bytes`);
  assert.ok(JSON.parse(stored).metrics, 'recorder values fit beside the largest answers');
  // Past the limit, recorder values go first; answers that still do not fit are refused rather than truncated.
  const oversized = { ...sanitizeDraft(largest), metrics: { furthest: 'week', skipped: [], seconds: { pad: 'x'.repeat(2000) } } };
  assert.equal(JSON.parse(encodeDraft(oversized)).metrics, undefined);
  assert.throws(() => encodeDraft({ ...oversized, answers: { name: 'x'.repeat(2100) } }), RangeError);
});

test('sign-out and the deletion sweep clear the draft and the commitment', async () => {
  const port = fakePort();
  const drafts = createDraftStore(port, () => T0), commitments = createCommitmentStore(port);
  await drafts.save(draft());
  await commitments.save(makeCommitment(3, new Date(2026, 11, 1)));
  await clearOnboardingDeviceState({ drafts, commitments });
  assert.equal(port.items.size, 0);
  assert.equal(await drafts.load(), null);
  assert.equal(await commitments.load(), null);
  // One failure does not stop the other clear, and it is reported.
  await commitments.save(makeCommitment(3, new Date(2026, 11, 1)));
  const failing = { ...drafts, clear: async () => { throw new Error('keychain unavailable'); } };
  await assert.rejects(clearOnboardingDeviceState({ drafts: failing, commitments }), /keychain unavailable/);
  assert.equal(port.items.has(COMMITMENT_KEY), false);
});

test('the commitment is a second device item and weekOf counts four local weeks', async () => {
  const port = fakePort();
  const store = createCommitmentStore(port);
  const commitment = makeCommitment(3, new Date(2026, 11, 1, 23, 30));
  assert.deepEqual(commitment, { daysPerWeek: 3, weeks: 4, startedOn: '2026-12-01' });
  await store.save(commitment);
  assert.equal(COMMITMENT_KEY, 'form.onboarding.commitment.v1');
  assert.deepEqual(JSON.parse(port.items.get(COMMITMENT_KEY)), commitment);
  assert.deepEqual(await store.load(), commitment);
  await assert.rejects(store.save({ daysPerWeek: 3, weeks: 6, startedOn: '2026-12-01' }), TypeError);
  await assert.rejects(store.save({ daysPerWeek: 3, weeks: 4, startedOn: '2026-02-30' }), TypeError);
  port.items.set(COMMITMENT_KEY, JSON.stringify({ daysPerWeek: 9, weeks: 4, startedOn: '2026-12-01' }));
  assert.equal(await store.load(), null);
  assert.equal(port.items.has(COMMITMENT_KEY), false);

  const weeks = { '2026-11-30': null, '2026-12-01': 1, '2026-12-07': 1, '2026-12-08': 2, '2026-12-22': 4, '2026-12-28': 4, '2026-12-29': null };
  for (const [day, week] of Object.entries(weeks)) assert.equal(weekOf(commitment, day), week, day);
  assert.equal(weekOf({ daysPerWeek: 2, weeks: 4, startedOn: '2027-03-08' }, '2027-03-15'), 2, 'across a daylight-saving change');
  assert.equal(weekOf(commitment, new Date(2026, 11, 8, 0, 5)), 2);
  assert.equal(localDate(new Date(2027, 0, 5)), '2027-01-05');
});

test('the recorder keeps the furthest step, skipped steps and whole seconds only', async () => {
  let now = T0;
  const recorder = createFlowRecorder(null, () => now);
  recorder.stepViewed('welcome'); now += 2900; recorder.stepLeft('welcome', 'next');
  recorder.stepViewed('try'); now += 1200; recorder.stepLeft('try', 'skip');
  recorder.stepViewed('name'); now += 500; recorder.stepLeft('name', 'back');
  recorder.stepViewed('try'); now += 3000; recorder.stepLeft('try', 'skip');
  recorder.stepViewed('name'); now += 4000;
  assert.deepEqual(recorder.snapshot(), { furthest: 'name', skipped: ['try'], seconds: { welcome: 2, try: 4, name: 4 } });
  recorder.stepLeft('name', 'next'); recorder.stepViewed('goals'); now += 1999; recorder.flowFinished();
  const snapshot = recorder.snapshot();
  assert.deepEqual(snapshot, { furthest: 'goals', skipped: ['try'], seconds: { welcome: 2, try: 4, name: 4, goals: 1 } });

  // Stored beside the answers and picked up again after a relaunch.
  const port = fakePort();
  await createDraftStore(port, () => now).save(draft({ metrics: snapshot }));
  const loaded = await createDraftStore(port, () => now).load();
  assert.deepEqual(loaded.metrics, snapshot);
  const resumed = createFlowRecorder(loaded.metrics, () => now);
  resumed.stepViewed('try'); now += 1000; resumed.stepLeft('try', 'next');
  assert.deepEqual(resumed.snapshot(), { furthest: 'goals', skipped: [], seconds: { welcome: 2, try: 5, name: 4, goals: 1 } });
});

test('clearing device state also clears the first-plan handoff marker, and a failing marker is reported after the others cleared', async () => {
  const port = fakePort();
  const drafts = createDraftStore(port, () => T0);
  const commitments = createCommitmentStore(port);
  const cleared = [];
  const handoffs = { clear: async () => { cleared.push('handoffs'); } };
  await drafts.save(draft());
  await commitments.save(makeCommitment(3, new Date(2026, 11, 1)));
  await clearOnboardingDeviceState({ drafts, commitments, handoffs });
  assert.deepEqual(cleared, ['handoffs']);
  assert.equal(port.items.size, 0);
  // The handoff store is optional: the two-store call used by the legacy flow is unchanged.
  await clearOnboardingDeviceState({ drafts, commitments });
  assert.deepEqual(cleared, ['handoffs']);
  await drafts.save(draft());
  const failing = { clear: async () => { throw new Error('marker locked'); } };
  await assert.rejects(clearOnboardingDeviceState({ drafts, commitments, handoffs: failing }), /marker locked/);
  assert.equal(port.items.has(DRAFT_KEY), false, 'the draft was still cleared');
});
