const assert = require('node:assert/strict');
const test = require('node:test');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const source = import(pathToFileURL(resolve(__dirname, '../../../../apps/form/src/voice-coaching/session-controller.ts')).href);
const account = () => ({ accountId: 'a', authSessionId: 's', accountEpoch: 1 });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function lease(fence, events, overrides = {}) {
  return {
    fence,
    stopCapture() { events.push('capture'); },
    stopPlayback() { events.push('playback'); },
    async deactivateAudio() { events.push('deactivate'); },
    async release() { events.push('release'); },
    ...overrides,
  };
}
function transport(events, overrides = {}) {
  return {
    abortPending() { events.push('abort'); },
    closeTransport() { events.push('close'); },
    async requestServerStop() { events.push('server'); },
    ...overrides,
  };
}
async function setup(overrides = {}) {
  const { VoiceSessionController, ExclusiveMicOwner } = await source;
  const events = [];
  const owner = new ExclusiveMicOwner({ async acquire({ fence }) { return lease(fence, events, overrides); } });
  const controller = new VoiceSessionController(owner, fence => {
    assert.equal(fence.accountId, 'a'); assert.equal(fence.authSessionId, 's'); assert.equal(fence.accountEpoch, 1);
  });
  return { events, owner, controller };
}
async function start(controller, ports, extra = {}) {
  return controller.start({ mode: 'standard', account: account(), signal: new AbortController().signal, transport: ports, ...extra });
}

test('local release does not wait for server acknowledgement; generation expires first', async () => {
  const { controller, events } = await setup();
  const server = deferred();
  const fence = await start(controller, transport(events, { requestServerStop: () => server.promise }));
  const teardown = controller.stop('user_stop');
  assert.throws(() => controller.assertCurrent(fence), /stale/);
  const local = await teardown.local;
  assert.deepEqual(local, { status: 'released', failedSteps: [] });
  assert.deepEqual(events, ['abort', 'close', 'capture', 'playback', 'deactivate', 'release']);
  let serverDone = false; teardown.server.then(() => { serverDone = true; });
  await Promise.resolve(); assert.equal(serverDone, false);
  server.reject(new Error('unavailable'));
  assert.deepEqual(await teardown.server, { status: 'unknown' });
});

test('local or transport cleanup step failures still run remaining steps and block reacquisition', async () => {
  for (const entry of [
    { reason: 'interruption', leaseOverrides: { stopCapture() { throw new Error('failed'); } }, transportOverrides: {}, failedSteps: ['stopCapture'], expectedEvents: ['playback', 'deactivate', 'release', 'abort', 'close'], mode: 'dictation' },
    { reason: 'background', leaseOverrides: { async deactivateAudio() { throw new Error('unproved'); } }, transportOverrides: {}, failedSteps: ['deactivateAudio'], expectedEvents: ['release'], mode: 'realtime' },
    { reason: 'logout', leaseOverrides: { async release() { throw new Error('unproved'); } }, transportOverrides: {}, failedSteps: ['release'], expectedEvents: [], mode: 'dictation' },
    { reason: 'logout', leaseOverrides: {}, transportOverrides: { abortPending() { throw new Error('abort failed'); }, closeTransport() { throw new Error('close failed'); } }, failedSteps: ['abortPending', 'closeTransport'], expectedEvents: ['capture', 'playback', 'deactivate', 'release'], mode: 'realtime', checkServer: true },
  ]) {
    const { controller, events, owner } = await setup(entry.leaseOverrides);
    await start(controller, transport(events, entry.transportOverrides));
    const teardown = controller.stop(entry.reason);
    if (entry.checkServer) assert.deepEqual(await teardown.server, { status: 'acknowledged' });
    assert.deepEqual(await teardown.local, { status: 'incomplete', failedSteps: entry.failedSteps });
    for (const step of entry.expectedEvents) assert.ok(events.includes(step));
    if (!entry.checkServer) {
      await assert.rejects(start(controller, transport(events)), /busy/);
      await assert.rejects(owner.acquire({ mode: entry.mode, fence: { ...account(), generation: 2 }, signal: new AbortController().signal }), /busy/);
    }
  }
});

test('late acquisition after stop or abort is disposed exactly once; repeated stop shares results', async () => {
  for (const trigger of ['stop', 'abort']) {
    const { VoiceSessionController, ExclusiveMicOwner } = await source;
    const acquired = deferred(), entered = deferred(), events = [];
    let supplied, calls = 0;
    const owner = new ExclusiveMicOwner({ acquire(input) { ++calls; supplied = input; entered.resolve(); return acquired.promise; } });
    const controller = new VoiceSessionController(owner, () => {});
    const abort = new AbortController();
    const started = start(controller, transport(events), { signal: abort.signal });
    await entered.promise;
    const first = trigger === 'stop' ? controller.stop('navigation') : null;
    if (trigger === 'stop') {
      assert.equal(controller.stop('background'), first);
      assert.equal(supplied.signal.aborted, true);
    } else {
      abort.abort();
    }
    acquired.resolve(lease(supplied.fence, events));
    await assert.rejects(started, /stale/);
    const teardown = first ?? controller.stop('aborted');
    assert.equal((await teardown.local).status, 'released');
    if (first) assert.equal(controller.stop('user_stop'), first);
    assert.equal(calls, 1);
    assert.ok(events.includes('deactivate'));
    assert.equal(events.filter(value => value === 'release').length, 1);
  }
});

test('actual async deactivation and release remain awaited and block all modes', async () => {
  const deactivate = deferred(), releasing = deferred(), reachedDeactivate = deferred(), reachedRelease = deferred();
  const { controller, events, owner } = await setup({
    deactivateAudio() { reachedDeactivate.resolve(); return deactivate.promise; },
    release() { reachedRelease.resolve(); return releasing.promise; },
  });
  await start(controller, transport(events));
  const teardown = controller.stop('user_stop');
  let completed = false; teardown.local.then(() => { completed = true; });
  await reachedDeactivate.promise;
  assert.equal(completed, false);
  for (const mode of ['dictation', 'standard', 'realtime']) {
    await assert.rejects(owner.acquire({ mode, fence: { ...account(), generation: 2 }, signal: new AbortController().signal }), /busy/);
  }
  deactivate.resolve(); await reachedRelease.promise;
  assert.equal(completed, false);
  await assert.rejects(start(controller, transport(events)), /busy/);
  releasing.resolve(); assert.equal((await teardown.local).status, 'released');
  const next = await start(controller, transport(events));
  assert.ok(next.generation > 1);
  await controller.stop('user_stop').local;
});

test('concurrent acquisition is denied while the driver is pending', async () => {
  const { ExclusiveMicOwner } = await source;
  const pending = deferred(); let calls = 0;
  const owner = new ExclusiveMicOwner({ acquire() { ++calls; return pending.promise; } });
  const input = { mode: 'dictation', fence: { ...account(), generation: 1 }, signal: new AbortController().signal };
  const first = owner.acquire(input);
  await assert.rejects(owner.acquire({ ...input, mode: 'realtime' }), /busy/);
  assert.equal(calls, 1);
  pending.resolve(lease(input.fence, []));
  const acquired = await first;
  await acquired.stopCapture('user_stop'); await acquired.stopPlayback('user_stop');
  await acquired.deactivateAudio('user_stop'); await acquired.release('user_stop');
});

test('abort before admission never acquires; account changes reject old pending work', async () => {
  const { VoiceSessionController, ExclusiveMicOwner } = await source;
  const pending = deferred(), entered = deferred(), events = [];
  let calls = 0, supplied, current = account();
  const owner = new ExclusiveMicOwner({ acquire(input) { ++calls; supplied = input; entered.resolve(); return pending.promise; } });
  const checked = [];
  const controller = new VoiceSessionController(owner, fence => {
    checked.push(fence.accountId);
    if (fence.accountId !== current.accountId || fence.authSessionId !== current.authSessionId || fence.accountEpoch !== current.accountEpoch) throw new Error('account_stale');
  });
  const aborted = new AbortController(); aborted.abort(new Error('aborted'));
  await assert.rejects(start(controller, transport(events), { signal: aborted.signal }), /aborted/);
  assert.equal(calls, 0);
  const input = account();
  const started = start(controller, transport(events), { account: input });
  await entered.promise;
  input.accountId = 'b'; current = { ...input, authSessionId: 'new', accountEpoch: 2 };
  pending.resolve(lease(supplied.fence, events));
  await assert.rejects(started, /account_stale/);
  assert.equal((await controller.stop('account_changed').local).status, 'released');
  assert.deepEqual(checked, ['a', 'a']);
  assert.equal(supplied.fence.accountId, 'a');
  assert.equal(calls, 1);
});

test('fences require literal account, session, epoch and generation equality', async () => {
  const { sameVoiceFence } = await source;
  const fence = { ...account(), generation: 3 };
  assert.equal(sameVoiceFence(fence, { ...fence }), true);
  for (const change of [{ accountId: 'b' }, { authSessionId: 's2' }, { accountEpoch: 2 }, { generation: 4 }, { generation: '3' }]) {
    assert.equal(sameVoiceFence(fence, { ...fence, ...change }), false);
  }
});

test('reentrant cleanup sees the already published idempotent stop handle', async () => {
  const { controller, events } = await setup();
  let reentrant;
  await start(controller, transport(events, { abortPending() { reentrant = controller.stop('logout'); } }));
  const stopped = controller.stop('user_stop');
  assert.equal(reentrant, stopped);
  assert.equal((await stopped.local).status, 'released');
  assert.equal(events.filter(value => value === 'release').length, 1);
});

test('rejected driver acquisition and mismatched lease fences remain unproved and block shared ownership', async () => {
  for (const mode of ['reject', 'mismatch']) {
    const { VoiceSessionController, ExclusiveMicOwner } = await source;
    const events = []; let calls = 0;
    const owner = new ExclusiveMicOwner({ async acquire({ fence }) {
      ++calls;
      if (mode === 'reject') throw new Error('driver_unknown');
      return lease({ ...fence, accountId: 'wrong' }, events);
    } });
    const controller = new VoiceSessionController(owner, () => {});
    await assert.rejects(start(controller, transport(events)), mode === 'reject' ? /driver_unknown/ : /fence_mismatch/);
    assert.deepEqual(await controller.stop('failed').local, { status: 'incomplete', failedSteps: [mode === 'reject' ? 'acquire' : 'leaseFence'] });
    if (mode === 'mismatch') assert.ok(events.includes('release'));
    await assert.rejects(owner.acquire({ mode: mode === 'reject' ? 'realtime' : 'dictation', fence: { ...account(), generation: 2 }, signal: new AbortController().signal }), /busy/);
    assert.equal(calls, 1);
  }
});

test('stop before dispatch does not acquire and permits a later explicit start', async () => {
  const { VoiceSessionController, ExclusiveMicOwner } = await source;
  const events = []; let calls = 0;
  const owner = new ExclusiveMicOwner({ async acquire({ fence }) { ++calls; return lease(fence, events); } });
  const controller = new VoiceSessionController(owner, () => {});
  const started = start(controller, transport(events));
  const teardown = controller.stop('navigation');
  await assert.rejects(started);
  assert.equal((await teardown.local).status, 'released');
  assert.equal(calls, 0);
  await start(controller, transport(events));
  assert.equal(calls, 1);
  await controller.stop('user_stop').local;
});
