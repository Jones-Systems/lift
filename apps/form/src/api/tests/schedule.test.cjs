const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');

function compile(file, dependencies) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected dependency ${name}`);
    return dependencies[name];
  }, module, module.exports);
  return module.exports;
}
const transport = compile('transport.ts', {});
const { ApiError } = transport;
const codec = compile('schedule.ts', { './transport': transport });
const { FormResources } = compile('resources.ts', { './client': { ApiError, formApi: null }, './firstPlan': {}, './schedule': codec });

const day = (date, extra = {}) => ({ date, sessionId: 't:' + date + ':plan-a', planId: 'plan-a', planName: 'Upper', status: 'planned', ...extra });
const schedule = () => ({
  revision: 2, derived: false, zone: 'Europe/London', today: '2027-03-03',
  template: [{ weekday: 1, planId: 'plan-a', time: { kind: 'exact', at: '07:15' } }, { weekday: 3, planId: 'plan-a' }],
  changes: [{ id: 'change-1', createdAt: '2027-03-03T08:00:00.000Z', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', onConflict: 'swap', sessionId: 't:2027-03-03:plan-a', planId: 'plan-a' },
    { id: 'change-2', createdAt: '2027-03-03T08:01:00.000Z', kind: 'shift', fromDate: '2027-03-08', days: 1 }],
  days: [day('2027-03-01', { time: { kind: 'exact', at: '07:15' }, status: 'done' }),
    day('2027-03-04', { movedFrom: '2027-03-03', changeId: 'change-1' }), day('2027-03-09', { status: 'skipped', movedFrom: '2027-03-08', changeId: 'change-2' })],
});
const invalidResponse = error => error instanceof ApiError && error.status === 502 && error.code === 'invalid_response';

test('the schedule decoder accepts the server shape exactly and rejects drift', () => {
  assert.deepEqual(codec.decodeSchedule(schedule()), schedule());
  const mutate = edit => { const value = schedule(); edit(value); return value; };
  for (const value of [
    mutate(value => { value.extra = true; }),
    mutate(value => { delete value.today; }),
    mutate(value => { value.days[0].status = 'missed'; }),
    mutate(value => { value.days[0].time = { kind: 'exact', at: '25:00' }; }),
    mutate(value => { value.template[1].time = { kind: 'noon' }; }),
    mutate(value => { value.template[0].weekday = 8; }),
    mutate(value => { value.changes[0].onConflict = 'merge'; }),
    mutate(value => { value.changes[1].days = 9; }),
    mutate(value => { value.changes[1].toDate = '2027-03-09'; }),
    mutate(value => { value.changes[0].kind = 'teleport'; }),
    mutate(value => { value.derived = 'no'; }),
  ]) assert.throws(() => codec.decodeSchedule(value), invalidResponse);
  assert.equal(codec.isScheduleConflict(new ApiError(409, 'schedule_date_occupied', 'occupied')), true);
  assert.equal(codec.isScheduleConflict(new ApiError(409, 'stale_revision', 'stale')), false);
  assert.deepEqual([...codec.SCHEDULE_CONFLICT_CHOICES], ['swap', 'shift']);
});

function fixture(replies) {
  let generation = 1;
  const calls = [];
  const api = {
    captureAuthContext() { const initial = generation; return { isCurrent: () => generation === initial }; },
    async request(pathname, method = 'GET', body, key) { calls.push({ path: pathname, method, body, key }); return replies.shift(); },
  };
  return { resources: new FormResources(api).boundTo(() => true), calls, switchAccount: () => generation++ };
}

test('schedule resources send revisions, zone and keys and decode each receipt', async () => {
  const change = { id: 'change-3', createdAt: '2027-03-03T09:00:00.000Z', kind: 'skip', fromDate: '2027-03-05' };
  const f = fixture([schedule(), { revision: 3, zone: 'Europe/London', template: [] }, { revision: 4, change }, { revision: 5, removed: change }]);
  const current = await f.resources.schedule('2027-03-01', '2027-03-14', 'Europe/London');
  assert.equal(current.revision, 2);
  await f.resources.saveScheduleTemplate(current, []);
  assert.deepEqual((await f.resources.changeSchedule({ revision: 3, zone: current.zone }, { kind: 'skip', fromDate: '2027-03-05' }, 'skip-key')).change, change);
  assert.equal((await f.resources.undoScheduleChange({ revision: 4 }, 'change-3', 'undo-key')).revision, 5);
  assert.deepEqual(f.calls, [
    { path: '/v1/schedule?from=2027-03-01&to=2027-03-14&zone=Europe%2FLondon', method: 'GET', body: undefined, key: undefined },
    { path: '/v1/schedule/template', method: 'PUT', body: { expectedRevision: 2, zone: 'Europe/London', template: [] }, key: undefined },
    { path: '/v1/schedule/changes', method: 'POST', body: { kind: 'skip', fromDate: '2027-03-05', expectedRevision: 3, zone: 'Europe/London' }, key: 'skip-key' },
    { path: '/v1/schedule/changes/change-3?expectedRevision=4', method: 'DELETE', body: undefined, key: 'undo-key' },
  ]);
});

test('exercise moves send every touched plan revision and undo uses the revisions the move produced', async () => {
  const receipt = { moveId: 'move-key', kind: 'move', undoOf: null, revisions: [{ planId: 'a', fromRevision: 1, toRevision: 2 }, { planId: 'b', fromRevision: 4, toRevision: 5 }],
    plans: [{ id: 'a', revision: 2 }, { id: 'b', revision: 5 }] };
  const f = fixture([receipt, { ...receipt, undoOf: 'move-key' }]);
  await f.resources.movePlanItem({ fromPlanId: 'a', itemId: 'item', toPlanId: 'b', position: 0 }, [{ id: 'a', revision: 1 }, { id: 'b', revision: 4 }], 'move-key');
  await f.resources.undoPlanItemMove(receipt);
  assert.deepEqual(f.calls, [
    { path: '/v1/plans/item-moves', method: 'POST', body: { fromPlanId: 'a', itemId: 'item', toPlanId: 'b', position: 0, expectedRevisions: { a: 1, b: 4 } }, key: 'move-key' },
    { path: '/v1/plans/item-moves/move-key/undo', method: 'POST', body: { expectedRevisions: { a: 2, b: 5 } }, key: undefined },
  ]);
});

test('a schedule read cannot complete for a replacement account', async () => {
  const f = fixture([]);
  let release;
  f.resources.api.request = async (...args) => { f.calls.push(args); return new Promise(resolve => { release = resolve; }); };
  const pending = f.resources.schedule('2027-03-01', '2027-03-07');
  while (!release) await new Promise(resolve => setImmediate(resolve));
  f.switchAccount(); release(schedule());
  await assert.rejects(pending, error => error instanceof ApiError && error.code === 'session_changed');
});

test('one-off adds, Put back, bounded shifts, effective dates and added days decode exactly and reject drift', () => {
  const extended = () => {
    const value = schedule();
    value.effectiveFrom = '2027-03-08';
    value.changes.push({ id: 'change-3', createdAt: '2027-03-03T08:02:00.000Z', kind: 'add', toDate: '2027-03-04', planId: 'plan-b' },
      { id: 'change-4', createdAt: '2027-03-03T08:03:00.000Z', kind: 'shift', fromDate: '2027-03-10', days: 2, until: '2027-03-17' },
      { id: 'change-5', createdAt: '2027-03-03T08:04:00.000Z', kind: 'putBack', changeId: 'change-3', fromDate: '2027-03-04' });
    value.days.splice(2, 0, { date: '2027-03-04', sessionId: 'a:00000000-0000-4000-8000-000000000003', planId: 'plan-b', planName: 'Extra', status: 'planned', changeId: 'change-3', added: true });
    value.changes.push({ id: 'change-6', createdAt: '2027-03-03T08:05:00.000Z', kind: 'skip', fromDate: '2027-03-12', sessionId: 't:2027-03-12:plan-a' });
    return value;
  };
  assert.deepEqual(codec.decodeSchedule(extended()), extended());
  const mutate = edit => { const value = extended(); edit(value); return value; };
  for (const value of [
    mutate(value => { value.changes[2].onConflict = 'shift'; }),
    mutate(value => { delete value.changes[2].planId; }),
    mutate(value => { value.changes[2].fromDate = '2027-03-05'; }),
    mutate(value => { value.changes[3].until = 'next week'; }),
    mutate(value => { value.changes[3].planId = 'plan-b'; }),
    mutate(value => { value.changes[0].until = '2027-03-10'; }),
    mutate(value => { delete value.changes[4].fromDate; }),
    mutate(value => { value.changes[4].toDate = '2027-03-04'; }),
    mutate(value => { value.days[2].added = false; }),
    mutate(value => { delete value.days[0].sessionId; }),
    mutate(value => { value.days[0].sessionId = 'session-1'; }),
    mutate(value => { value.changes[5].sessionId = 'x:2027-03-12'; }),
    mutate(value => { value.changes[5].planId = 'plan-a'; }),
    mutate(value => { value.changes[4].sessionId = 't:2027-03-04:plan-b'; }),
    mutate(value => { value.effectiveFrom = 'monday'; }),
  ]) assert.throws(() => codec.decodeSchedule(value), invalidResponse);
  assert.deepEqual(codec.decodeScheduleTemplateReceipt({ revision: 3, zone: 'UTC', template: [], effectiveFrom: '2027-03-08' }),
    { revision: 3, zone: 'UTC', template: [], effectiveFrom: '2027-03-08' });
  assert.throws(() => codec.decodeScheduleTemplateReceipt({ revision: 3, zone: 'UTC', template: [], effectiveFrom: 7 }), invalidResponse);
});

test('a one-off add, Put back, a bounded shift and a later template travel with revisions and keys', async () => {
  const add = { id: 'change-5', createdAt: '2027-03-03T09:00:00.000Z', kind: 'add', toDate: '2027-03-06', planId: 'plan-b' };
  const putBack = { id: 'change-6', createdAt: '2027-03-03T09:01:00.000Z', kind: 'putBack', changeId: 'change-5', fromDate: '2027-03-06' };
  const shift = { id: 'change-7', createdAt: '2027-03-03T09:02:00.000Z', kind: 'shift', fromDate: '2027-03-08', days: 1, until: '2027-03-14' };
  const f = fixture([{ revision: 3, change: add }, { revision: 4, change: putBack }, { revision: 5, change: shift },
    { revision: 6, zone: 'UTC', template: [], effectiveFrom: '2027-03-08' }]);
  const current = { revision: 2, zone: 'UTC' };
  assert.deepEqual((await f.resources.changeSchedule(current, { kind: 'add', toDate: '2027-03-06', planId: 'plan-b' }, 'add-key')).change, add);
  assert.deepEqual((await f.resources.changeSchedule({ ...current, revision: 3 }, { kind: 'putBack', changeId: 'change-5' }, 'put-back-key')).change, putBack);
  assert.deepEqual((await f.resources.changeSchedule({ ...current, revision: 4 }, { kind: 'shift', fromDate: '2027-03-08', days: 1, until: '2027-03-14' }, 'shift-key')).change, shift);
  assert.equal((await f.resources.saveScheduleTemplate({ ...current, revision: 5 }, [], 'UTC', '2027-03-08')).effectiveFrom, '2027-03-08');
  assert.deepEqual(f.calls.map(call => [call.body, call.key]), [
    [{ kind: 'add', toDate: '2027-03-06', planId: 'plan-b', expectedRevision: 2, zone: 'UTC' }, 'add-key'],
    [{ kind: 'putBack', changeId: 'change-5', expectedRevision: 3, zone: 'UTC' }, 'put-back-key'],
    [{ kind: 'shift', fromDate: '2027-03-08', days: 1, until: '2027-03-14', expectedRevision: 4, zone: 'UTC' }, 'shift-key'],
    [{ expectedRevision: 5, zone: 'UTC', template: [], effectiveFrom: '2027-03-08' }, undefined],
  ]);
});

test('moves, skips and Put back can address one session by its stable id', async () => {
  const skip = { id: 'change-8', createdAt: '2027-03-03T09:03:00.000Z', kind: 'skip', fromDate: '2027-03-05', sessionId: 'a:00000000-0000-4000-8000-000000000005' };
  const back = { id: 'change-9', createdAt: '2027-03-03T09:04:00.000Z', kind: 'putBack', changeId: 'change-8', fromDate: '2027-03-05' };
  const f = fixture([{ revision: 3, change: skip }, { revision: 4, change: back }]);
  assert.deepEqual((await f.resources.changeSchedule({ revision: 2, zone: 'UTC' }, { kind: 'skip', fromDate: '2027-03-05', sessionId: skip.sessionId }, 'skip-key')).change, skip);
  assert.deepEqual((await f.resources.changeSchedule({ revision: 3, zone: 'UTC' }, { kind: 'putBack', sessionId: skip.sessionId }, 'back-key')).change, back);
  assert.deepEqual(f.calls.map(call => call.body), [
    { kind: 'skip', fromDate: '2027-03-05', sessionId: skip.sessionId, expectedRevision: 2, zone: 'UTC' },
    { kind: 'putBack', sessionId: skip.sessionId, expectedRevision: 3, zone: 'UTC' },
  ]);
});
