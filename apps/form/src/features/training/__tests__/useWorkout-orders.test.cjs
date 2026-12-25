// Logged sets under every order of lost requests, lost replies, late arrivals, failed device writes, app restarts and a
// second phone: none is counted twice, none goes missing without the person being told, no newer change is overwritten,
// and nothing the screen says about the phone or the server is untrue.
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
 * Weights repeat, as they do in a gym, so equal values prove nothing. Every set or change also carries a `mark` that the
 * app never looks at: it says whose it is and where it ended up.
 */
function world(pick = n => n % 2) {
  const server = { revision: 1, status: 'active', sets: [], receipts: new Map(), created: [], changes: [], finishedBy: null };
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
      server.sets.push(saved); server.created.push({ by, setNumber: set.setNumber, mark: set.mark });
      return { set: saved, sessionRevision: ++server.revision };
    }),
    change: (key, by, id, revision, changes) => command(key, () => {
      const at = server.sets.findIndex(set => set.id === id), held = server.sets[at];
      if (revision !== held.revision) throw refusal('stale_revision');
      if (held.status === 'voided') throw refusal('set_voided');
      server.changes.push({ by, id, over: held.mark, mark: changes.mark ?? null, afterOwnFinish: server.finishedBy === 'phone' });
      server.sets[at] = { ...held, ...changes, revision: held.revision + 1 };
      return { set: server.sets[at], sessionRevision: ++server.revision };
    }),
    finish: (key, by, revision) => command(key, () => {
      if (revision !== server.revision) throw refusal('stale_revision');
      if (server.status !== 'active') throw refusal('session_completed');
      server.status = 'completed'; server.finishedBy = by; server.revision++;
      return read();
    }),
  };

  // good; none: nothing arrives; mute: writes arrive, replies are lost; slow: writes arrive later, if at all in time;
  // patchy: writes work, reads fail; lag: writes work, reads are answered later with what they saw at first;
  // vague: the reason of a refusal does not arrive.
  const net = { signal: 'good', wire: [] };
  const write = request => new Promise((answer, fail) => {
    const arrive = () => { try { const value = request(); return () => { show(value.set ? { sets: [value.set] } : value); answer(value); }; } catch (error) { return () => fail(net.signal === 'vague' ? refusal('request_failed') : error); } };
    if (net.signal === 'none') fail(lost(true));
    else if (net.signal === 'slow') net.wire.push({ arrive, expire: () => fail(lost(true)) });
    else { const reply = arrive(); if (net.signal === 'mute') fail(lost(true)); else reply(); }
  });
  /** What the person has been shown, once it reached the phone. */
  const show = value => value.sets.forEach(set => { if (set.status !== 'voided') w.shown.add(`${set.setNumber} ${set.weightKg}`).add(`${set.id} ${set.weightKg}`); });
  const resources = {
    workout: () => new Promise((answer, fail) => {
      const value = read(), deliver = () => { show(value); answer(value); };
      if (net.signal === 'good' || net.signal === 'vague') deliver();
      else if (net.signal === 'lag') net.wire.push({ arrive: () => deliver, expire: () => fail(lost(false)) });
      else fail(lost(false));
    }),
    addSet: (session, set, key) => write(() => api.add(key, 'phone', session.revision, set)),
    editSet: (id, set, changes, key) => write(() => api.change(key, 'phone', set.id, set.revision, changes)),
    voidSet: (id, set, key) => write(() => api.change(key, 'phone', set.id, set.revision, { status: 'voided' })),
    completeWorkout: (session, key) => write(() => api.finish(key, 'phone', session.revision)),
  };

  // free: works; full: writes fail and leave what was there; locked: reads fail too; soon: full after one more write.
  const values = new Map(), disk = { state: 'free' };
  const written = async change => {
    if (disk.state === 'full' || disk.state === 'locked') throw new Error('Synthetic storage failure');
    change();
    if (disk.state === 'soon') disk.state = 'full';
  };
  const items = { setItem: (key, value) => written(() => values.set(key, value)), deleteItem: key => written(() => values.delete(key)),
    getItem: async key => { if (disk.state === 'locked') throw new Error('Synthetic locked storage'); return values.get(key) ?? null; } };
  const w = { server, net, disk, values, ended: 0, told: new Set(), saved: new Set(), shown: new Set(), warned: new Set(), ui: null, close: () => {},
    record: () => { try { return JSON.parse([...values.values()][0]); } catch { return null; } },
    stored: () => w.record()?.commands ?? [], storedFinish: () => !!w.record()?.finish };
  let runs = 0, marks = 0, others = 0;
  /** The app opens a workout by reading it. A finished one opens as a read-only page, without the queue. */
  const open = async () => {
    w.close(); w.ui = null;
    if (net.signal !== 'good') return;
    const initial = read(), slots = [], cleanups = [], run = ++runs; let cursor = 0, key = 0;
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
    w.ui = () => { cursor = 0; return useWorkout({ resources, initial, pending, onCompleted: session => { w.ended++; w.endedWith = session; },
      onChanged() {}, onUnauthenticated: unexpected }); };
    w.close = () => cleanups.forEach(cleanup => cleanup?.());
    w.ui(); await settle();
  };

  const mark = () => ++marks;
  const accepted = { sets: [], changes: [] }, leftOut = new Set(), added = new Set();
  /** The set whose number is taken, while the notice asks what to do with it. */
  const add = (clash, text) => {
    const next = /to add it as set (\d+)/.exec(text)?.[1]; if (!next) return;
    added.add(clash.payload.set.mark); accepted.sets.find(set => set.mark === clash.payload.set.mark).now = Number(next);
  };
  const asked = () => { const ui = w.ui?.(); return ui?.commands.find(c => c.key === ui.notice?.retryKey && c.state.status === 'conflict'); };
  Object.assign(w, { accepted, leftOut, added, asked, open });
  const entered = () => { const number = mark(); return { reps: 8, weightKg: 10 + pick(number), status: 'confirmed', mark: number }; };
  /** The last set the screen shows, whether or not it was changed elsewhere since. */
  const shown = () => w.ui?.().session.sets.filter(set => set.status !== 'voided').at(-1);
  const theirs = () => server.sets.filter(set => set.status !== 'voided').at(-1);
  const number = () => 1 + Math.max(0, ...server.sets.map(set => set.setNumber));
  const other = () => `other-${++others}`;
  w.acts = {
    log() {
      if (!w.ui) return;
      const ui = w.ui(), queued = ui.commands.flatMap(c => c.payload.kind === 'add' ? [c.payload.set] : []);
      const set = { occurrenceId: MOVEMENT, setNumber: model.nextSetNumber(ui.session, MOVEMENT, queued), ...entered() };
      if (ui.logSet(set)) accepted.sets.push(set);
    },
    change() {
      const set = shown(); if (!set) return;
      const changes = entered();
      if (w.ui().editSet(set, changes)) accepted.changes.push({ mark: changes.mark, weightKg: changes.weightKg, id: set.id, over: set.mark });
    },
    remove() {
      const set = shown();
      if (set && w.ui().voidSet(set)) accepted.changes.push({ mark: null, id: set.id, over: set.mark });
    },
    /** "Try again", on the notice or else on the row that is not confirmed. */
    again() {
      const ui = w.ui?.(); if (!ui) return;
      const key = ui.notice?.retryKey ?? ui.commands.find(c => c.state.status === 'unknown')?.key, clash = w.asked();
      if (clash) add(clash, ui.notice.text);
      if (ui.complete?.state.status === 'unknown') void ui.finish(); else if (key) ui.retryCommand(key);
    },
    /** "Try again" on the first row that is not confirmed. Under a clash that is not yet explained it only explains. */
    row() {
      const ui = w.ui?.(), open = ui?.commands.find(c => c.state.status === 'unknown' || c.state.status === 'conflict'); if (!open) return;
      if (open.key === w.asked()?.key) add(open, ui.notice.text);
      ui.retryCommand(open.key);
    },
    /** "Check what saved". On a clash its notice says that this leaves the phone's set out. */
    check() {
      const ui = w.ui?.(), clash = w.asked(); if (!ui) return;
      if (clash && !ui.refresh.error && /to leave yours out/.test(ui.notice.text)) leftOut.add(clash.payload.set.mark);
      void ui.reconcile();
    },
    finish() { void w.ui?.().finish(); },
    /** What only the app held is gone with it, so the person must have been told to keep it open. */
    restart() {
      const ui = w.ui?.(), risk = ui ? ui.commands.filter(({ key, payload: { set } }) => !w.stored().some(held => held.key === key || (set && held.payload.set?.mark === set.mark))
        && !(set && w.shown.has(`${set.setNumber} ${set.weightKg}`))) : [];
      const finishing = ui && ['pending', 'unknown'].includes(ui.complete?.state.status) && !w.storedFinish();
      if (risk.length || finishing) assert.match(ui.notice?.text ?? 'nothing', /Keep the app open/, 'closing the app loses something unannounced');
      for (const { payload: p } of risk) w.warned.add(p.kind === 'add' ? p.set.mark : p.changes?.mark ?? `remove ${p.setId}`);
      if (finishing || disk.state === 'locked') w.finishLost = true; // or an unread change can still arrive after the finish
      return open();
    },
    free() { disk.state = 'free'; }, full() { disk.state = 'full'; }, locked() { disk.state = 'locked'; }, soon() { disk.state = 'soon'; },
    good() { net.signal = 'good'; }, none() { net.signal = 'none'; }, mute() { net.signal = 'mute'; }, slow() { net.signal = 'slow'; },
    patchy() { net.signal = 'patchy'; }, lag() { net.signal = 'lag'; }, vague() { net.signal = 'vague'; },
    expire() { net.wire.forEach(request => request.expire()); },
    arrive() { net.wire.shift()?.arrive()(); },
    otherLog() { if (server.status === 'active') api.add(other(), 'other', server.revision, { occurrenceId: MOVEMENT, setNumber: number(), ...entered() }); },
    /** The same set entered on both phones. */
    otherSame() {
      const waiting = w.stored().find(c => c.payload.kind === 'add' && !server.sets.some(set => set.setNumber === c.payload.set.setNumber));
      if (waiting && server.status === 'active') api.add(other(), 'other', server.revision, { ...waiting.payload.set, mark: mark() });
    },
    otherChange() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, entered()); },
    otherRemove() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, { status: 'voided' }); },
    otherFinish() { if (server.status === 'active') api.finish(other(), 'other', server.revision); },
  };
  w.act = async name => {
    const { ended } = w;
    await w.acts[name](); await settle();
    const ui = w.ui?.(); if (!ui) return;
    if (ui.notice?.text) w.told.add(ui.notice.text);
    show(ui.session);
    // With a signal, a finished workout closes as it is on the server now, not as an old receipt has it.
    if (w.ended > ended && net.signal === 'good' && name !== 'arrive') assert.deepEqual(w.endedWith.sets, server.sets, 'the finished workout is out of date');
  };
  return w;
}

const live = (w, mark) => w.server.sets.filter(set => set.mark === mark && set.status !== 'voided').length;
const waiting = w => w.ui ? w.ui().commands.flatMap(c => c.payload.kind === 'add' ? [c.payload.set] : []) : [];
const keptSets = w => w.stored().flatMap(c => c.payload.kind === 'add' ? [c.payload.set] : []);
const kept = w => keptSets(w).map(set => set.mark);

/** True after every event, whatever is still unanswered. */
function assertSafe(w) {
  const text = w.ui?.().notice?.text ?? '', names = list => [...list.matchAll(/(the change to )?movement 1, set (\d+)/g)].map(([, change, n]) => `${change ? 'change' : 'set'} ${n}`);
  const promised = /kept on this phone: (.*)\.$/.exec(text)?.[1], refused = names(/couldn’t store: (.*)\.$/.exec(text)?.[1] ?? '');
  const stored = w.stored().map(({ payload: p }) => p.kind === 'add' ? `set ${p.set.setNumber}` : `change ${w.server.sets.find(set => set.id === p.setId).setNumber}`);
  if (promised) for (const name of names(promised)) assert.ok(stored.includes(name), `${name} is said to be on the phone, but is not`);

  for (const set of w.accepted.sets) {
    const { setNumber, mark } = set, saves = w.server.created.filter(item => item.by === 'phone' && item.mark === mark);
    const held = [...waiting(w), ...keptSets(w)].filter(item => item.mark === mark);
    if (held.length) set.now = held[0].setNumber;
    assert.ok(saves.length <= 1 && live(w, mark) <= 1, `set ${mark} was counted twice`);
    assert.ok(saves.every(item => item.setNumber === setNumber || w.added.has(mark)), `set ${mark} got another number unasked`);
    if (refused.includes(`set ${set.now ?? setNumber}`)) w.warned.add(mark);
    // The phone may let go of a set only once the server has it, or has shown it the same set from the other phone.
    if (saves.length || (!(w.ui ? waiting(w) : held).some(item => item.mark === mark) && w.shown.has(`${set.now ?? setNumber} ${set.weightKg}`))) w.saved.add(mark);
    if (w.leftOut.has(mark) && !held.length && !saves.length) set.gone = true;
    assert.ok(!set.gone || !saves.length, `set ${mark} was saved after it was left out`);
    assert.ok(w.saved.has(mark) || held.length || w.leftOut.has(mark) || w.warned.has(mark), `set ${mark} was lost`);
  }
  for (const change of w.accepted.changes.filter(item => !item.done)) {
    const { id, mark, weightKg } = change, now = w.server.sets.find(set => set.id === id), name = mark ?? `remove ${id}`;
    const has = list => list.some(({ payload: p }) => p.setId === id && (mark === null ? p.kind === 'void' : p.changes?.mark === mark));
    if (mark === null ? now.status === 'voided' : w.server.changes.some(item => item.mark === mark)) { change.done = true; continue; }
    // A refused change can stay on a phone that cannot store its removal. It is then refused, and announced, again.
    if (w.ui && !has(w.ui().commands)) change.told ||= w.shown.has(`${id} ${weightKg}`) || /changed on another device|was removed|the change to/.test(text);
    if (has(w.stored()) || (w.ui && has(w.ui().commands))) continue;
    change.done = true;
    assert.ok(change.told || w.warned.has(name), `change ${name} to ${id} went away unannounced`);
  }
  for (const change of w.server.changes.filter(item => item.by === 'phone')) {
    // What it replaced was on the person's screen when they made it, or was this phone's own earlier change.
    const own = w.accepted.changes.filter(item => item.id === change.id), at = own.findIndex(item => item.mark === change.mark);
    const made = change.mark === null ? own.filter(item => item.mark === null) : [own[at]];
    assert.ok(made.some(item => item.over === change.over || own.slice(0, own.indexOf(item)).some(earlier => earlier.mark !== null && earlier.mark === change.over)),
      `change ${change.mark} replaced ${change.over}, which the person had not seen`);
    assert.ok(!change.afterOwnFinish || w.finishLost, 'a workout this phone had finished was changed as if it were still open');
  }
}

/** The signal is back and nothing else happens: the person taps what the screen offers until the workout is finished. */
async function assertFinishes(w) {
  await w.act('good'); await w.act('free');
  while (w.net.wire.length) await w.act('arrive');
  if (!w.ui) await w.act('restart');
  assertSafe(w);
  for (let taps = 0; w.ui?.().session.status === 'active'; taps++) {
    assert.ok(taps < 40, `stuck: ${JSON.stringify([w.ui().commands.map(c => c.state.status), w.ui().complete?.state.status, w.ui().notice])}`);
    const clash = w.asked();
    if (clash) { // both versions are on the screen until the person chooses
      const { setNumber, weightKg } = clash.payload.set, theirs = w.ui().session.sets.find(set => set.setNumber === setNumber); assert.ok(theirs);
      const differ = theirs.weightKg !== weightKg || theirs.status === 'voided';
      assert.match(w.ui().notice.text, differ ? new RegExp(`set ${setNumber} was logged differently`) : /already logged on another device/);
    }
    const open = w.ui().commands.some(c => c.state.status === 'unknown' || c.state.status === 'conflict');
    await w.act(clash ? 'again' : open ? 'row' : 'finish'); // the notice asks; otherwise the row does
    assertSafe(w);
  }
  assert.equal(w.server.status, 'completed');
  if (!w.ui) return; // finished elsewhere before the app was opened again
  if (w.ui().notice?.retryKey) { // what the phone could not store before
    await w.act('again'); assert.match(w.ui().notice.text, /kept on this phone/); assertSafe(w);
  }
  const ui = w.ui(), missing = w.accepted.sets.map(set => set.mark).filter(mark => !w.saved.has(mark) && !w.leftOut.has(mark) && !w.warned.has(mark));
  assert.equal(ui.commands.length, 0, 'nothing holds the person on the finished workout');
  for (const mark of missing) {
    const set = keptSets(w).find(item => item.mark === mark); assert.ok(set);
    if (![...w.told].some(text => /can’t read any unsent sets/.test(text))) assert.match(ui.notice.text, new RegExp(`set ${set.setNumber}\\b`));
  }
  if (!/Not saved/.test(ui.notice?.text)) assert.equal(w.ended, 1);
}

async function play(names, pick) {
  const w = world(pick); await w.open();
  for (const name of names) await w.act(name);
  return w;
}
const rows = w => w.server.sets.map(set => [set.setNumber, set.mark]);

test('a set that never arrived is saved once after another phone saved one, even if the first request turns up late', async () => {
  const w = await play(['log', 'slow', 'log', 'expire', 'good', 'otherChange', 'again']);
  // Mark 1 is the phone's set 1, mark 3 the other phone's change to it, mark 2 the phone's set 2.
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
      assert.notEqual(mine.payload.set.mark, w.ui().session.sets[0].mark);
      assert.equal(w.ui().notice.kind, 'warning'); assert.equal(w.ui().notice.retryKey, mine.key);
      assert.match(w.ui().notice.text, /Movement 1, set 1 .*as set 2, .*leave yours out/);
      return { w, mine: mine.payload.set.mark }; };

    const added = await clashed(); await added.w.act('again');
    assert.deepEqual(added.w.server.sets.map(set => set.setNumber), [1, 2]); assert.equal(added.w.server.sets[1].mark, added.mine);
    assert.equal(added.w.ui().commands.length, 0); assert.equal(added.w.ui().notice, null);

    const left = await clashed(); await left.w.act('check');
    assert.equal(left.w.server.sets.length, 1); assert.equal(left.w.ui().commands.length, 0); assert.deepEqual(left.w.stored(), []);

    // Neither later sets nor a restart decide it, and later sets are not held up.
    const later = await clashed(); await later.w.act('log');
    assert.equal(later.w.server.sets.length, 2); assert.match(later.w.ui().notice.text, /as set 3, /);
    await later.w.act('restart'); assert.equal(later.w.ui().commands[0].state.status, 'conflict');
    assert.equal(later.w.ui().commands[0].payload.set.mark, later.mine);
  }
});

test('a set another phone logged with the same values is one set', async () => {
  const w = await play(['none', 'log', 'log', 'good', 'otherSame', 'again']);
  assert.deepEqual(rows(w), [[1, 3], [2, 2]]); // mark 3 is the other phone's
  assert.equal(w.ui().commands.length, 0); await assertFinishes(w);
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
    assert.equal(w.server.sets[0].mark, w.ui().session.sets[0].mark); assert.equal(w.server.changes.length, 1);
    assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice.text, copy.TC.removeConflict);
    await w.act('finish'); assert.equal(w.ended, 1);
  }
});

test('a second change to a set never replaces what another phone made of the first', async () => {
  // Refused outright, or saved with the reply lost; the second waits behind it, also through a restart or a refresh.
  for (const signal of ['none', 'mute']) for (const middle of [[], ['restart'], ['check']]) {
    const w = await play(['log', signal, 'change', 'change', 'good', 'otherChange', ...middle, 'again']);
    const newest = w.server.changes.filter(item => item.by === 'other')[0].mark;
    assert.equal(w.server.sets[0].mark, newest, [signal, ...middle].join()); assert.equal(w.ui().commands.length, 0);
    assert.ok(w.told.has(copy.TC.removeConflict));
  }
  const alone = await play(['log', 'mute', 'change', 'change', 'good', 'restart']);
  assert.equal(alone.server.sets[0].mark, 3, 'without another phone both apply, in order'); assert.equal(alone.ui().notice, null);
});

test('the answer to a clash counts only once the phone has stored it', async () => {
  const added = await play(['otherLog', 'log', 'full', 'mute', 'again']);
  assert.deepEqual(rows(added), [[1, 1]], 'nothing is sent'); assert.equal(added.ui().commands[0].state.status, 'conflict');
  assert.match(added.ui().notice.text, /couldn’t store that, so nothing changed.*as set 2, /);
  await added.act('good'); await added.act('restart'); assert.deepEqual(rows(added), [[1, 1]]);
  assert.match(added.ui().notice.text, /couldn’t store set 1, so nothing was sent/);
  await added.act('free'); await added.act('again'); assert.match(added.ui().notice.text, /as set 2, /);
  // Stored, sent and saved, with the reply lost: the restart knows the new number, so it cannot offer the set again.
  for (const name of ['mute', 'again', 'good', 'restart']) await added.act(name);
  assert.deepEqual(rows(added), [[1, 1], [2, 2]]); assert.equal(added.ui().commands.length, 0); assert.equal(added.ui().notice, null);

  const left = await play(['otherLog', 'log', 'full', 'check']);
  assert.equal(left.ui().commands[0].state.status, 'conflict'); assert.match(left.ui().notice.text, /nothing changed.*leave yours out/);
  for (const name of ['free', 'check', 'restart']) await left.act(name);
  assert.equal(left.ui().commands.length, 0); assert.deepEqual(rows(left), [[1, 1]]);
});

test('a change behind another needs the version that one made, not one that looks the same', async () => {
  // The edit to 10 kg was saved, its reply lost. The other phone made it 11, then 10 again. The removal was meant for the first.
  for (const middle of [['restart'], ['check', 'again'], ['again']]) for (const released of [false, true]) {
    const w = await play(['log', 'mute', 'change', 'remove', 'good', 'otherChange', 'otherChange']);
    assert.deepEqual(w.server.sets.map(set => [set.weightKg, set.revision]), [[10, 4]]);
    if (released) { // the released app stored the set on screen with every waiting change
      const [[item, text]] = w.values, row = JSON.parse(text); row.commands[1].sentSet = row.commands[0].sentSet; w.values.set(item, JSON.stringify(row));
      await w.act('restart');
    }
    for (const name of middle) await w.act(name);
    assert.equal(w.server.sets[0].status, 'confirmed'); assert.ok(w.told.has(copy.TC.removeConflict)); assert.equal(w.ui().commands.length, 0);
  }
});

test('sets are called kept only once the phone has them', async () => {
  const w = await play(['log', 'full', 'none', 'log']); assert.match(w.ui().notice.text, /may not have saved.*Keep the app open/);
  for (const name of ['good', 'otherFinish', 'check']) await w.act(name);
  assert.match(w.ui().notice.text, /Not saved, and this phone couldn’t store: movement 1, set 2\.$/); assert.deepEqual(kept(w), []);
  await w.act('free'); await w.act('again');
  assert.match(w.ui().notice.text, /Not saved, but kept on this phone: movement 1, set 2\.$/); assert.deepEqual(kept(w), [2]);
});

test('a record that cannot be read is set aside and mentioned, not deleted', async () => {
  const w = await play(['log', 'none', 'log', 'good']), [[item, text]] = w.values, broken = text.slice(0, -9);
  w.values.set(item, broken);
  for (let visit = 0; visit < 2; visit++) { await w.open(); assert.match(w.ui().notice.text, /can’t read any unsent sets/); assert.equal(w.values.get(item), broken); }
  await w.act('log'); await w.act('finish'); assert.equal(w.ended, 1);
  assert.deepEqual([...w.values.keys()], [item]); assert.equal(JSON.parse(w.values.get(item)).unreadable, broken);
});

test('a refusal without its reason leaves the set unanswered, also after a restart', async () => {
  for (const start of [['otherLog', 'vague', 'log'], ['none', 'log', 'otherLog', 'vague', 'again']]) {
    const w = await play(start); assert.equal(w.ui().commands[0].state.status, 'unknown'); assert.equal(kept(w).length, 1);
    await w.act('good'); await w.act('restart'); assert.match(w.ui().notice.text, /logged differently/);
  }
});

test('a finish without an answer is asked about after a restart, before anything can change', async () => {
  const w = await play(['log', 'slow', 'finish', 'good', 'restart']);
  assert.equal(w.ui().complete.state.status, 'unknown');
  await w.act('remove'); await w.act('log'); assert.equal(w.accepted.changes.length, 0); assert.equal(w.accepted.sets.length, 1);
  await w.act('arrive'); await w.act('otherChange'); // finished at last, then corrected on the other phone
  await w.act('again'); assert.equal(w.ended, 1); assert.deepEqual(w.endedWith.sets, w.server.sets); assert.equal(w.values.size, 0);
});

test('nothing is offered for a clash once the workout is finished', async () => {
  const w = await play(['otherLog', 'log', 'otherFinish', 'check']);
  assert.deepEqual(w.ui().notice, { kind: 'info', text: 'This workout is already finished. Not saved, but kept on this phone: movement 1, set 1.' });
});

test('a clash is over once the other set is corrected to match', async () => {
  const w = await play(['otherLog', 'log', 'change'], mark => mark > 1);
  assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice, null); assert.deepEqual(rows(w), [[1, 3]]);
});

test('a finished workout closes once, however many reads find it finished', async () => {
  const w = await play(['otherLog', 'otherFinish', 'lag', 'check', 'log', 'arrive', 'arrive'], () => 0); assert.equal(w.ended, 1);
});

test('"Check what saved" on a finished workout also says what is saved by now', async () => {
  const w = await play(['otherLog', 'locked', 'otherFinish', 'log'], mark => mark > 1); assert.match(w.ui().notice.text, /couldn’t store: movement 1, set 1\.$/);
  await w.act('otherChange'); await w.act('check'); // corrected to the very set this phone logged
  assert.equal(w.ui().notice, null); assert.equal(w.ended, 1);
});

test('"Check what saved" leaves out the set its notice named, however often it is tapped', async () => {
  const w = await play(['none', 'log', 'log', 'good', 'otherLog', 'otherLog', 'again'], mark => mark > 2); // both numbers are taken
  assert.deepEqual(w.ui().commands.map(c => c.state.status), ['conflict', 'conflict']); assert.match(w.ui().notice.text, /set 1 was logged differently/);
  const { reconcile } = w.ui(); await reconcile(); await reconcile(); await settle();
  assert.deepEqual(waiting(w).map(set => set.setNumber), [2]); assert.match(w.ui().notice.text, /set 2 was logged differently/);
});

test('no set is offered or taken beyond the 100 the server allows', async () => {
  const w = world(); w.server.sets.push({ occurrenceId: MOVEMENT, id: 'set-99', setNumber: 99, reps: 8, weightKg: 10, status: 'confirmed', revision: 1 });
  await w.open(); for (const name of ['otherLog', 'log']) await w.act(name);
  assert.match(w.ui().notice.text, /set 100 was logged differently.*Yours isn’t saved\. A movement can have 100 sets at most\. Check what saved to leave yours out\.$/);
  await w.act('again'); assert.equal(w.ui().commands[0].state.status, 'conflict'); assert.equal(w.server.sets.length, 2);
  await w.act('check'); assert.equal(w.ui().commands.length, 0);
  await w.act('log'); assert.equal(w.accepted.sets.length, 1); assert.equal(w.ui().notice.text, 'A movement can have 100 sets at most.');
});

const names = Object.keys(world().acts);
async function survives(order, pick) {
  const w = world(pick);
  try { await w.open(); for (const name of order) { await w.act(name); assertSafe(w); } await assertFinishes(w); }
  catch (error) { throw new Error(order.join(' '), { cause: error }); }
  w.close();
}

test('a change behind the removal of the same set cannot hold up the workout', async () => {
  const w = await play(['log', 'slow', 'remove', 'change', 'mute', 'arrive', 'good', 'again']);
  assert.equal(w.ui().commands.length, 0); assert.equal(w.ui().notice.text, 'This set was removed and can’t be edited.');
  await w.act('finish'); assert.equal(w.ended, 1);
});

// Deeper one-off runs: ORDERS_DEPTH=3 (over 150,000 orders), ORDERS_RUNS and ORDERS_SEED.
const depth = Number(process.env.ORDERS_DEPTH ?? 2);
test(`every order of ${depth} events after a set was logged under each kind of signal`, async () => {
  const orders = length => length ? orders(length - 1).flatMap(order => names.map(name => [...order, name])) : [[]];
  for (const signal of ['good', 'none', 'mute', 'slow', 'patchy', 'lag', 'vague']) for (const rest of orders(depth)) await survives(['log', signal, 'log', ...rest]);
});

test('long random orders', async () => {
  let seed = Number(process.env.ORDERS_SEED ?? 1); // mulberry32
  const random = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  for (let run = 0; run < Number(process.env.ORDERS_RUNS ?? 1500); run++) {
    const bits = Math.floor(random() * 2 ** 31);
    await survives(Array.from({ length: 24 }, () => names[Math.floor(random() * names.length)]), n => bits >>> n % 31 & 1);
  }
});
