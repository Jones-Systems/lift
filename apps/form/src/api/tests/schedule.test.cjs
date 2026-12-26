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
const { ApiError, FormTransport } = transport;
const replyRule = compile('replyFields.ts', {});
const codec = compile('schedule.ts', { './transport': transport, './replyFields': replyRule });
const { FormResources } = compile('resources.ts', { './client': { ApiError, formApi: null }, './firstPlan': {}, './schedule': codec,
  './trainingCodec': compile('trainingCodec.ts', { './transport': transport, './replyFields': replyRule }) });

const day = (date, extra = {}) => ({ date, planId: 'plan-a', planName: 'Upper', status: 'planned', ...extra });
const schedule = () => ({
  revision: 2, derived: false, zone: 'Europe/London', today: '2027-03-03',
  template: [{ weekday: 1, planId: 'plan-a', time: { kind: 'exact', at: '07:15' } }, { weekday: 3, planId: 'plan-a' }],
  changes: [{ id: 'change-1', createdAt: '2027-03-03T08:00:00.000Z', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', onConflict: 'swap' },
    { id: 'change-2', createdAt: '2027-03-03T08:01:00.000Z', kind: 'shift', fromDate: '2027-03-08', days: 1 }],
  days: [day('2027-03-01', { time: { kind: 'exact', at: '07:15' }, status: 'done' }),
    day('2027-03-04', { movedFrom: '2027-03-03', changeId: 'change-1' }), day('2027-03-09', { status: 'skipped', movedFrom: '2027-03-08', changeId: 'change-2' })],
});
const timeChange = (extra = {}) => ({ id: 'change-t', createdAt: '2027-03-03T08:02:00.000Z', kind: 'time', fromDate: '2027-03-05', time: { kind: 'evening' }, ...extra });
const invalidResponse = error => error instanceof ApiError && error.status === 502 && error.code === 'invalid_response';

test('the schedule decoder accepts the server shape and rejects drift', () => {
  assert.deepEqual(codec.decodeSchedule(schedule()), schedule());
  const mutate = edit => { const value = schedule(); edit(value); return value; };
  for (const value of [
    mutate(value => { value.accountId = 'someone'; }),
    mutate(value => { value.days[0].weekday = 1; }),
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
    mutate(value => { value.changes[0].time = { kind: 'exact', at: '7:15' }; }),
    mutate(value => { value.changes[1].time = { kind: 'evening' }; }),
  ]) assert.throws(() => codec.decodeSchedule(value), invalidResponse);
  assert.equal(codec.isScheduleConflict(new ApiError(409, 'schedule_date_occupied', 'occupied')), true);
  assert.equal(codec.isScheduleConflict(new ApiError(409, 'stale_revision', 'stale')), false);
  assert.deepEqual([...codec.SCHEDULE_CONFLICT_CHOICES], ['swap', 'shift']);
});

test('the schedule decoder accepts a time change and a move that carries a time, and rejects malformed ones', () => {
  const withTime = schedule();
  withTime.changes.push(timeChange(), timeChange({ id: 'change-u', time: { kind: 'exact', at: '18:30' } }));
  withTime.changes[0].time = { kind: 'morning' };
  assert.deepEqual(codec.decodeSchedule(withTime), withTime);
  assert.deepEqual(codec.decodeScheduleChange(timeChange()), timeChange());
  assert.deepEqual(codec.decodeScheduleChange({ id: 'm', createdAt: 'x', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', time: { kind: 'exact', at: '06:05' } }),
    { id: 'm', createdAt: 'x', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', time: { kind: 'exact', at: '06:05' } });
  for (const bad of [
    { ...timeChange(), toDate: '2027-03-06' },
    { ...timeChange(), days: 1 },
    { ...timeChange(), onConflict: 'swap' },
    (({ time, ...rest }) => rest)(timeChange()),
    timeChange({ time: { kind: 'exact', at: '24:00' } }),
    timeChange({ time: { kind: 'exact' } }),
    timeChange({ time: { kind: 'noon' } }),
    timeChange({ time: { kind: 'evening', at: '18:00' } }),
    timeChange({ time: null }),
    timeChange({ fromDate: 'tomorrow' }),
    { id: 'm', createdAt: 'x', kind: 'move', fromDate: '2027-03-03', toDate: '2027-03-04', time: { kind: 'exact', at: '6:05' } },
    { id: 's', createdAt: 'x', kind: 'skip', fromDate: '2027-03-03', time: { kind: 'evening' } },
    { id: 'h', createdAt: 'x', kind: 'shift', fromDate: '2027-03-03', days: 1, time: { kind: 'evening' } },
  ]) assert.throws(() => codec.decodeScheduleChange(bad), invalidResponse);
});

test('documents stored before the time kind existed decode unchanged and gain no time key', () => {
  const legacy = schedule();
  const decoded = codec.decodeSchedule(legacy);
  assert.deepEqual(decoded, legacy);
  for (const change of decoded.changes) assert.equal(Object.hasOwn(change, 'time'), false);
});

test('what a newer server adds to a schedule is left out, and a reply that confirms a change stays exact', () => {
  assert.deepEqual(codec.decodeSchedule(newerReply(schedule())), schedule());
  const change = timeChange(), receipts = [[codec.decodeScheduleTemplateReceipt, { revision: 3, zone: 'UTC', template: schedule().template }],
    [codec.decodeScheduleChangeReceipt, { revision: 3, change }], [codec.decodeScheduleUndoReceipt, { revision: 3, removed: change }]];
  for (const [decode, reply] of receipts) {
    assert.deepEqual(decode(reply), reply);
    assert.throws(() => decode({ ...reply, addedLater: 1 }), invalidResponse);
  }
  assert.throws(() => codec.decodeScheduleTemplateReceipt({ revision: 3, zone: 'UTC', template: [{ weekday: 1, planId: 'plan-a', addedLater: 1 }] }), invalidResponse);
  assert.throws(() => codec.decodeScheduleChangeReceipt({ revision: 3, change: timeChange({ time: { kind: 'evening', addedLater: 1 } }) }), invalidResponse);
  assert.throws(() => codec.decodeScheduleUndoReceipt({ revision: 3, removed: timeChange({ addedLater: 1 }) }), invalidResponse);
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
    { path: '/v1/schedule/changes?include=sessions', method: 'POST', body: { kind: 'skip', fromDate: '2027-03-05', expectedRevision: 3, zone: 'Europe/London' }, key: 'skip-key' },
    { path: '/v1/schedule/changes/change-3?expectedRevision=4&include=sessions', method: 'DELETE', body: undefined, key: 'undo-key' },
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

test('a one-day time change and a move with a time are sent with the revision and key and decode their receipts', async () => {
  const time = { id: 'change-t', createdAt: '2027-03-03T09:00:00.000Z', kind: 'time', fromDate: '2027-03-05', time: { kind: 'exact', at: '18:30' } };
  const move = { id: 'change-m', createdAt: '2027-03-03T09:01:00.000Z', kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06', time: { kind: 'evening' } };
  const f = fixture([{ revision: 3, change: time }, { revision: 4, change: move }, { revision: 5, removed: time }]);
  assert.deepEqual((await f.resources.changeSchedule({ revision: 2, zone: 'UTC' }, { kind: 'time', fromDate: '2027-03-05', time: { kind: 'exact', at: '18:30' } }, 'time-key')).change, time);
  assert.deepEqual((await f.resources.changeSchedule({ revision: 3, zone: 'UTC' }, { kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06', time: { kind: 'evening' } }, 'move-key')).change, move);
  assert.deepEqual((await f.resources.undoScheduleChange({ revision: 4 }, 'change-t', 'undo-time')).removed, time);
  assert.deepEqual(f.calls, [
    { path: '/v1/schedule/changes?include=sessions', method: 'POST', body: { kind: 'time', fromDate: '2027-03-05', time: { kind: 'exact', at: '18:30' }, expectedRevision: 2, zone: 'UTC' }, key: 'time-key' },
    { path: '/v1/schedule/changes?include=sessions', method: 'POST', body: { kind: 'move', fromDate: '2027-03-05', toDate: '2027-03-06', time: { kind: 'evening' }, expectedRevision: 3, zone: 'UTC' }, key: 'move-key' },
    { path: '/v1/schedule/changes/change-t?expectedRevision=4&include=sessions', method: 'DELETE', body: undefined, key: 'undo-time' },
  ]);
});

const originalSchedule = { revision: 2, zone: 'UTC' };
const skipChange = { kind: 'skip', fromDate: '2027-03-05' };
const savedSkip = { id: 'original-change', createdAt: '2027-03-03T09:00:00.000Z', ...skipChange };
const mutations = [
  ['PUT', resources => resources.saveScheduleTemplate(originalSchedule, []), { revision: 3, zone: 'UTC', template: [] }],
  ['POST', resources => resources.changeSchedule(originalSchedule, skipChange, 'skip-key'), { revision: 3, change: savedSkip }],
  ['DELETE', resources => resources.undoScheduleChange(originalSchedule, savedSkip.id, 'undo-key'), { revision: 3, removed: savedSkip }],
];

test('schedule mutation receipts stay fenced after sign-out and during and after account replacement', async () => {
  for (const transition of ['sign-out', 'account replacement']) {
    for (const timing of ['during', 'after']) {
      for (const [method, mutate, receipt] of mutations) {
        const dispatched = Promise.withResolvers();
        const mutationResponse = Promise.withResolvers();
        const authResponse = Promise.withResolvers();
        let holdAuth = false;
        const storage = { async load() { return null; }, async save() {}, async clear() {} };
        const api = new FormTransport('https://form.example.invalid', storage, async (url, init) => {
          if (new URL(url).pathname.startsWith('/api/auth/')) {
            return holdAuth ? authResponse.promise : new Response('{}', { headers: { 'set-auth-token': 'synthetic-original' } });
          }
          dispatched.resolve(init);
          return mutationResponse.promise;
        });
        await api.signIn('one@synthetic.invalid', 'synthetic-password');
        const pending = mutate(new FormResources(api));
        const request = await Promise.race([dispatched.promise, pending]);
        assert.equal(request.method, method);
        assert.equal(request.headers.Authorization, 'Bearer synthetic-original');

        holdAuth = true;
        const signingOut = transition === 'sign-out';
        const changing = signingOut ? api.signOut() : api.signIn('two@synthetic.invalid', 'synthetic-password');
        const finishAuth = () => authResponse.resolve(signingOut ? new Response('{"success":true}')
          : new Response('{}', { headers: { 'set-auth-token': 'synthetic-replacement' } }));
        if (timing === 'after') {
          finishAuth();
          await changing;
        }
        mutationResponse.resolve(new Response(JSON.stringify(receipt)));
        try {
          // Until sign-out is confirmed the same account is still signed in, so its own receipt is good.
          if (signingOut && timing === 'during') assert.deepEqual(await pending, receipt);
          else await assert.rejects(pending, { name: 'ApiError', code: 'session_changed', effectUnknown: false, originalEffectUnknown: true }, `${timing} ${transition} ${method}`);
        } finally {
          if (timing === 'during') {
            finishAuth();
            await changing;
          }
        }
      }
    }
  }
});

test('a schedule mutation waiting on the codec cannot dispatch after an account change', async () => {
  const f = fixture([{ revision: 3, change: savedSkip }]);
  const resources = new FormResources(f.resources.api);
  const pending = resources.changeSchedule(originalSchedule, skipChange, 'skip-key');
  f.switchAccount();
  await assert.rejects(pending, { name: 'ApiError', code: 'session_changed', effectUnknown: false, originalEffectUnknown: false });
  assert.equal(f.calls.length, 0);
});
