const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; native modules are stubbed. The training copy and model are
// loaded for real (the strings must not be duplicated); only what they pull from React Native land is stubbed.
class ApiError extends Error {
  constructor(status, code, message, effectUnknown = false, originalEffectUnknown = false) {
    super(message); this.name = 'ApiError';
    Object.assign(this, { status, code, effectUnknown, originalEffectUnknown });
  }
}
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
const load = loader({ '../../api/client': { ApiError }, '../cues/CuesScreen': { normalizeCues: value => value } });
const f = load('v3/firstWorkout.ts');
const { TC, trainingErrorCopy } = load('../training/copy.ts');
const { COPY } = load('v3/copy.ts');

const legacy = (extra = {}) => ({ id: 'plan1', name: 'Full body A', minutes: 35, archived: false, revision: 1, items: [], ...extra });
const source = (extra = {}) => ({ schema: 'form.source-prescription-plan/v1', id: 'plan2', name: 'Source', archived: false, revision: 1, items: [], ...extra });

test('startFailure: a 401 is unauthenticated, an unknown effect keeps its key, a 409 plan conflict ends, anything else fails', () => {
  assert.equal(f.startFailure(new ApiError(401, 'unauthenticated', 'Signed out.'), 'k1'), 'unauthenticated');
  const unknown = f.startFailure(new ApiError(0, 'network_unavailable', 'Offline.', true), 'k1');
  assert.deepEqual(unknown, { status: 'unknown', key: 'k1', error: { status: 0, code: 'network_unavailable', message: 'Offline.', effectUnknown: true } });
  for (const code of ['plan_archived', 'stale_revision']) {
    assert.equal(f.startFailure(new ApiError(409, code, 'Conflict.'), 'k1').status, 'conflict', code);
  }
  assert.equal(f.startFailure(new ApiError(500, 'server_unavailable', 'Down.'), 'k1').status, 'failed');
  const failed = f.startFailure(new TypeError('boom'), 'k1');
  assert.equal(failed.status, 'failed');
  assert.equal('key' in failed, false, 'a definite failure carries no key: the next attempt gets a new one');
});

test('startStatus: idle and pending show nothing; unknown warns with the shared copy; failed and conflict use the error copy', () => {
  assert.equal(f.startStatus({ status: 'idle' }), null);
  assert.equal(f.startStatus({ status: 'pending', key: 'k1' }), null);
  const unknown = { status: 'unknown', key: 'k1', error: { status: 0, code: 'network_unavailable', message: 'Offline.', effectUnknown: true } };
  assert.deepEqual(f.startStatus(unknown), { tone: 'warning', message: TC.writeUnknown });
  const failed = { status: 'failed', error: { status: 503, code: 'server_unavailable', message: 'Down.', effectUnknown: false } };
  assert.deepEqual(f.startStatus(failed), { tone: 'error', message: trainingErrorCopy(failed.error, true) });
  assert.equal(f.startStatus(failed).message, TC.getUnavailable);
  const conflict = { status: 'conflict', error: { status: 409, code: 'plan_archived', message: 'Archived.', effectUnknown: false } };
  assert.deepEqual(f.startStatus(conflict), { tone: 'error', message: 'This plan was archived. Choose another plan.' });
});

test('readyStartActions: every row of the Ready table, with exact labels, ids and flags', () => {
  const error = { status: 503, code: 'server_unavailable', message: 'Down.', effectUnknown: false };
  const today = { id: 'today', label: 'Go to Today', testID: 'a-go-today' };
  // Cannot start: Go to Today alone, whatever the state says.
  assert.deepEqual(f.readyStartActions(false, { status: 'idle' }), { primary: today });
  assert.deepEqual(f.readyStartActions(false, { status: 'failed', error }), { primary: today });
  // Idle.
  assert.deepEqual(f.readyStartActions(true, { status: 'idle' }), {
    primary: { id: 'start', label: 'Start my first workout', testID: 'a-start-workout' }, secondary: today,
  });
  // Pending: the pill is busy with its reason, and Go to Today is visible but disabled.
  assert.deepEqual(f.readyStartActions(true, { status: 'pending', key: 'k1' }), {
    primary: { id: 'start', label: 'Starting your workout…', testID: 'a-start-workout', busy: true },
    secondary: { ...today, disabled: true },
  });
  // Unknown and failed: Try again keeps the pill's testID.
  for (const state of [{ status: 'unknown', key: 'k1', error }, { status: 'failed', error }]) {
    assert.deepEqual(f.readyStartActions(true, state), { primary: { id: 'start', label: 'Try again', testID: 'a-start-workout' }, secondary: today }, state.status);
  }
  // Conflict: nothing to retry, so Go to Today alone.
  assert.deepEqual(f.readyStartActions(true, { status: 'conflict', error }), { primary: today });
  assert.equal(COPY.ready.start, 'Start my first workout');
  assert.equal(COPY.ready.starting, 'Starting your workout…');
});

test('createFirstWorkoutPort: no Home means no port; archived plans and source plans without a renderer cannot start', () => {
  const resources = { sourceTraining: async () => { throw new Error('not used'); } };
  assert.equal(f.createFirstWorkoutPort(resources, { renderHome: false, renderSourceTraining: true }), undefined);
  const port = f.createFirstWorkoutPort(resources, { renderHome: true, renderSourceTraining: false });
  assert.equal(port.canStart(legacy()), true);
  assert.equal(port.canStart(legacy({ archived: true })), false);
  assert.equal(port.canStart(source()), false, 'a source plan needs a source-aware renderer');
  const withSource = f.createFirstWorkoutPort(resources, { renderHome: true, renderSourceTraining: true });
  assert.equal(withSource.canStart(source()), true);
  assert.equal(withSource.canStart(source({ archived: true })), false);
});

test('createFirstWorkoutPort.start calls source training once, with this plan and this key, and returns its session', async () => {
  const calls = [];
  const session = { id: 's1', status: 'active' };
  const resources = { sourceTraining: async () => ({ startWorkout: async (plan, key) => { calls.push([plan, key]); return session; } }) };
  const port = f.createFirstWorkoutPort(resources, { renderHome: true, renderSourceTraining: true });
  const plan = legacy();
  assert.equal(await port.start(plan, 'key-1'), session);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], plan);
  assert.equal(calls[0][1], 'key-1');
});
