const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const compiled = new Map();
function load(relative, requireModule) {
  const file = resolve(__dirname, '..', relative);
  if (!compiled.has(file)) compiled.set(file, transpileCached(ts, file, readFileSync(file, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  }));
  const module = { exports: {} };
  new Function('require', 'module', 'exports', compiled.get(file))(requireModule, module, module.exports);
  return module.exports;
}
const unexpected = name => { throw new Error(`Unexpected runtime import: ${name}`); };
/** A key of the form the app makes; the phone takes no other back from storage. */
const uuid = name => createHash('md5').update(name).digest('hex').replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, '$1-$2-4$3-8$4-$5');
const { ApiError } = load('../../api/transport.ts', unexpected);
const model = load('model.ts', name => {
  if (name === '../../api/client') return { ApiError };
  if (name === '../cues/CuesScreen') return { normalizeCues: unexpected };
  return unexpected(name);
});
const copy = load('copy.ts', unexpected);
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const drain = () => new Promise(resolve => setImmediate(resolve));
const unknown = () => new ApiError(0, 'network_unavailable', 'Response lost', true);
const stale = () => new ApiError(409, 'stale_revision', 'Revision changed');
const draft = number => ({ occurrenceId: 'movement-1', setNumber: number, reps: 8, weightKg: 20, status: 'confirmed' });
const performed = { ...draft(1), id: 'set-1', revision: 1 };
const session = (overrides = {}) => ({ id: 'workout-1', revision: 4, status: 'active', sets: [performed],
  occurrences: [{ id: 'movement-1', target: { setTarget: 3 } }], ...overrides });
const completed = (overrides = {}) => session({ status: 'completed', revision: 5, ...overrides });

function fixture(overrides = {}, initial = session(), source = false, keyPrefix = 'command') {
  const calls = { complete: [], add: [], edit: [], void: [], reads: [], completed: [], changed: 0, unauthenticated: 0 };
  const resources = {
    completeWorkout: async value => completed({ revision: value.revision + 1 }),
    addSet: async (value, set) => ({ set: { ...set, id: `set-${set.setNumber}`, revision: 1 }, sessionRevision: value.revision + 1 }),
    editSet: async (id, set, changes) => ({ set: { ...set, ...changes, revision: set.revision + 1 }, sessionRevision: 5 }),
    voidSet: async (id, set) => ({ set: { ...set, status: 'voided', revision: set.revision + 1 }, sessionRevision: 5 }),
    workout: async () => session(),
    ...overrides,
  };
  for (const [method, bucket] of Object.entries({ completeWorkout: 'complete', addSet: 'add', editSet: 'edit', voidSet: 'void', workout: 'reads' })) {
    const invoke = resources[method];
    resources[method] = (...args) => { calls[bucket].push(args); return invoke(...args); };
  }
  // Only the hook's ref, reducer and mount cleanup seams are modeled; no renderer or native UI is simulated.
  const slots = []; const cleanups = []; let cursor = 0; let key = 0;
  const react = {
    useRef(value) { const index = cursor++; return slots[index] ??= { current: value }; },
    useReducer(reducer, value) { const index = cursor++; slots[index] ??= value;
      return [slots[index], () => { slots[index] = reducer(slots[index]); }]; },
    useEffect(effect) { const index = cursor++; if (!slots[index]) { slots[index] = true; cleanups.push(effect()); } },
  };
  const hooks = load('useWorkout.ts', name => {
    if (name === 'react') return react;
    if (name === '../../api/client') return { ApiError, commandKey: () => uuid(`${keyPrefix}-${++key}`) };
    if (name === './model') return model;
    if (name === './copy') return copy;
    if (name === './source-rest') return load('source-rest.ts', unexpected);
    return unexpected(name);
  });
  const read = (replacement = {}) => {
    cursor = 0;
    return hooks[source ? 'useSourceWorkout' : 'useWorkout']({ resources, initial, onCompleted: value => calls.completed.push(value),
      onChanged: () => calls.changed++, onUnauthenticated: () => calls.unauthenticated++, ...replacement });
  };
  return { read, calls, unmount: () => cleanups.forEach(cleanup => cleanup?.()) };
}

function attemptSets(workout) {
  workout.logSet(draft(2));
  workout.editSet(performed, { reps: 9, weightKg: 20, status: 'confirmed' });
  workout.voidSet(performed);
}
function assertNoSets(calls) {
  assert.deepEqual([calls.add.length, calls.edit.length, calls.void.length], [0, 0, 0]);
}

test('completion is single-flight across stale callbacks; confirmed completion stays read-only', async () => {
  const pending = deferred();
  const { read, calls } = fixture({ completeWorkout: () => pending.promise });
  const first = read();
  const flight = first.finish();
  const repeats = [first.finish(), read().finish()];
  try { assert.equal(calls.complete.length, 1); }
  finally { pending.resolve(completed()); await Promise.all([flight, ...repeats]); }
  assert.equal(read().session.status, 'completed');
  assert.equal(read().complete, null);
  attemptSets(first); await first.finish(); await read().finish(); await drain();
  assertNoSets(calls);
  assert.equal(calls.complete.length, 1);
  assert.equal(calls.completed.length, 1);
});

test('pending completion blocks sets, reset and manual readback from releasing its flight', async () => {
  const pending = deferred();
  const { read, calls } = fixture({ completeWorkout: () => pending.promise, workout: async () => completed() });
  const flight = read().finish();
  read().resetFinish(); attemptSets(read());
  await read().reconcile(); const repeat = read().finish();
  try {
    assertNoSets(calls);
    assert.equal(read().commands.length, 0);
    assert.equal(calls.complete.length, 1);
  } finally { pending.resolve(completed()); await Promise.all([flight, repeat]); }
  assert.equal(calls.completed.length, 1);
});

test('unknown completion retains exact key and body through active/failed readback and same-key retry', async () => {
  const retry = deferred(); let sends = 0; let reads = 0;
  const { read, calls } = fixture({
    completeWorkout: () => ++sends === 1 ? Promise.reject(unknown()) : retry.promise,
    workout: async () => { if (++reads === 1) return session({ revision: 9 }); throw new ApiError(0, 'network_unavailable', 'Offline'); },
  });
  await read().finish(); const retained = read().complete;
  assert.equal(retained.state.status, 'unknown');
  read().resetFinish(); attemptSets(read()); await read().reconcile(); await read().reconcile();
  assertNoSets(calls);
  assert.equal(read().complete.key, retained.key);
  assert.deepEqual(read().complete.payload, { expectedRevision: 4 });
  const flight = read().finish(); const repeat = read().finish(); attemptSets(read());
  try {
    assert.equal(calls.complete.length, 2);
    assert.deepEqual(calls.complete.map(([value, key]) => [value.id, value.revision, key]),
      [['workout-1', 4, retained.key], ['workout-1', 4, retained.key]]);
    assertNoSets(calls);
  } finally { retry.resolve(completed({ revision: 10 })); await Promise.all([flight, repeat]); }
  assert.equal(read().complete, null); assert.equal(calls.completed.length, 1);
});

test('completed readback settles unknown without another completion request', async () => {
  const { read, calls } = fixture({ completeWorkout: async () => { throw unknown(); }, workout: async () => completed() });
  await read().finish(); await read().reconcile(); await read().finish(); attemptSets(read());
  assert.equal(read().complete, null); assert.equal(read().session.status, 'completed');
  assert.equal(calls.complete.length, 1); assert.equal(calls.completed.length, 1); assertNoSets(calls);
});

test('queued set writes settle in order before finish uses their latest session revision', async () => {
  const first = deferred(); let adds = 0;
  const { read, calls } = fixture({ addSet: async (value, set) => ++adds === 1 ? first.promise :
    { set: { ...set, id: 'set-3', revision: 1 }, sessionRevision: 6 } });
  read().logSet(draft(2)); read().logSet(draft(3)); await read().finish();
  assert.equal(calls.add.length, 1); assert.equal(calls.complete.length, 0);
  first.resolve({ set: { ...draft(2), id: 'set-2', revision: 1 }, sessionRevision: 5 }); await drain();
  assert.deepEqual(calls.add.map(([value]) => value.revision), [4, 5]);
  await read().finish(); assert.equal(calls.complete[0][0].revision, 6);
});

test('unknown set blocks finish until its same-key retry settles', async () => {
  let adds = 0;
  const { read, calls } = fixture({ addSet: async (value, set) => {
    if (++adds === 1) throw unknown();
    return { set: { ...set, id: 'set-2', revision: 1 }, sessionRevision: 5 };
  } });
  read().logSet(draft(2)); await drain(); await read().finish();
  assert.equal(calls.complete.length, 0);
  const command = read().commands[0]; read().retryCommand(command.key); await drain();
  assert.equal(calls.add[0][2], calls.add[1][2]);
  await read().finish(); assert.equal(calls.complete[0][0].revision, 5);
});

test('definite completion rejection allows new sets and builds a fresh command at the advanced revision', async () => {
  let finishes = 0;
  const { read, calls } = fixture({ completeWorkout: async value => {
    if (++finishes === 1) throw new ApiError(422, 'invalid_completion', 'Rejected');
    return completed({ revision: value.revision + 1 });
  } });
  await read().finish(); assert.equal(read().complete.state.status, 'failed');
  read().logSet(draft(2)); await drain(); await read().finish();
  assert.equal(calls.add.length, 1);
  assert.deepEqual(calls.complete.map(([value]) => value.revision), [4, 5]);
  assert.notEqual(calls.complete[0][1], calls.complete[1][1]);
});

test('stale completion holds serialization through readback and accepts already completed state', async () => {
  const refresh = deferred();
  const { read, calls } = fixture({ completeWorkout: async () => { throw stale(); }, workout: () => refresh.promise });
  const flight = read().finish(); await drain();
  const repeat = read().finish(); attemptSets(read());
  try { assertNoSets(calls); assert.equal(calls.complete.length, 1); }
  finally { refresh.resolve(completed()); await Promise.all([flight, repeat]); }
  assert.equal(read().complete, null); assert.equal(read().session.status, 'completed');
  assert.equal(calls.completed.length, 1);
});

test('unknown retry with conflict and unavailable readback keeps the original command unresolved', async () => {
  let finishes = 0;
  const { read, calls } = fixture({ completeWorkout: async () => { throw ++finishes === 1 ? unknown() : stale(); },
    workout: async () => { throw new ApiError(0, 'network_unavailable', 'Offline'); } });
  await read().finish(); const original = read().complete;
  await read().finish(); read().resetFinish(); attemptSets(read());
  assert.equal(read().complete.state.status, 'unknown'); assertNoSets(calls);
  assert.equal(read().complete.key, original.key); assert.deepEqual(read().complete.payload, original.payload);
});

test('any later retry rejection preserves the original unknown completion until same-key success', async () => {
  for (const rejection of [new ApiError(422, 'invalid_completion', 'Rejected retry'), new ApiError(500, 'server_error', 'Failed retry')]) {
    let finishes = 0;
    const { read, calls } = fixture({ completeWorkout: async () => {
      if (++finishes === 1) throw unknown();
      if (finishes === 2) throw rejection;
      return completed();
    } });
    await read().finish(); const original = read().complete;
    await read().finish(); read().resetFinish(); attemptSets(read());
    assert.equal(read().complete?.state.status, 'unknown', `Retry ${rejection.status} cannot settle the first attempt`);
    assertNoSets(calls);
    assert.equal(read().complete.key, original.key); assert.deepEqual(read().complete.payload, original.payload);
    await read().finish();
    assert.deepEqual(calls.complete.map(([value, key]) => [value.revision, key]),
      Array.from({ length: 3 }, () => [4, original.key]));
    assert.equal(read().session.status, 'completed'); assert.equal(read().complete, null);
  }
});

test('completed initial state and unmounted callbacks never dispatch session mutations', async () => {
  const closed = fixture({}, completed());
  attemptSets(closed.read()); await closed.read().finish(); assertNoSets(closed.calls); assert.equal(closed.calls.complete.length, 0);
  const open = fixture(); const staleCallbacks = open.read(); open.unmount();
  attemptSets(staleCallbacks); await staleCallbacks.finish();
  assertNoSets(open.calls); assert.equal(open.calls.complete.length, 0);
});

const setMethod = { add: 'addSet', edit: 'editSet', void: 'voidSet' };
function enqueueHead(read, kind) {
  if (kind === 'add') read().logSet(draft(2));
  else if (kind === 'edit') read().editSet(performed, { reps: 9, weightKg: 20, status: 'confirmed' });
  else read().voidSet(performed);
}
function setResponse(kind, args, sessionRevision) {
  const set = kind === 'add' ? { ...args[1], id: 'set-2', revision: 1 }
    : { ...args[1], ...(kind === 'edit' ? args[2] : { status: 'voided' }), revision: args[1].revision + 1 };
  return { set, sessionRevision };
}
// The queue numbers sets itself, so the one behind the head is known by its reps.
const tail = { ...draft(3), reps: 7 }, isTail = set => set.reps === tail.reps;
const tailCalls = calls => calls.add.filter(([, set]) => isTail(set));
const headCalls = (calls, kind) => kind === 'add' ? calls.add.filter(([, set]) => !isTail(set)) : calls[kind];
const tailResponse = args => ({ set: { ...args[1], id: 'set-3', revision: 1 }, sessionRevision: args[0].revision + 1 });

for (const kind of ['add', 'edit', 'void']) test(`unknown ${kind} retains its request after later 422/500 rejection until same-key success`, async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-11-02T04:15:00.000Z') });
  for (const status of [422, 500]) {
    let attempts = 0;
    const { read, calls } = fixture({ [setMethod[kind]]: async (...args) => {
      if (kind === 'add' && isTail(args[1])) return tailResponse(args);
      if (++attempts === 1) throw unknown();
      if (attempts === 2) throw new ApiError(status, 'rejected_retry', 'Retry rejected');
      return setResponse(kind, args, 5);
    } });
    enqueueHead(read, kind); await drain();
    const key = read().commands[0].key;
    const first = structuredClone(headCalls(calls, kind)[0]);
    read().logSet(tail); read().retryCommand(key); read().retryCommand(key); await drain();
    await read().finish();
    assert.equal(read().commands[0]?.key, key, `${kind}/${status} retains its original command`);
    assert.equal(read().commands[0].state.status, 'unknown');
    assert.equal(read().notice?.retryKey, key);
    assert.equal(headCalls(calls, kind).length, 2);
    assert.equal(tailCalls(calls).length, 0); assert.equal(calls.complete.length, 0);
    assert.equal(calls.changed, 0);
    read().retryCommand(key); await drain();
    assert.deepEqual(headCalls(calls, kind), [first, first, first]);
    assert.equal(tailCalls(calls).length, 1); assert.equal(tailCalls(calls)[0][0].revision, 5);
    assert.equal(read().commands.length, 0);
    await read().finish(); assert.equal(calls.complete[0][0].revision, 6);
  }
});

for (const readback of ['failed', 'nonmatching']) test(`unknown set conflict with ${readback} readback retains its retry and blocks later commands`, async () => {
  // An older server refuses a numbered set once the workout has moved on. That is sent again at once: see useWorkout-orders.
  for (const [kind, code] of [...(readback === 'failed' ? [['add', 'stale_revision']] : []), ['edit', 'stale_revision'], ['void', 'stale_revision'],
    ['edit', 'set_voided'], ['void', 'set_voided']]) {
    let attempts = 0;
    const { read, calls } = fixture({
      [setMethod[kind]]: async (...args) => {
        if (kind === 'add' && isTail(args[1])) return tailResponse(args);
        if (++attempts === 1) throw unknown();
        throw new ApiError(409, code, 'Changed');
      },
      workout: async () => {
        if (readback === 'failed') throw new ApiError(0, 'network_unavailable', 'Offline');
        return session({ revision: 8 });
      },
    });
    enqueueHead(read, kind); await drain(); const key = read().commands[0].key;
    const first = structuredClone(headCalls(calls, kind)[0]);
    read().logSet(tail); read().retryCommand(key); await drain(); await read().finish();
    assert.equal(read().commands[0]?.key, key, `${kind}/${code} retains the unknown command`);
    assert.equal(read().commands[0].state.status, 'unknown');
    assert.equal(read().notice?.retryKey, key);
    assert.equal(tailCalls(calls).length, 0); assert.equal(calls.complete.length, 0);
    read().retryCommand(key); await drain();
    assert.equal(headCalls(calls, kind).length, 3);
    const request = args => kind === 'add' ? [args[0].id, args[0].revision, args[1], args[2]] : args;
    assert.deepEqual(headCalls(calls, kind).map(request), [request(first), request(first), request(first)]);
  }
});

for (const kind of ['add', 'edit', 'void']) test(`checking settles the unknown ${kind} before dispatching the queued tail`, async () => {
  const pending = deferred(); let answer = null;
  const { read, calls } = fixture({
    [setMethod[kind]]: async (...args) => {
      if (kind === 'add' && isTail(args[1])) return tailResponse(args);
      if (!answer) throw unknown();
      return { set: answer, sessionRevision: 7 };
    },
    workout: () => pending.promise,
  });
  enqueueHead(read, kind); await drain(); read().logSet(tail);
  const refresh = read().reconcile(), key = read().commands[0].key;
  // A new set is found by its ID. For a change only the server's own answer counts, so the same request goes again.
  const changed = kind === 'add' ? { ...draft(2), id: key, revision: 1 }
    : { ...performed, ...(kind === 'edit' ? { reps: 9 } : { status: 'voided' }), revision: 2 };
  if (kind !== 'add') answer = changed;
  try { assert.equal(tailCalls(calls).length, 0); await read().finish(); assert.equal(calls.complete.length, 0); }
  finally { pending.resolve(session({ revision: 8, sets: kind === 'add' ? [performed, changed] : [changed] })); await refresh; await drain(); }
  const [first, ...again] = headCalls(calls, kind); assert.equal(read().commands.length, 0);
  assert.deepEqual(again, kind === 'add' ? [] : [first]);
  assert.equal(tailCalls(calls).length, 1); assert.equal(tailCalls(calls)[0][0].revision, 8);
  assert.equal(read().notice, null);
  await read().finish(); assert.equal(calls.complete[0][0].revision, 9);
});

test('definite first set rejection still releases the queue without retrying the rejected command', async () => {
  for (const kind of ['add', 'edit', 'void']) {
    const { read, calls } = fixture({ [setMethod[kind]]: async (...args) => {
      if (kind === 'add' && isTail(args[1])) return tailResponse(args);
      throw new ApiError(422, 'invalid_set', 'Rejected');
    } });
    enqueueHead(read, kind); read().logSet(tail); await drain();
    assert.equal(headCalls(calls, kind).length, 1); assert.equal(read().commands.length, 0);
    assert.equal(tailCalls(calls).length, 1); assert.equal(tailCalls(calls)[0][0].revision, 4);
    await read().finish(); assert.equal(calls.complete[0][0].revision, 5);
  }
});

test('enqueue snapshots keep the original user values through queued delay and unknown retry', async () => {
  const pending = deferred(); let sends = 0;
  const { read, calls } = fixture({ addSet: async (value, input) => {
    sends++;
    if (sends === 1) return pending.promise;
    if (sends === 2) throw unknown();
    return { set: { ...input, id: 'set-3', revision: 1 }, sessionRevision: value.revision + 1 };
  } });
  const first = draft(2), second = draft(3);
  read().logSet(first); read().logSet(second);
  first.reps = 99; second.reps = 100; second.weightKg = 500;
  pending.resolve({ set: { ...draft(2), id: 'set-2', revision: 1 }, sessionRevision: 5 }); await drain();
  const retained = read().commands[0];
  assert.equal(retained.state.status, 'unknown'); assert.ok(Object.isFrozen(retained.payload.set));
  read().retryCommand(retained.key); await drain();
  assert.deepEqual(calls.add.map(([, input]) => [input.reps, input.weightKg]), [[8, 20], [8, 20], [8, 20]]);
  assert.deepEqual(calls.add.slice(1).map(([value, input, key]) => [value.revision, input, key]),
    Array.from({ length: 2 }, () => [5, draft(3), retained.key]));
  assert.equal(read().commands.length, 0);
});

test('a read settles an unknown add only by the ID of that very set, in that very workout', async () => {
  for (const [overrides, sends] of [[{}, 2], [{ status: 'draft' }, 2], [{ sessionId: 'foreign-session', id: uuid('command-1') }, 1]]) {
    const candidate = { ...draft(2), id: overrides.id ?? 'set-2', revision: 1, status: overrides.status ?? 'confirmed' };
    const { read, calls } = fixture({ addSet: async () => { throw unknown(); },
      workout: async () => session({ id: overrides.sessionId ?? 'workout-1', revision: 5, sets: [performed, candidate] }) });
    read().logSet(draft(2)); await drain(); const retained = read().commands[0];
    await read().reconcile(); await drain();
    assert.equal(read().commands[0]?.key, retained.key); assert.equal(read().commands[0]?.state.status, 'unknown');
    assert.equal(calls.add.length, sends); assert.ok(calls.add.every(([, , key]) => key === retained.key)); assert.equal(read().session.id, 'workout-1');
  }
});

test('late set success or failure after hook teardown cannot publish or dispatch queued successors', async () => {
  for (const rejected of [false, true]) {
    const pending = deferred();
    const { read, calls, unmount } = fixture({ addSet: () => pending.promise });
    const staleCallback = read(); staleCallback.logSet(draft(2)); staleCallback.logSet(draft(3)); unmount();
    if (rejected) pending.reject(unknown());
    else pending.resolve({ set: { ...draft(2), id: 'set-2', revision: 1 }, sessionRevision: 5 });
    await drain(); staleCallback.retryCommand(uuid('command-1')); await staleCallback.finish();
    assert.equal(calls.add.length, 1); assert.equal(calls.changed, 0); assert.equal(calls.completed.length, 0);
    assert.equal(calls.complete.length, 0); assert.equal(calls.unauthenticated, 0);
  }
});

const sourceDraft = (number, reps) => ({ schema: 'form.source-performed-set/v1', occurrenceId: 'movement-1',
  setNumber: number, status: 'confirmed', performance: { schema: 'form.source-performance/v1',
    kind: reps === undefined ? 'controlled-practice' : 'repetitions', ...(reps === undefined ? {} : { reps }),
    load: { kind: 'unspecified', basis: 'unknown' } } });
const sourcePerformed = () => ({ ...sourceDraft(1, 8), id: 'set-1', revision: 1 });
const sourceSession = (overrides = {}) => session({ planSnapshot: { schema: 'form.source-prescription-plan/v1',
  name: 'Source snapshot', items: [], duration: { kind: 'estimated-range', minMinutes: 15, maxMinutes: 25 } },
  occurrences: [{ id: 'movement-1', target: { native: { sets: 3 } } }], sets: [sourcePerformed()], ...overrides });
const sourceFixture = (overrides = {}, initial = sourceSession()) => fixture({
  workout: async () => sourceSession(),
  completeWorkout: async value => sourceSession({ revision: value.revision + 1, status: 'completed' }), ...overrides,
}, initial, true);

test('source return checks one history page and requires this workout at the current revision', async () => {
  const performedAt = '2026-01-02T12:10:00.000Z';
  const timed = sourceSession({ sets: [{ ...sourcePerformed(), performedAt }] });
  const pages = [{ ...timed, id: 'another' }, { ...timed, revision: 3 }, timed];
  let reads = 0;
  const f = sourceFixture({ history: async () => ({ items: [pages[reads++]], nextBefore: 'older' }) });
  for (const revision of [null, null, 4, 4]) {
    assert.equal(await f.read().checkReturn(() => true), revision);
  }
  assert.equal(f.read().session.sets[0].performedAt, performedAt);
  assert.equal(reads, 3);
  assert.equal(f.calls.reads.length, 4);
  assert.equal(f.calls.complete.length, 0);
  f.unmount();
});

function restFixture(overrides = {}) {
  let time = 1000;
  const subscriptions = new Set();
  const restTiming = { now: () => time, wallNow: () => time, subscribe: tick => { subscriptions.add(tick); return () => subscriptions.delete(tick); } };
  const f = sourceFixture(overrides, sourceSession({ occurrences: [{ id: 'movement-1', target: { native: { sets: 3, rest_seconds: 150 } } }] }));
  return { ...f, subscriptions, read: (replacement = {}) => f.read({ restTiming, ...replacement }),
    time: value => { time = value; }, tick: () => [...subscriptions].forEach(tick => tick()) };
}

test('source rest controls use only the occurrence duration without writes and clean up on completion', async () => {
  const f = restFixture(), old = f.read();
  assert.equal(old.startRest('movement-1'), true); f.time(11000); f.tick();
  assert.equal(f.read().rest.remainingMs, 140000); assert.equal(old.pauseRest(), true);
  assert.equal(f.subscriptions.size, 0); assert.equal(old.resumeRest(), true);
  assertNoSets(f.calls); assert.deepEqual(f.calls.reads, []); assert.deepEqual(f.calls.complete, []);
  await old.finish();
  assert.equal(f.subscriptions.size, 0); assert.equal(f.read().rest, null);
  assert.equal(old.startRest('movement-1'), false); assert.equal(old.resumeRest(), false);
  assert.equal(f.calls.complete.length, 1); f.unmount();
});

test('source rest cannot restart through captured controls during pending or unknown completion', async () => {
  const pending = deferred(), f = restFixture({ completeWorkout: () => pending.promise }), old = f.read();
  old.startRest('movement-1'); const finish = old.finish();
  assert.equal(f.subscriptions.size, 0); assert.equal(old.startRest('movement-1'), false);
  assert.equal(f.read().startRest('movement-1'), false);
  pending.reject(unknown()); await finish;
  assert.equal(f.read().complete.state.status, 'unknown'); assert.equal(old.startRest('movement-1'), false);
  assert.equal(f.read().rest, null); assert.equal(f.subscriptions.size, 0); f.unmount();
});

test('source rest owner replacement, auth expiry and unmount invalidate subscriptions and stale controls', () => {
  for (const end of ['resource', 'auth', 'unmount']) {
    const f = restFixture(); let current = true;
    const old = f.read({ isCurrent: () => current }); old.startRest('movement-1');
    if (end === 'resource') f.read({ resources: {}, isCurrent: () => current });
    else if (end === 'auth') { current = false; f.tick(); }
    else f.unmount();
    assert.equal(f.subscriptions.size, 0); assert.equal(old.startRest('movement-1'), false);
    assert.equal(old.pauseRest(), false); assert.equal(old.resumeRest(), false); assert.equal(old.dismissRest(), false);
    assertNoSets(f.calls); assert.deepEqual(f.calls.complete, []); f.unmount();
  }
});

test('source practice unknown retry preserves nested intent, key and revision before releasing the repetition tail', async () => {
  let sends = 0;
  const { read, calls } = sourceFixture({ addSet: async (value, set) => {
    if (++sends === 1) throw unknown();
    return { set: { ...set, id: `set-${set.setNumber}`, revision: 1 }, sessionRevision: value.revision + 1 };
  } });
  const practice = sourceDraft(2); read().logSet(practice); await drain();
  const original = read().commands[0];
  practice.performance.kind = 'repetitions'; practice.performance.reps = 99; practice.performance.load.basis = 'total';
  read().logSet(sourceDraft(3, 6)); await read().finish();
  assert.equal(calls.add.length, 1); assert.equal(calls.complete.length, 0);
  read().retryCommand(original.key); read().retryCommand(original.key); await drain();
  assert.deepEqual(calls.add.slice(0, 2).map(([value, set, key]) => [value.revision, set, key]),
    Array.from({ length: 2 }, () => [4, sourceDraft(2), original.key]));
  assert.ok(Object.isFrozen(original.payload) && Object.isFrozen(original.payload.set.performance.load));
  assert.equal(calls.add[2][0].revision, 5);
  assert.equal(read().session.sets[1].performance.kind, 'controlled-practice');
  assert.equal(Object.hasOwn(read().session.sets[1], 'reps'), false);
  await read().finish(); assert.equal(calls.complete[0][0].revision, 6);
});

test('source corrections snapshot original nested set and changes across lost acknowledgement and later rejection', async () => {
  let sends = 0;
  const initial = sourceSession(), originalSet = structuredClone(initial.sets[0]);
  const { read, calls } = sourceFixture({ editSet: async (id, set, patch) => {
    if (++sends === 1) throw unknown();
    if (sends === 2) throw new ApiError(422, 'rejected_retry', 'Rejected retry');
    return { set: { ...set, ...patch, revision: set.revision + 1 }, sessionRevision: 5 };
  } }, initial);
  const { occurrenceId, setNumber, ...patch } = sourceDraft(1, 9);
  read().editSet(originalSet, patch); await drain(); const retained = read().commands[0];
  originalSet.performance.reps = 50; originalSet.revision = 7; patch.performance.reps = 70;
  read().retryCommand(retained.key); await drain();
  assert.equal(read().commands[0].state.status, 'unknown');
  read().retryCommand(retained.key); await drain();
  assert.deepEqual(calls.edit.map(([, set, changes, key]) => [set.revision, set.performance.reps, changes.performance.reps, key]),
    Array.from({ length: 3 }, () => [1, 8, 9, retained.key]));
  assert.equal(read().session.sets[0].performance.reps, 9);
});

test('source readback never treats absent legacy numeric fields as acknowledgement of a different performance', async () => {
  for (const mutate of [set => { set.performance = sourceDraft(2, 8).performance; }, set => { set.status = 'draft'; },
    set => { delete set.schema; delete set.performance; }]) {
    const candidate = { ...sourceDraft(2), id: 'set-2', revision: 1 }; mutate(candidate);
    const { read, calls } = sourceFixture({ addSet: async () => { throw unknown(); },
      workout: async () => sourceSession({ revision: 5, sets: [sourcePerformed(), candidate] }) });
    read().logSet(sourceDraft(2)); await drain(); const command = read().commands[0];
    await read().reconcile(); await read().finish();
    assert.equal(read().commands[0]?.key, command.key); assert.equal(calls.complete.length, 0);
  }
});

test('source queue keeps malformed acknowledgement unknown and suppresses late effects after teardown', async () => {
  const pending = deferred(); let sends = 0;
  const { read, calls, unmount } = sourceFixture({ addSet: async () => {
    if (++sends === 1) throw new ApiError(502, 'training_response_invalid', 'Invalid receipt', true);
    return pending.promise;
  } });
  read().logSet(sourceDraft(2)); await drain(); const command = read().commands[0];
  assert.equal(command.state.status, 'unknown'); read().retryCommand(command.key); unmount();
  pending.resolve({ set: { ...sourceDraft(2), id: 'set-2', revision: 1 }, sessionRevision: 5 }); await drain();
  assert.equal(calls.changed, 0); assert.equal(calls.completed.length, 0); assert.equal(calls.add[0][2], calls.add[1][2]);
});

test('source hook refuses getter intents and latches an owner replacement before stale callbacks can dispatch', async () => {
  const f = sourceFixture(); let getters = 0;
  const invalid = sourceDraft(2);
  Object.defineProperty(invalid.performance, 'load', { enumerable: true, get() { getters++; return { kind: 'unspecified', basis: 'unknown' }; } });
  assert.throws(() => f.read().logSet(invalid)); assert.equal(getters, 0); assert.equal(f.calls.add.length, 0);
  const staleCallback = f.read(); f.read({ initial: sourceSession({ id: 'replacement' }) });
  staleCallback.logSet(sourceDraft(2)); await staleCallback.finish(); await drain();
  assert.equal(f.calls.add.length, 0); assert.equal(f.calls.complete.length, 0);
});

test('source execution follows authoritative correction and void revisions without mutating prior projections', async () => {
  const f = sourceFixture({ editSet: async (id, set, patch) => ({
    set: { ...set, ...patch, revision: 2 }, sessionRevision: 5 }),
  voidSet: async (id, set) => ({ set: { ...set, status: 'voided', revision: 3 }, sessionRevision: 6 }) });
  const original = f.read().execution;
  assert.equal(original.occurrences[0].observedCounts.confirmed, 1);
  f.read().editSet(f.read().session.sets[0], { schema: 'form.source-performed-set/v1', status: 'confirmed', performance: sourceDraft(1, 9).performance });
  await drain(); const corrected = f.read().execution;
  assert.equal(corrected.sessionRevision, 5); assert.equal(corrected.occurrences[0].sets[0].revision, 2);
  assert.equal(corrected.occurrences[0].sets[0].performance.kind, 'repetitions');
  assert.equal(corrected.occurrences[0].sets[0].performance.reps, 9);
  f.read().voidSet(f.read().session.sets[0]); await drain(); const voided = f.read().execution;
  assert.equal(voided.sessionRevision, 6); assert.deepEqual(voided.occurrences[0].observedCounts, { confirmed: 0, draft: 0, voided: 1 });
  assert.equal(voided.occurrences[0].confirmedShortfall, 3); assert.equal(voided.occurrences[0].sets[0].revision, 3);
  assert.equal(original.sessionRevision, 4); assert.equal(original.occurrences[0].sets[0].performance.reps, 8);
  assert.equal(corrected.occurrences[0].observedCounts.confirmed, 1); f.unmount();
});

test('source execution excludes pending and unknown queue intent until an authoritative readback', async () => {
  const pending = deferred(), authoritative = sourceSession({ revision: 9, sets: [sourcePerformed(),
    { ...sourceDraft(2), id: 'set-2', revision: 1 }] });
  const f = sourceFixture({ addSet: () => pending.promise, workout: async () => authoritative });
  f.read().logSet(sourceDraft(2)); f.read().logSet(sourceDraft(3, 6));
  assert.equal(f.read().commands.length, 2); assert.equal(f.read().execution.occurrences[0].observedCounts.confirmed, 1);
  assert.equal(f.read().execution.sessionRevision, 4);
  pending.reject(unknown()); await drain();
  assert.equal(f.read().commands[0].state.status, 'unknown');
  assert.equal(f.read().execution.occurrences[0].sets.length, 1);
  await f.read().reconcile(); const execution = f.read().execution;
  assert.equal(execution.sessionRevision, 9); assert.equal(execution.occurrences[0].observedCounts.confirmed, 2);
  assert.deepEqual(execution.occurrences[0].sets.map(set => set.id), ['set-1', 'set-2']);
  assert.equal(execution.occurrences[0].confirmedShortfall, 1); f.unmount();
});

test('source execution preserves empty completion without declaring prescribed occurrences complete', async () => {
  const initial = sourceSession({ sets: [] });
  const f = sourceFixture({ completeWorkout: async value => ({ ...value, revision: 5, status: 'completed', completedAt: '2026-10-12T12:00:00Z' }) }, initial);
  await f.read().finish(); const execution = f.read().execution;
  assert.equal(execution.sessionStatus, 'completed'); assert.equal(execution.sessionRevision, 5);
  assert.equal(execution.occurrences[0].observedCounts.confirmed, 0); assert.equal(execution.occurrences[0].confirmedShortfall, 3);
  assert.deepEqual(execution.occurrences[0].sets, []); assert.equal(Object.hasOwn(execution.occurrences[0], 'completed'), false);
  assert.equal(f.calls.complete.length, 1); f.unmount();
});

/* ---------------- device copy of unsettled commands ---------------- */

const { pendingSetStore, preparePendingSetsCleanup, clearPendingSets } = load('pendingSets.ts', name => {
  if (name === 'expo-crypto') return { CryptoDigestAlgorithm: { SHA256: 'sha256' },
    digestStringAsync: async (algorithm, value) => createHash(algorithm).update(value).digest('hex') };
  if (name === '../onboarding/draft') return { deviceSecureItems: null };
  if (name === '../../api/trainingCodec') return load('../../api/trainingCodec.ts', name => name === './transport' ? { ApiError }
    : name === './replyFields' ? load('../../api/replyFields.ts', unexpected) : unexpected(name));
  return unexpected(name);
});
const device = () => {
  const values = new Map();
  return { values, getItem: async key => values.get(key) ?? null, setItem: async (key, value) => { values.set(key, value); },
    deleteItem: async key => { values.delete(key); } };
};
const scope = { baseURL: 'https://form.synthetic.invalid', accountId: 'account-1', sessionId: 'workout-1' };
/** One run of the app: a new queue with new keys over whatever the device still holds. */
async function launch(items, run, overrides = {}, { initial = session(), source = false, ...owner } = {}) {
  const f = fixture(overrides, initial, source, run);
  const pending = pendingSetStore({ ...scope, ...owner }, items);
  const read = () => f.read({ pending });
  read(); await drain();
  return { ...f, read };
}
/** The items that hold sets, without the account's list of them. */
const setItems = items => [...items.values.keys()].filter(key => key.startsWith('form.workout.pending-sets.v1.'));
const stored = items => setItems(items).flatMap(key => JSON.parse(items.values.get(key)).commands);
const offline = { addSet: async () => { throw unknown(); }, editSet: async () => { throw unknown(); }, voidSet: async () => { throw unknown(); } };

test('sets are refused, not swallowed, while completion is pending or unknown', async () => {
  const pending = deferred();
  const { read, calls } = fixture({ completeWorkout: () => pending.promise });
  const attempts = () => [read().logSet(draft(2)), read().editSet(performed, { reps: 9, weightKg: 20, status: 'confirmed' }), read().voidSet(performed)];
  const flight = read().finish(); assert.deepEqual(attempts(), [false, false, false]);
  pending.reject(unknown()); await flight;
  assert.equal(read().complete.state.status, 'unknown'); assert.deepEqual(attempts(), [false, false, false]);
  assertNoSets(calls);
  assert.equal(fixture().read().logSet(draft(2)), true);
});

for (const kind of ['add', 'edit', 'void']) test(`an app kill keeps an unconfirmed ${kind} and the set behind it; reopening resends the same key and body first`, async () => {
  const items = device(), first = await launch(items, 'first', offline);
  enqueueHead(first.read, kind); await drain(); first.read().logSet(tail); await drain();
  const original = structuredClone(headCalls(first.calls, kind)[0]);
  assert.equal(tailCalls(first.calls).length, 0); first.unmount();

  const again = await launch(items, 'second', { [setMethod[kind]]: async (...args) =>
    kind === 'add' && isTail(args[1]) ? tailResponse(args) : setResponse(kind, args, 5) });
  await drain();
  const request = args => kind === 'add' ? [args[0].id, args[0].revision, args[1], args[2]] : args;
  assert.deepEqual(headCalls(again.calls, kind).map(request), [request(original)]);
  assert.deepEqual(tailCalls(again.calls).map(args => [args[0].revision, args[2]]), [[5, uuid('first-2')]]);
  assert.equal(again.read().commands.length, 0); assert.equal(setItems(items).length, 0, 'confirmed commands leave nothing behind');
});

test('the set and its key are on the device before the request leaves, so a kill mid-request resends exactly it', async t => {
  const performedAt = '2026-11-02T04:15:00.000Z';
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(performedAt) });
  const items = device(); let atSend;
  const first = await launch(items, 'first', { addSet: () => { atSend = stored(items); return new Promise(() => {}); } });
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const { setNumber: _, ...values } = draft(2); assert.deepEqual(atSend, [{ key: uuid('first-1'), kind: 'add', performedAt, set: values, dispatched: true }]);
  assert.deepEqual(first.calls.add[0][4], { version: 2, performedAt, clientNow: performedAt });
  t.mock.timers.tick(3_600_000);

  // Another device moved the session on meanwhile. The key and values are what make it the same set.
  const again = await launch(items, 'second', offline, { initial: session({ revision: 9 }) });
  assert.deepEqual(again.calls.add[0][4], { version: 2, performedAt, clientNow: '2026-11-02T05:15:00.000Z' });
  assert.deepEqual(again.calls.add.map(([, set, key, next]) => [set, key, next]), [[draft(2), uuid('first-1'), true]]);
  assert.equal(again.read().commands[0].state.status, 'unknown'); assert.equal(again.read().notice.retryKey, uuid('first-1'));
  await again.read().finish(); assert.equal(again.calls.complete.length, 0, 'finish still waits for the restored set');
});

test('a set the reopened session already shows is settled without another request', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const applied = { ...draft(2), id: uuid('first-1'), revision: 1 };
  const again = await launch(items, 'second', {}, { initial: session({ revision: 5, sets: [performed, applied] }) });
  assertNoSets(again.calls); assert.equal(again.read().commands.length, 0); assert.equal(setItems(items).length, 0);
});

test('another account, workout or server neither sees nor sends the stored commands', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const [name] = setItems(items), value = items.values.get(name);
  for (const secret of [scope.accountId, scope.baseURL, scope.sessionId]) assert.ok(![...items.values].join().includes(secret));
  for (const owner of [{ accountId: 'account-2' }, { sessionId: 'workout-2', initial: session({ id: 'workout-2' }) }, { baseURL: 'https://other.synthetic.invalid' }]) {
    const other = await launch(items, 'other', {}, owner);
    assert.equal(other.read().commands.length, 0); assertNoSets(other.calls);
    other.read().logSet(draft(2)); await drain(); assert.deepEqual(other.calls.add.map(args => args[2]), [uuid('other-1')]); other.unmount();
    assert.deepEqual([...items.values].filter(([key]) => setItems(items).includes(key)), [[name, value]], 'the original record is untouched');
  }
  assert.deepEqual((await launch(items, 'second')).calls.add.map(args => args[2]), [uuid('first-1')]);
});

test('the end of a sign-in keeps the stored commands for the same account', async () => {
  for (const ended of [new ApiError(401, 'unauthenticated', 'Signed out'), new ApiError(409, 'session_changed', 'Changed', false, true)]) {
    const items = device(), first = await launch(items, 'first', { addSet: async () => { throw ended; } });
    first.read().logSet(draft(2)); await drain(); assert.equal(first.read().commands[0].state.status, 'unknown'); first.unmount();
    assert.deepEqual((await launch(items, 'second')).calls.add.map(args => args[2]), [uuid('first-1')]);
  }
});

test('a definite rejection is reported, kept through restarts and does not block the next set', async () => {
  for (const [rejection, kept] of [[new ApiError(422, 'invalid_set', 'Rejected'), false], [new ApiError(429, 'rate_limited', 'Slow down'), true]]) {
    const items = device(), again = await launch(items, 'first', { addSet: async (...args) => { if (isTail(args[1])) return tailResponse(args); throw rejection; } });
    again.read().logSet(draft(2)); await drain();
    if (kept) assert.equal(again.read().commands[0].state.status, 'unknown'); else assert.deepEqual(again.read().notice, { kind: 'error', text: 'Rejected' });
    again.read().logSet(tail); await drain(); assert.equal(tailCalls(again.calls).length, kept ? 0 : 1); again.unmount();
    assert.deepEqual(stored(items).map(command => command.key), kept ? [uuid('first-1'), uuid('first-2')] : [uuid('first-1')]);
    if (kept) continue;
    const third = await launch(items, 'third'); assertNoSets(third.calls); // the refusal is stored with the set
    const [{ state, stored: held }] = third.read().entries; assert.deepEqual([state.status, state.error.message, held], ['conflict', 'Rejected', true]);
    third.read().retryCommand(uuid('first-1')); await drain(); assert.deepEqual(third.calls.add.map(args => args[2]), [uuid('first-1')]); assert.deepEqual(stored(items), []);
  }
});

const rejected = async () => { throw new ApiError(422, 'invalid_set', 'Rejected'); };

/** Old versions could start the next request before removing its predecessor from this snapshot. */
async function legacyQueue(...keys) {
  const items = device(), { setNumber: _, ...set } = draft(2);
  await pendingSetStore(scope, items).save({ entries: keys.map(key => ({ key, kind: 'add', set })), finish: null, unreadable: [] });
  return items;
}
const added = (key, number) => ({ ...draft(number), id: key, revision: 1 });

for (const count of [1, 2]) test(`legacy restart with ${count} saved predecessors keeps a late request ahead of new sets`, async () => {
  const saved = [uuid('a'), uuid('b')].slice(0, count), late = uuid('late');
  const items = await legacyQueue(...saved, late);
  const initial = session({ revision: 4 + count, sets: [performed, ...saved.map((key, i) => added(key, i + 2))] });
  let server = initial;
  const again = await launch(items, 'again', { workout: async () => server, addSet: rejected }, { initial });
  assert.equal(again.read().entries[0].state.status, 'unknown');
  await again.read().discard(late);
  again.read().logSet(draft(3 + count)); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [late]);
  assert.deepEqual(stored(items).map(entry => entry.key), [late, uuid('again-1')]);
  // The original request finally arrives. Only now may the next set leave.
  server = { ...initial, sets: [...initial.sets, added(late, 2 + count)], revision: initial.revision + 1 };
  await again.read().reconcile(); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [late, uuid('again-1')]);
});

for (const saved of [false, true]) test(`a fresh legacy receipt cannot rule out a late successor (saved prefix: ${saved})`, async () => {
  // A was refused. The old app sent B before it finished removing A from storage, then stopped.
  const prefix = saved ? [uuid('saved')] : [], a = uuid('a'), b = uuid('b'), receipt = deferred();
  const items = await legacyQueue(...prefix, a, b);
  const initial = saved ? session({ revision: 5, sets: [performed, added(prefix[0], 2)] }) : session();
  let server = initial;
  const again = await launch(items, 'again', { workout: async () => server, addSet: async (value, set, key) =>
    key === a ? receipt.promise : key === b ? rejected() : { set: added(key, set.setNumber), sessionRevision: value.revision + 1 } }, { initial });
  assert.deepEqual(again.calls.add.map(args => args[2]), [a]);
  again.read().logSet(draft(4)); await drain();
  assert.equal(stored(items).find(entry => entry.key === b).dispatched, undefined);
  receipt.resolve({ set: added(a, saved ? 3 : 2), sessionRevision: initial.revision + 1 }); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b]);
  assert.deepEqual(again.read().commands.map(c => [c.key, c.state.status]), [[b, 'unknown'], [uuid('again-1'), 'idle']]);
  await again.read().discard(b); await drain();
  assert.deepEqual(stored(items).map(entry => [entry.key, entry.dispatched]), [[b, undefined], [uuid('again-1'), false]]);
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b]);
  // The original B arrives after the retry's 422. Only B's own readback releases the queue.
  const current = again.read().session;
  server = { ...current, sets: [...current.sets, added(b, saved ? 4 : 3)], revision: current.revision + 1 };
  await again.read().reconcile(); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b, uuid('again-1')]);
  assert.deepEqual(again.read().session.sets.map(set => set.id), ['set-1', ...prefix, a, b, uuid('again-1')]);
  assert.deepEqual(stored(items), []);
});

for (const evidence of ['voided', 'failed read', 'old receipt', 'revision gap', 'idempotency mismatch']) {
  test(`legacy restart cannot rule out a prior commit after ${evidence}`, async () => {
    const a = uuid('a'), b = uuid('b'), items = await legacyQueue(a, b);
    const initial = evidence === 'voided' ? session({ revision: 6, sets: [performed, { ...added(a, 2), revision: 2, status: 'voided' }] }) : session();
    const again = await launch(items, 'again', {
      workout: async () => {
        if (evidence === 'failed read') throw unknown();
        return initial;
      },
      addSet: async (_value, _set, key) => {
        if (key === b) return rejected();
        if (evidence === 'idempotency mismatch') throw new ApiError(409, 'idempotency_mismatch', 'Earlier format');
        return { set: added(a, 2), sessionRevision: evidence === 'old receipt' ? 4 : 6 };
      },
    }, { initial });
    if (evidence === 'failed read') assert.equal(again.read().refresh.error.code, 'network_unavailable');
    assert.deepEqual(again.read().commands.map(c => [c.key, c.state.status]), [[b, 'unknown']]);
    assert.deepEqual(again.calls.add.map(args => args[2]), evidence === 'voided' ? [b] : [a, b]);
  });
}

test('a legacy queue with a stored refusal still protects every unresolved request across retries', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.read().logSet(tail); await drain(); first.unmount();
  const [name] = setItems(items), record = JSON.parse(items.values.get(name));
  const [a, b] = record.commands.map(entry => entry.key);
  for (const entry of record.commands) delete entry.dispatched;
  // An earlier refusal still in the list doesn't count as the head.
  const kept = uuid('refused');
  record.commands.unshift({ ...record.commands[0], key: kept });
  record.refused = { [kept]: { status: 422, code: 'invalid_set', message: 'Rejected' } };
  items.values.set(name, JSON.stringify(record));
  let late = true;
  const again = await launch(items, 'second', { addSet: async (value, set, key) => late || key === b ? rejected()
    : { set: { ...set, id: key, revision: 1 }, sessionRevision: value.revision + 1 } });
  assert.deepEqual(again.calls.add.map(args => args[2]), [a]);
  assert.equal(again.read().commands[0].state.status, 'unknown');
  late = false;
  await again.read().reconcile(); await drain();
  again.read().logSet(draft(3)); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, a, b]);
  assert.deepEqual(again.read().entries.map(({ entry, state }) => [entry.key, state.status]),
    [[kept, 'conflict'], [b, 'unknown'], [uuid('second-1'), 'idle']]);
  await again.read().discard(b);
  assert.deepEqual(stored(items).map(entry => entry.key), [kept, b, uuid('second-1')]);
});

test('a completed workout rules out late additions after a 422 and releases the next entry for review', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.read().logSet(tail); await drain(); first.unmount();
  const keys = stored(items).map(entry => entry.key);
  const again = await launch(items, 'second', { workout: async () => completed(),
    addSet: async () => { throw new ApiError(422, 'invalid_request', 'Check the submitted fields.'); } });
  assert.equal(again.read().commands[0].state.status, 'unknown');
  await again.read().askAgain(); await drain();
  assert.equal(again.read().session.status, 'completed');
  assert.deepEqual(again.read().entries.map(({ entry, state }) => [entry.key, state.status]), keys.map(key => [key, 'conflict']));
  const sent = again.calls.add.length;
  for (let i = 0; i < 3; i++) { await again.read().askAgain(); await drain(); }
  assert.equal(again.calls.add.length, sent);
  for (const key of keys) await again.read().discard(key);
  assert.deepEqual(stored(items), []);
});

test('after restart a first 422 for the unsent second set releases the third, Discard and Finish', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.read().logSet(tail); await drain();
  const [a, b] = stored(items).map(entry => entry.key);
  assert.deepEqual(stored(items).map(entry => entry.dispatched), [true, false]);
  assert.deepEqual(first.calls.add.map(args => args[2]), [a]); first.unmount();
  const again = await launch(items, 'second', { addSet: async (value, set, key) => key === b ? rejected()
    : { set: { ...set, id: key, revision: 1 }, sessionRevision: value.revision + 1 } });
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b]);
  assert.equal(again.read().entries[0].state.status, 'conflict');
  assert.equal(JSON.parse(items.values.get(setItems(items)[0])).version, 3);
  again.read().logSet(draft(3)); await drain();
  const c = uuid('second-1');
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b, c]);
  await again.read().retryCommand(b); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [a, b, c, b]);
  assert.deepEqual(again.read().session.sets.map(set => set.id), ['set-1', a, c]);
  const initial = again.read().session; again.unmount();
  const last = await launch(items, 'third', {}, { initial });
  assertNoSets(last.calls);
  assert.equal(last.read().entries[0].state.error.message, 'Rejected');
  await last.read().discard(b); assert.deepEqual(stored(items), []);
  await last.read().finish(); assert.equal(last.calls.completed.length, 1);
});

test('a dispatch marker must reach storage before a request, and a failed marker retries without losing the entry', async () => {
  const items = device(), writes = [], gate = deferred();
  let full = true;
  const app = await launch({ ...items, setItem: async (name, value) => {
    if (name.includes('pending-sets.v1.')) {
      const [entry] = JSON.parse(value).commands;
      writes.push(entry.dispatched);
      if (entry.dispatched && full) await gate.promise;
    }
    await items.setItem(name, value);
  } }, 'first', offline);
  app.read().logSet(draft(2)); await drain();
  assertNoSets(app.calls); assert.deepEqual(writes, [false, true]);
  gate.reject(new Error('full')); await drain();
  assertNoSets(app.calls); assert.equal(stored(items)[0].dispatched, false);
  assert.match(app.read().notice.text, /can’t store/);
  full = false; await app.read().askAgain(); await drain();
  assert.deepEqual(writes, [false, true, true]);
  assert.deepEqual(app.calls.add.map(args => args[2]), [uuid('first-1')]);
  assert.equal(stored(items)[0].dispatched, true);
  app.unmount();
  // Both a new record and an older version without the marker may have a request still in flight.
  for (const legacy of [false, true]) {
    if (legacy) {
      const [name] = setItems(items), record = JSON.parse(items.values.get(name));
      delete record.commands[0].dispatched; items.values.set(name, JSON.stringify(record));
    }
    const replay = await launch(items, 'second', { addSet: rejected });
    assert.equal(replay.read().entries[0].state.status, 'unknown');
    await replay.read().discard(uuid('first-1')); await replay.read().finish();
    assert.equal(replay.calls.complete.length, 0); assert.equal(stored(items).length, 1);
    replay.unmount();
  }
});

test('retrying a refusal queues it behind an unanswered later set, including across restart', async () => {
  const items = device(), a = uuid('first-1'), b = uuid('first-2');
  const first = await launch(items, 'first', { addSet: async (value, set, key) => key === a ? rejected() : offline.addSet() });
  first.read().logSet(draft(2)); await drain(); first.read().logSet(tail); await drain();
  await first.read().retryCommand(a); await drain();
  assert.deepEqual(first.calls.add.map(args => args[2]), [a, b]);
  assert.deepEqual(first.read().commands.map(c => [c.key, c.state.status]), [[b, 'unknown'], [a, 'idle']]);
  first.unmount();
  const again = await launch(items, 'second');
  assert.deepEqual(again.calls.add.map(([, set, key]) => [key, set.setNumber]), [[b, 2], [a, 3]]);
  assert.deepEqual(stored(items), []);
});

test('retrying a refusal waits for the phone to clear it, and sends nothing if storage fails', async () => {
  const items = device(), writing = deferred(), held = deferred();
  const first = await launch(items, 'first', { addSet: rejected });
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const key = uuid('first-1');
  const again = await launch({ ...items, setItem: () => writing.promise }, 'second', { addSet: () => held.promise });
  again.read().retryCommand(key); await drain();
  const before = again.calls.add.length;
  writing.reject(new Error('full')); await drain();
  assert.deepEqual([before, again.calls.add.length], [0, 0]);
  assert.equal(again.read().entries[0].state.status, 'conflict');
  assert.match(again.read().notice.text, /couldn’t store/);
  again.unmount();
  const restart = await launch(items, 'third');
  assertNoSets(restart.calls); await restart.read().discard(key);
  assert.deepEqual(stored(items), []);
});

test('a restart during a refused set’s retry cannot offer Discard on a second 422', async () => {
  const items = device(), held = deferred(), key = uuid('first-1');
  const first = await launch(items, 'first', { addSet: rejected });
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const again = await launch(items, 'second', { addSet: () => held.promise });
  again.read().retryCommand(key); await drain();
  assert.deepEqual(again.calls.add.map(args => args[2]), [key]); again.unmount();
  const restart = await launch(items, 'third', { addSet: rejected });
  await restart.read().discard(key); await restart.read().finish();
  assert.equal(restart.read().entries[0]?.state.status, 'unknown');
  assert.deepEqual(stored(items).map(entry => entry.key), [key]); assert.equal(restart.calls.complete.length, 0);
  held.resolve(setResponse('add', again.calls.add[0], 5)); await drain();
});

test('a failed second discard restores only its own refusal after a slow successful write', async () => {
  const items = device(), writing = deferred();
  const first = await launch(items, 'first', { addSet: rejected });
  first.read().logSet(draft(2)); first.read().logSet(tail); await drain(); first.unmount();
  const [one, two] = stored(items).map(entry => entry.key);
  const again = await launch({ ...items, setItem: async (...args) => { await writing.promise; await items.setItem(...args); },
    deleteItem: async () => { throw new Error('full'); } }, 'second');
  const a = again.read().discard(one), b = again.read().discard(two);
  await drain(); writing.resolve(); await Promise.all([a, b]);
  assert.deepEqual(stored(items).map(entry => entry.key), [two]);
  assert.deepEqual(again.read().entries.map(item => item.entry.key), [two]);
  assert.match(again.read().notice.text, /couldn’t store/);
  await again.read().askAgain(); await drain(); again.unmount();
  const restart = await launch(items, 'third');
  assert.deepEqual(restart.read().entries.map(item => item.entry.key), [two]); assertNoSets(restart.calls);
});

test('an unsent edit still conflicts after a restart when another device changed the set', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain();
  first.read().editSet(performed, { reps: 9, weightKg: 20, status: 'confirmed' }); first.unmount();
  const newer = { ...performed, reps: 12, revision: 3 };
  const again = await launch(items, 'second', { editSet: async (id, set) => { assert.equal(set.revision, 1); throw stale(); },
    workout: async () => session({ revision: 7, sets: [newer] }) }, { initial: session({ sets: [newer] }) });
  await drain();
  assert.equal(again.calls.edit.length, 1); assert.equal(again.read().notice.text, copy.TC.setChanged(1));
  assert.equal(again.read().session.sets.find(set => set.id === 'set-1').reps, 12); assert.equal(setItems(items).length, 0);
});

test('a replayed receipt cannot roll back a newer version of the set', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const newer = { ...draft(2), id: 'set-2', reps: 11, revision: 2 };
  const again = await launch(items, 'second', { addSet: async () => ({ set: { ...draft(2), id: 'set-2', revision: 1 }, sessionRevision: 5 }) },
    { initial: session({ revision: 6, sets: [performed, newer] }) });
  assert.equal(again.calls.add.length, 1); assert.equal(again.read().commands.length, 0);
  assert.equal(again.read().session.sets[1].reps, 11); assert.equal(again.read().session.revision, 6);
});

test('locked and full storage allow logging but block requests until the queue can be stored', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.unmount(); const before = [...items.values];
  let available = false;
  const locked = await launch({ ...items, getItem: async key => { if (!available) throw new Error('locked'); return items.getItem(key); } }, 'second');
  assert.equal(locked.read().logSet(draft(3)), true); await drain();
  assertNoSets(locked.calls); assert.deepEqual([...items.values], before); assert.match(locked.read().notice.text, /Keep the app open/);
  available = true; await locked.read().askAgain(); await drain();
  assert.deepEqual(locked.calls.add.map(args => args[2]), [uuid('first-1'), uuid('second-1')]); locked.unmount();
  available = false;
  const full = await launch({ ...items, setItem: async (...args) => { if (!available) throw new Error('full'); await items.setItem(...args); } }, 'third');
  assert.equal(full.read().logSet(draft(2)), true); await drain();
  assertNoSets(full.calls); assert.equal(full.read().commands.length, 1); assert.match(full.read().notice.text, /Keep the app open/);
  available = true; await full.read().retryCommand(full.read().notice.retryKey); await drain();
  assert.equal(full.calls.add.length, 1); assert.equal(full.read().commands.length, 0);
});

test('nothing is accepted or finished until the stored commands have been read', async () => {
  const items = device(), gate = deferred();
  const f = fixture(), pending = pendingSetStore(scope, { ...items, getItem: () => gate.promise }), read = () => f.read({ pending });
  assert.equal(read().logSet(draft(2)), false); await read().finish(); assert.equal(f.calls.complete.length, 0);
  gate.resolve(null); await drain();
  assert.equal(read().logSet(draft(2)), true); await drain(); assert.equal(f.calls.add.length, 1);
});

test('source performances survive a restart with their nested intent and key', async () => {
  const items = device(), options = { source: true, initial: sourceSession() };
  const first = await launch(items, 'first', offline, options);
  first.read().logSet(sourceDraft(2)); await drain(); first.unmount();
  const again = await launch(items, 'second', { workout: async () => sourceSession() }, options);
  assert.deepEqual(again.calls.add.map(([value, set, key]) => [value.revision, set, key]), [[4, sourceDraft(2), uuid('first-1')]]);
  assert.equal(again.read().commands.length, 0); assert.equal(setItems(items).length, 0); again.unmount();
});

const kept = (...entries) => ({ entries, finish: null, unreadable: [] }), removal = { key: uuid('key-1'), kind: 'void', base: performed };
/** The same as earlier versions stored it. */
const unsent = { key: uuid('key-1'), payload: { kind: 'void', setId: 'set-1' }, sentRevision: 4, sentSet: null, wasUnknown: true };
const itemName = (...binding) => `form.workout.pending-sets.v1.${createHash('sha256').update(JSON.stringify(binding)).digest('hex')}`;
/** Where earlier versions noted the account's items before a deletion, and where the list is now. */
const listName = itemName(scope.baseURL, scope.accountId).replace('pending-sets.', 'pending-sets-cleanup.');

for (const reason of [
  { status: 422, code: 'invalid_set', message: 'Rejected' },
  { status: 409, code: 'leave_pending', message: 'This set wasn’t sent.' },
]) test(`older readers must set aside a queue held for ${reason.code} until the decision is cleared`, async () => {
  const items = device(), store = pendingSetStore(scope, items), key = uuid('held');
  const { setNumber: _, ...set } = draft(2);
  const record = kept({ key, kind: 'add', set, dispatched: reason.code !== 'leave_pending' });
  const held = { ...record, refused: { [key]: reason } };
  const readItem = () => JSON.parse(items.values.get(itemName(scope.baseURL, scope.accountId, scope.sessionId)));
  await store.save(held);
  // A v1/v2 reader replays every command it recognizes, ignoring the refusal.
  assert.equal(readItem().version, 3);
  assert.deepEqual(await pendingSetStore(scope, items).load(), held);
  const again = await launch(items, 'again');
  assertNoSets(again.calls);
  assert.equal(again.read().entries[0].state.error.code, reason.code);
  again.unmount();
  await store.save({ ...record, refused: {} });
  assert.deepEqual(readItem(), { version: 2, commands: record.entries });
  assert.deepEqual(await pendingSetStore(scope, items).load(), record);
});

test('whatever a workout keeps is one listed item, and nothing of it is left once it is sent', async () => {
  const items = device(), name = itemName(scope.baseURL, scope.accountId, scope.sessionId);
  for (const record of [kept(removal), { ...kept(), finish: { key: uuid('key-2'), expectedRevision: 4 } }, { ...kept(), unreadable: ['damaged'] }]) {
    const store = pendingSetStore(scope, items); await store.save(record);
    assert.deepEqual(setItems(items), [name]); assert.deepEqual(JSON.parse(items.values.get(listName)), [name]);
    assert.deepEqual(await pendingSetStore(scope, items).load(), record, 'it is still there after reopening');
    await store.save(kept()); assert.deepEqual(setItems(items), []); items.values.clear();
  }
});

test('a workout is on the account\'s list before its set is stored, so closing the app in between hides nothing', async () => {
  const items = device(), writes = [];
  await pendingSetStore(scope, { ...items, setItem: async (key, value) => { writes.push(key); await items.setItem(key, value); } }).save(kept(removal));
  assert.deepEqual(writes, [listName, itemName(scope.baseURL, scope.accountId, scope.sessionId)]);
});

for (const failing of ['getItem', 'setItem']) test(`a list whose ${failing} fails never loses the set, and stops standing for everything`, async () => {
  const items = device(), workout = (sessionId, port) => pendingSetStore({ ...scope, sessionId }, port);
  await workout('workout-1', items).save(kept(removal)); await preparePendingSetsCleanup('account-1', scope.baseURL, [], items);
  const broken = { ...items, [failing]: async (key, value) => { if (key === listName) throw Error('synthetic'); return items[failing](key, value); } };
  await workout('workout-2', broken).save(kept(removal));
  assert.deepEqual(await workout('workout-2', items).load(), kept(removal), 'the set is still there after reopening');
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), false, 'a missed set is not called clean');
  assert.deepEqual(setItems(items), [itemName(scope.baseURL, 'account-1', 'workout-2')], 'everything the list still names is gone');
  // Saved once more, now that the list works, it is listed after all.
  await workout('workout-2', items).save(kept(removal)); await clearPendingSets('account-1', scope.baseURL, items); assert.deepEqual(setItems(items), []);
});

test('deleting an account clears its unsent sets from every workout, also ones never reopened, and nobody else\'s', async () => {
  const items = device();
  const workout = (sessionId, accountId = 'account-1') => pendingSetStore({ ...scope, sessionId, accountId }, items);
  for (const store of [workout('workout-1'), workout('workout-2'), workout('workout-1', 'account-2')]) await store.save(kept(removal));
  const list = [{ id: 'workout-1', status: 'active' }, { id: 'workout-2', status: 'completed' }, { id: 'workout-3', status: 'completed' }];

  await assert.rejects(preparePendingSetsCleanup('account-1', scope.baseURL, list, { ...items, setItem: async () => { throw Error('locked'); } }));
  await assert.rejects(preparePendingSetsCleanup('account-1', scope.baseURL, list, { ...items, getItem: async () => { throw Error('locked'); } }));
  await preparePendingSetsCleanup('account-1', scope.baseURL, list, items);
  assert.deepEqual(await workout('workout-2').load(), kept(removal), 'preparing removes nothing');

  await assert.rejects(clearPendingSets('account-1', scope.baseURL, { ...items, deleteItem: async () => { throw Error('locked'); } }));
  // A set that failed after the list was made, in the workout still open, is covered too.
  const saving = workout('workout-1').save(kept(removal, { ...removal, key: 'late' }));
  assert.equal(await clearPendingSets('account-1', scope.baseURL + '/', items), true); await saving;
  assert.equal(setItems(items).length, 1); assert.deepEqual(await workout('workout-1', 'account-2').load(), kept(removal));
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), true, 'and it can be repeated');
});

test('a phone that never compared its list with the account clears every set it knows and does not call that everything', async () => {
  const items = device(), workout = sessionId => pendingSetStore({ ...scope, sessionId }, items);
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), false, 'no list at all is not a clean phone');
  await workout('workout-1').save(kept(removal)); const sent = workout('workout-2'); await sent.save(kept(removal)); await sent.save(kept());
  await workout('workout-3').save(kept(removal));
  assert.deepEqual(JSON.parse(items.values.get(listName)).sort(), setItems(items).sort(), 'a workout whose sets were all sent leaves the list');
  assert.doesNotMatch([...items.values].join(), /account-1|workout-1/);
  // Clearing waits for a set that is still being saved.
  void workout('workout-4').save(kept(removal));
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), false); assert.deepEqual(setItems(items), []);
  // A damaged list says nothing about what it named.
  await preparePendingSetsCleanup('account-1', scope.baseURL, [], items); items.values.set(listName, '["form.worko');
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), false);
});

test('a workout that left the list is listed again when it stores another set, also while others are being listed', async () => {
  const items = device(); let release;
  const first = itemName(scope.baseURL, 'account-1', 'workout-1'), held = new Promise(resolve => { release = resolve; });
  let slow = false;
  const port = { ...items, setItem: async (key, value) => { if (slow && key === first) await held; await items.setItem(key, value); } };
  const workout = sessionId => pendingSetStore({ ...scope, sessionId }, port), one = workout('workout-1');
  await preparePendingSetsCleanup('account-1', scope.baseURL, [{ id: 'workout-1', status: 'active' }], items);
  await one.save(kept(removal)); await one.save(kept());
  await workout('workout-2').save(kept(removal));
  assert.equal(JSON.parse(items.values.get(listName)).includes(first), false, 'it has no item, so it left the list');
  // The same open workout stores again, and another workout looks for finished ones before that write lands.
  slow = true; const again = one.save(kept({ ...removal, key: 'late' })); await drain();
  const other = workout('workout-3').save(kept(removal)); await drain(); release(); await Promise.all([again, other]);
  assert.equal(setItems(items).length, 3);
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), true); assert.deepEqual(setItems(items), []);
});

test('sets stored by an earlier version are found: from its own note, and under either spelling of the server address', async () => {
  const items = device(), store = (...binding) => { items.values.set(itemName(...binding), JSON.stringify({ version: 1, commands: [unsent] })); };
  // The app was updated after the earlier version made its note and before the account closed.
  store(scope.baseURL, 'account-1', 'workout-1'); items.values.set(listName, JSON.stringify([itemName(scope.baseURL, 'account-1', 'workout-1')]));
  await pendingSetStore({ ...scope, sessionId: 'workout-2' }, items).save(kept(removal));
  assert.equal(await clearPendingSets('account-1', scope.baseURL, items), false); assert.deepEqual(setItems(items), []);
  for (const [stored, asked] of [[`${scope.baseURL}/`, scope.baseURL], [scope.baseURL, `${scope.baseURL}/`]]) {
    store(stored, 'account-1', 'workout-1');
    await preparePendingSetsCleanup('account-1', asked, [{ id: 'workout-1', status: 'completed' }], items);
    assert.equal(await clearPendingSets('account-1', scope.baseURL, items), true); assert.deepEqual(setItems(items), []);
  }
});

test('a damaged or earlier queue cannot supply completion permission as a set field', async () => {
  const items = device(), store = pendingSetStore(scope, items);
  const { setNumber, ...set } = draft(2), entry = { key: uuid('held'), kind: 'add', set };
  for (const [version, command] of [[3, { ...entry, allowCompleted: true }], [4, { ...entry, allowCompleted: 'true' }],
    [2, { ...entry, set: { ...set, allowCompleted: true } }], [4, { ...entry, performedAt: 'yesterday' }]]) {
    items.values.set(itemName(scope.baseURL, scope.accountId, scope.sessionId), JSON.stringify({ version, commands: [command] }));
    assert.deepEqual(await store.load(), { ...kept(), unreadable: [command] });
  }
});

test('only an explicit choice releases a completed refusal, even after a failed write, overlapping taps and a restart', async () => {
  const items = device(), first = await launch(items, 'first', offline);
  first.read().logSet(draft(2)); await drain(); first.unmount();
  const [{ key, performedAt }] = stored(items);
  const closed = { initial: completed() };
  const second = await launch(items, 'second', { workout: async () => completed(), addSet: async () => { throw new ApiError(409, 'session_completed', 'Finished'); } }, closed);
  assert.equal(second.calls.add[0][2], key); assert.equal(second.calls.add[0][4].allowCompleted, undefined);
  assert.equal(second.read().entries[0].state.status, 'conflict'); second.unmount();

  const full = await launch({ ...items, setItem: async () => { throw new Error('Full'); } }, 'full', offline, closed);
  await full.read().addToWorkout(key); await drain(); assertNoSets(full.calls);
  assert.equal(stored(items)[0].allowCompleted, undefined); full.unmount();
  const third = await launch(items, 'third', offline, closed); assertNoSets(third.calls);
  const stale = third.read(); stale.addToWorkout(key); stale.addToWorkout(key); await drain();
  assert.equal(third.calls.add.length, 1); assert.equal(third.calls.add[0][2], key);
  assert.equal(third.calls.add[0][4].allowCompleted, true);
  assert.equal(stored(items)[0].allowCompleted, true);
  assert.equal(JSON.parse(items.values.get(setItems(items)[0])).version, 4);
  third.unmount();
  const restart = await launch(items, 'fourth', { addSet: async () => { throw new ApiError(422, 'invalid_request', 'Old server'); },
    workout: async () => completed() }, closed);
  assert.equal(restart.calls.add.length, 1, 'never retry as a numbered or automatic set');
  assert.equal(restart.calls.add[0][4].performedAt, performedAt);
  assert.equal(restart.calls.add[0][4].allowCompleted, true);
  assert.equal(restart.read().entries[0].state.status, 'unknown', 'the explicit request may still arrive after completion');
  await restart.read().discard(key); assert.equal(stored(items).length, 1);
});

test('a server that accepts next but predates timing still receives the same set ID and key', async () => {
  const f = fixture({ addSet: async (value, set, key, next, options) => {
    if (options) throw new ApiError(422, 'invalid_request', 'Old server');
    return { set: { ...set, id: key, revision: 1 }, sessionRevision: 5 };
  } });
  f.read().logSet(draft(2)); await drain();
  const key = uuid('command-1');
  assert.deepEqual(f.calls.add.map(([, , id, next, options]) => [id, next, options?.version]), [[key, true, 2], [key, true, undefined]]);
  assert.equal(f.read().commands.length, 0);
});
