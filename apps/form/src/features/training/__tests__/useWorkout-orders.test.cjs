// Logged sets under every order of overlapping taps, lost requests, lost replies, late arrivals, failed or slow device
// writes, app restarts, an older server and a second phone: none is lost, none is counted twice, and none is changed or
// removed at a version the person had not seen.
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
const codec = load('../../api/trainingCodec.ts', name => name === './transport' ? { ApiError }
  : name === './replyFields' ? load('../../api/replyFields.ts', unexpected) : unexpected(name));
const model = load('model.ts', name => name === '../../api/client' ? { ApiError }
  : name === '../cues/CuesScreen' ? { normalizeCues: unexpected } : unexpected(name));
const copy = load('copy.ts', unexpected);
const { pendingSetStore } = load('pendingSets.ts', name => name === 'expo-crypto' ? { CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm, value) => createHash(algorithm).update(value).digest('hex') }
  : name === '../../api/trainingCodec' ? codec : name === '../onboarding/draft' ? { deviceSecureItems: null } : unexpected(name));

const refusal = (code, status = 409) => new ApiError(status, code, 'Refused');
const lost = write => new ApiError(0, 'network_unavailable', 'Offline', write);
/** Nothing here waits on a timer or a real device, so one turn of the event loop settles everything. */
const settle = () => new Promise(done => setImmediate(done));
const MOVEMENT = 'movement-1';

/**
 * One workout, a phone running the real queue over its real device store, and a second phone that is always online.
 * Weights repeat, as they do in a gym, so equal values prove nothing. Every version of a set on the server also carries a
 * `stamp` that the app never looks at: it says which version somebody saw, and which one a change really replaced.
 */
function world(pick = n => n % 2) {
  const server = { older: false, revision: 1, status: 'active', sets: [], receipts: new Map(), created: [], changes: [], finishedBy: null };
  let stamps = 0, others = 0, runs = 0;
  const read = () => structuredClone({ id: 'workout-1', revision: server.revision, status: server.status, sets: server.sets,
    occurrences: [{ id: MOVEMENT, position: 0, target: { setTarget: 3 } }] });
  // The order of checks is the API's: fields, receipt, then revision, finished, number (services/api/src/storage.ts, domain.ts).
  const command = (key, body, effect) => {
    const receipt = server.receipts.get(key);
    if (receipt && receipt.body !== JSON.stringify(body)) throw refusal('idempotency_mismatch');
    if (!receipt) server.receipts.set(key, { body: JSON.stringify(body), result: structuredClone(effect()) });
    return structuredClone(server.receipts.get(key).result);
  };
  const create = (by, key, id, setNumber, { occurrenceId, reps, weightKg, status }) => {
    const set = { occurrenceId, reps, weightKg, status, id, setNumber, revision: 1, stamp: ++stamps };
    server.sets.push(set); server.created.push({ by, key, stamp: stamps });
    return { set, sessionRevision: ++server.revision };
  };
  const api = {
    add: (key, by, body) => {
      if (body.next && server.older) throw refusal('invalid_request', 422);
      return command(key, body, () => {
        if ('schema' in body) throw refusal(body.performance.kind === 'repetitions' ? 'set_format_mismatch' : 'set_performance_kind_mismatch');
        if (!body.next && body.expectedRevision !== server.revision) throw refusal('stale_revision');
        if (server.status !== 'active') throw refusal('session_completed');
        const highest = Math.max(0, ...server.sets.map(set => set.setNumber));
        if (body.next) {
          if (server.sets.some(set => set.id === body.id)) throw refusal('set_id_exists');
          if (highest === 100) throw refusal('set_limit_reached');
          return create(by, key, body.id, highest + 1, body);
        }
        if (server.sets.some(set => set.setNumber === body.setNumber)) throw refusal('set_number_exists');
        return create(by, key, `server-${stamps}`, body.setNumber, body);
      });
    },
    change: (key, by, id, expectedRevision, changes) => command(key, { id, expectedRevision, ...changes }, () => {
      const at = server.sets.findIndex(set => set.id === id), held = server.sets[at];
      if (!held) throw refusal('not_found', 404);
      if (expectedRevision !== held.revision) throw refusal('stale_revision');
      if (held.status === 'voided') throw refusal('set_voided');
      server.changes.push({ by, key, over: held.stamp, afterOwnFinish: server.finishedBy === 'phone' });
      server.sets[at] = { ...held, ...changes, revision: held.revision + 1, stamp: ++stamps };
      return { set: server.sets[at], sessionRevision: ++server.revision };
    }),
    finish: (key, by, expectedRevision) => command(key, { expectedRevision }, () => {
      if (expectedRevision !== server.revision) throw refusal('stale_revision');
      if (server.status !== 'active') throw refusal('session_completed');
      if (by === 'phone') {
        const { asked, seen } = w.finishes.get(key);
        for (const set of w.sets.slice(0, asked)) assert.ok(set.gone || set.refused || isSaved(w, set), `the workout was finished without ${set.key}`);
        assert.deepEqual(versions(server.sets), seen, 'the workout was finished with sets the person had not seen');
      }
      server.status = 'completed'; server.finishedBy = by; server.revision++;
      return read();
    }),
  };

  // good; none: nothing arrives; mute: writes arrive, replies are lost; slow: writes arrive later, if at all in time;
  // patchy: writes work, reads fail; lag: writes work, reads are answered later with what they saw at first;
  // vague: the reason of a refusal does not arrive; expired: the sign-in is not accepted.
  const net = { signal: 'good', wire: [] };
  const write = request => new Promise((answer, fail) => {
    const arrive = () => { try { const value = request(); return () => answer(value); } catch (error) { return () => fail(net.signal === 'vague' ? refusal('request_failed', error.status) : error); } };
    if (net.signal === 'none') fail(lost(true));
    else if (net.signal === 'expired') fail(refusal('unauthenticated', 401));
    else if (net.signal === 'slow') net.wire.push({ arrive, expire: () => fail(lost(true)) });
    else { const reply = arrive(); if (net.signal === 'mute') fail(lost(true)); else reply(); }
  });
  const resources = {
    workout: () => new Promise((answer, fail) => {
      const value = read();
      if (net.signal === 'good' || net.signal === 'vague') answer(value);
      else if (net.signal === 'lag') net.wire.push({ arrive: () => () => answer(value), expire: () => fail(lost(false)) });
      else fail(net.signal === 'expired' ? refusal('unauthenticated', 401) : lost(false));
    }),
    addSet: (session, { setNumber, ...set }, key, next) => {
      const { revision } = session;
      return write(() => api.add(key, 'phone', next ? { ...set, next, id: key } : { ...set, setNumber, expectedRevision: revision }));
    },
    editSet: (id, { id: setId, revision }, changes, key) => write(() => api.change(key, 'phone', setId, revision, changes)),
    voidSet: (id, { id: setId, revision }, key) => write(() => api.change(key, 'phone', setId, revision, { status: 'voided' })),
    completeWorkout: ({ revision }, key) => write(() => api.finish(key, 'phone', revision)),
  };

  // free: works; full: writes fail and leave what was there; locked: reads fail too; soon: full after one more write;
  // busy: writes wait until the device gets to them.
  const values = new Map(), disk = { state: 'free', waiting: [], behind: false };
  const written = change => new Promise((done, fail) => {
    const now = () => {
      if (disk.state === 'full' || disk.state === 'locked') { disk.behind = true; fail(new Error('Synthetic storage failure')); return; }
      change(); disk.behind = false; done();
      if (disk.state === 'soon') disk.state = 'full';
    };
    if (disk.state === 'busy') disk.waiting.push(now); else now();
  });
  const flush = () => { for (const now of disk.waiting.splice(0)) now(); };
  const items = { setItem: (key, value) => written(() => values.set(key, value)), deleteItem: key => written(() => values.delete(key)),
    getItem: async key => { if (disk.state === 'locked') throw new Error('Synthetic locked storage'); return values.get(key) ?? null; } };

  const w = { server, net, disk, values, api, ended: 0, view: null, told: [], close: () => {}, sets: [], changes: [], finishes: new Map(), lastKey: null,
    /** The workout's own item. The account's list of such items is beside it. */
    item: () => [...values.keys()].find(key => key.startsWith('form.workout.pending-sets.v1.')),
    record: () => { try { return JSON.parse(values.get(w.item())); } catch { return null; } },
    stored: () => (w.record()?.commands ?? []).map(entry => entry.key), storedFinish: () => !!w.record()?.finish };
  /** The app opens a workout by reading it. A finished one only gets its queue back if the phone still has something for it. */
  const open = async () => {
    w.close(); w.view = null;
    if (net.signal !== 'good') return;
    const initial = read(), slots = [], cleanups = [], run = ++runs; let known, cursor = 0, key = 0, alive = true, due = false;
    if (w.finished = initial.status !== 'active') if (disk.state === 'locked' || !w.item()) return;
    const render = () => {
      due = false; if (!alive) return;
      cursor = 0;
      w.view = useWorkout({ resources, initial, known, pending, onCompleted: session => { w.ended++; w.endedWith = session; }, onChanged: session => { w.known = session; }, onUnauthenticated() { w.signedOut = true; } });
      const text = w.view.notice?.text ?? '';
      if (w.told.at(-1) !== text) w.told.push(text);
    };
    const soon = () => { if (!due) { due = true; queueMicrotask(render); } };
    w.page = () => { resources.workout().then(value => { known = value; soon(); }, () => {}); };
    const { useWorkout } = load('useWorkout.ts', name => {
      if (name === 'react') return {
        useRef(value) { return slots[cursor++] ??= { current: value }; },
        useReducer(reducer, value) { const index = cursor++; slots[index] ??= value;
          return [slots[index], soon]; },
        useEffect(effect, deps) { const index = cursor++; if (slots[index]?.every((value, at) => value === deps[at])) return; slots[index] = deps; cleanups.push(effect()); },
      };
      if (name === '../../api/client') return { ApiError, commandKey: () => (w.lastKey = `${String(run).padStart(8, '0')}-0000-4000-8000-${String(++key).padStart(12, '0')}`) };
      if (name === './model') return model;
      if (name === './copy') return copy;
      if (name === './source-rest') return { createSourceRest: unexpected };
      return unexpected(name);
    });
    const pending = pendingSetStore({ baseURL: 'https://form.synthetic.invalid', accountId: 'account-1', sessionId: 'workout-1' }, items);
    w.close = () => { alive = false; cleanups.forEach(cleanup => cleanup?.()); };
    w.told.push('');
    render(); await settle();
  };

  const entered = () => ({ reps: 8, weightKg: 10 + pick(++others), status: 'confirmed' });
  const shown = () => w.view?.session.sets.filter(set => set.status !== 'voided').at(-1);
  const theirs = () => server.sets.filter(set => set.status !== 'voided').at(-1);
  const other = () => `other-${++others}`;
  const keptItem = (fits = () => true) => w.view?.entries.find(item => item.state.status === 'conflict' && fits(item));
  const nextNumber = () => 1 + Math.max(0, ...server.sets.map(set => set.setNumber));
  /** Every tap uses the screen as it was last drawn, which can be older than the queue. */
  const tap = (list, act, seen = {}) => { if (w.view && act(w.view)) list.push({ key: w.lastKey, told: w.told.length, ...seen }); };
  /** What only the app held is gone with it, so the person must have been told. */
  const leave = async () => {
    do { flush(); await settle(); } while (disk.waiting.length);
    for (const set of w.sets) if (w.view && !set.gone && !set.given && !isSaved(w, set) && !w.stored().includes(set.key)) {
      assert.match(w.view.notice?.text ?? 'nothing', /Keep the app open|this phone couldn’t store/, `closing the app loses ${set.key} unannounced`);
      set.gone = true;
    }
    w.close();
  };
  w.acts = {
    log() { // with the number the screen shows for it
      tap(w.sets, view => view.logSet({ occurrenceId: MOVEMENT, setNumber: model.nextSetNumber(view.session, MOVEMENT, view.commands.flatMap(({ payload }) => payload.kind === 'add' ? [payload.set] : [])), ...entered() }));
    },
    change() { const set = shown(); if (set) tap(w.changes, view => view.editSet(set, entered()), { over: set.stamp }); },
    remove() { const set = shown(); if (set) tap(w.changes, view => view.voidSet(set), { over: set.stamp, removes: set.id }); },
    /** "Try again" on the notice, or else on the row or the finish that is not confirmed. */
    again() {
      const { view } = w; if (!view) return;
      const key = view.notice?.retryKey ?? view.commands.find(entry => entry.state.status === 'unknown')?.key;
      if (key) view.retryCommand(key); else if (view.complete?.state.status === 'unknown') w.acts.finish();
    },
    check() { void w.view?.reconcile(); },
    /** Another page of the app reads the workout. */
    otherPage() { w.page?.(); },
    /** The person gives up what the server refused. */
    discard() {
      const { entry } = keptItem() ?? {}; if (!entry) return;
      for (const item of [...w.sets, ...w.changes]) if (item.key === entry.key) item.given = true;
      void w.view.discard(entry.key);
    },
    /** Or makes the change again, on the version the screen shows. */
    redo() {
      const { entry } = keptItem(item => item.entry.kind !== 'add') ?? {}, set = entry && w.view.session.sets.find(({ id }) => id === entry.base.id), { lastKey } = w;
      if (!set) return;
      void w.view.redo(entry.key, set); if (w.lastKey === lastKey) return;
      w.changes.find(({ key }) => key === entry.key).given = true;
      w.changes.push({ key: w.lastKey, told: w.told.length, over: set.stamp, ...(entry.kind === 'void' ? { removes: set.id } : {}) });
    },
    finish() {
      const { lastKey } = w, asked = w.sets.length, seen = versions(w.view?.session.sets ?? []);
      void w.view?.finish(); if (w.lastKey !== lastKey) w.finishes.set(w.lastKey, { asked, seen });
    },
    async restart() { await leave(); await open(); },
    /** The same, but it was the released app that stored what waits, numbered, with its own request still on its way. */
    async update() {
      await leave();
      const name = w.item(), record = w.record(); if (record?.version !== 2 || !record.commands.length || record.finish) { await open(); return; }
      values.set(name, JSON.stringify({ version: 1, commands: record.commands.map(({ key, kind, set, base, changes }) => ({ key, sentRevision: server.revision, wasUnknown: true,
        sentSet: base ?? null, payload: kind === 'add' ? { kind, set: { ...set, setNumber: nextNumber() } } : { kind, setId: base.id, ...(changes ? { changes } : {}) } })) }));
      const { key, set } = record.commands.find(entry => entry.kind === 'add') ?? {}, body = { ...set, setNumber: nextNumber(), expectedRevision: server.revision };
      if (set) net.wire.push({ arrive: () => { try { api.add(key, 'phone', body); } catch { /* nobody hears the answer */ } return () => {}; }, expire() {} });
      await open();
    },
    free() { disk.state = 'free'; flush(); }, full() { disk.state = 'full'; flush(); }, locked() { disk.state = 'locked'; flush(); },
    soon() { disk.state = 'soon'; flush(); }, busy() { disk.state = 'busy'; },
    good() { net.signal = 'good'; }, none() { net.signal = 'none'; }, mute() { net.signal = 'mute'; }, slow() { net.signal = 'slow'; },
    patchy() { net.signal = 'patchy'; }, lag() { net.signal = 'lag'; }, vague() { net.signal = 'vague'; }, expired() { net.signal = 'expired'; },
    expire() { net.wire.forEach(request => request.expire()); },
    arrive() { net.wire.shift()?.arrive()(); }, arriveLast() { net.wire.pop()?.arrive()(); },
    olderServer() { server.older = true; }, newerServer() { server.older = false; },
    otherLog() { if (server.status === 'active' && nextNumber() <= 100) api.add(other(), 'other', { expectedRevision: server.revision, setNumber: nextNumber(), occurrenceId: MOVEMENT, ...entered() }); },
    otherChange() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, entered()); },
    otherRemove() { const set = theirs(); if (set) api.change(other(), 'other', set.id, set.revision, { status: 'voided' }); },
    otherFinish() { if (server.status === 'active') api.finish(other(), 'other', server.revision); },
  };
  w.open = open;
  /** How much of what the event started is done before the next one: 0 everything, 1 the first few turns, 2 nothing. */
  w.act = async (name, overlap = 0) => {
    await w.acts[name]();
    if (overlap === 1) for (let turn = 0; turn < 7; turn++) await null;
    if (!overlap) await settle();
  };
  return w;
}

const versions = sets => sets.map(set => set.stamp).sort();
const isSaved = (w, set) => w.server.created.some(item => item.key === set.key);
const REFUSED = /changed on another device|was removed|couldn’t store that|can’t read something/, LIMIT = /100 sets at most/;

/** True after every event, whatever is still unanswered. */
function assertServer(w) {
  const mine = w.server.created.filter(item => item.by === 'phone').map(item => item.key);
  assert.equal(new Set(mine).size, mine.length, 'a set was counted twice');
  for (const key of mine) {
    const set = w.sets.find(item => item.key === key); assert.ok(set, `${key} is not a set the person logged`);
    assert.ok(!set.refused && !set.given, `${key} was saved after the person was told it was not`);
  }
  for (const change of w.server.changes.filter(item => item.by === 'phone')) {
    const made = w.changes.find(item => item.key === change.key);
    assert.equal(change.over, made?.over, `${change.key} replaced a version the person had not seen`);
    assert.ok(!made.gone && !made.given, `${change.key} was made after the person was told it was not`);
    assert.ok(!change.afterOwnFinish, 'a workout this phone had finished was changed as if it were still open');
  }
}
/** True once the phone is done with what the event started. */
function assertPhone(w) {
  const text = w.view?.notice?.text ?? '', told = item => [...w.told.slice(item.told), text], stored = w.stored(), waiting = w.view?.commands.map(entry => entry.key) ?? [];
  const kept = [...(/kept on this phone: (.*?)\./.exec(text)?.[1] ?? '').matchAll(/(the change to )?movement 1, set/g)];
  assert.ok(kept.length <= stored.filter(key => !waiting.includes(key)).length, 'something is said to be on the phone, but is not');
  // After a failed write the phone can still hold what is settled already. It is asked about again at the next start.
  if (w.view && !w.disk.behind && !w.disk.waiting.length && !/can’t read what it kept/.test(text)) for (const key of stored) if (![...w.sets, ...w.changes].find(item => item.key === key)?.given)
    assert.ok(w.view.entries.some(item => item.entry.key === key) || isSaved(w, { key }) || w.server.changes.some(item => item.key === key), `${key} is on the phone, but not shown`);
  for (const set of w.sets) {
    // Refused for good: the person was told, and it stays with them until they discard it.
    if (!set.refused && w.view?.entries.some(item => item.entry.key === set.key && item.state.error?.code === 'set_limit_reached')) {
      assert.ok(told(set).some(line => LIMIT.test(line)), `${set.key} was refused unannounced`); assert.ok(stored.includes(set.key)); set.refused = true;
    }
    if (set.gone || set.given || set.refused || isSaved(w, set) || stored.includes(set.key) || waiting.includes(set.key)) continue;
    if (told(set).some(line => LIMIT.test(line))) { set.refused = true; continue; }
    assert.match(text, /this phone couldn’t store: /, `${set.key} was lost`);
  }
  for (const change of w.changes) {
    if (change.gone || change.given || w.server.changes.some(item => item.key === change.key) || stored.includes(change.key) || waiting.includes(change.key)) continue;
    const already = change.removes && w.server.sets.find(set => set.id === change.removes).status === 'voided';
    assert.ok(already || told(change).some(line => REFUSED.test(line)), `${change.key} went away unannounced`);
    change.gone = true;
  }
}

/** Everything works again and nothing else happens: the person taps what the screen offers until the workout is finished. */
async function assertFinishes(w) {
  await w.act('good'); await w.act('free');
  while (w.net.wire.length) { await w.act('arrive'); assertServer(w); }
  if (!w.view) await w.act('restart');
  for (let taps = 0; w.view?.session.status === 'active' || w.view?.commands.length; taps++) {
    assert.ok(taps < 40, `stuck: ${JSON.stringify([w.view.commands, w.view.complete, w.view.notice])}`);
    await w.act(w.view.notice?.retryKey || w.view.commands.length ? 'again' : 'finish');
    assertServer(w); assertPhone(w);
  }
  assert.equal(w.server.status, 'completed');
  if (w.view?.notice?.retryKey) { await w.act('again'); assertPhone(w); }
  const missing = w.sets.filter(set => !set.gone && !set.given && !set.refused && !isSaved(w, set)), left = w.stored();
  for (const set of missing) assert.ok(left.includes(set.key), `${set.key} is neither saved nor on the phone`);
  if (!w.view) return void assert.equal(missing.length, 0); // finished elsewhere, and nothing is left on the phone
  if (missing.length) assert.match(w.view.notice.text, /already finished.*kept on this phone/);
  if (!w.finished && !/Not saved/.test(text(w))) assert.equal(w.ended, 1);
}

async function play(names, pick, prepare) {
  const w = world(pick); prepare?.(w); await w.open();
  for (const name of names) { await w.act(name); assertServer(w); assertPhone(w); }
  return w;
}
const numbers = w => w.server.sets.map(set => set.setNumber), text = w => w.view.notice?.text;

test('sets logged on two phones at once are both saved, and nobody is asked about numbers', async () => {
  for (const start of [[], ['olderServer']]) for (const order of [['otherLog', 'log'], ['none', 'log', 'good', 'otherLog', 'again'],
    ['mute', 'log', 'good', 'otherLog', 'again'], ['slow', 'log', 'otherLog', 'expire', 'good', 'again', 'arrive'], ['slow', 'log', 'otherLog', 'good', 'restart', 'arrive']]) {
    const w = await play([...start, ...order]);
    assert.deepEqual(numbers(w), [1, 2], order.join()); assert.deepEqual(w.view.commands, []); assert.equal(w.view.notice, null); assert.deepEqual(w.stored(), []);
  }
});

test('waiting sets are each saved once unless the app closes before a set can be stored or sent', async () => {
  // Their numbers are taken by the other phone, and the second is logged while the first is still being stored.
  for (const start of ['newerServer', 'olderServer']) for (const middle of [[], ['restart'], ['full', 'restart', 'free'], ['mute', 'free', 'again', 'good', 'restart']]) {
    const w = await play([start, 'none', 'log', 'good', 'otherLog', 'busy', 'again', 'log', ...middle, 'free', 'good', 'again', 'restart', 'again']);
    if (middle.includes('full')) {
      // A kill while full can lose the last set. It was never dispatched, and the phone warned about it.
      assert.deepEqual(numbers(w), [1, 2]); assert.equal(w.sets[1].gone, true);
      assert.ok(w.told.some(line => line.includes('Keep the app open')));
      assert.ok(!isSaved(w, w.sets[1])); await w.act('log');
    }
    assert.deepEqual(numbers(w), [1, 2, 3], [start, ...middle].join()); assert.deepEqual(w.view.commands, []);
  }
});

test('a movement never gets a set 101, and the person is told which set does not fit', async () => {
  const from = number => w => w.server.sets.push({ occurrenceId: MOVEMENT, id: 'set-n', setNumber: number, reps: 8, weightKg: 10, status: 'confirmed', revision: 1, stamp: 0 });
  for (const start of ['newerServer', 'olderServer']) {
    const w = await play([start, 'none', 'log', 'log', 'good', 'otherLog', 'again'], undefined, from(98));
    assert.deepEqual(numbers(w), [98, 99, 100]); assert.match(text(w), LIMIT); assert.deepEqual(w.view.commands, []);
    await w.act('log'); assert.equal(w.sets.length, 2, 'it is refused at once now'); assert.match(text(w), LIMIT);
    await assertFinishes(w);
  }
});

test('a set whose reply was lost is found again by its ID, also after another phone corrected it', async () => {
  const w = await play(['mute', 'log', 'good', 'otherChange', 'lag', 'check', 'none', 'arrive']);
  assert.deepEqual(w.view.commands, []); assert.deepEqual(w.view.session.sets, w.server.sets); assert.equal(w.view.notice, null);
});

test('a finished workout on an older server finds a numbered receipt after the reply was lost', async () => {
  // The first set teaches the phone to send numbers. After restart it tries "next" again.
  const w = await play(['olderServer', 'log', 'mute', 'log', 'otherFinish', 'good', 'restart']);
  assert.deepEqual(numbers(w), [1, 2]);
  assert.notEqual(w.server.sets[1].id, w.sets[1].key);
  assert.deepEqual(w.view.session.sets, w.server.sets);
  assert.deepEqual(w.stored(), []);
  assert.deepEqual(w.view.entries, []);
  assert.equal(text(w), undefined);
});

test('a change stays open until the server answers it, whatever the set looks like meanwhile', async () => {
  // Every weight is the same, so the other phone's correction looks exactly like this phone's.
  const w = await play(['log', 'slow', 'change', 'expire', 'otherChange', 'patchy', 'check'], () => 0);
  assert.equal(w.view.commands[0].state.status, 'unknown'); assert.match(text(w), /may not have saved/);
  for (const name of ['change', 'remove']) { await w.act(name); assert.equal(w.changes.length, 1, 'no second change can depend on an open one'); }
  await w.act('lag'); await w.act('again'); assert.equal(w.view.commands.length, 1);
  await w.act('good'); await w.act('arriveLast'); await w.act('check'); assert.deepEqual(w.view.commands, []);
  assert.ok(w.told.includes(copy.TC.setChanged(1))); await w.act('remove'); assert.equal(w.server.sets[0].status, 'voided');
  await w.act('arrive'); assert.equal(w.server.changes.filter(item => item.by === 'phone').length, 1, 'the first request, at last, changes nothing');
});

test('a removal without an answer is not forgotten when the workout was finished elsewhere', async () => {
  const w = await play(['log', 'slow', 'remove', 'expire', 'otherFinish', 'lag', 'check', 'none', 'arriveLast']);
  assert.equal(w.view.session.status, 'completed'); assert.equal(text(w), copy.TC.removeUnknown(1)); assert.equal(w.ended, 0);
  await w.act('arrive'); assert.equal(w.server.sets[0].status, 'voided'); // the first request, at last
  await w.act('good'); await w.act('again'); assert.equal(w.ended, 1); assert.deepEqual(w.endedWith.sets, w.server.sets); assert.deepEqual(w.stored(), []);
});

test('a change is refused once the set has changed, and the person sees what is saved now', async () => {
  for (const change of ['change', 'remove']) for (const middle of [[], ['restart']]) {
    const w = await play(['log', 'none', change, 'good', 'otherChange', ...middle, 'again']);
    assert.ok(w.server.changes.every(item => item.by === 'other')); assert.deepEqual(w.view.session.sets, w.server.sets);
    assert.equal(text(w), copy.TC.setChanged(1)); assert.deepEqual(w.stored(), []);
    await w.act(change); assert.equal(w.server.changes.at(-1).by, 'phone', 'made again on that version, it applies');
  }
  const gone = await play(['log', 'none', 'remove', 'good', 'otherRemove', 'again']);
  assert.equal(gone.view.notice, null, 'a set that is already removed needs no second removal');
  assert.deepEqual(gone.known.sets, gone.server.sets, 'the rest of the app hears of it');
});

test('a change or a finish the phone cannot store is not sent, and the person is told', async () => {
  for (const tap of ['change', 'remove', 'finish']) {
    const w = await play(['log', 'full', 'slow', tap]);
    assert.equal(w.net.wire.length, 0); assert.equal(text(w), 'This phone couldn’t store that, so nothing changed.');
    assert.deepEqual(w.view.commands, []); assert.equal(w.view.complete, null); await assertFinishes(w);
  }
  // The first store fails while the next one, for a new set, is still under way: only the last one decides.
  const w = await play(['log', 'busy', 'slow', 'change', 'log', 'full', 'arrive']);
  assert.match(text(w), /nothing changed.*Keep the app open/); assert.deepEqual(w.server.changes, []); assert.equal(w.server.sets.length, 1);
  assert.equal(w.net.wire.length, 0); await assertFinishes(w); assert.equal(w.server.sets.length, 2);
  // And the other way round, the change is on the phone after all, so it stays.
  const held = await play(['log', 'busy', 'none', 'change', 'log']); await held.act('full', 2); await held.act('busy'); await held.act('free');
  assert.equal(held.stored().length, 2); assert.equal(held.view.commands.length, 2); assert.doesNotMatch(text(held), /nothing changed/); await assertFinishes(held);
});

test('a finish is only for the workout as the person sees it, also when the other phone changed it unnoticed', async () => {
  for (const theirs of ['otherLog', 'otherChange', 'otherRemove']) {
    const w = await play(['log', theirs, 'log']); // the answer for the second set says that something else changed too
    assert.deepEqual(versions(w.view.session.sets), versions(w.server.sets)); await w.act('finish'); assert.equal(w.ended, 1);
    const blind = await play(['log', theirs, 'patchy', 'log', 'finish']); assert.equal(blind.server.status, 'active', 'it cannot be read, so it is not finished');
    assert.doesNotMatch(copy.trainingErrorCopy(blind.view.complete.state.error, true), /loaded the latest/);
    await blind.act('good'); await blind.act('finish'); assert.match(copy.trainingErrorCopy(blind.view.complete.state.error, true), /loaded the latest/);
    assert.deepEqual(versions(blind.view.session.sets), versions(blind.server.sets)); await blind.act('finish'); assert.equal(blind.ended, 1);
  }
  // What changed unnoticed can also be that the other phone finished it.
  const over = await play(['log', 'otherFinish', 'lag', 'remove', 'arrive']); assert.equal(over.view.session.status, 'completed'); assert.equal(over.ended, 1);
});

test('a finish without an answer is asked about after a restart, before anything can change', async () => {
  const w = await play(['log', 'slow', 'finish', 'good', 'restart']);
  assert.equal(w.view.complete.state.status, 'unknown');
  for (const name of ['remove', 'change', 'log']) await w.act(name); assert.deepEqual([w.sets.length, w.changes.length], [1, 0]);
  await w.act('arrive'); await w.act('again'); assert.equal(w.ended, 1); assert.equal(w.item(), undefined);
  // Or it never arrived, and the other phone logged a set.
  const again = await play(['log', 'none', 'finish', 'good', 'otherLog', 'restart', 'again']);
  assert.equal(again.view.complete.state.status, 'conflict'); assert.match(text(again), /loaded the latest/);
  await again.act('log'); assert.equal(again.server.sets.length, 3); await again.act('finish'); assert.equal(again.ended, 1);
});

test('while the phone cannot read what it kept, it takes new sets only', async () => {
  const w = await play(['log', 'slow', 'finish', 'good', 'locked', 'restart']);
  for (const name of ['remove', 'change', 'finish']) { await w.act(name); assert.match(text(w), /can’t read what it kept.*before you change a set or finish/); }
  assert.equal(w.changes.length, 0); assert.equal(w.net.wire.length, 1);
  await w.act('none'); await w.act('log'); assert.match(text(w), /Keep the app open/);
  await w.act('good'); await w.act('free'); await w.act('again'); // what it kept comes first: the finish is asked about before the set goes
  assert.equal(w.view.complete.state.status, 'unknown'); assert.equal(w.server.sets.length, 1); assert.equal(w.stored().length, 1);
  await w.act('arrive'); await w.act('finish');
  assert.match(text(w), /already finished\. Not saved, but kept on this phone: movement 1, set 2\.$/);
});

test('a damaged entry is set aside, never sent and never shown; the others go', async () => {
  const waiting = await play(['log', 'log', 'none', 'log', 'remove']);
  const item = waiting.item(), text0 = waiting.values.get(item), [one, two] = waiting.server.sets, sound = JSON.parse(text0);
  const old = '99999999-0000-4000-8000-000000000001', removal = { key: old, sentRevision: 3, wasUnknown: false, payload: { kind: 'void', setId: one.id }, sentSet: one };
  const add = set => ({ key: old, sentRevision: 3, sentSet: null, wasUnknown: true, payload: { kind: 'add', set } });
  const broken = [
    [1, { ...removal, sentSet: two }], [1, { ...removal, sentSet: { ...one, weightKg: 99 } }], [1, { ...removal, sentSet: { ...one, revision: 2 } }],
    [1, { ...removal, sentSet: { ...one, setNumber: 2 } }], [1, { ...removal, sentSet: { ...one, reps: undefined } }], [1, { ...removal, sentSet: null }],
    [1, { ...removal, payload: { kind: 'edit', setId: one.id, changes: { reps: 8 } } }],
    [1, add({ occurrenceId: MOVEMENT, setNumber: 3, status: 'confirmed', weightKg: 10 })], [1, add({ occurrenceId: MOVEMENT, setNumber: 3, reps: 8, status: 'confirmed' })],
    [1, add({ schema: 'form.source-performed-set/v2', occurrenceId: MOVEMENT, setNumber: 3, status: 'confirmed', performance: { schema: 'form.source-performance/v2', kind: 'repetitions', reps: 8 } })],
    [2, { key: old, kind: 'void', base: { ...one, revision: 0 } }], [2, { key: old, kind: 'add', set: 'x' }], [2, null], [2, { ...sound.commands[0] }],
  ];
  for (const [version, entry] of broken) {
    const w = world(); Object.assign(w.server, structuredClone({ ...waiting.server, receipts: undefined }), { receipts: new Map() });
    const rest = version === 2 ? [sound.commands[0]] : [{ key: sound.commands[0].key, sentRevision: 3, sentSet: null, wasUnknown: true, payload: { kind: 'add', set: { ...sound.commands[0].set, setNumber: 3 } } }];
    w.values.set(item, JSON.stringify({ version, commands: [...rest, entry] })); w.sets.push(...waiting.sets);
    for (let visit = 0; visit < 2; visit++) {
      await w.open(); assertServer(w); assert.match(text(w), /can’t read something/);
      assert.deepEqual(w.view.commands, []); assert.deepEqual(w.server.sets.map(set => set.status), ['confirmed', 'confirmed', 'confirmed'], JSON.stringify(entry));
      assert.equal(w.record().unreadable.length, 1);
    }
    await w.act('remove'); assert.equal(w.server.sets.at(-1).status, 'voided', 'the person can still change sets');
    await w.act('finish'); assert.equal(w.ended, 1); assert.equal(w.record().unreadable.length, 1);
  }
  const cut = world(); cut.values.set(item, text0.slice(0, -9)); await cut.open(); await cut.act('log');
  assert.deepEqual(cut.record(), { version: 2, commands: [], unreadable: [text0.slice(0, -9)] });
});

test('a stored set whose key is damaged is not sent under another key', async () => {
  const w = await play(['mute', 'log']), text0 = w.values.get(w.item()), [{ key }] = w.sets; // saved, but the phone does not know
  for (const damaged of [key.slice(1), key.replace('4', 'g'), `${key}0`]) {
    w.values.set(w.item(), text0.replace(key, damaged)); await w.act('good'); await w.act('restart');
    assert.deepEqual(numbers(w), [1]); assert.match(text(w), /can’t read something/); assert.deepEqual(w.view.commands, []);
  }
  const over = await play(['log', 'none', 'finish']), name = over.item(), { finish } = over.record();
  over.values.set(name, over.values.get(name).replace(finish.key, finish.key.slice(1))); await over.act('good'); await over.act('restart');
  assert.equal(over.view.complete, null); assert.match(text(over), /can’t read something/);
  await over.act('finish'); assert.equal(over.ended, 1); assert.deepEqual(over.record().unreadable, [{ ...finish, key: finish.key.slice(1) }]);
});

test('a stored set of another kind of workout is set aside once the server refuses it, and the next one goes', async () => {
  for (const kind of [{ kind: 'repetitions', reps: 8 }, { kind: 'controlled-practice' }]) {
    const w = await play(['none', 'log', 'log']), record = w.record(), [first] = record.commands;
    first.set = { schema: 'form.source-performed-set/v1', occurrenceId: MOVEMENT, status: 'confirmed',
      performance: { schema: 'form.source-performance/v1', ...kind, load: { kind: 'unspecified', basis: 'unknown' } } };
    w.values.set(w.item(), JSON.stringify(record)); w.sets.shift();
    await w.act('good'); await w.act('restart'); assert.deepEqual(numbers(w), [1]); assert.deepEqual(w.view.commands, []);
    assert.match(text(w), /can’t read something/); assert.deepEqual(w.record().unreadable, [first]);
  }
});

test('timed history enriches a receipt at the same revision and survives a newer untimed edit', () => {
  const set = { id: 'set-1', revision: 1, reps: 5 }, performedAt = '2026-11-02T04:15:00.000Z';
  const receipt = { revision: 2, status: 'active', sets: [set] };
  const history = { ...receipt, sets: [{ ...set, performedAt }] };
  const edit = { ...receipt, revision: 3, sets: [{ ...set, revision: 2, reps: 7 }] };
  assert.deepEqual(model.mergeSession(receipt, history), history);
  for (const [first, second] of [[history, edit], [edit, history]]) {
    assert.deepEqual(model.mergeSession(first, second).sets, [{ ...edit.sets[0], performedAt }]);
  }
});

test('a late read takes nothing back, also once the workout is finished', async () => {
  const w = await play(['log', 'otherFinish', 'lag', 'check', 'change', 'arrive']);
  assert.equal(w.view.session.status, 'completed'); assert.deepEqual(w.view.session.sets, w.server.sets);
  await w.act('arrive'); assert.deepEqual(w.view.session.sets, w.server.sets); assert.equal(w.view.session.revision, w.server.revision);
  const held = { revision: 4, status: 'active', sets: [], name: 'newer' }, read = { ...held, revision: 3, name: 'older' };
  assert.deepEqual([model.mergeSession(held, read).name, model.mergeSession(read, held).name, model.mergeSession(held, { ...read, status: 'completed' }).name], ['newer', 'newer', 'older']);
});

test('sets a finished workout no longer takes stay on the phone, and the person is told which', async () => {
  for (const order of [['none', 'log', 'log', 'good', 'otherFinish', 'again'], ['none', 'log', 'log', 'good', 'otherFinish', 'check'], ['slow', 'log', 'log', 'otherFinish', 'good', 'arrive']]) {
    const w = await play(['log', ...order]); assert.deepEqual(numbers(w), [1]);
    assert.deepEqual(w.view.notice, { kind: 'info', text: 'This workout is already finished. Not saved, but kept on this phone: movement 1, set 2; movement 1, set 3.' });
    assert.equal(w.ended, 0, 'the screen stays so that can be read'); assert.deepEqual(w.view.commands, [], 'and can be left'); assert.equal(w.stored().length, 2);
  }
  const full = await play(['log', 'full', 'none', 'log']); assert.match(text(full), /can’t store.*Keep the app open/);
  assert.equal(full.view.commands[0].state.status, 'idle');
  for (const name of ['good', 'otherFinish', 'check']) await full.act(name);
  assert.match(text(full), /Not saved, and this phone couldn’t store: movement 1, set 2\.$/);
  await full.act('free'); await full.act('again'); assert.match(text(full), /Not saved, but kept on this phone: movement 1, set 2\.$/); assertPhone(full);
});

test('a workout another phone finished is closed once any page has read that, unless this phone still has something for it', async () => {
  const w = await play(['log', 'otherFinish']); assert.equal(w.ended, 0);
  await w.act('otherPage'); assert.equal(w.ended, 1); assert.equal(w.endedWith.status, 'completed');
  const kept = await play(['log', 'none', 'log']); await kept.act('good');
  const opening = kept.open(); await kept.act('otherFinish', 2); kept.page(); await opening; // read before the phone found what it kept
  assert.equal(kept.ended, 0); assert.match(text(kept), /Not saved, but kept on this phone: movement 1, set 2\.$/); assertPhone(kept);
});

const states = w => w.view.entries.map(item => item.state.status);
test('what a finished workout refused goes only when the person gives it up, and only once the phone has let go of it', async () => {
  const w = await play(['log', 'none', 'log', 'log']); await w.view.discard(w.sets[1].key); await settle();
  assert.equal(w.stored().length, 2, 'it may still arrive'); assert.equal(w.view.entries.length, 2);
  for (const name of ['otherFinish', 'good', 'restart']) await w.act(name); assert.deepEqual(states(w), ['conflict', 'conflict']);
  await w.act('full'); await w.act('discard'); assert.deepEqual(states(w), ['conflict', 'conflict']); assert.match(text(w), /couldn’t store that/);
  for (const left of [1, 0]) { await w.act('free'); await w.act('discard'); await w.act('restart'); assert.equal(w.stored().length, left); }
  assert.equal(w.item(), undefined); assert.deepEqual(numbers(w), [1]);
  // The same for what cannot be read.
  const damaged = await play(['log', 'none', 'log', 'otherFinish']); damaged.values.set(damaged.item(), '{'); damaged.sets.pop();
  for (const name of ['good', 'restart', 'full']) await damaged.act(name);
  await damaged.view.discard(null); await settle(); assert.equal(damaged.view.unreadable, 1); assert.match(text(damaged), /couldn’t store that/);
  await damaged.act('free'); await damaged.view.discard(null); await settle(); assert.equal(damaged.view.unreadable, 0); assert.equal(damaged.item(), undefined);
});

test('a change a finished workout refused is made again on the version the person sees, and on no other', async () => {
  for (const [mine, theirs] of [['change', 'otherChange'], ['remove', 'otherChange']]) {
    const w = await play(['log', 'none', mine, theirs, 'otherFinish', 'good', 'restart']), [first] = w.view.entries;
    assert.deepEqual(states(w), ['conflict']); assert.deepEqual(versions(w.view.session.sets), versions(w.server.sets));
    await w.act('full'); await w.act('redo'); assert.deepEqual(w.view.entries.map(item => item.entry), [first.entry]); await w.act('free');
    await w.act(theirs); await w.act('redo'); assert.deepEqual(states(w), ['conflict'], 'changed again, and not seen yet'); assert.equal(w.server.changes.filter(item => item.by === 'phone').length, 0);
    assert.notEqual(w.view.entries[0].entry.key, first.entry.key);
    await w.act('redo'); assert.deepEqual(w.view.entries, []); assert.equal(w.item(), undefined); assert.equal(w.server.changes.at(-1).by, 'phone');
  }
});

test('a set stays one set when the server is updated or put back in between', async () => {
  for (const order of [['mute', 'log', 'olderServer', 'good', 'again'], ['olderServer', 'mute', 'log', 'newerServer', 'good', 'restart'],
    ['olderServer', 'slow', 'log', 'newerServer', 'good', 'restart', 'arrive'], ['slow', 'log', 'olderServer', 'good', 'restart', 'newerServer', 'arrive'],
    ['none', 'log', 'good', 'update', 'arrive'], ['none', 'log', 'none', 'update', 'arrive', 'good', 'restart']]) {
    const w = await play(order); assert.deepEqual(numbers(w), [1], order.join()); assert.deepEqual(w.view.commands, []);
  }
  const w = await play(['mute', 'log', 'olderServer', 'good', 'again']); assert.deepEqual(w.known?.sets, w.server.sets, 'the rest of the app hears about it');
});

test('a tap clears the message the person could read, not one that is not on the screen yet', async () => {
  const w = await play(['log']); w.view.logSet({ occurrenceId: MOVEMENT, setNumber: 2, reps: 0, weightKg: 10, status: 'confirmed' });
  await w.act('log'); assert.equal(text(w), 'A confirmed set needs at least 1 rep.'); await w.act('log'); assert.equal(w.view.notice, null);
});

test('an answer that explains nothing leaves the set open', async () => {
  for (const signal of ['vague', 'expired']) for (const start of [['olderServer'], ['newerServer', 'otherFinish']]) {
    const w = await play(['log', ...start, signal, 'log']); assert.equal(w.view.commands[0].state.status, 'unknown'); assert.equal(w.stored().length, 1);
    assert.equal(!!w.signedOut, signal === 'expired'); await w.act('good'); await w.act('again'); assert.deepEqual(w.view.commands, []);
  }
});

const names = Object.keys(world().acts);
async function survives(order, pick, overlap = () => 0) {
  const w = world(pick);
  try {
    await w.open();
    for (const name of order) { const more = overlap(); await w.act(name, more); assertServer(w); if (!more) assertPhone(w); }
    await settle(); assertServer(w); assertPhone(w);
    await assertFinishes(w);
  } catch (error) { throw new Error(order.join(' '), { cause: error }); }
  w.close();
}

// Deeper one-off runs: ORDERS_DEPTH=3, ORDERS_RUNS and ORDERS_SEED.
const depth = Number(process.env.ORDERS_DEPTH ?? 2);
test(`every order of ${depth} events after a set was logged under each kind of signal, one by one and overlapping`, async () => {
  const orders = length => length ? orders(length - 1).flatMap(order => names.map(name => [...order, name])) : [[]];
  for (const signal of ['good', 'none', 'mute', 'slow', 'patchy', 'lag', 'vague', 'expired']) for (const rest of orders(depth)) for (const overlap of [0, 2])
    await survives(['log', signal, 'log', ...rest], undefined, () => overlap);
});

test('long random orders of overlapping events', async () => {
  let seed = Number(process.env.ORDERS_SEED ?? 1); // mulberry32
  const random = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  for (let run = 0; run < Number(process.env.ORDERS_RUNS ?? 1500); run++) {
    const bits = Math.floor(random() * 2 ** 31);
    await survives(Array.from({ length: 24 }, () => names[Math.floor(random() * names.length)]), n => bits >>> n % 31 & 1, () => Math.floor(random() * 3));
  }
});
