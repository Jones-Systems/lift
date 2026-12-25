// Ways a set went missing, was shown as saved when it was not, or held up the rest of the workout.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

function load(relative, requireModule) {
  const file = resolve(__dirname, '..', relative), module = { exports: {} };
  const compiled = transpileCached(ts, file, readFileSync(file, 'utf8'), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS });
  new Function('require', 'module', 'exports', compiled)(requireModule, module, module.exports);
  return module.exports;
}
const unexpected = name => { throw new Error(`Unexpected runtime import: ${name}`); };
const { ApiError } = load('../../api/transport.ts', unexpected);
const model = load('model.ts', name => name === '../../api/client' ? { ApiError }
  : name === '../cues/CuesScreen' ? { normalizeCues: unexpected } : unexpected(name));
const copy = load('copy.ts', unexpected);

const offline = write => new ApiError(0, 'network_unavailable', 'Offline', write);
const stale = () => new ApiError(409, 'stale_revision', 'Changed');
const draft = (setNumber, reps = 8) => ({ occurrenceId: 'movement-1', setNumber, reps, weightKg: 20, status: 'confirmed' });
const first = { ...draft(1), id: 'set-1', revision: 1 };
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); };

/** The queue over a synthetic server that checks revisions like the API. `state` is what another device would see. */
function workout() {
  const state = { online: true, status: 'active', revision: 4, sets: [first] }, sent = [], completed = [];
  const read = () => structuredClone({ id: 'workout-1', revision: state.revision, status: state.status, sets: state.sets,
    occurrences: [{ id: 'movement-1', target: { setTarget: 3 } }] });
  const resources = {
    workout: async () => { if (!state.online) throw offline(false); return read(); },
    addSet: async (session, set, key) => {
      sent.push(key);
      if (!state.online) throw offline(true);
      if (set.reps === 0) throw new ApiError(422, 'invalid_request', 'Check the submitted fields.');
      if (session.revision !== state.revision) throw stale();
      const saved = { ...set, id: `set-${set.setNumber}`, revision: 1 };
      state.sets = [...state.sets, saved]; state.revision++;
      return { set: saved, sessionRevision: state.revision };
    },
    editSet: async (id, current, changes) => {
      const held = state.sets.find(set => set.id === current.id);
      if (held.revision !== current.revision) throw stale();
      const saved = { ...held, ...changes, revision: held.revision + 1 };
      state.sets = state.sets.map(set => set.id === saved.id ? saved : set); state.revision++;
      return { set: saved, sessionRevision: state.revision };
    },
    completeWorkout: async session => {
      if (session.revision !== state.revision) throw stale();
      state.status = 'completed'; state.revision++;
      return read();
    },
  };
  // Only the hook's ref, reducer and effect seams are modeled.
  const slots = []; let cursor = 0, key = 0;
  const hooks = load('useWorkout.ts', name => {
    if (name === 'react') return {
      useRef(value) { return slots[cursor++] ??= { current: value }; },
      useReducer(reducer, value) { const index = cursor++; slots[index] ??= value; return [slots[index], () => {}]; },
      useEffect(effect) { const index = cursor++; if (!slots[index]) { slots[index] = true; effect(); } },
    };
    if (name === '../../api/client') return { ApiError, commandKey: () => `key-${++key}` };
    if (name === './model') return model;
    if (name === './copy') return copy;
    if (name === './source-rest') return { createSourceRest: unexpected };
    return unexpected(name);
  });
  const initial = read();
  const ui = () => { cursor = 0; return hooks.useWorkout({ resources, initial, onCompleted: value => completed.push(value),
    onChanged() {}, onUnauthenticated: unexpected }); };
  return { state, resources, sent, completed, ui };
}

test('a set refused because the workout changed, with no signal to reload, asks to be sent again and is then saved', async () => {
  const { state, resources, completed, ui } = workout(), { addSet } = resources;
  state.revision = 7; // another device saved something
  resources.addSet = async (...args) => { try { return await addSet(...args); } finally { state.online = false; } };
  ui().logSet(draft(2)); await settle();

  const [waiting] = ui().commands;
  assert.equal(waiting.state.status, 'unknown', 'the row reads "Not confirmed", never "Saved"');
  assert.deepEqual(ui().notice, { kind: 'warning', text: copy.TC.setUnknown(2), retryKey: waiting.key });

  resources.addSet = addSet; state.online = true;
  ui().logSet(draft(3)); ui().retryCommand(waiting.key); await settle();
  assert.deepEqual(state.sets.map(set => set.setNumber), [1, 2, 3]); assert.equal(ui().commands.length, 0);
  await ui().finish(); assert.equal(completed.length, 1);
});

test('a slow check of what saved cannot take back a set saved in the meantime', async () => {
  const { resources, ui } = workout();
  const old = await resources.workout(); let answer;
  resources.workout = () => new Promise(resolve => { answer = () => resolve(old); });
  const check = ui().reconcile();
  ui().logSet(draft(2)); await settle(); assert.equal(ui().session.sets.length, 2);
  answer(); await check;
  assert.deepEqual(ui().session.sets.map(set => set.setNumber), [1, 2]); assert.equal(ui().session.revision, 5);
});

test('a workout finished elsewhere still ends here when this phone has a higher revision', async () => {
  const { state, ui, completed } = workout();
  ui().logSet(draft(2)); await settle();
  state.status = 'completed'; state.revision = 4;
  await ui().reconcile();
  assert.equal(ui().session.status, 'completed'); assert.equal(completed.length, 1);
});

test('an edit that waited behind another set does not replace what another device changed meanwhile', async () => {
  const { state, ui } = workout();
  state.sets = [{ ...first, reps: 12, revision: 2 }]; state.revision = 6;
  ui().logSet(draft(2)); ui().editSet(first, { reps: 9, weightKg: 20, status: 'confirmed' }); await settle();
  assert.equal(state.sets.find(set => set.id === 'set-1').reps, 12);
  assert.equal(ui().session.sets.find(set => set.id === 'set-1').reps, 12);
  assert.equal(ui().notice.text, copy.TC.removeConflict); assert.equal(ui().commands.length, 0);
});

test('a second change to a set waits for the answer to the first, and what was entered stays with the person', async () => {
  const { state, ui } = workout(), change = reps => ui().editSet(ui().session.sets[0], { reps, weightKg: 20, status: 'confirmed' });
  assert.equal(change(9), true); assert.equal(change(10), false); assert.equal(ui().voidSet(first), false); await settle();
  assert.equal(state.sets[0].reps, 9); assert.equal(change(10), true); await settle();
  assert.equal(state.sets[0].reps, 10); assert.equal(ui().commands.length, 0);
});

test('a set with no reps is refused at once, so offline it cannot hold up the sets after it', async () => {
  const { state, sent, ui } = workout();
  state.online = false;
  assert.equal(ui().logSet(draft(2, 0)), false); assert.equal(ui().notice.kind, 'error');
  assert.equal(ui().editSet(first, { reps: 0, weightKg: 20, status: 'confirmed' }), false);
  assert.equal(ui().logSet(draft(2)), true); await settle();
  const [waiting] = ui().commands; assert.deepEqual(sent, [waiting.key]);
  state.online = true; ui().retryCommand(waiting.key); await settle();
  assert.deepEqual(state.sets.map(set => [set.setNumber, set.reps]), [[1, 8], [2, 8]]);
});
