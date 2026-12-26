const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const { newerReply } = require('../../integration/tests/fixtures/newer-server.cjs');

function compile(file, dependencies) {
  const module = { exports: {} };
  const filename = path.join(__dirname, '..', file);
  const code = transpileCached(ts, filename, fs.readFileSync(filename, 'utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  new Function('require', 'module', 'exports', code)(name => {
    if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected dependency ${name}`);
    return dependencies[name];
  }, module, module.exports);
  return module.exports;
}
const transport = compile('transport.ts', {});
const codec = compile('schedule.ts', { './transport': transport, './replyFields': compile('replyFields.ts', {}) });

const stored = (id, fields) => ({ id, createdAt: '2027-03-03T08:00:00.000Z', ...fields });
const schedule = () => ({
  revision: 7, derived: false, zone: 'America/New_York', today: '2027-03-03', effectiveFrom: '2027-03-08',
  template: [{ weekday: 1, planId: 'upper' }],
  changes: [
    stored('add-1', { kind: 'add', toDate: '2027-03-06', planId: 'lower' }),
    stored('skip-1', { kind: 'skip', fromDate: '2027-03-08', sessionId: 't:2027-03-08:upper' }),
    stored('back-1', { kind: 'putBack', changeId: 'skip-1', fromDate: '2027-03-08' }),
    stored('shift-1', { kind: 'shift', fromDate: '2027-03-15', days: 2, until: '2027-03-21' }),
    stored('move-1', { kind: 'move', fromDate: '2027-03-06', toDate: '2027-03-07', sessionId: 'a:add-1' }),
    stored('time-1', { kind: 'time', fromDate: '2027-03-07', time: { kind: 'evening' }, sessionId: 'a:add-1' }),
  ],
  days: [{ date: '2027-03-07', sessionId: 'a:add-1', planId: 'lower', planName: 'Lower', status: 'planned', movedFrom: '2027-03-06',
    time: { kind: 'evening' }, changeId: 'time-1', added: true }],
});

test('the decoder reads session ids, one-offs, Put back, bounded shifts and a start date, and rejects drift in them', () => {
  assert.deepEqual(codec.decodeSchedule(schedule()), schedule());
  assert.deepEqual(codec.decodeSchedule(newerReply(schedule())), schedule());
  for (const edit of [
    value => { value.days[0].added = false; },
    value => { value.days[0].sessionId = ''; },
    value => { value.effectiveFrom = 'soon'; },
    value => { value.changes[0].fromDate = '2027-03-06'; },
    value => { delete value.changes[2].fromDate; },
    value => { value.changes[3].until = 'soon'; },
    value => { value.changes[1].until = '2027-03-09'; },
    value => { value.changes[0].added = true; },
    value => { value.days[0].effectiveFrom = '2027-03-08'; },
    value => { value.days[0].accountId = 'other'; },
    value => { value.days = Array(201).fill(value.days[0]); },
  ]) {
    const value = schedule(); edit(value);
    assert.throws(() => codec.decodeSchedule(value), error => error.code === 'invalid_response');
  }
});

test('session receipts keep times, ids and bounds on change and undo, but never accept extra fields', async () => {
  const current = { revision: 7, zone: 'UTC' };
  const changes = schedule().changes;
  changes[4].time = { kind: 'exact', at: '06:45' };
  for (const change of changes) {
    const { id, createdAt, ...input } = change;
    if (input.kind === 'putBack') delete input.fromDate;
    const calls = [];
    const store = codec.createScheduleStore(async (...args) => {
      calls.push(args);
      return args[1] === 'DELETE' ? { revision: 9, removed: change } : { revision: 8, change };
    }, () => true);
    assert.deepEqual(await store.change(current, input, 'change-key'), { revision: 8, change });
    assert.deepEqual(await store.undo({ revision: 8 }, id, 'undo-key'), { revision: 9, removed: change });
    assert.deepEqual(calls, [
      ['/v1/schedule/changes?include=sessions', 'POST', { ...input, zone: 'UTC', expectedRevision: 7 }, 'change-key'],
      [`/v1/schedule/changes/${id}?expectedRevision=8&include=sessions`, 'DELETE', undefined, 'undo-key'],
    ]);
    const extra = { ...change, addedLater: true };
    assert.throws(() => codec.decodeScheduleChangeReceipt({ revision: 8, change: extra }), { code: 'invalid_response' });
    assert.throws(() => codec.decodeScheduleUndoReceipt({ revision: 9, removed: extra }), { code: 'invalid_response' });
  }
});

test('a legacy or mismatched reply cannot confirm a session edit, dated save or undo', async () => {
  const view = schedule(), current = { revision: 7, zone: view.zone };
  const move = { kind: 'move', fromDate: '2027-03-07', toDate: '2027-03-08', sessionId: 'a:add-1', time: { kind: 'exact', at: '18:30' } };
  const unsure = { code: 'invalid_response', effectUnknown: true };
  const store = reply => codec.createScheduleStore(async () => reply, () => true);
  delete view.days[0].sessionId;
  await assert.rejects(store(view).read('2027-03-01', '2027-03-07', view.zone), { code: 'invalid_response', effectUnknown: false });
  for (const alter of [
    change => { delete change.time; },
    change => { change.time = { kind: 'exact', at: '18:31' }; },
    change => { change.toDate = '2027-03-09'; },
    change => { delete change.sessionId; },
    change => { change.sessionId = 'a:other'; },
  ]) {
    const change = stored('move', move); alter(change);
    await assert.rejects(store({ revision: 8, change }).change(current, move, 'move-key'), unsure);
  }
  // The server fills in an unambiguous session id and omits a conflict choice if the date is free.
  const { sessionId, ...dateOnly } = move;
  const saved = { revision: 8, change: stored('move', move) };
  assert.deepEqual(await store(saved).change(current, { ...dateOnly, onConflict: 'swap' }, 'move-key'), saved);
  const shift = { kind: 'shift', fromDate: move.fromDate, days: 1 };
  await assert.rejects(store({ revision: 8, change: stored('shift', shift) })
    .change(current, { ...shift, until: '2027-03-10' }, 'shift-key'), unsure);
  await assert.rejects(store({ revision: 8, removed: stored('other', move) }).undo(current, 'move', 'undo-key'), unsure);
  await assert.rejects(store({ revision: 8, zone: view.zone, template: [] }).saveWeekly(current, [], '2027-03-08', 'save-key'), unsure);
});

test('a weekly receipt must match every submitted day and the zone, even when the start moves later', async t => {
  const current = { revision: 7, zone: 'America/New_York' };
  const monday = { weekday: 1, planId: 'upper', time: { kind: 'exact', at: '07:30' } };
  const friday = { weekday: 5, planId: 'lower' };
  const sent = [friday, monday];
  const saved = { revision: 8, zone: current.zone, template: [monday, friday], effectiveFrom: '2027-03-04' };
  const save = reply => codec.createScheduleStore(async () => reply, () => true).saveWeekly(current, sent, '2027-03-03', 'save-key');
  assert.deepEqual(await save(saved), saved);
  assert.deepEqual(sent, [friday, monday]);
  for (const [reason, mismatch] of [
    ['empty template', { template: [] }],
    ['different zone', { zone: 'UTC' }],
    ['changed plan', { template: [monday, { ...friday, planId: 'upper' }] }],
    ['changed day', { template: [monday, { ...friday, weekday: 6 }] }],
    ['duplicate day', { template: [monday, monday] }],
    ['lost time', { template: [{ weekday: 1, planId: 'upper' }, friday] }],
    ['changed time', { template: [{ ...monday, time: { kind: 'exact', at: '07:31' } }, friday] }],
    ['earlier start', { effectiveFrom: '2027-03-02' }],
  ]) await t.test(reason, async () => {
    await assert.rejects(save({ ...saved, ...mismatch }), { code: 'invalid_response', effectUnknown: true });
  });
});

test('every request asks for sessions, carries the revision and key, and is refused for a replacement account', async () => {
  const calls = [], change = stored('add-1', { kind: 'add', toDate: '2027-03-06', planId: 'lower' });
  const replies = [schedule(), { revision: 8, change }, { revision: 9, removed: change },
    { revision: 10, zone: 'America/New_York', template: [], effectiveFrom: '2027-03-08' }];
  let current = true;
  const store = codec.createScheduleStore(async (...call) => { calls.push(call); return replies.shift(); }, () => current);
  const view = await store.read('2027-02-22', '2027-04-24', 'America/New_York');
  await store.change(view, { kind: 'add', toDate: '2027-03-06', planId: 'lower' }, 'add-key');
  await store.undo({ revision: 8 }, 'add-1', 'undo-key');
  assert.equal((await store.saveWeekly({ revision: 9, zone: view.zone }, [], '2027-03-08', 'weekly-key')).effectiveFrom, '2027-03-08');
  assert.deepEqual(calls, [
    ['/v1/schedule?from=2027-02-22&to=2027-04-24&zone=America%2FNew_York&include=sessions', 'GET', undefined, undefined],
    ['/v1/schedule/changes?include=sessions', 'POST', { kind: 'add', toDate: '2027-03-06', planId: 'lower', expectedRevision: 7, zone: 'America/New_York' }, 'add-key'],
    ['/v1/schedule/changes/add-1?expectedRevision=8&include=sessions', 'DELETE', undefined, 'undo-key'],
    ['/v1/schedule/template?include=sessions', 'PUT', { expectedRevision: 9, zone: 'America/New_York', template: [], effectiveFrom: '2027-03-08' }, 'weekly-key'],
  ]);
  current = false;
  await assert.rejects(store.read('2027-02-22', '2027-04-24', 'UTC'), { code: 'session_changed' });
  assert.equal(calls.length, 4);
});

test('a success that cannot be read counts as unconfirmed for a change, and as a failed read otherwise', async () => {
  const store = codec.createScheduleStore(async () => ({ revision: 8 }), () => true), current = { revision: 7, zone: 'UTC' };
  for (const write of [() => store.change(current, { kind: 'add', toDate: '2027-03-06', planId: 'lower' }, 'key'), () => store.undo(current, 'add-1', 'key'),
    () => store.saveWeekly(current, [], '2027-03-08', 'key')]) await assert.rejects(write(), { code: 'invalid_response', effectUnknown: true });
  await assert.rejects(store.read('2027-02-22', '2027-04-24', 'UTC'), { code: 'invalid_response', effectUnknown: false });
});
