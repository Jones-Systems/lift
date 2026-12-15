const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const transpileCache = new Map();
// Execute the actual component callbacks and effects with controlled promises, without a native renderer or scratch.
function harness(file) {
  const slots = []; let cursor = 0; let effects = []; let props; let tree; let commandKeys = 0; const announcements = [];
  const react = {
    Fragment: 'Fragment',
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial;
      return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }];
    },
    useRef(initial) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useCallback(fn, deps) { return react.useMemo(() => fn, deps); },
    useMemo(fn, deps) {
      const i = cursor++; const old = slots[i];
      if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) slots[i] = { deps, value: fn() };
      return slots[i].value;
    },
    useEffect(fn, deps) {
      const i = cursor++; const old = slots[i];
      if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) {
        effects.push(() => { old?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; });
      }
    },
  };
  const jsx = (type, props) => ({ type, props: props ?? {} });
  let ApiError;
  const names = new Proxy({}, { get: (_, key) => key });
  // Components resolve to their names; hooks and helpers to no-ops.
  const motionless = new Proxy({}, { get: (_, key) => (typeof key === 'string' && /^[A-Z]/.test(key) ? key : () => undefined) });
  const tokens = new Proxy(() => {}, { get: () => tokens });
  const cache = new Map();
  function load(path) {
    if (cache.has(path)) return cache.get(path);
    const mod = { exports: {} }; cache.set(path, mod.exports);
    let compiled = transpileCache.get(path);
    if (compiled === undefined) {
      const source = readFileSync(path, 'utf8');
      compiled = transpileCached(ts, path, source, {
        target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
      });
      transpileCache.set(path, compiled);
    }
    const localRequire = name => {
      if (name === 'react') return react;
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
      if (name === 'react-native') return { View: 'View', TextInput: 'TextInput', Pressable: 'Pressable', ScrollView: 'ScrollView',
        Modal: 'Modal', KeyboardAvoidingView: 'KeyboardAvoidingView', StyleSheet: { create: value => value }, Platform: { OS: 'ios' },
        AccessibilityInfo: { announceForAccessibility: text => announcements.push(text) },
        Keyboard: { isVisible: () => false, addListener: () => ({ remove() {} }) } };
      if (name === 'react-native-svg') return { default: 'Svg', Circle: 'Circle', Path: 'Path' };
      if (name === 'react-native-reanimated') return { default: { createAnimatedComponent: value => value }, Easing: {},
        useSharedValue: value => ({ value }), useAnimatedStyle: fn => fn(), useAnimatedProps: fn => fn() };
      if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
      // Motion, light and reader modules only run inside child components, which this harness never renders.
      if (/\/shared\/(flowStep|light|motion|motionPrimitives|motionProvider|useScreenReader)$/.test(name)) return motionless;
      if (name.endsWith('/shared/ui')) return names;
      if (name.endsWith('/shared/icons')) return names;
      if (name.endsWith('/shared/tokens')) return { t: tokens, L: tokens };
      if (name.endsWith('/theme')) return { typeStyles: {}, useAccessibilityPrefs: () => ({ reduceMotion: true }) };
      if (name.endsWith('/api/client')) return { ApiError, commandKey: () => `synthetic-command-${++commandKeys}` };
      if (name.endsWith('/shared/copy')) return { COPY: { stale: 'Stale' }, errorCopy: error => error.message,
        speechUnavailableCopy: () => 'Unavailable', movementWord: () => '' };
      if (name === './VoiceSheet') return { VoiceSheet: 'VoiceSheet' };
      const target = resolve(path, '..', name);
      if (target === resolve(__dirname, '../../../api/client')) return { ApiError, formApi: null };
      return load(target + '.ts');
    };
    new Function('require', 'module', 'exports', compiled)(localRequire, mod, mod.exports);
    cache.set(path, mod.exports); return mod.exports;
  }
  ApiError = load(resolve(__dirname, '../../../api/transport.ts')).ApiError;
  const Component = load(resolve(__dirname, '..', file))[file.replace('.tsx', '')];
  function render(next = props) {
    props = next; cursor = 0; effects = []; tree = Component(props);
    for (const effect of effects) effect();
    return tree;
  }
  function find(predicate, node = tree) {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const child of node) { const found = find(predicate, child); if (found) return found; } return null; }
    if (predicate(node)) return node;
    if (typeof node.type === 'function' && node.type.name === 'Actions') return find(predicate, node.type(node.props));
    for (const key of ['children', 'actions', 'footer', 'nav', 'notice']) {
      const child = node.props?.[key];
      if (child === undefined) continue;
      const found = find(predicate, child); if (found) return found;
    }
    return null;
  }
  return { render, find, ApiError, announcements, loadModule: name => load(resolve(__dirname, '../../..', name)),
    dispose: () => { for (const slot of slots) slot?.cleanup?.(); }, id: id => find(node => node.props?.testID === id || node.props?.captureId === id) };
}
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
async function settle() { for (let n = 0; n < 12; n++) await Promise.resolve(); }
const available = { available: true, reason: 'available' };
function speechFixture(overrides = {}) {
  const calls = []; const observers = new Set();
  return { calls, emit: draft => { for (const observer of observers) observer(draft); },
    availability: async () => available, requestPermissions: async () => ({}),
    start: async () => { calls.push('start'); return 'current'; }, cancel: async () => { calls.push('cancel'); },
    stop: async () => {}, acceptReview: review => ({ text: review.text }),
    subscribe: observer => { observers.add(observer); return { remove: () => observers.delete(observer) }; }, ...overrides };
}
const draft = (sessionId, state = 'review') => ({ sessionId, state, text: 'Reviewed answer', error: null, isFinal: state === 'review', locale: 'en-US' });

test('a dismissed availability result cannot start capture after reopening', async () => {
  const h = harness('VoiceSheet.tsx'); const a = deferred(); const b = deferred(); let probes = 0;
  const speech = speechFixture({ availability: () => (++probes === 1 ? a : b).promise });
  const props = { visible: true, speech, onUse() {}, onClose() {} };
  h.render(props); h.render({ ...props, visible: false }); h.render(props);
  a.resolve(available); await settle();
  assert.equal(speech.calls.filter(call => call === 'start').length, 0);
  b.resolve(available); await settle();
  assert.equal(speech.calls.filter(call => call === 'start').length, 1);
});

test('old permission continuation cannot probe a new presentation', async () => {
  const h = harness('VoiceSheet.tsx'); const permission = deferred(); let probes = 0;
  const speech = speechFixture({ availability: async () => { probes++; return { available: false, reason: 'permission_required' }; },
    requestPermissions: () => permission.promise });
  const props = { visible: true, speech, onUse() {}, onClose() {} };
  h.render(props); await settle(); h.render(); h.id('a-voice-allow').props.onPress();
  h.render({ ...props, visible: false }); h.render(props); await settle();
  permission.resolve({}); await settle();
  assert.equal(probes, 2);
});

test('stale start rejection cannot replace the new presentation state', async () => {
  const h = harness('VoiceSheet.tsx'); const start = deferred(); const nextProbe = deferred(); let probes = 0;
  const speech = speechFixture({ availability: () => ++probes === 1 ? Promise.resolve(available) : nextProbe.promise,
    start: () => start.promise });
  const props = { visible: true, speech, onUse() {}, onClose() {} };
  h.render(props); await settle(); h.render({ ...props, visible: false }); h.render(props);
  start.reject(new Error('old start')); await settle(); h.render();
  assert.equal(h.id('a-voice-sheet').props.title, 'Answer with your voice');
});

test('only the started capture session enters editable review and explicit Use this', async () => {
  const h = harness('VoiceSheet.tsx'); const applied = []; const speech = speechFixture();
  h.render({ visible: true, speech, onUse: text => applied.push(text), onClose() {} }); await settle();
  speech.emit(draft('previous')); h.render(); assert.equal(h.id('a-voice-transcript'), null);
  speech.emit(draft('current')); h.render();
  h.id('a-voice-transcript').props.onChangeText('Manual correction'); h.render();
  assert.deepEqual(applied, []); h.id('a-voice-use').props.onPress();
  assert.deepEqual(applied, ['Manual correction']);
});

test('synchronous adapter drafts wait for the returned capture session before review', async () => {
  const h = harness('VoiceSheet.tsx'); const started = deferred();
  const speech = speechFixture({ start: () => {
    speech.emit(draft('previous')); speech.emit(draft('current'));
    return started.promise;
  } });
  h.render({ visible: true, speech, onUse() {}, onClose() {} }); await settle(); h.render();
  assert.equal(h.id('a-voice-transcript'), null);
  started.resolve('current'); await settle(); h.render();
  assert.equal(h.id('a-voice-transcript').props.value, 'Reviewed answer');
});

function onboardingProps(resources) {
  return { resources, speech: {}, onAccount() {}, onUnauthenticated() {}, onDone() {}, account: {
    accountId: 'synthetic', profile: { name: 'Original' }, preferences: { heightUnit: 'cm', loadUnit: 'kg' },
    onboarding: { revision: 4, step: 'name', status: 'draft', answers: {}, preferences: {} },
  } };
}
test('unknown onboarding save retains original retry while manual edits cannot replace its intent', async () => {
  const h = harness('OnboardingFlow.tsx'); const calls = [];
  const props = onboardingProps({ onboarding: async (base, patch) => {
    calls.push({ revision: base.revision, name: patch.answers.name });
    if (calls.length === 1) throw new h.ApiError(0, 'network', 'Unknown', true);
    return { ...base, ...patch, revision: 5 };
  } });
  h.render(props); h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  const retry = h.id('a-onboarding-notice').props.action.onPress;
  h.id('a-name-field').props.onChangeText('Edited meanwhile'); h.render();
  h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  assert.equal(calls.length, 1);
  assert.equal(h.id('a-onboarding-notice').props.action.onPress, retry);
  retry(); await settle(); h.render();
  assert.deepEqual(calls, [{ revision: 4, name: 'Original' }, { revision: 4, name: 'Original' }]);
  assert.equal(h.id('a-name-field').props.value, 'Edited meanwhile');
  h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  assert.deepEqual(calls[2], { revision: 5, name: 'Edited meanwhile' });
});

test('Back cannot discard an unresolved onboarding command', async () => {
  const h = harness('OnboardingFlow.tsx'); let writes = 0;
  const props = onboardingProps({ onboarding: async (base, patch) => {
    if (++writes === 2) throw new h.ApiError(0, 'network', 'Unknown', true);
    return { ...base, ...patch, revision: 5 };
  } });
  h.render(props); h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  h.id('a-age-field').props.onStep(1); h.render(); h.find(node => node.type === 'StepFooter').props.onPress();
  await settle(); h.render(); h.find(node => node.type === 'Nav').props.onBack(); h.render();
  assert.ok(h.id('screen-onboarding-age'));
  assert.ok(h.id('a-onboarding-notice').props.action.onPress);
});

test('unknown first-plan retry keeps its original payload and key without rereading the catalog', async () => {
  const h = harness('OnboardingFlow.tsx'); const calls = []; let reads = 0; let generations = 0;
  const props = onboardingProps({
    completeOnboarding: async base => ({ ...base, status: 'completed' }),
    account: async () => props.account,
    exercises: async () => ({ items: [{ id: ++reads === 1 ? 'original-exercise' : 'later-exercise' }] }),
    createPlan: async (fields, key) => {
      calls.push({ fields, key });
      if (calls.length === 1) throw new h.ApiError(0, 'network', 'Unknown', true);
      return { ...fields, id: 'created-plan' };
    },
  });
  props.account.onboarding = { ...props.account.onboarding, step: 'review',
    preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [] } };
  props.firstPlan = (_account, catalog) => {
    generations++;
    return Object.freeze({ name: 'First plan', minutes: 35, items: Object.freeze([
      Object.freeze({ id: 'item', exerciseId: catalog[0].id, setTarget: 2, repMin: 8, repMax: 12, targetKg: 0 }),
    ]) });
  };
  h.render(props); h.id('a-build').props.onPress(); await settle(); h.render();
  const original = calls[0]; assert.ok(original);
  h.id('a-onboarding-notice').props.action.onPress(); await settle(); h.render();
  assert.equal(reads, 1); assert.equal(generations, 1);
  assert.equal(calls.length, 2); assert.equal(calls[1].fields, original.fields); assert.equal(calls[1].key, original.key);
});

test('unknown completion retries the original revision and key despite edited plan answers', async () => {
  const h = harness('OnboardingFlow.tsx'); const calls = [];
  const props = onboardingProps({
    completeOnboarding: async (base, key) => {
      calls.push({ revision: base.revision, key });
      if (calls.length === 1) throw new h.ApiError(0, 'network', 'Unknown', true);
      return { ...base, status: 'completed' };
    },
    account: async () => props.account,
    onboarding: async () => { assert.fail('An unresolved completion cannot be replaced by a draft PATCH'); },
  });
  props.account.onboarding = { ...props.account.onboarding, step: 'review',
    preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [] } };
  h.render(props); h.id('a-build').props.onPress(); await settle(); h.render();
  const retry = h.id('a-onboarding-notice').props.action.onPress;
  h.id('a-minutes-45').props.onPress(); h.render(); h.id('a-build').props.onPress(); await settle(); h.render();
  assert.equal(calls.length, 1); assert.equal(h.id('a-onboarding-notice').props.action.onPress, retry);
  retry(); await settle(); h.render();
  assert.equal(calls.length, 2); assert.deepEqual(calls[1], calls[0]);
  assert.equal(h.id('a-onboarding-notice'), null);
});

function experienceProps(resources) {
  const props = onboardingProps(resources);
  props.account.onboarding = { ...props.account.onboarding, step: 'background',
    answers: { trainingBackground: 'returning', injuryHistory: 'Separate injury answer' } };
  return props;
}

const textDestinations = [
  { label: 'name', step: 'name', field: 'a-name-field', limit: 100, answer: 'name' },
  { label: 'training context', step: 'background', field: 'a-exp-notes', limit: 4000, answer: 'trainingContext' },
  { label: 'injury note', step: 'injuries', field: 'a-injury-note', limit: 3000, answer: 'injuryHistory' },
];

function textBoundaryFixture(destination) {
  const h = harness('OnboardingFlow.tsx'), requests = [], accepted = [];
  const props = onboardingProps({});
  props.account.onboarding.step = destination.step;
  props.account.onboarding.answers = { name: 'Original', trainingBackground: 'returning', trainingContext: 'Original', injuryHistory: 'Original' };
  const { FormResources } = h.loadModule('api/resources.ts');
  props.resources = new FormResources({ request: async (path, method, body) => {
    requests.push({ path, method, body });
    return { ...props.account.onboarding, ...body, revision: 5 };
  } });
  props.speech = speechFixture({ acceptReview: review => { accepted.push(review); return { text: review.text }; } });
  h.render(props);
  return { h, props, requests, accepted, async review(text) {
    h.id(destination.field).props.onMic(); h.render();
    const sheet = harness('VoiceSheet.tsx');
    sheet.render(h.find(node => node.type === 'VoiceSheet').props); await settle();
    props.speech.emit({ ...draft('current'), text }); sheet.render();
    return sheet;
  }, async save() {
    h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  } };
}

test('oversized voice and manual answers stay editable without dispatching and save once shortened across all text destinations', async () => {
  for (const destination of textDestinations) {
    const f = textBoundaryFixture(destination), oversized = 'x'.repeat(destination.limit + 1);
    f.h.id(destination.field).props.onChangeText(oversized); f.h.render();
    assert.equal(f.h.find(node => node.type === 'StepFooter').props.disabled, true, destination.label);
    await f.save();
    assert.deepEqual(f.requests, [], destination.label);
    assert.equal(f.h.id(destination.field).props.value, oversized, destination.label);
    f.h.id(destination.field).props.onChangeText('Original'); f.h.render();

    const sheet = await f.review(oversized);
    assert.equal(sheet.id('a-voice-transcript').props.value, oversized, destination.label);
    assert.equal(sheet.id('a-voice-use').props.disabled, true, destination.label);
    sheet.id('a-voice-use').props.onPress(); sheet.render(); f.h.render();
    assert.deepEqual(f.accepted, [], destination.label); assert.deepEqual(f.requests, [], destination.label);
    assert.equal(sheet.id('a-voice-transcript').props.value, oversized, destination.label);
    assert.equal(f.h.id(destination.field).props.value, 'Original', destination.label);
    assert.equal(f.h.find(node => node.type === 'VoiceSheet').props.visible, true, destination.label);
    const valid = 'x'.repeat(destination.limit);
    sheet.id('a-voice-transcript').props.onChangeText(valid); sheet.render();
    assert.equal(sheet.id('a-voice-use').props.disabled, false, destination.label);
    sheet.id('a-voice-use').props.onPress(); f.h.render();
    assert.equal(f.accepted.length, 1, destination.label); assert.equal(f.accepted[0].text, valid, destination.label);
    assert.equal(f.h.id(destination.field).props.value, valid, destination.label);
    assert.equal(f.h.find(node => node.type === 'VoiceSheet').props.visible, false, destination.label);
    await f.save();
    assert.equal(f.requests.length, 1, destination.label);
    const saved = f.requests[0].body.answers[destination.answer];
    assert.equal(destination.answer === 'injuryHistory' ? JSON.parse(saved).note : saved, valid, destination.label);
  }
});

test('valid whitespace in voice destinations retains existing API trim semantics', async () => {
  for (const destination of textDestinations) {
    const f = textBoundaryFixture(destination), text = '  Reviewed answer  ';
    const sheet = await f.review(text); sheet.id('a-voice-use').props.onPress(); f.h.render();
    assert.equal(f.h.id(destination.field).props.value, text, destination.label); await f.save();
    assert.equal(f.requests.length, 1, destination.label);
    const saved = f.requests[0].body.answers[destination.answer];
    assert.equal(destination.answer === 'injuryHistory' ? JSON.parse(saved).note : saved,
      destination.answer === 'trainingContext' ? text : text.trim(), destination.label);
  }
});

test('escaped injury quotes, backslashes, and control characters cannot send a serialized answer over 4000 characters', async () => {
  const f = textBoundaryFixture(textDestinations[2]);
  const { serializeInjury } = f.h.loadModule('features/onboarding/model.ts');
  for (const character of ['"', '\\', '\u0001']) {
    const note = character.repeat(2000);
    f.h.id('a-injury-note').props.onChangeText(note); f.h.render();
    assert.ok(serializeInjury({ areas: [], worsening: null, note, skipped: false }).length > 4000);
    assert.equal(f.h.find(node => node.type === 'StepFooter').props.disabled, true);
    await f.save();
    assert.deepEqual(f.requests, []); assert.equal(f.h.id('a-injury-note').props.value, note);
  }
  f.h.id('a-injury-note').props.onChangeText('Corrected answer'); f.h.render(); await f.save();
  assert.equal(f.requests.length, 1);
  assert.equal(JSON.parse(f.requests[0].body.answers.injuryHistory).note, 'Corrected answer');
});

test('an injury answer exactly at the serialized 4000-character boundary saves unchanged', async () => {
  const f = textBoundaryFixture(textDestinations[2]);
  const { serializeInjury } = f.h.loadModule('features/onboarding/model.ts');
  const overhead = serializeInjury({ areas: [], worsening: null, note: '', skipped: false }).length;
  const note = '"'.repeat(1000) + 'x'.repeat(4000 - overhead - 2000);
  f.h.id('a-injury-note').props.onChangeText(note); f.h.render(); await f.save();
  assert.equal(f.requests.length, 1); assert.equal(f.requests[0].body.answers.injuryHistory.length, 4000);
  assert.equal(JSON.parse(f.requests[0].body.answers.injuryHistory).note, note);
});

test('training context restoration honours draft precedence, explicit empty clearing, profile fallback, and legacy absence', () => {
  for (const [label, profile, answer, expected] of [
    ['draft takes precedence', 'Profile context', 'Draft context', 'Draft context'],
    ['empty draft preserves explicit clearing', 'Profile context', '', ''],
    ['profile fallback', 'Profile context', undefined, 'Profile context'],
    ['legacy absence', undefined, undefined, ''],
  ]) {
    const h = harness('OnboardingFlow.tsx'); const props = experienceProps({});
    if (profile !== undefined) props.account.profile.trainingContext = profile;
    if (answer !== undefined) props.account.onboarding.answers.trainingContext = answer;
    h.render(props);
    assert.equal(h.id('a-exp-notes').props.value, expected, label);
  }
});

test('background Continue persists manual, voice, and cleared training context independently of injuries', async () => {
  for (const [method, text] of [['manual', 'Years of swimming'], ['voice', 'Warehouse work and cycling'], ['clear', '']]) {
    const h = harness('OnboardingFlow.tsx'); const calls = [];
    const props = experienceProps({ onboarding: async (base, patch) => {
      calls.push({ revision: base.revision, patch });
      return { ...base, ...patch, answers: { ...base.answers, ...patch.answers }, revision: base.revision + 1 };
    } });
    props.account.profile.trainingContext = 'Previous context';
    h.render(props);
    if (method === 'voice') {
      h.id('a-exp-notes').props.onMic(); h.render();
      const voice = h.find(node => node.type === 'VoiceSheet');
      assert.equal(voice.props.visible, true);
      voice.props.onUse(text); h.render();
      assert.equal(h.find(node => node.type === 'VoiceSheet').props.visible, false);
    } else {
      h.id('a-exp-notes').props.onChangeText(text); h.render();
    }
    assert.equal(h.id('a-exp-notes').props.value, text);
    h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
    assert.deepEqual(calls, [{ revision: 4, patch: { step: 'background',
      answers: { trainingBackground: 'returning', trainingContext: text } } }], method);
    assert.ok(h.id('screen-onboarding-injury'));
  }
});

test('unknown background save retries the original context before saving later local edits', async () => {
  const h = harness('OnboardingFlow.tsx'); const calls = [];
  const props = experienceProps({ onboarding: async (base, patch) => {
    calls.push({ revision: base.revision, patch });
    if (calls.length === 1) throw new h.ApiError(0, 'network', 'Unknown', true);
    return { ...base, ...patch, answers: { ...base.answers, ...patch.answers }, revision: base.revision + 1 };
  } });
  props.account.onboarding.answers.trainingContext = 'Original context';
  h.render(props); h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  const retry = h.id('a-onboarding-notice').props.action.onPress;
  h.id('a-exp-notes').props.onChangeText('Edited context'); h.render();
  h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  assert.equal(calls.length, 1); assert.equal(h.id('a-onboarding-notice').props.action.onPress, retry);
  retry(); await settle(); h.render();
  assert.equal(calls.length, 2); assert.deepEqual(calls[1], calls[0]);
  assert.equal(calls[1].patch.answers.trainingContext, 'Original context');
  assert.equal(h.id('a-exp-notes').props.value, 'Edited context');
  h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  assert.deepEqual(calls[2], { revision: 5, patch: { step: 'background',
    answers: { trainingBackground: 'returning', trainingContext: 'Edited context' } } });
});

function persistedPlanFixture(options = {}) {
  const h = harness('OnboardingFlow.tsx'), calls = [], delivered = [], done = [];
  let current = true, unauthorized = 0, accountReads = 0;
  const preferences = { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'] };
  const answers = { name: 'Original', trainingBackground: 'returning', trainingContext: 'Swimming', goals: ['strength'] };
  const account = { accountId: 'synthetic', profile: { revision: 3, ...answers }, preferences: { revision: 4, ...preferences },
    onboarding: { revision: 5, step: 'review', status: 'draft', answers, preferences } };
  const completed = { ...account.onboarding, revision: 6, status: 'completed' };
  const fresh = { ...account, profile: { ...account.profile, revision: 4 }, preferences: { ...account.preferences, revision: 5 }, onboarding: completed };
  const plan = { id: 'persisted-plan', revision: 0, name: 'Persisted first plan', minutes: 35, archived: false,
    items: [{ id: 'item', exerciseId: 'movement', setTarget: 2, repMin: 8, repMax: 12, targetKg: 0 }],
    createdAt: '2026-10-11T00:00:00Z', updatedAt: '2026-10-11T00:00:00Z' };
  const receipt = { plan, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'context:one', selectedCandidateId: 'candidate',
    profileRevision: 4, preferencesRevision: 5, sources: [], candidates: [{ id: 'candidate', status: 'eligible', gapCodes: [] }] } };
  const api = { captureAuthContext: () => ({ isCurrent: () => current }), async request(path, method = 'GET', body, key) {
    calls.push({ path, method, body, key });
    if (path === '/v1/me/onboarding/complete') return completed;
    if (path === '/v1/me') { accountReads++; return options.read ? options.read(fresh, accountReads) : fresh; }
    if (path === '/v1/plans/first') return options.send ? options.send(receipt, calls.filter(c => c.path === path).length, h) : receipt;
    assert.fail(`Unexpected request ${method} ${path}`);
  } };
  const { FormResources } = h.loadModule('api/resources.ts');
  const resources = new FormResources(api).boundTo(() => current);
  const props = { account, resources, speech: {}, firstPlanCommand: resources.createFirstPlan,
    firstPlan: () => assert.fail('Async command must never fall back to legacy generator'), isCurrentSession: () => current,
    onAccount: value => delivered.push(value), onDone: value => done.push(value), onUnauthenticated: () => { unauthorized++; } };
  return { h, props, calls, delivered, done, fresh, completed, receipt, plan,
    expire: () => { current = false; }, unauthorized: () => unauthorized, reads: () => accountReads,
    posts: () => calls.filter(c => c.path === '/v1/plans/first'),
    start() { h.render(props); h.id('a-build').props.onPress(); }, retry() { h.id('a-onboarding-notice').props.action.onPress(); } };
}

test('async first plan posts confirmed revisions once and adopts the persisted plan without legacy calls', async () => {
  const f = persistedPlanFixture();
  f.start(); await settle(); f.h.render();
  assert.equal(f.reads(), 1);
  assert.deepEqual(f.calls.map(c => c.path), ['/v1/me/onboarding/complete', '/v1/me', '/v1/plans/first']);
  assert.deepEqual(f.posts()[0].body, { profileRevision: 4, preferencesRevision: 5 });
  assert.ok(Object.isFrozen(f.posts()[0].body)); assert.ok(f.posts()[0].key);
  assert.ok(f.h.id('screen-onboarding-ready')); f.h.id('a-go-today').props.onPress();
  assert.deepEqual(f.done, [f.plan]); assert.deepEqual(f.delivered, [f.fresh]);
});

test('async first plan does not fall back to a stale account after a failed fresh read', async () => {
  const f = persistedPlanFixture({ read: () => { throw new Error('Synthetic fresh read failure'); } });
  f.start(); await settle(); f.h.render();
  assert.equal(f.posts().length, 0); assert.deepEqual(f.delivered, []); assert.deepEqual(f.done, []);
  assert.equal(f.h.id('screen-onboarding-ready'), null); assert.ok(f.h.id('a-onboarding-notice').props.action);
});

test('async first plan holds at review for any changed confirmed account, revision, answers, profile, or preferences', async () => {
  for (const change of ['account', 'revision', 'answers', 'profile', 'preferences']) {
    const f = persistedPlanFixture({ read: fresh => {
      const copy = structuredClone(fresh);
      if (change === 'account') copy.accountId = 'foreign';
      if (change === 'revision') copy.onboarding.revision++;
      if (change === 'answers') copy.onboarding.answers.trainingContext = 'Other context';
      if (change === 'profile') copy.profile.trainingContext = 'Other context';
      if (change === 'preferences') copy.preferences.equipment = ['bands'];
      return copy;
    } });
    f.start(); await settle(); f.h.render();
    assert.equal(f.posts().length, 0, change); assert.deepEqual(f.delivered, [], change);
    assert.ok(f.h.id('screen-onboarding-plan'), change); assert.equal(f.h.id('a-onboarding-notice').props.text, 'Stale', change);
  }
});

test('async unknown survives later definite 422, 401, and 501 rejections and retries only the original request', async () => {
  for (const nextStatus of [422, 401, 501]) {
    const f = persistedPlanFixture({ send: (receipt, attempt, h) => {
      if (attempt === 1) throw new h.ApiError(0, 'network_error', 'Unknown', true);
      if (attempt === 2) throw new h.ApiError(nextStatus, nextStatus === 501 ? 'first_plan_unavailable' : 'rejected', 'Rejected');
      return receipt;
    } });
    f.start(); await settle(); f.h.render(); f.retry(); await settle(); f.h.render();
    assert.equal(f.unauthorized(), 0, String(nextStatus)); assert.ok(f.h.id('a-onboarding-notice').props.action, String(nextStatus));
    f.h.id('a-build').props.onPress(); await settle(); assert.equal(f.posts().length, 2, String(nextStatus));
    f.retry(); await settle(); f.h.render();
    assert.equal(f.reads(), 1, String(nextStatus)); assert.equal(f.posts().length, 3, String(nextStatus));
    assert.deepEqual(f.posts()[1], f.posts()[0], String(nextStatus)); assert.deepEqual(f.posts()[2], f.posts()[0], String(nextStatus));
    assert.ok(f.h.id('screen-onboarding-ready'), String(nextStatus)); assert.deepEqual(f.delivered, [f.fresh], String(nextStatus));
  }
});

test('malformed async success is unknown and cannot rotate the original command', async () => {
  const f = persistedPlanFixture({ send: (receipt, attempt) => attempt === 1 ? { plan: receipt.plan } : receipt });
  f.start(); await settle(); f.h.render(); assert.deepEqual(f.delivered, []);
  assert.equal(f.h.id('screen-onboarding-ready'), null); f.retry(); await settle(); f.h.render();
  assert.deepEqual(f.posts()[1], f.posts()[0]); assert.equal(f.reads(), 1); assert.ok(f.h.id('screen-onboarding-ready'));
});

test('initial exact unavailable response permits setup completion without inventing a plan', async () => {
  const f = persistedPlanFixture({ send: (_receipt, _attempt, h) => { throw new h.ApiError(501, 'first_plan_unavailable', 'Unavailable'); } });
  f.h.render(f.props);
  const build = f.h.id('a-build').props.onPress;
  build(); await settle(); f.h.render(); assert.ok(f.h.id('screen-onboarding-ready'));
  assert.equal(f.h.id('a-onboarding-notice').props.kind, 'info');
  assert.equal(f.h.id('a-onboarding-notice').props.text, 'Starter plans are unavailable right now. No plan was created.');
  build(); await settle();
  assert.deepEqual(f.calls.map(c => c.path), ['/v1/me/onboarding/complete', '/v1/me', '/v1/plans/first']);
  assert.deepEqual(f.delivered, [f.fresh]);
  f.h.id('a-go-today').props.onPress(); assert.deepEqual(f.done, [null]); assert.equal(f.posts().length, 1);
});

for (const [status, code, originalUnknown] of [
  [501, 'first_plan_unavailable', true],
  [503, 'first_plan_receipt_invalid', false],
  [422, 'first_plan_blocked', false],
]) {
  test(`uncertain ${code} cannot offer a second plan`, async () => {
    const f = persistedPlanFixture({ send: (receipt, attempt, h) => {
      if (attempt === 1) throw new h.ApiError(status, code, 'Unconfirmed', true, originalUnknown);
      return receipt;
    } });
    f.start(); await settle(); f.h.render();
    assert.equal(f.h.id('screen-onboarding-ready'), null);
    assert.deepEqual(f.delivered, []);
    f.retry(); await settle(); f.h.render();
    assert.deepEqual(f.posts()[1], f.posts()[0]);
    assert.ok(f.h.id('screen-onboarding-ready'));
  });
}

test('an unauthenticated confirmation read cannot offer manual creation or start a plan', async () => {
  const f = persistedPlanFixture({ read: () => { throw new f.h.ApiError(401, 'unauthenticated', 'Sign in'); } });
  f.start(); await settle(); f.h.render();
  assert.equal(f.unauthorized(), 1);
  assert.deepEqual(f.delivered, []);
  assert.equal(f.h.id('screen-onboarding-ready'), null);
  assert.equal(f.posts().length, 0);
});

test('original currentness blocks late fresh-read and receipt delivery', async () => {
  for (const stage of ['fresh-read', 'receipt']) {
    const wait = deferred(); let saved;
    const f = persistedPlanFixture(stage === 'fresh-read' ? { read: value => { saved = value; return wait.promise; } }
      : { send: value => { saved = value; return wait.promise; } });
    f.start(); await settle(); f.expire(); wait.resolve(saved); await settle(); f.h.render();
    assert.deepEqual(f.delivered, [], stage); assert.deepEqual(f.done, [], stage);
    assert.equal(f.h.id('screen-onboarding-ready'), null, stage);
    assert.equal(f.posts().length, stage === 'fresh-read' ? 0 : 1, stage);
  }
});

test('onboarding disposal prevents late receipt delivery and disables captured retries', async () => {
  const wait = deferred(); let saved;
  const f = persistedPlanFixture({ send: (value, attempt, h) => {
    if (attempt === 1) throw new h.ApiError(0, 'network_error', 'Unknown', true);
    saved = value; return wait.promise;
  } });
  f.start(); await settle(); f.h.render();
  const retry = f.h.id('a-onboarding-notice').props.action.onPress;
  retry(); await settle(); f.h.dispose(); wait.resolve(saved); await settle(); retry(); await settle();
  assert.deepEqual(f.delivered, []); assert.deepEqual(f.done, []); assert.equal(f.posts().length, 2);
});

test('two build taps and repeated retry taps cannot dispatch concurrent first-plan commands', async () => {
  const wait = deferred(), f = persistedPlanFixture({ send: () => wait.promise });
  f.h.render(f.props); const press = f.h.id('a-build').props.onPress; press(); press(); await settle();
  assert.equal(f.posts().length, 1); wait.resolve(f.receipt); await settle(); f.h.render();
  assert.ok(f.h.id('screen-onboarding-ready'));
});

test('legacy unknown then definite rejection retains exact fields and key without regenerating', async () => {
  const h = harness('OnboardingFlow.tsx'), calls = []; let generations = 0;
  const props = onboardingProps({ completeOnboarding: async base => ({ ...base, status: 'completed' }), account: async () => props.account,
    exercises: async () => ({ items: [] }), createPlan: async (fields, key) => {
      calls.push({ fields, key });
      if (calls.length === 1) throw new h.ApiError(0, 'network_error', 'Unknown', true);
      if (calls.length === 2) throw new h.ApiError(422, 'rejected', 'Rejected');
      return { ...fields, id: 'saved' };
    } });
  props.account.onboarding = { ...props.account.onboarding, step: 'review', preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [] } };
  props.firstPlan = () => { generations++; return { name: 'Legacy', minutes: 35, items: [] }; };
  h.render(props); h.id('a-build').props.onPress(); await settle(); h.render();
  h.id('a-onboarding-notice').props.action.onPress(); await settle(); h.render();
  assert.ok(h.id('a-go-today').props.disabled); h.id('a-onboarding-notice').props.action.onPress(); await settle(); h.render();
  assert.equal(generations, 1); assert.equal(calls.length, 3);
  assert.equal(calls[1].fields, calls[0].fields); assert.equal(calls[2].key, calls[0].key);
});

test('unknown completion remains unresolved after a later definite rejection', async () => {
  const h = harness('OnboardingFlow.tsx'), calls = []; let reads = 0;
  const props = onboardingProps({ completeOnboarding: async (base, key) => {
    calls.push({ base, key });
    if (calls.length === 1) throw new h.ApiError(0, 'network_error', 'Unknown', true);
    if (calls.length === 2) throw new h.ApiError(422, 'onboarding_incomplete', 'Rejected');
    return { ...base, status: 'completed' };
  }, account: async () => { reads++; return props.account; } });
  props.account.onboarding = { ...props.account.onboarding, step: 'review', preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [] } };
  h.render(props); h.id('a-build').props.onPress(); await settle(); h.render();
  h.id('a-onboarding-notice').props.action.onPress(); await settle(); h.render();
  assert.ok(h.id('screen-onboarding-plan')); assert.equal(reads, 0);
  h.id('a-onboarding-notice').props.action.onPress(); await settle(); h.render();
  assert.equal(calls.length, 3); assert.deepEqual(calls[1], calls[0]); assert.deepEqual(calls[2], calls[0]);
  assert.ok(h.id('screen-onboarding-ready'));
});

test('an unknown async retry remains single flight while its response is pending', async () => {
  const wait = deferred(), f = persistedPlanFixture({ send: (_receipt, attempt, h) => {
    if (attempt === 1) throw new h.ApiError(0, 'network_error', 'Unknown', true);
    return wait.promise;
  } });
  f.start(); await settle(); f.h.render(); const retry = f.h.id('a-onboarding-notice').props.action.onPress;
  retry(); retry(); await settle(); assert.equal(f.posts().length, 2);
  wait.resolve(f.receipt); await settle(); f.h.render(); assert.ok(f.h.id('screen-onboarding-ready'));
});

/* ---------------- FPL-07: typed numbers, anchored notice and retry, refused goals, anchored voice actions ---------------- */

function numberStepFixture(step, answers = {}, preferences = { heightUnit: 'cm', loadUnit: 'kg' }) {
  const h = harness('OnboardingFlow.tsx'), calls = [];
  const props = onboardingProps({ onboarding: async (base, patch) => {
    calls.push(patch);
    return { ...base, ...patch, answers: { ...base.answers, ...patch.answers }, revision: base.revision + 1 };
  } });
  props.account.onboarding = { ...props.account.onboarding, step, answers: { name: 'Original', ...answers } };
  props.account.preferences = preferences;
  h.render(props);
  const part = (field, key) => h.id(field).props.parts.find(p => key === undefined || p.key === key);
  const type = (field, text, key) => { part(field, key).onChangeText(text); h.render(); };
  const footer = () => h.find(node => node.type === 'StepFooter');
  return { h, props, calls, part, type, footer, async press() { footer().props.onPress(); await settle(); h.render(); } };
}

test('model: typed numbers accept exactly what a stepper can show and classify every other entry', () => {
  const h = harness('OnboardingFlow.tsx');
  const m = h.loadModule('features/onboarding/model.ts');
  assert.equal(m.readTypedNumber(''), null); assert.equal(m.readTypedNumber(' 42 '), 42);
  assert.ok(Number.isNaN(m.readTypedNumber('4.2'))); assert.ok(Number.isNaN(m.readTypedNumber('-4')));
  assert.equal(m.readTypedNumber('70,5', true), 70.5); assert.equal(m.readTypedNumber('70.', true), 70);
  assert.ok(Number.isNaN(m.readTypedNumber('70.25', true)));
  assert.deepEqual(m.typedAge(''), { value: null, problem: null });
  assert.deepEqual(m.typedAge('7'), { value: null, problem: 'low' });
  assert.deepEqual(m.typedAge('13'), { value: 13, problem: null });
  assert.deepEqual(m.typedAge('120'), { value: 120, problem: null });
  assert.deepEqual(m.typedAge('121'), { value: null, problem: 'high' });
  assert.deepEqual(m.typedAge('4a'), { value: null, problem: 'format' });
  assert.deepEqual(m.typedHeightCm('49'), { value: null, problem: 'low' });
  assert.deepEqual(m.typedHeightCm('260'), { value: 260, problem: null });
  assert.deepEqual(m.typedHeightFtIn('5', ''), { value: 152.4, problem: null });
  assert.deepEqual(m.typedHeightFtIn('', ''), { value: null, problem: null });
  assert.equal(m.typedHeightFtIn('5', '12').problem, 'format');
  assert.equal(m.typedHeightFtIn('1', '7').problem, 'low');
  assert.equal(m.typedHeightFtIn('8', '7').problem, 'high');
  // The extremes the stepper shows (1′ 8″ and 8′ 6″, 33 and 1102 lb) are accepted and clamp to the stored limits.
  assert.equal(Math.round(m.typedHeightFtIn('1', '8').value / m.CM_PER_IN), 20);
  assert.equal(m.typedHeightFtIn('8', '6').value <= 260, true);
  assert.deepEqual(m.typedWeight('33', 'lb'), { value: 15, problem: null });
  assert.deepEqual(m.typedWeight('1102', 'lb'), { value: 1102 * m.KG_PER_LB, problem: null });
  assert.equal(m.typedWeight('1103', 'lb').problem, 'high');
  assert.deepEqual(m.typedWeight('70.5', 'kg'), { value: 70.5, problem: null });
  assert.equal(m.typedWeight('14.9', 'kg').problem, 'low');
  assert.match(m.typedNumberHint('age'), /13 to 120/);
  assert.match(m.typedNumberHint('height', 'ft-in'), /1′ 8″ to 8′ 6″/);
  assert.match(m.typedNumberHint('weight', 'lb'), /33 to 1102 lb/);
});

test('typed age saves the typed value; an unfinished or out-of-range entry holds Continue without changing the answer', async () => {
  const f = numberStepFixture('measurements', { age: 40 });
  assert.equal(f.part('a-age-field').value, '40');
  f.type('a-age-field', '7');
  assert.equal(f.h.id('a-age-field').props.problem, 'low'); assert.equal(f.footer().props.disabled, true);
  f.type('a-age-field', '130');
  assert.equal(f.h.id('a-age-field').props.problem, 'high'); assert.equal(f.footer().props.disabled, true);
  await f.press(); assert.deepEqual(f.calls, []);
  f.type('a-age-field', '');
  assert.equal(f.h.id('a-age-field').props.problem, null); assert.equal(f.footer().props.disabled, true);
  f.type('a-age-field', '42');
  assert.equal(f.footer().props.disabled, false);
  await f.press();
  assert.deepEqual(f.calls, [{ step: 'measurements', answers: { age: 42 } }]);
  assert.ok(f.h.id('screen-onboarding-body'));
});

test('a stepper tap continues from the typed number and clamps it into range', async () => {
  const f = numberStepFixture('measurements', { age: 40 });
  f.type('a-age-field', '7'); f.h.id('a-age-field').props.onStep(1); f.h.render();
  assert.equal(f.part('a-age-field').value, '13'); assert.equal(f.h.id('a-age-field').props.problem, null);
  f.type('a-age-field', '119'); f.h.id('a-age-field').props.onStep(1); f.h.render(); f.h.id('a-age-field').props.onStep(1); f.h.render();
  assert.equal(f.part('a-age-field').value, '120');
  await f.press(); assert.deepEqual(f.calls[0].answers, { age: 120 });
});

test('I’d rather not say sits with the age question and saves no age', async () => {
  const f = numberStepFixture('measurements', { age: 40 });
  f.type('a-age-field', '7');
  f.h.id('a-age-skip').props.onPress(); await settle(); f.h.render();
  assert.deepEqual(f.calls, [{ step: 'measurements', answers: { age: null } }]);
  assert.ok(f.h.id('screen-onboarding-body'));
});

test('imperial typed height and weight save in centimetres and kilograms; a bad inches part holds Continue', async () => {
  const f = numberStepFixture('measurements', {}, { heightUnit: 'ft-in', loadUnit: 'lb' });
  f.h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); f.h.render();
  f.calls.length = 0;
  assert.ok(f.h.id('screen-onboarding-body'));
  assert.deepEqual(f.h.id('a-height-field').props.parts.map(p => p.key), ['ft', 'in']);
  f.type('a-height-field', '5', 'ft'); f.type('a-height-field', '13', 'in');
  assert.equal(f.h.id('a-height-field').props.problem, 'format'); assert.equal(f.footer().props.disabled, true);
  await f.press(); assert.deepEqual(f.calls, []);
  f.type('a-height-field', '10', 'in');
  f.type('a-weight-field', '154');
  assert.equal(f.footer().props.disabled, false);
  await f.press();
  assert.deepEqual(f.calls, [{ step: 'measurements', answers: { heightCm: 177.8, weightKg: 69.9 }, preferences: { heightUnit: 'ft-in', loadUnit: 'lb' } }]);
});

test('switching units drops unsettled typed text and the field shows the saved value in the new unit', () => {
  const f = numberStepFixture('measurements', { heightCm: 180, weightKg: 80 });
  f.h.find(node => node.type === 'StepFooter').props.onPress();
  return settle().then(() => {
    f.h.render();
    f.type('a-height-field', '4');
    assert.equal(f.h.id('a-height-field').props.problem, 'low');
    f.h.id('a-units').props.onSelect('imperial'); f.h.render();
    assert.equal(f.h.id('a-height-field').props.problem, null);
    assert.deepEqual(f.h.id('a-height-field').props.parts.map(p => p.value), ['5', '11']);
    assert.equal(f.part('a-weight-field').value, '176');
  });
});

test('an unconfirmed write anchors its notice above the resting primary action, and only its retry moves on', async () => {
  const h = harness('OnboardingFlow.tsx'); const calls = [];
  const props = onboardingProps({ onboarding: async (base, patch) => {
    calls.push(patch.answers.name);
    if (calls.length === 1) throw new h.ApiError(0, 'network', 'Unknown', true);
    return { ...base, ...patch, revision: 5 };
  } });
  h.render(props); h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); h.render();
  const footer = h.find(node => node.props?.testID === 'screen-onboarding-name').props.footer;
  assert.equal(footer.props.notice.props.captureId, 'a-onboarding-notice');
  assert.equal(footer.props.children.type, 'StepFooter');
  assert.equal(footer.props.children.props.disabled, true);
  assert.equal(h.find(node => node.type === 'Nav').props.onBack, undefined);
  footer.props.notice.props.action.onPress(); await settle(); h.render();
  assert.deepEqual(calls, ['Original', 'Original']);
  assert.ok(h.id('screen-onboarding-age'));
  assert.equal(h.find(node => node.props?.testID === 'screen-onboarding-age').props.footer.props.notice, null);
});

test('the step stage, progress and focus target follow the screen; evidence screens hold the progress of the question before', async () => {
  const f = numberStepFixture('goals', { goals: ['stronger'] });
  const stage = () => f.h.find(node => node.type?.name === 'StepStage');
  const progress = () => f.h.id('a-onboarding-progress');
  assert.equal(stage().props.screen, 'goals'); assert.equal(progress().props.progress, 4 / 8);
  await f.press();
  assert.equal(stage().props.screen, 'outcome-plans'); assert.equal(progress().props.progress, 4 / 8);
  f.h.find(node => node.type === 'Nav').props.onBack(); f.h.render();
  assert.equal(stage().props.screen, 'goals');
});

test('a fourth goal is refused without changing the answer, and the limit is said and shown', () => {
  const f = numberStepFixture('goals', { goals: ['less-pain', 'stronger', 'keep-up-family'] });
  assert.ok(f.h.id('screen-onboarding-goals'));
  assert.equal(f.h.id('a-goal-3').props.silent, true); assert.equal(f.h.id('a-goal-0').props.silent, false);
  assert.equal(f.h.id('a-goal-limit').props.trigger, null);
  f.h.id('a-goal-3').props.onPress(); f.h.render();
  assert.equal(f.h.id('a-goal-limit').props.trigger, 1);
  assert.deepEqual(f.h.announcements, ['That’s three. Unselect one to choose another.']);
  assert.equal(f.h.id('a-goal-3').props.selected, false);
  f.h.id('a-goal-0').props.onPress(); f.h.render();
  assert.equal(f.h.id('a-goal-limit'), null);
  f.h.id('a-goal-3').props.onPress(); f.h.render();
  assert.equal(f.h.id('a-goal-3').props.selected, true);
  assert.equal(f.h.id('a-goal-limit').props.trigger, null);
});

test('voice actions live in the anchored bar, never inside the scrolling transcript content', async () => {
  const h = harness('VoiceSheet.tsx'); const speech = speechFixture();
  h.render({ visible: true, speech, onUse() {}, onClose() {} }); await settle();
  speech.emit(draft('current')); h.render();
  const frame = h.id('a-voice-sheet');
  const within = (node, id) => h.find(n => n.props?.testID === id || n.props?.captureId === id, node);
  assert.ok(within(frame.props.children, 'a-voice-transcript'));
  assert.equal(within(frame.props.children, 'a-voice-use'), null);
  assert.ok(within(frame.props.actions, 'a-voice-use'));
  assert.equal(frame.props.title, 'Check what we heard');
});

test('every voice recovery state keeps a typed way out in the anchored bar', async () => {
  for (const [availability, kind] of [
    [{ available: false, reason: 'permission_denied' }, 'denied'],
    [{ available: false, reason: 'recognizer_unavailable' }, 'unavailable'],
  ]) {
    const h = harness('VoiceSheet.tsx');
    h.render({ visible: true, speech: speechFixture({ availability: async () => availability }), onUse() {}, onClose() {} }); await settle(); h.render();
    assert.ok(h.find(n => n.props?.captureId === 'a-voice-type', h.id('a-voice-sheet').props.actions), kind);
  }
  const h = harness('VoiceSheet.tsx'); const speech = speechFixture();
  h.render({ visible: true, speech, onUse() {}, onClose() {} }); await settle();
  speech.emit({ ...draft('current', 'recording'), error: { sessionId: 'current', code: 'recognition_failed', message: 'x' } }); h.render();
  const actions = h.id('a-voice-sheet').props.actions;
  assert.ok(h.find(n => n.props?.captureId === 'a-voice-retry', actions)); assert.ok(h.find(n => n.props?.captureId === 'a-voice-type', actions));
});

test('body steppers continue from typed feet and inches and from a typed kilogram decimal on the half-kilogram grid', async () => {
  const imperial = numberStepFixture('measurements', {}, { heightUnit: 'ft-in', loadUnit: 'lb' });
  imperial.h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); imperial.h.render();
  imperial.type('a-height-field', '5', 'ft');
  imperial.h.id('a-height-field').props.onStep(1); imperial.h.render();
  assert.deepEqual(imperial.h.id('a-height-field').props.parts.map(p => p.value), ['5', '1']);
  imperial.type('a-height-field', '11', 'in');
  imperial.h.id('a-height-field').props.onStep(1); imperial.h.render();
  assert.deepEqual(imperial.h.id('a-height-field').props.parts.map(p => p.value), ['6', '0']);

  const metric = numberStepFixture('measurements');
  metric.h.find(node => node.type === 'StepFooter').props.onPress(); await settle(); metric.h.render();
  metric.type('a-weight-field', '70.3');
  metric.h.id('a-weight-field').props.onStep(1); metric.h.render();
  assert.equal(metric.part('a-weight-field').value, '70.5');
  metric.type('a-weight-field', '70.3');
  metric.h.id('a-weight-field').props.onStep(-1); metric.h.render();
  assert.equal(metric.part('a-weight-field').value, '70');
  metric.type('a-weight-field', '70.3');
  await metric.press();
  assert.deepEqual(metric.calls.at(-1).answers, { weightKg: 70.3 });
});
