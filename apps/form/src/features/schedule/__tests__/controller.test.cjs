const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve: resolvePath } = require('node:path');
const ts = require('typescript');

function load(path, resolve) {
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}
const none = name => { throw new Error(`unexpected import ${name}`); };
const own = file => join(__dirname, '..', file);
const dates = load(own('dates.ts'), none);
const { SC } = load(own('copy.ts'), none);
const preview = load(own('preview.ts'), name => { assert.equal(name, './dates'); return dates; });
const today = load(own('today.ts'), name => ({ './dates': dates, './copy': { SC } })[name] ?? none(name));
const compat = load(own('compat.ts'), none);
const controllerModule = load(own('controller.ts'), name => ({ './compat': compat, './dates': dates, './preview': preview, './today': today })[name] ?? none(name));
const resolver = load(resolvePath(__dirname, '../../../../../../services/api/src/schedule/resolve.ts'),
  name => { assert.equal(name, '../activity/calendar.js'); return { assertCivilDate: value => value }; });

const TODAY = '2026-12-09';
const ZONE = 'America/New_York';
const plans = new Map([['pa', { name: 'Full body A' }], ['pb', { name: 'Full body B' }], ['pc', { name: 'Upper' }]]);
const TEMPLATE = [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }];
const failure = (status, code, effectUnknown = false) => Object.assign(new Error(code), { status, code, effectUnknown });
const clone = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));

/** A small stateful server on the real resolver: revisions, idempotency keys, the write guards, and failure injection. */
function fakeServer(options = {}) {
  const state = { revision: 1, template: clone(options.template ?? TEMPLATE), changes: [], today: options.today ?? TODAY,
    zone: options.zone ?? ZONE, finished: new Set(options.finished ?? []), nextId: 1 };
  const log = [], replies = new Map(), failures = [], gates = new Map();
  const take = name => { const index = failures.findIndex(entry => entry.name === name); return index < 0 ? null : failures.splice(index, 1)[0]; };
  const wait = async name => { const gate = gates.get(name); if (gate) { gates.delete(name); await gate.promise; } };
  const resolveDays = (from, to) => resolver.resolveSchedule({ template: state.template, changes: state.changes, plans, finished: state.finished, from, to });
  const view = (from = '2026-12-06', to = '2026-12-21') => ({ revision: state.revision, derived: false, zone: state.zone, today: state.today,
    template: clone(state.template), changes: clone(state.changes), days: resolveDays(from, to) });
  async function guarded(name, args, work) {
    log.push([name, clone(args)]);
    await wait(name);
    const injected = take(name);
    if (injected && !injected.afterApply) throw injected.error;
    const result = await work();
    if (injected) throw injected.error;
    return result;
  }
  const stale = revision => { if (revision !== state.revision) throw failure(409, 'stale_revision'); };
  const keyed = (key, work) => {
    if (replies.has(key)) return clone(replies.get(key));
    const result = work();
    replies.set(key, clone(result));
    return result;
  };
  const server = {
    state, log, view,
    failNext(name, error, afterApply = false) { failures.push({ name, error, afterApply }); },
    gate(name) { let release; const promise = new Promise(resolve => { release = resolve; }); gates.set(name, { promise }); return release; },
    calls: name => log.filter(entry => entry[0] === name),
    schedule: (from, to, zone) => guarded('schedule', [from, to, zone], async () => view(from, to)),
    changeSchedule: (current, change, key) => guarded('changeSchedule', [current, change, key], async () => keyed(key, () => {
      stale(current.revision);
      const min = change.kind === 'move' ? [change.fromDate, change.toDate] : [change.fromDate];
      if (min.some(date => date < state.today)) throw failure(422, 'schedule_date_in_past');
      const days = resolveDays('2026-11-01', '2027-02-01').filter(day => day.status !== 'skipped');
      if (change.kind !== 'shift' && !days.some(day => day.date === change.fromDate)) throw failure(409, 'schedule_no_session_on_date');
      if (change.kind === 'move' && !change.onConflict && days.some(day => day.date === change.toDate)) throw failure(409, 'schedule_date_occupied');
      const stored = { id: `ch${state.nextId++}`, createdAt: '2026-12-09T12:00:00.000Z', ...change };
      state.changes.push(stored); state.revision += 1;
      return { revision: state.revision, change: stored };
    })),
    undoScheduleChange: (current, changeId, key) => guarded('undoScheduleChange', [current, changeId, key], async () => keyed(key, () => {
      stale(current.revision);
      const index = state.changes.findIndex(entry => entry.id === changeId);
      if (index < 0) throw failure(404, 'schedule_change_not_found');
      const [removed] = state.changes.splice(index, 1); state.revision += 1;
      return { revision: state.revision, removed };
    })),
    saveScheduleTemplate: (current, template, zone = current.zone) => guarded('saveScheduleTemplate', [current, template, zone], async () => {
      stale(current.revision);
      state.template = clone(template); state.zone = zone; state.revision += 1;
      return { revision: state.revision, zone, template: clone(template) };
    }),
  };
  return server;
}

function setup(options = {}) {
  const server = options.server ?? fakeServer(options);
  const state = { current: true, unauthenticated: 0, keys: 0 };
  const controller = controllerModule.createScheduleController({
    resources: server, isCurrent: () => state.current, onUnauthenticated: () => { state.unauthenticated++; },
    newKey: () => `key-${++state.keys}`, zone: () => ZONE, today: () => options.deviceToday ?? TODAY });
  return { controller, server, state, view: () => controller.snapshot().view.value,
    loaded: async () => { await controller.refresh(); return controller; } };
}
const move = (fromDate, toDate, extra = {}) => ({ scope: 'once', change: { kind: 'move', fromDate, toDate, ...extra } });

test('the first refresh fetches the 16-day window around the device’s week and publishes a stable, subscribable snapshot', async () => {
  const { controller, server } = setup();
  const initial = controller.snapshot();
  assert.deepEqual({ view: initial.view, command: initial.command, busy: initial.busy }, { view: { status: 'loading' }, command: null, busy: false });
  assert.equal(controller.snapshot(), initial, 'the snapshot is referentially stable between emits');
  const seen = [];
  const off = controller.subscribe(() => seen.push(controller.snapshot().view.status));
  await controller.refresh();
  assert.deepEqual(server.log[0], ['schedule', ['2026-12-06', '2026-12-21', ZONE]], 'the day before this Monday through the Monday after next');
  const ready = controller.snapshot();
  assert.equal(ready.view.status, 'ready');
  assert.deepEqual({ refreshing: ready.view.refreshing, refreshError: ready.view.refreshError }, { refreshing: false, refreshError: null });
  assert.notEqual(ready, initial);
  assert.equal(controller.snapshot(), ready);
  assert.equal(Object.isFrozen(ready), true);
  assert.deepEqual(ready.view.value.days.map(day => day.date), ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21']);
  assert.ok(seen.length >= 1 && seen.at(-1) === 'ready');
  const count = seen.length;
  off();
  await controller.refresh();
  assert.equal(seen.length, count, 'an unsubscribed listener hears nothing');
});

test('when the schedule’s today lands in another week than the device’s, the window is fetched again around it', async () => {
  const { controller, server } = setup({ deviceToday: '2026-12-02' });
  await controller.refresh();
  assert.deepEqual(server.calls('schedule').map(entry => entry[1].slice(0, 2)), [['2026-11-29', '2026-12-14'], ['2026-12-06', '2026-12-21']]);
  assert.equal(controller.snapshot().view.value.today, TODAY);
  // Once loaded, the schedule's own today is the anchor, so a refresh needs one fetch only.
  await controller.refresh();
  assert.equal(server.calls('schedule').length, 3);
});

test('refreshes are single flight: requests during a flight collapse into exactly one more fetch', async () => {
  const { controller, server } = setup();
  const release = server.gate('schedule');
  const first = controller.refresh();
  const second = controller.refresh(), third = controller.refresh(), fourth = controller.refresh();
  await tick();
  assert.equal(server.calls('schedule').length, 1, 'only one request is in flight');
  release();
  await Promise.all([first, second, third, fourth]);
  assert.equal(server.calls('schedule').length, 2, 'the three extra requests became one trailing fetch');
  assert.equal(controller.snapshot().view.status, 'ready');
  await controller.refresh();
  assert.equal(server.calls('schedule').length, 3, 'a later request starts a new flight');
});

test('a failed first load is an error with no value, a failed refresh keeps the loaded week, and 401 signs the user out once', async () => {
  const { controller, server, state } = setup();
  server.failNext('schedule', failure(503, 'unavailable'));
  await controller.refresh();
  const errored = controller.snapshot().view;
  assert.equal(errored.status, 'error');
  assert.equal(errored.error.code, 'unavailable');
  assert.equal(errored.error.status, 503);
  await controller.refresh();
  assert.equal(controller.snapshot().view.status, 'ready');
  const week = controller.snapshot().view.value;
  server.failNext('schedule', failure(0, 'network_error', true));
  await controller.refresh();
  const kept = controller.snapshot().view;
  assert.equal(kept.status, 'ready');
  assert.equal(kept.value, week, 'the loaded week is kept');
  assert.equal(kept.refreshing, false);
  assert.equal(kept.refreshError.code, 'network_error');
  await controller.refresh();
  assert.equal(controller.snapshot().view.refreshError, null, 'the next success clears the refresh error');
  assert.equal(state.unauthenticated, 0);
  server.failNext('schedule', failure(401, 'unauthenticated'));
  await controller.refresh();
  assert.equal(state.unauthenticated, 1);
  assert.equal(controller.snapshot().view.refreshError.status, 401);
  // A thrown non-API error is reported as a client error, not swallowed.
  server.failNext('schedule', new TypeError('boom'));
  await controller.refresh();
  assert.equal(controller.snapshot().view.refreshError.code, 'client_error');
});

test('a write waits for a loaded week, then sends the frozen revision, zone and key and applies only what the server acknowledged', async () => {
  const { controller, server, view } = setup();
  const early = await controller.submit(move('2026-12-09', '2026-12-10'));
  assert.deepEqual(early, { status: 'failed', error: controllerModule.SCHEDULE_NOT_READY });
  assert.equal(server.calls('changeSchedule').length, 0, 'nothing is sent without a week');

  await controller.refresh();
  const releaseWrite = server.gate('changeSchedule');
  const pending = controller.submit(move('2026-12-09', '2026-12-10', { time: { kind: 'morning' } }));
  await tick();
  assert.equal(controller.snapshot().busy, true);
  assert.equal(controller.snapshot().command.state.status, 'pending');
  assert.equal(view().days.find(day => day.planId === 'pb').date, '2026-12-09', 'nothing is applied before the server acknowledges');
  const release = server.gate('schedule');
  releaseWrite();
  const result = await pending;
  assert.equal(result.status, 'saved');
  assert.deepEqual(server.calls('changeSchedule')[0][1], [{ revision: 1, zone: ZONE },
    { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'morning' } }, 'key-1']);
  assert.deepEqual(result.receipt.summary, { title: 'Moved to Thu, Dec 10', body: 'Full body B · Morning', undone: 'Back on Wed, Dec 9' });
  assert.equal(result.receipt.kind, 'change');
  assert.equal(result.receipt.revision, 2);
  assert.equal(result.receipt.change.id, 'ch1');
  // Applied locally from the acknowledgement while the follow-up refresh is still in flight.
  const local = controller.snapshot();
  assert.equal(local.busy, false);
  assert.equal(local.command, null);
  assert.equal(local.view.refreshing, true);
  assert.equal(local.view.value.revision, 2);
  assert.deepEqual(local.view.value.changes.map(change => change.id), ['ch1']);
  const moved = local.view.value.days.find(day => day.planId === 'pb');
  assert.deepEqual(moved, { date: '2026-12-10', planId: 'pb', planName: 'Full body B', status: 'planned', movedFrom: '2026-12-09', time: { kind: 'morning' }, changeId: 'ch1' });
  assert.deepEqual(local.view.value.days, server.view().days, 'the local result already equals the server’s truth');
  release();
  await controller.refresh();
  assert.equal(controller.snapshot().view.refreshing, false);
  assert.deepEqual(view().days, server.view().days);
});

test('only one write runs at a time and a rejected write sends nothing', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const release = server.gate('changeSchedule');
  const first = controller.submit(move('2026-12-09', '2026-12-10'));
  await tick();
  const second = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  assert.deepEqual(second, { status: 'failed', error: controllerModule.SCHEDULE_BUSY });
  const undoWhileBusy = await controller.undo({ kind: 'change', revision: 2, change: { id: 'x', kind: 'skip', fromDate: '2026-12-11', createdAt: 'x' }, summary: {} });
  assert.equal(undoWhileBusy.error.code, 'schedule_busy');
  release();
  assert.equal((await first).status, 'saved');
  assert.equal(server.calls('changeSchedule').length, 1);
});

test('definite failures come back as the server’s error, hold no command, and the next attempt gets a new key', async () => {
  const { controller, server, state } = setup();
  await controller.refresh();
  const past = await controller.submit(move('2026-12-07', '2026-12-08'));
  assert.equal(past.status, 'failed');
  assert.equal(past.error.code, 'schedule_date_in_past');
  assert.equal(past.error.status, 422);
  assert.equal(controller.snapshot().command, null);
  assert.equal(controller.snapshot().busy, false);
  assert.equal(controller.snapshot().view.value.revision, 1, 'a failed write changes nothing');
  const none = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-10' } });
  assert.equal(none.error.code, 'schedule_no_session_on_date');
  const again = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  assert.equal(again.status, 'saved');
  assert.deepEqual(server.calls('changeSchedule').map(entry => entry[1][2]), ['key-1', 'key-2', 'key-3'], 'each attempt has its own key');
  assert.equal(state.unauthenticated, 0);
});

test('a move onto a taken date refreshes and reports the occupant, or null when the day turned out free', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const occupied = await controller.submit(move('2026-12-09', '2026-12-11'), controller.snapshot().view.value.days[1]);
  assert.equal(occupied.status, 'occupied');
  assert.equal(occupied.occupant.planId, 'pc');
  assert.equal(controller.snapshot().command, null);
  assert.equal(controller.snapshot().busy, false);
  assert.equal(server.calls('schedule').length, 2, 'the week was refreshed first');

  // The server says taken, but its own week now shows the date is free (another device moved it away).
  server.state.changes.push({ id: 'other', createdAt: 'x', kind: 'skip', fromDate: '2026-12-11' });
  server.state.revision += 1;
  server.failNext('changeSchedule', failure(409, 'schedule_date_occupied'));
  const free = await controller.submit(move('2026-12-09', '2026-12-11'), occupied.occupant);
  assert.deepEqual(free, { status: 'occupied', occupant: null });
  assert.equal(controller.snapshot().view.value.revision, 2, 'the refresh brought the other device’s change in');
  // A conflict only ever applies to a move.
  server.failNext('changeSchedule', failure(409, 'schedule_date_occupied'));
  const skip = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-14' } });
  assert.equal(skip.status, 'failed');
});

test('a stale revision refreshes the week and says whether the session is still there', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const source = controller.snapshot().view.value.days.find(day => day.planId === 'pb' && day.date === '2026-12-09');
  // Another device moved something else: the session is still where it was.
  server.state.changes.push({ id: 'other', createdAt: 'x', kind: 'time', fromDate: '2026-12-11', time: { kind: 'morning' } });
  server.state.revision += 1;
  const stale = await controller.submit(move('2026-12-09', '2026-12-10'), source);
  assert.deepEqual(stale, { status: 'stale', sourceGone: false });
  assert.equal(controller.snapshot().view.value.revision, 2);
  assert.equal(controller.snapshot().command, null);
  // Another device moved this very session away: the refreshed week no longer has it on that date.
  server.state.changes.push({ id: 'other2', createdAt: 'x', kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' });
  server.state.revision += 1;
  const gone = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-09' } }, source);
  assert.deepEqual(gone, { status: 'stale', sourceGone: true });
  // A second try against the refreshed week works.
  const retried = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-10' } });
  assert.equal(retried.status, 'saved');
});

test('an unconfirmed write is held, blocks other writes, and Retry resends the same revision, payload and key', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  // The reply was lost after the server applied the change.
  server.failNext('changeSchedule', failure(0, 'network_error', true), true);
  const unknown = await controller.submit(move('2026-12-09', '2026-12-10'));
  assert.deepEqual(unknown, { status: 'unknown' });
  const held = controller.snapshot();
  assert.equal(held.busy, false);
  assert.equal(held.command.state.status, 'unknown');
  assert.equal(held.command.state.error.effectUnknown, true);
  assert.deepEqual(held.command.intent, move('2026-12-09', '2026-12-10'));
  assert.equal(held.view.value.revision, 1, 'nothing was applied locally');
  assert.equal(server.state.revision, 2, 'but the server did apply it');

  const blocked = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  assert.equal(blocked.error.code, 'schedule_busy');
  assert.equal(server.calls('changeSchedule').length, 1);

  const retried = await controller.retry();
  assert.equal(retried.status, 'saved');
  assert.equal(retried.receipt.change.id, 'ch1', 'the stored reply is replayed; no second change exists');
  assert.equal(server.state.changes.length, 1);
  assert.deepEqual(server.calls('changeSchedule')[1][1], server.calls('changeSchedule')[0][1], 'same revision, payload and key');
  assert.equal(controller.snapshot().command, null);
  assert.equal(controller.snapshot().view.value.revision, 2);
  assert.equal(controller.snapshot().view.value.days.find(day => day.planId === 'pb').date, '2026-12-10');
  // Nothing left to retry.
  assert.equal((await controller.retry()).error.code, 'schedule_busy');
});

test('server errors and rejected transports are unconfirmed too, a failed retry stays retryable, and Discard drops it', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  server.failNext('changeSchedule', failure(503, 'unavailable'));
  assert.deepEqual(await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } }), { status: 'unknown' });
  server.failNext('changeSchedule', failure(0, 'network_error'));
  assert.deepEqual(await controller.retry(), { status: 'unknown' }, 'still unconfirmed after a failed retry');
  assert.equal(controller.snapshot().command.state.status, 'unknown');
  controller.discard();
  assert.equal(controller.snapshot().command, null);
  await controller.refresh();
  assert.equal(controller.snapshot().busy, false);
  const next = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  assert.equal(next.status, 'saved');
  controller.discard();
  assert.equal(controller.snapshot().command, null, 'discard with nothing held does nothing');
  assert.deepEqual(server.calls('changeSchedule').map(entry => entry[1][2]), ['key-1', 'key-1', 'key-2']);
});

test('a definite failure on Retry ends the held command with the server’s answer', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  server.failNext('changeSchedule', failure(0, 'network_error', true));
  await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  server.failNext('changeSchedule', failure(422, 'schedule_change_limit'));
  const result = await controller.retry();
  assert.equal(result.status, 'failed');
  assert.equal(result.error.code, 'schedule_change_limit');
  assert.equal(controller.snapshot().command, null);
});

test('weekly changes send the frozen revision and zone, report the previous template, and treat a stale resend of the same template as saved', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const previous = controller.snapshot().view.value.template;
  const next = [{ weekday: 1, planId: 'pa' }, { weekday: 4, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }];
  const saved = await controller.submit({ scope: 'weekly', template: next, previous });
  assert.equal(saved.status, 'saved');
  assert.deepEqual(server.calls('saveScheduleTemplate')[0][1].slice(0, 2), [{ revision: 1, zone: ZONE }, next]);
  assert.deepEqual(saved.receipt, { kind: 'template', revision: 2, zone: ZONE, template: next, previous,
    summary: { title: 'Weekly schedule updated', body: 'Mon, Thu, Fri', undone: 'Weekly schedule restored' } });
  assert.deepEqual(controller.snapshot().view.value.template, next);
  assert.equal(controller.snapshot().view.value.revision, 2);

  // A template write has no key: a lost reply makes the resend come back stale, and the refreshed week already holds it.
  const third = [{ weekday: 2, planId: 'pa' }, { weekday: 4, planId: 'pb' }, { weekday: 6, planId: 'pc' }];
  server.failNext('saveScheduleTemplate', failure(0, 'network_error', true), true);
  assert.deepEqual(await controller.submit({ scope: 'weekly', template: third, previous: next }), { status: 'unknown' });
  const resent = await controller.retry();
  assert.equal(resent.status, 'saved');
  assert.deepEqual(resent.receipt.template, third);
  assert.deepEqual(resent.receipt.previous, next);
  assert.equal(resent.receipt.revision, 3);
  assert.equal(server.state.revision, 3, 'exactly one write was applied');

  // A genuinely different template on the server is a stale write, not a silent success.
  server.state.template = [{ weekday: 7, planId: 'pa' }];
  server.state.revision += 1;
  const conflict = await controller.submit({ scope: 'weekly', template: next, previous: third });
  assert.deepEqual(conflict, { status: 'stale', sourceGone: false });
  assert.deepEqual(controller.snapshot().view.value.template, [{ weekday: 7, planId: 'pa' }]);
});

test('Undo reverses exactly the acknowledged change, with its own key and the receipt’s revision', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const before = clone(controller.snapshot().view.value.days);
  const saved = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  assert.equal(controller.snapshot().view.value.days.find(day => day.planId === 'pc').status, 'skipped');
  assert.equal(controller.snapshot().view.value.days.find(day => day.planId === 'pc').changeId, 'ch1', 'a skip is restorable without a refetch');
  const undone = await controller.undo(saved.receipt);
  assert.deepEqual(undone, { status: 'undone', receipt: saved.receipt });
  assert.deepEqual(server.calls('undoScheduleChange')[0][1], [{ revision: 2 }, 'ch1', 'key-2']);
  assert.deepEqual(controller.snapshot().view.value.changes, []);
  assert.equal(controller.snapshot().view.value.revision, 3);
  await controller.refresh();
  assert.deepEqual(controller.snapshot().view.value.days, before, 'undo restores the previous resolution exactly');
  assert.equal(controller.snapshot().command, null);
});

test('Undo of a weekly change restores the previous template, and a week that moved on makes Undo unavailable', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const previous = controller.snapshot().view.value.template;
  const next = [{ weekday: 2, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pc' }];
  const saved = await controller.submit({ scope: 'weekly', template: next, previous });
  const undone = await controller.undo(saved.receipt);
  assert.equal(undone.status, 'undone');
  assert.deepEqual(server.calls('saveScheduleTemplate')[1][1].slice(0, 2), [{ revision: 2, zone: ZONE }, previous]);
  assert.deepEqual(controller.snapshot().view.value.template, previous);

  // Another change landed after the toast: the receipt's revision is stale, and the week is refreshed instead.
  const skipped = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-11' } });
  server.state.revision += 1;
  const stale = await controller.undo(skipped.receipt);
  assert.equal(stale.status, 'failed');
  assert.equal(stale.error.code, 'undo_unavailable');
  assert.equal(stale.error.message, 'Your week changed since then, so this can’t be undone here.');
  assert.equal(controller.snapshot().view.value.revision, server.state.revision);
  assert.equal(controller.snapshot().command, null);

  // The change itself is gone (removed elsewhere) at the right revision.
  const again = await controller.submit({ scope: 'once', change: { kind: 'skip', fromDate: '2026-12-14' } });
  server.state.changes = server.state.changes.filter(change => change.id !== again.receipt.change.id);
  server.state.revision = again.receipt.revision;
  const missing = await controller.undo(again.receipt);
  assert.equal(missing.error.code, 'undo_unavailable');
});

test('a weekly Undo whose first attempt applied is recognised as undone', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const previous = controller.snapshot().view.value.template;
  const next = [{ weekday: 2, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pc' }];
  const saved = await controller.submit({ scope: 'weekly', template: next, previous });
  server.failNext('saveScheduleTemplate', failure(0, 'network_error', true), true);
  assert.deepEqual(await controller.undo(saved.receipt), { status: 'unknown' });
  assert.equal(controller.snapshot().command.intent.scope, 'undo');
  const retried = await controller.retry();
  assert.deepEqual(retried, { status: 'undone', receipt: saved.receipt });
  assert.deepEqual(server.state.template, previous);
});

test('an unconfirmed Undo is retried with the same key and applies once', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const saved = await controller.submit({ scope: 'once', change: { kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } } });
  server.failNext('undoScheduleChange', failure(0, 'network_error', true), true);
  assert.deepEqual(await controller.undo(saved.receipt), { status: 'unknown' });
  assert.equal(server.state.changes.length, 0, 'the server did apply it');
  const retried = await controller.retry();
  assert.equal(retried.status, 'undone');
  assert.deepEqual(server.calls('undoScheduleChange').map(entry => entry[1]), [[{ revision: 2 }, 'ch1', 'key-2'], [{ revision: 2 }, 'ch1', 'key-2']]);
  assert.equal(server.state.revision, 3);
  assert.deepEqual(controller.snapshot().view.value.changes, []);
});

test('local application drops sessions pushed past the fetched window and keeps the rest in server order', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  const saved = await controller.submit({ scope: 'once', change: { kind: 'shift', fromDate: '2026-12-16', days: 3 } });
  assert.equal(saved.status, 'saved');
  assert.deepEqual(controller.snapshot().view.value.days, server.view().days);
  assert.ok(controller.snapshot().view.value.days.every(day => day.date <= '2026-12-21'));
  assert.deepEqual(saved.receipt.summary.title, 'Moved from Wed, Dec 16');
});

test('a session that is not current, or a signed-out account, never reaches the network', async () => {
  const { controller, server, state } = setup();
  await controller.refresh();
  state.current = false;
  const submit = await controller.submit(move('2026-12-09', '2026-12-10'));
  assert.deepEqual(submit, { status: 'failed', error: controllerModule.SESSION_CHANGED });
  assert.equal((await controller.retry()).error.code, 'session_changed');
  assert.equal((await controller.undo({ kind: 'change', revision: 1, change: { id: 'x' }, summary: {} })).error.code, 'session_changed');
  assert.equal(server.calls('changeSchedule').length + server.calls('undoScheduleChange').length, 0);

  state.current = true;
  const { controller: other, server: otherServer, state: otherState } = setup();
  await other.refresh();
  otherServer.failNext('changeSchedule', failure(401, 'unauthenticated'));
  const result = await other.submit(move('2026-12-09', '2026-12-10'));
  assert.equal(result.status, 'failed');
  assert.equal(result.error.status, 401);
  assert.equal(otherState.unauthenticated, 1);
  assert.equal(other.snapshot().command, null);
  assert.equal(other.snapshot().busy, false);
  // 401 on Undo also signs out.
  otherServer.failNext('undoScheduleChange', failure(401, 'unauthenticated'));
  const undo = await other.undo({ kind: 'change', revision: 1, change: { id: 'x', kind: 'skip', fromDate: '2026-12-11' }, summary: {} });
  assert.equal(undo.error.status, 401);
  assert.equal(otherState.unauthenticated, 2);
});

test('disposing fences everything: a late reply is ignored, nothing is emitted, and later calls are inert', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  let heard = 0;
  controller.subscribe(() => { heard++; });
  const release = server.gate('changeSchedule');
  const pending = controller.submit(move('2026-12-09', '2026-12-10'));
  await tick();
  const frozen = controller.snapshot();
  const before = heard;
  controller.dispose();
  release();
  const result = await pending;
  assert.deepEqual(result, { status: 'failed', error: controllerModule.SESSION_CHANGED });
  assert.equal(heard, before, 'nothing is emitted after dispose');
  assert.equal(controller.snapshot().view.value.days.find(day => day.planId === 'pb').date, '2026-12-09', 'the late reply was not applied');
  assert.equal(controller.snapshot(), frozen);
  const calls = server.log.length;
  await controller.refresh();
  assert.deepEqual(await controller.submit(move('2026-12-09', '2026-12-10')), { status: 'failed', error: controllerModule.SESSION_CHANGED });
  assert.deepEqual(await controller.retry(), { status: 'failed', error: controllerModule.SESSION_CHANGED });
  controller.discard();
  controller.dispose();
  assert.equal(server.log.length, calls, 'a disposed controller makes no requests');

  // A refresh that completes after dispose publishes nothing.
  const second = setup();
  const releaseFetch = second.server.gate('schedule');
  const flight = second.controller.refresh();
  await tick();
  second.controller.dispose();
  releaseFetch();
  await flight;
  assert.equal(second.controller.snapshot().view.status, 'loading');
});

test('an account-session error from any request retires the controller', async () => {
  const { controller, server } = setup();
  await controller.refresh();
  server.failNext('schedule', failure(0, 'session_changed'));
  await controller.refresh();
  assert.deepEqual(await controller.submit(move('2026-12-09', '2026-12-10')), { status: 'failed', error: controllerModule.SESSION_CHANGED });
  assert.equal(server.calls('changeSchedule').length, 0);

  const second = setup();
  await second.controller.refresh();
  second.server.failNext('changeSchedule', failure(0, 'session_changed'));
  const result = await second.controller.submit(move('2026-12-09', '2026-12-10'));
  assert.equal(result.error.code, 'session_changed');
  assert.deepEqual(await second.controller.submit(move('2026-12-09', '2026-12-10')), { status: 'failed', error: controllerModule.SESSION_CHANGED });
});

test('an older server that refuses a time of day is a definite failure with its own code; nothing is held and other refusals keep theirs', async () => {
  const { controller, server, loaded } = setup();
  await loaded();
  // The time kind itself.
  server.failNext('changeSchedule', failure(422, 'invalid_request'));
  const timed = await controller.submit({ scope: 'once', change: { kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '07:15' } } });
  assert.equal(timed.status, 'failed');
  assert.equal(timed.error.code, compat.SCHEDULE_TIME_UNSUPPORTED_CODE);
  assert.equal(timed.error.status, 422);
  assert.equal(timed.error.effectUnknown, false);
  assert.deepEqual({ command: controller.snapshot().command, busy: controller.snapshot().busy }, { command: null, busy: false });
  // A move that also sets the time, refused as a 400.
  server.failNext('changeSchedule', failure(400, 'invalid_request'));
  const moved = await controller.submit(move('2026-12-09', '2026-12-10', { time: { kind: 'morning' } }));
  assert.equal(moved.error.code, compat.SCHEDULE_TIME_UNSUPPORTED_CODE);
  // The same refusal of a write without a time keeps the server's code (the caller's copy explains it).
  server.failNext('changeSchedule', failure(422, 'invalid_request'));
  const plain = await controller.submit(move('2026-12-09', '2026-12-10'));
  assert.equal(plain.error.code, 'invalid_request');
  // An unconfirmed write that carried a time is still unconfirmed, never relabelled.
  server.failNext('changeSchedule', failure(0, 'network_error', true));
  const lost = await controller.submit({ scope: 'once', change: { kind: 'time', fromDate: '2026-12-09', time: { kind: 'evening' } } });
  assert.equal(lost.status, 'unknown');
  controller.discard();
});

test('a weekly template that newly adds a time of day is recognised when an older server refuses it', async () => {
  const bare = [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb' }, { weekday: 5, planId: 'pc' }];
  const { controller, server, loaded } = setup({ template: bare });
  await loaded();
  server.failNext('saveScheduleTemplate', failure(422, 'invalid_request'));
  const timed = bare.map(entry => (entry.weekday === 3 ? { ...entry, time: { kind: 'evening' } } : entry));
  const result = await controller.submit({ scope: 'weekly', template: timed, previous: bare });
  assert.equal(result.error.code, compat.SCHEDULE_TIME_UNSUPPORTED_CODE);
  assert.equal(compat.templateCarriesTime(timed, bare), true);
  assert.equal(compat.templateCarriesTime(TEMPLATE, TEMPLATE), false, 'a week that already had times came from a server that knows them');
  assert.equal(compat.changeCarriesTime({ kind: 'skip', fromDate: '2026-12-09' }), false);
  assert.equal(compat.isShapeRejection({ status: 422, code: 'invalid_request', effectUnknown: true }), false);
});
