const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader, deferred, settle } = require('./fixtures/authenticated-runtime.cjs');
const { ApiError } = loader()('api/transport');
const load = loader({ 'api/client.ts': { ApiError, formApi: null } });
const { FormResources } = load('api/resources');
const { captureAccountSession } = load('integration/accountSession');
const { customizationSession } = load('features/shared/customization/session');
const { defaultUiConfig } = load('features/shared/customization/defaults');

function fixture() {
  let epoch = 0;
  const calls = [];
  const resources = new FormResources({
    captureAuthContext() {
      const original = epoch;
      return { isCurrent: () => original === epoch };
    },
    async request(path, method, body) {
      assert.deepEqual([method, body], ['GET', undefined]);
      assert.ok(['/v1/me/ui-customization?version=2', '/v1/me/ui-customization'].includes(path));
      const request = deferred();
      calls.push({ ...request, path });
      return request.promise;
    },
  });
  function login(accountId, readAccount) {
    const session = captureAccountSession(resources, { accountId, sessionGeneration: String(++epoch), isCurrentSession: () => true });
    const shown = [], cues = [];
    const controller = customizationSession(session.resources, session.isCurrentSession,
      config => shown.push(config?.theme.preset ?? null), visible => cues.push(visible), readAccount);
    return { ...controller, shown, cues, session };
  }
  return { calls, login, logout() { epoch++; } };
}
function reply(revision, preset) {
  const config = defaultUiConfig('basic');
  config.theme.preset = preset;
  return { revision, derived: revision === 0, updatedAt: revision ? '2026-11-05T11:00:00Z' : null, config };
}

test('the resource fences the original generation before dispatch and after a delayed GET, even on same-account reentry', async () => {
  const f = fixture(), first = f.login('A');
  const pending = first.session.resources.uiCustomization();
  await settle();
  const second = f.login('A');
  f.calls[0].resolve(reply(1, 'citrus'));
  await assert.rejects(pending, { code: 'session_changed' });
  await assert.rejects(first.session.resources.uiCustomization(), { code: 'session_changed' });
  assert.equal(f.calls.length, 1);
  assert.deepEqual(second.shown, []);
});

test('sign-out and account switch discard both deferred layouts and responses in flight', async () => {
  const f = fixture(), first = f.login('A');
  first.setWorkoutOpen(true);
  const one = first.refresh('basic'); await settle();
  f.calls[0].resolve(reply(1, 'coral')); await one;
  const late = first.refresh('basic'); await settle();
  f.logout();
  const second = f.login('B');
  first.setWorkoutOpen(false);
  f.calls[1].resolve(reply(2, 'berry')); await late;
  assert.deepEqual(first.shown, []);
  assert.deepEqual(second.shown, []);
  assert.deepEqual(first.cues, [true]);
  assert.deepEqual(second.cues, []);
  const read = second.refresh('basic'); await settle();
  f.calls[2].resolve(reply(0, 'grape')); await read;
  assert.deepEqual(second.shown, [null]);
});

test('a failed first read does not block later reads, 404 and offline refreshes keep the same session layout', async () => {
  const f = fixture(), owner = f.login('A');
  for (const result of [new ApiError(404, 'missing', 'Unavailable'), reply(1, 'lagoon'),
    new ApiError(404, 'missing', 'Unavailable'), new TypeError('Offline')]) {
    const read = owner.refresh('basic'); await settle();
    f.calls.at(-1).resolve(result instanceof Error ? Promise.reject(result) : result);
    if (result.status === 404) {
      await settle();
      assert.equal(f.calls.at(-1).path, '/v1/me/ui-customization');
      f.calls.at(-1).resolve(Promise.reject(result));
    }
    await read;
  }
  assert.deepEqual(owner.shown, ['lagoon']);
  assert.equal(f.calls.length, 6);
  assert.equal(f.calls.filter(c => c.path.endsWith('?version=2')).length, 4);
});

test('malformed reads keep both the displayed and deferred layout until an actual derived default arrives', async () => {
  const f = fixture(), owner = f.login('A');
  async function refresh(value) {
    const read = owner.refresh('basic'); await settle();
    f.calls.at(-1).resolve(value); await read;
  }
  await refresh(reply(1, 'lagoon'));
  await refresh({ ...reply(0, 'open_mat'), derived: false });
  assert.deepEqual(owner.shown, ['lagoon']);
  owner.setWorkoutOpen(true);
  const next = reply(2, 'berry');
  next.config.workouts.session.showCues = false;
  await refresh(next);
  await refresh({ ...reply(0, 'open_mat'), config: null });
  assert.deepEqual(owner.cues, [true, false]);
  owner.setWorkoutOpen(false);
  assert.deepEqual(owner.shown, ['lagoon', 'berry']);
  await refresh(reply(0, 'open_mat'));
  assert.deepEqual(owner.shown, ['lagoon', 'berry', null]);
  assert.deepEqual(owner.cues, [true, false, true]);
});

test('only the latest refresh applies when an open workout becomes idle, with no refetch or repair write', async () => {
  const f = fixture(), owner = f.login('A');
  owner.setWorkoutOpen(true);
  const old = owner.refresh('basic'); await settle();
  const newer = owner.refresh('basic'); await settle();
  f.calls[1].resolve(reply(3, 'meadow')); await newer;
  f.calls[0].resolve(reply(2, 'big_sky')); await old;
  const failed = owner.refresh('basic'); await settle();
  f.calls[2].resolve(Promise.reject(new TypeError('Offline'))); await failed;
  assert.deepEqual(owner.shown, []);
  owner.setWorkoutOpen(false); owner.setWorkoutOpen(false);
  assert.deepEqual(owner.shown, ['meadow']);
  const cancelled = owner.refresh('basic'); await settle();
  owner.cancel(); f.calls[3].resolve(reply(4, 'grape')); await cancelled;
  assert.deepEqual(owner.shown, ['meadow']);
  assert.equal(f.calls.length, 4);
  assert.deepEqual(owner.cues, [true]);
});

test('an account answer waits for an open workout, and only the newest one is shown', async () => {
  const reads = [], applied = [];
  const f = fixture(), owner = f.login('A', () => { const read = deferred(); reads.push(read); return read.promise; });
  const first = owner.refreshAccount(); reads[0].resolve(() => applied.push('first')); await first;
  assert.deepEqual(applied, ['first']);
  // The workout opens while the answer is on its way.
  const during = owner.refreshAccount();
  owner.setWorkoutOpen(true);
  reads[1].resolve(() => applied.push('during')); await during;
  const old = owner.refreshAccount(), newer = owner.refreshAccount();
  reads[3].resolve(() => applied.push('newer')); await newer;
  reads[2].resolve(() => applied.push('old')); await old;
  const failed = owner.refreshAccount(); reads[4].resolve(Promise.reject(new TypeError('Offline'))); await failed;
  assert.deepEqual(applied, ['first']);
  owner.setWorkoutOpen(false); owner.setWorkoutOpen(false);
  assert.deepEqual(applied, ['first', 'newer']);
});

test('an account answer never reaches another session', async () => {
  const applied = [], reads = [];
  const f = fixture(), owner = f.login('A', () => { const read = deferred(); reads.push(read); return read.promise; });
  owner.setWorkoutOpen(true);
  const held = owner.refreshAccount(); reads[0].resolve(() => applied.push('held')); await held;
  const late = owner.refreshAccount();
  f.logout();
  owner.setWorkoutOpen(false);
  reads[1].resolve(() => applied.push('late')); await late;
  assert.deepEqual(applied, []);
});
