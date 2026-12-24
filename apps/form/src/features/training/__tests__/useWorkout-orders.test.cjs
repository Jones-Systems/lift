// Logged sets under every order of lost requests, lost replies, late arrivals, app restarts and a second phone:
// none is counted twice, none goes missing without the person being told, and no newer change is overwritten.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const compiled = new Map();
function load(relative, requireModule) {
  const file = resolve(__dirname, '..', relative), module = { exports: {} };
  if (!compiled.has(file)) compiled.set(file, new Function('require', 'module', 'exports', transpileCached(ts, file, readFileSync(file, 'utf8'),
    { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS })));
  compiled.get(file)(requireModule, module, module.exports);
  return module.exports;
}
const unexpected = name => { throw new Error(`Unexpected runtime import: ${name}`); };
const { ApiError } = load('../../api/transport.ts', unexpected);
const model = load('model.ts', name => name === '../../api/client' ? { ApiError }
  : name === '../cues/CuesScreen' ? { normalizeCues: unexpected } : unexpected(name));
const copy = load('copy.ts', unexpected);
const { pendingSetStore } = load('pendingSets.ts', name => name === 'expo-crypto' ? { CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm, value) => createHash(algorithm).update(value).digest('hex') }
  : name === '../onboarding/draft' ? { deviceSecureItems: null } : unexpected(name));

const refusal = code => new ApiError(409, code, 'Changed');
const lost = write => new ApiError(0, 'network_unavailable', 'Offline', write);
/** Nothing here waits on a timer or a real device, so one turn of the event loop settles everything. */
const settle = () => new Promise(done => setImmediate(done));
const MOVEMENT = 'movement-1';

/**
 * One workout, a phone running the real queue over its real device store, and a second phone that is always online.
 * Every set or change carries its own weight, so the weight says whose it is and where it ended up.
 */
function world() {
  const server = { revision: 1, status: 'active', sets: [], receipts: new Map(), created: [], changes: [] };
  const read = () => structuredClone({ id: 'workout-1', revision: server.revision, status: server.status, sets: server.sets,
    occurrences: [{ id: MOVEMENT, position: 0, target: { setTarget: 3 } }] });
  // The order of checks is the API's: receipt, revision, finished, set number (services/api/src/storage.ts, domain.ts).
  const command = (key, effect) => {
    if (!server.receipts.has(key)) server.receipts.set(key, structuredClone(effect()));
    return structuredClone(server.receipts.get(key));
  };
  const api = {
    add: (key, by, revision, set) => command(key, () => {
      if (revision !== server.revision) throw refusal('stale_revision');
      if (server.status !== 'active') throw refusal('session_completed');
      if (server.sets.some(held => held.setNumber === set.setNumber)) throw refusal('set_number_exists');
      const saved = { ...set, id: `set-${set.setNumber}`, revision: 1 };
      server.sets.push(saved); server.created.push({ by, setNumber: set.setNumber, weightKg: set.weightKg });
      return { set: saved, sessionRevision: ++server.revision };
    }),
    change: (key, by, id, revision, changes) => command(key, () => {
      const at = server.sets.findIndex(set => set.id === id), held = server.sets[at];
      if (revision !== held.revision) throw refusal('stale_revision');
      if (held.status === 'voided') throw refusal('set_voided');
      server.changes.push({ by, over: held.weightKg, weightKg: changes.weightKg ?? null });
      server.sets[at] = { ...held, ...changes, revision: held.revision + 1 };
      return { set: server.sets[at], sessionRevision: ++server.revision };
    }),
    finish: (key, revision) => command(key, () => {
      if (revision !== server.revision) throw refusal('stale_revision');
      if (server.status !== 'active') throw refusal('session_completed');
      server.status = 'completed'; server.revision++;
      return read();
    }),
  };

  // good; none: nothing arrives; mute: writes arrive, replies are lost; slow: writes arrive later, if at all in time;
  // patchy: writes work, reads fail; lag: writes work, reads are answered later with what they saw at first.
  const net = { signal: 'good', wire: [] };
  const write = request => new Promise((answer, fail) => {
    const arrive = () => { try { const value = request(); return () => answer(value); } catch (error) { return () => fail(error); } };
    if (net.signal === 'none') fail(lost(true));
    else if (net.signal === 'slow') net.wire.push({ arrive, expire: () => fail(lost(true)) });
    else { const reply = arrive(); if (net.signal === 'mute') fail(lost(true)); else reply(); }
  });
  /** Sets the phone has been shown, at the moment the server read them. */
  const shownBy = value => { value.sets.forEach(set => { if (set.status !== 'voided') w.shown.add(set.weightKg); }); return value; };
  const resources = {
    workout: () => new Promise((answer, fail) => {
      const value = shownBy(read());
      if (net.signal === 'good') answer(value);
      else if (net.signal === 'lag') net.wire.push({ arrive: () => () => answer(value), expire: () => fail(lost(false)) });
      else fail(lost(false));
    }),
    addSet: (session, set, key) => write(() => api.add(key, 'phone', session.revision, set)),
    editSet: (id, set, changes, key) => write(() => api.change(key, 'phone', set.id, set.revision, changes)),
    voidSet: (id, set, key) => write(() => api.change(key, 'phone', set.id, set.revision, { status: 'voided' })),
    completeWorkout: (session, key) => write(() => api.finish(key, session.revision)),
  };

  const values = new Map(), items = { getItem: async key => values.get(key) ?? null,
    setItem: async (key, value) => { values.set(key, value); }, deleteItem: async key => { values.delete(key); } };
  const w = { server, net, ended: 0, told: new Set(), saved: new Set(), shown: new Set(), ui: null, close: () => {},
    stored: () => [...values.values()].flatMap(text => JSON.parse(text).commands) };
  let runs = 0, marks = 0, others = 0;
  /** The app opens a workout by reading it. A finished one opens as a read-only page, without the queue. */
  const open = async () => {
    w.close(); w.ui = null;
    if (net.signal !== 'good') return;
    const initial = shownBy(read()), slots = [], cleanups = [], run = ++runs; let cursor = 0, key = 0;
    if (initial.status !== 'active') return;
    const { useWorkout } = load('useWorkout.ts', name => {
      if (name === 'react') return {
        useRef(value) { return slots[cursor++] ??= { current: value }; },
        useReducer(reducer, value) { const index = cursor++; slots[index] ??= value; return [slots[index], () => {}]; },
        useEffect(effect) { const index = cursor++; if (!slots[index]) { slots[index] = true; cleanups.push(effect()); } },
      };
      if (name === '../../api/client') return { ApiError, commandKey: () => `run-${run}-${++key}` };
      if (name === './model') return model;
      if (name === './copy') return copy;
      if (name === './source-rest') return { createSourceRest: unexpected };
      return unexpected(name);
    });
    const pending = pendingSetStore({ baseURL: 'https://form.synthetic.invalid', accountId: 'account-1', sessionId: 'workout-1' }, items);
    w.ui = () => { cursor = 0; return useWorkout({ resources, initial, pending, onCompleted: () => { w.ended++; },
      onChanged() {}, onUnauthenticated: unexpected }); };
    w.close = () => cleanups.forEach(cleanup => cleanup?.());
    w.ui(); await settle();
  };

  const mark = () => ++marks;
  const accepted = { sets: [], changes: [] }, leftOut = new Set(), added = new Set();
  /** The set whose number is taken, while the notice asks what to do with it. */
  const asked = () => { const ui = w.ui?.(); return ui?.commands.find(c => c.key === ui.notice?.retryKey && c.state.status === 'conflict'); };
  Object.assign(w, { accepted, leftOut, added, asked, open });
  /** The last set the screen shows, whether or not it was changed elsewhere since. */
  const shown = () => w.ui?.().session.sets.filter(set => set.status !== 'voided').at(-1);
  const theirs = () => server.sets.filter(set => set.status !== 'voided').at(-1);
  const number = () => 1 + Math.max(0, ...server.sets.map(set => set.setNumber));
  const other = () => `other-${++others}`;
  w.acts = {
    log() {
      if (!w.ui) return;
      const ui = w.ui(), queued = ui.commands.flatMap(c => c.payload.kind === 'add' ? [c.payload.set] : []);
      const set = { occurrenceId: MOVEMENT, setNumber: model.nextSetNumber(ui.session, MOVEMENT, queued), reps: 8, weightKg: mark(), status: 'confirmed' };
      if (ui.logSet(set)) accepted.sets.push(set);
    },
    change() {
      const set = shown(); if (!set) return;
      const weightKg = mark();
      if (w.ui().editSet(set, { reps: 8, weightKg, status: 'confirmed' })) accepted.changes.push({ weightKg, id: set.id, over: set.weightKg });
    },
    remove() {
      const set = shown();
      if (set && w.ui().voidSet(set)) accepted.changes.push({ weightKg: null, id: set.id, over: set.weightKg });
    },
    /** "Try again", on the notice or else on the row that is not confirmed. */
    again() {
      const ui = w.ui?.(); if (!ui) return;
      const key = ui.notice?.retryKey ?? ui.commands.find(c => c.state.status === 'unknown')?.key, clash = w.asked();
      if (clash && /to add it as set/.test(ui.notice.text)) added.add(clash.payload.set.weightKg);
      if (ui.complete?.state.status === 'unknown') void ui.finish(); else if (key) ui.retryCommand(key);
    },
    /** "Check what saved". On a clash its notice says that this leaves the phone's set out. */
    check() {
      const ui = w.ui?.(), clash = w.asked(); if (!ui) return;
      if (clash && !ui.refresh.error && /to leave yours out/.test(ui.notice.text)) leftOut.add(clash.payload.set.weightKg);
      void ui.reconcile();
    },
    finish() { void w.ui?.().finish(); },
    restart: () => open(),
    good() { net.signal = 'good'; }, none() { net.signal = 'none'; }, mute() { net.signal = 'mute'; }, slow() { net.signal = 'slow'; },
    patchy() { net.signal = 'patchy'; }, lag() { net.signal = 'lag'; },
    expire() { net.wire.forEach(request => request.expire()); },
    arrive() { net.wire.shift()?.arrive()(); },
    otherLog() { if (server.status === 'active') api.add(other(), 'other', server.revision, { occurrenceId: MOVEMENT, setNumber: number(), reps: 8, weightKg: mark(), status: 'confirmed' }); },
    /** The same set entered on both phones. */
    otherSame() {
      const waiting = w.stored().find(c => c.payload.kind === 'add' && !server.sets.some(set => set.setNumber === c.payload.set.setNumber));
      if (waiting && server.status === 'active') api.add(other(), 'other', server.revision, waiting.payload.set);
    },
    otherChange() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, { weightKg: mark() }); },
    otherRemove() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, { status: 'voided' }); },
    otherFinish() { if (server.status === 'active') api.finish(other(), server.revision); },
  };
  w.act = async name => {
    await w.acts[name](); await settle();
    const text = w.ui?.().notice?.text; if (text) w.told.add(text);
  };
  return w;
}

const live = (w, weightKg) => w.server.sets.filter(set => set.weightKg === weightKg && set.status !== 'voided').length;
const waiting = w => w.ui ? w.ui().commands.flatMap(c => c.payload.kind === 'add' ? [c.payload.set.weightKg] : []) : [];
const kept = w => w.stored().flatMap(c => c.payload.kind === 'add' ? [c.payload.set.weightKg] : []);

/** True after every event, whatever is still unanswered. */
function assertSafe(w) {
  for (const { setNumber, weightKg } of w.accepted.sets) {
    const saves = w.server.created.filter(set => set.by === 'phone' && set.weightKg === weightKg);
    assert.ok(saves.length <= 1 && live(w, weightKg) <= 1, `set ${weightKg} was counted twice`);
    assert.ok(saves.every(set => set.setNumber === setNumber || w.added.has(weightKg)), `set ${weightKg} got another number unasked`);
    // The phone may let go of a set only once the server has it, or has shown it the same set from the other phone.
    if (saves.length || (w.shown.has(weightKg) && !waiting(w).includes(weightKg) && !kept(w).includes(weightKg))) w.saved.add(weightKg);
    assert.ok(w.saved.has(weightKg) || waiting(w).includes(weightKg) || kept(w).includes(weightKg) || w.leftOut.has(weightKg), `set ${weightKg} was lost`);
  }
  const held = [...w.ui ? w.ui().commands : [], ...w.stored()].map(c => c.payload);
  for (const change of w.accepted.changes.filter(item => !item.done)) {
    const { id, weightKg } = change, now = w.server.sets.find(set => set.id === id);
    if (weightKg === null ? now.status === 'voided' : w.server.changes.some(item => item.weightKg === weightKg)) change.done = true;
    else if (!held.some(p => p.setId === id && (weightKg === null ? p.kind === 'void' : p.changes?.weightKg === weightKg))) {
      change.done = true;
      assert.match(w.ui?.().notice?.text ?? 'nothing', /changed on another device|was removed|the change to/, `change ${weightKg} to ${id} went away unannounced`);
    }
  }
  for (const change of w.server.changes.filter(item => item.by === 'phone')) {
    // What it replaced was on the person's screen when they made it, or was this phone's own earlier change.
    const made = w.accepted.changes.filter(item => item.weightKg === change.weightKg);
    assert.ok(made.some(item => item.over === change.over) || w.accepted.changes.some(item => item.weightKg === change.over),
      `change ${change.weightKg} overwrote ${change.over}, which the person had not seen`);
  }
}

/** The signal is back and nothing else happens: the person taps what the screen offers until the workout is finished. */
async function assertFinishes(w) {
  await w.act('good');
  while (w.net.wire.length) await w.act('arrive');
  if (!w.ui) await w.act('restart');
  assertSafe(w);
  for (let taps = 0; w.ui?.().session.status === 'active'; taps++) {
    assert.ok(taps < 40, `stuck: ${JSON.stringify([w.ui().commands.map(c => c.state.status), w.ui().complete?.state.status, w.ui().notice])}`);
    const clash = w.asked();
    if (clash) { // both versions are on the screen until the person chooses
      const { setNumber, weightKg } = clash.payload.set, theirs = w.ui().session.sets.find(set => set.setNumber === setNumber);
      assert.ok(theirs && (theirs.weightKg !== weightKg || theirs.status === 'voided')); assert.match(w.ui().notice.text, new RegExp(`set ${setNumber} `));
    }
    const open = w.ui().commands.find(c => c.state.status === 'unknown' || c.state.status === 'conflict');
    if (clash) await w.act('again'); // the notice asks; otherwise the row does
    else if (open) { w.ui().retryCommand(open.key); await settle(); } else await w.act('finish');
    assertSafe(w);
  }
  assert.equal(w.server.status, 'completed');
  if (!w.ui) return; // finished elsewhere before the app was opened again
  const ui = w.ui(), missing = w.accepted.sets.map(set => set.weightKg).filter(weightKg => !w.saved.has(weightKg) && !w.leftOut.has(weightKg));
  assert.equal(ui.commands.length, 0, 'nothing holds the person on the finished workout');
  if (missing.length) {
    for (const weightKg of missing) assert.ok(kept(w).includes(weightKg));
    const numbers = w.stored().filter(c => c.payload.kind === 'add').map(c => c.payload.set.setNumber);
    for (const setNumber of numbers) assert.match(ui.notice.text, new RegExp(`set ${setNumber}\\b`));
  } else if (!w.stored().length) assert.equal(w.ended, 1);
}

async function play(names) {
  const w = world(); await w.open();
  for (const name of names) await w.act(name);
  return w;
}
const rows = w => w.server.sets.map(set => [set.setNumber, set.weightKg]);

test('a set that never arrived is saved once after another phone saved one, even if the first request turns up late', async () => {
  // Weight 1 is the phone's set 1, weight 2 the other phone's change to it, weight 3 the phone's set 2.
  const w = await play(['log', 'slow', 'log', 'expire', 'good', 'otherChange', 'again']);
  assert.deepEqual(rows(w), [[1, 3], [2, 2]]); assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice, null);
  await w.act('arrive'); assert.deepEqual(rows(w), [[1, 3], [2, 2]]); // the first request, at last
  await w.act('finish'); assert.equal(w.ended, 1);
});

test('that set survives closing the app before and after it is refused', async () => {
  for (const middle of [['restart'], ['again', 'restart'], ['none', 'again', 'restart', 'good', 'restart']]) {
    const w = await play(['log', 'none', 'log', 'good', 'otherChange', ...middle]);
    assert.deepEqual(rows(w), [[1, 3], [2, 2]], middle.join()); assert.deepEqual(w.stored(), []);
  }
});

test('a finish that never arrived can be made again after another phone saved a set', async () => {
  const w = await play(['log', 'none', 'finish', 'good', 'otherLog', 'again']);
  assert.equal(w.server.status, 'active'); assert.notEqual(w.ui().complete?.state.status, 'unknown');
  assert.match(w.ui().notice.text, /loaded the latest/); assert.equal(w.ui().session.sets.length, 2);
  await w.act('log'); assert.equal(w.server.sets.length, 3, 'logging works again');
  await w.act('finish'); assert.equal(w.server.status, 'completed'); assert.equal(w.ended, 1);
});

test('two different sets under one number both stay on screen until the person adds theirs or leaves it out', async () => {
  // Refused on the first try, and after an unknown result.
  for (const start of [['otherLog', 'log'], ['none', 'log', 'good', 'otherLog', 'again']]) {
    const clashed = async () => { const w = await play(start); const [mine] = w.ui().commands;
      assert.equal(mine.state.status, 'conflict'); assert.equal(w.ui().session.sets[0].setNumber, 1);
      assert.notEqual(mine.payload.set.weightKg, w.ui().session.sets[0].weightKg);
      assert.equal(w.ui().notice.kind, 'warning'); assert.equal(w.ui().notice.retryKey, mine.key);
      assert.match(w.ui().notice.text, /Movement 1, set 1 .*as set 2, .*leave yours out/);
      return { w, mine: mine.payload.set.weightKg }; };

    const added = await clashed(); await added.w.act('again');
    assert.deepEqual(added.w.server.sets.map(set => set.setNumber), [1, 2]); assert.equal(added.w.server.sets[1].weightKg, added.mine);
    assert.equal(added.w.ui().commands.length, 0); assert.equal(added.w.ui().notice, null);

    const left = await clashed(); await left.w.act('check');
    assert.equal(left.w.server.sets.length, 1); assert.equal(left.w.ui().commands.length, 0); assert.deepEqual(left.w.stored(), []);

    // Neither later sets nor a restart decide it, and later sets are not held up.
    const later = await clashed(); await later.w.act('log');
    assert.equal(later.w.server.sets.length, 2); assert.match(later.w.ui().notice.text, /as set 3, /);
    await later.w.act('restart'); assert.equal(later.w.ui().commands[0].state.status, 'conflict');
    assert.equal(later.w.ui().commands[0].payload.set.weightKg, later.mine);
  }
});

test('a set another phone logged with the same values is one set', async () => {
  const w = await play(['none', 'log', 'log', 'good', 'otherSame', 'again']);
  assert.deepEqual(rows(w), [[1, 1], [2, 2]]); assert.equal(w.ui().commands.length, 0); await assertFinishes(w);
});

test('"Check what saved" after a failed refresh only refreshes', async () => {
  const w = await play(['otherLog', 'log', 'none', 'check']);
  assert.ok(w.ui().refresh.error); assert.equal(w.ui().commands.length, 1);
  await w.act('good'); await w.act('check'); assert.equal(w.ui().commands.length, 1); assert.equal(w.ui().refresh.error, null);
  await w.act('check'); assert.equal(w.ui().commands.length, 0);
});

test('sets not saved when the workout was finished elsewhere stay on the phone, and the person is told which', async () => {
  for (const start of [['log', 'none', 'log', 'log', 'good', 'otherFinish', 'again'], ['log', 'none', 'log', 'log', 'good', 'otherFinish', 'check'],
    ['log', 'slow', 'log', 'log', 'otherFinish', 'good', 'arrive']]) {
    const w = await play(start);
    assert.deepEqual(w.server.sets.map(set => set.setNumber), [1], 'a finished workout takes no more sets');
    assert.deepEqual(w.ui().notice, { kind: 'info', text: w.ui().notice.text });
    assert.match(w.ui().notice.text, /already finished.*kept on this phone: movement 1, set 2; movement 1, set 3\.$/);
    assert.equal(w.ended, 0, 'the screen stays open so the notice can be read'); assert.equal(w.ui().commands.length, 0, 'and can be left');
    assert.deepEqual(kept(w), [2, 3]);
    await w.act('restart'); assert.deepEqual(kept(w), [2, 3]);
  }
  const change = await play(['log', 'none', 'change', 'good', 'otherFinish', 'check']);
  assert.match(change.ui().notice.text, /kept on this phone: the change to movement 1, set 1\.$/);
});

test('a change that never arrived gives way to a newer one from another phone', async () => {
  for (const change of ['change', 'remove']) {
    const w = await play(['log', 'none', change, 'good', 'otherChange', 'again']);
    assert.equal(w.server.sets[0].weightKg, w.ui().session.sets[0].weightKg); assert.equal(w.server.changes.length, 1);
    assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice.text, copy.TC.removeConflict);
    await w.act('finish'); assert.equal(w.ended, 1);
  }
});

test('a second change to a set never replaces what another phone made of the first', async () => {
  // Refused outright, or saved with the reply lost; the second waits behind it, also through a restart or a refresh.
  for (const signal of ['none', 'mute']) for (const middle of [[], ['restart'], ['check']]) {
    const w = await play(['log', signal, 'change', 'change', 'good', 'otherChange', ...middle, 'again']);
    const newest = w.server.changes.filter(item => item.by === 'other')[0].weightKg;
    assert.equal(w.server.sets[0].weightKg, newest, [signal, ...middle].join()); assert.equal(w.ui().commands.length, 0);
    assert.ok(w.told.has(copy.TC.removeConflict));
  }
  const alone = await play(['log', 'mute', 'change', 'change', 'good', 'restart']);
  assert.equal(alone.server.sets[0].weightKg, 3, 'without another phone both apply, in order'); assert.equal(alone.ui().notice, null);
});

const names = Object.keys(world().acts);
async function survives(order) {
  const w = world();
  try { await w.open(); for (const name of order) { await w.act(name); assertSafe(w); } await assertFinishes(w); }
  catch (error) { throw new Error(order.join(' '), { cause: error }); }
  w.close();
}

test('a change behind the removal of the same set cannot hold up the workout', async () => {
  const w = await play(['log', 'slow', 'remove', 'change', 'mute', 'arrive', 'good', 'again']);
  assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice.text, 'This set was removed and can’t be edited.');
  await w.act('finish'); assert.equal(w.ended, 1);
});

// Deeper one-off runs: ORDERS_DEPTH=3 (about 40,000 orders), ORDERS_RUNS and ORDERS_SEED.
const depth = Number(process.env.ORDERS_DEPTH ?? 2);
test(`every order of ${depth} events after a set was logged under each kind of signal`, async () => {
  const orders = length => length ? orders(length - 1).flatMap(order => names.map(name => [...order, name])) : [[]];
  for (const signal of ['good', 'none', 'mute', 'slow', 'patchy', 'lag']) for (const rest of orders(depth)) await survives(['log', signal, 'log', ...rest]);
});

test('long random orders', async () => {
  let seed = Number(process.env.ORDERS_SEED ?? 1); // mulberry32
  const random = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  for (let run = 0; run < Number(process.env.ORDERS_RUNS ?? 1500); run++) {
    await survives(Array.from({ length: 24 }, () => names[Math.floor(random() * names.length)]));
  }
});
