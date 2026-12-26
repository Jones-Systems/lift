const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const scan = require('../../__tests__/scanFixture.cjs');

const { createPhotoCaptureLifecycle } = load('./lifecycle');
const { watchReadings } = load('./native');
const fence = { accountId: 'synthetic', generation: 1 };
const session = { choice: 'session_only', consentVersion: null };

async function fixture(port = {}, context = {}) {
  const calls = [], current = { shell: true };
  let watcher = null, ids = 0;
  const controller = new AbortController();
  const lifecycle = createPhotoCaptureLifecycle({
    bodyFence: fence, shellSessionGeneration: 'synthetic-shell', signal: controller.signal,
    isCurrentShellSession: () => current.shell, isCurrentBodySession: () => true, isCurrentAuth: () => true,
    views: ['front', 'side'], createRequestId: () => 'synthetic-request', isAnalysisConsentCurrent: () => true, ...context,
  }, {
    synthetic: true,
    availability: async () => ({ ready: true, reason: 'ready' }),
    acquire: async ({ leaseId, requestId }) => ({ leaseId, requestId, operationId: 'synthetic-operation' }),
    capture: async ({ leaseId }, view) => ({ leaseId, view, frameId: `${view}-${++ids}` }),
    extend: async ({ leaseId }, frame, _, replaceLatest) => { calls.push(['extend', frame.frameId, replaceLatest]);
      return { leaseId, view: frame.view, status: 'captured', frameId: `${frame.view}-${++ids}`, replacedFrameId: frame.frameId }; },
    watch: (lease, view, scope, onReading, onError) => {
      calls.push(['watch', view]); watcher = { lease, view, onReading, onError };
      return () => { calls.push(['stop', view]); };
    },
    say: (_, text) => { calls.push(['say', text]); },
    signal: (_, kind) => { calls.push(['signal', kind]); },
    invalidatePreviews: ({ leaseId }) => { calls.push(['invalidate']); return { leaseId, status: 'invalidated' }; },
    cancel: async lease => { calls.push(['cancel']); return { leaseId: lease.leaseId, status: 'released' }; },
    isAnalysisCurrent: () => true,
    analyze: async (_, consent) => { calls.push(['analyze', consent.frontFrameId]); return scan.pair(consent); },
    ...port,
  });
  const lease = await lifecycle.acquire({ ...fence, choices: { photos: session, derived: session } });
  const reading = (changes = {}) => ({ leaseId: lease.leaseId, operationId: lease.operationId, view: 'front', sequence: 1, held: false,
    observation: scan.observation('front'), ...changes });
  return { lifecycle, lease, calls, current, controller, reading, watcher: () => watcher };
}

test('only current, in-order readings for the watched view reach the guide', async () => {
  const f = await fixture(), seen = [];
  const stop = f.lifecycle.watch('front', r => seen.push(r.sequence), () => assert.fail('no error expected'));
  const send = f.watcher().onReading;
  send(f.reading());
  for (const change of [{ sequence: 1 }, { sequence: 0 }, { sequence: 2, leaseId: 'old' }, { sequence: 2, operationId: 'old' },
    { sequence: 2, view: 'side' }, { sequence: 2, pixels: 'x' }]) send(f.reading(change));
  send(f.reading({ sequence: 5 }));
  assert.deepEqual(seen, [1, 5]);
  f.current.shell = false;
  send(f.reading({ sequence: 6 }));
  f.current.shell = true;
  stop(); stop();
  send(f.reading({ sequence: 7 }));
  assert.deepEqual(seen, [1, 5]);
  assert.deepEqual(f.calls, [['watch', 'front'], ['stop', 'front']]);
});

test('watching another view replaces the first, and closing stops checks before anything else', async () => {
  const f = await fixture(), seen = [];
  f.lifecycle.watch('front', () => seen.push('front'), () => {});
  const old = f.watcher();
  f.lifecycle.watch('side', () => seen.push('side'), () => {});
  old.onReading(f.reading());
  const latest = f.watcher();
  const closing = f.lifecycle.close('background');
  latest.onReading(f.reading({ view: 'side', observation: scan.observation('side') }));
  latest.onError();
  assert.deepEqual(seen, []);
  assert.equal((await closing).status, 'released');
  assert.deepEqual(f.calls.map(c => c[0]), ['watch', 'stop', 'watch', 'stop', 'invalidate', 'cancel']);
  assert.throws(() => f.lifecycle.watch('front', () => {}, () => {}), /stale|closed|unavailable/);
});

test('another stand issues a new handle, so an earlier decision no longer covers the photos', async () => {
  const f = await fixture();
  const front = await f.lifecycle.capture('front'), side = await f.lifecycle.capture('side');
  const decide = frontFrameId => ({ purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: f.lease.leaseId,
    operationId: f.lease.operationId, frontFrameId, sideFrameId: side.frameId });
  const more = await f.lifecycle.extend('front', false);
  assert.equal(more.replacedFrameId, front.frameId);
  await assert.rejects(f.lifecycle.analyze(decide(front.frameId)), { code: 'analysis_consent_required' });
  assert.equal((await f.lifecycle.analyze(decide(more.frameId))).status, 'estimated');
  assert.deepEqual(f.calls.filter(c => c[0] !== 'watch'), [['extend', front.frameId, false], ['analyze', more.frameId]]);
  assert.equal(f.lifecycle.getState().frames.length, 2);
});

test('by default one front view is the whole scan and the decision says so', async () => {
  const f = await fixture({}, { views: undefined });
  await assert.rejects(f.lifecycle.capture('side'), { code: 'invalid_view' });
  const alone = await fixture({}, { views: undefined });
  const front = await alone.lifecycle.capture('front');
  const decision = { purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: alone.lease.leaseId,
    operationId: alone.lease.operationId, frontFrameId: front.frameId, sideFrameId: null };
  await assert.rejects(alone.lifecycle.analyze({ ...decision, sideFrameId: 'side-1' }), { code: 'analysis_consent_required' });
  assert.equal((await alone.lifecycle.analyze(decision)).status, 'estimated');
  // With the side view turned on, a scan needs both.
  const both = await fixture();
  const only = await both.lifecycle.capture('front');
  await assert.rejects(both.lifecycle.analyze({ ...decision, leaseId: both.lease.leaseId, frontFrameId: only.frameId }), { code: 'pair_required' });
  assert.throws(() => createPhotoCaptureLifecycle({ bodyFence: fence, shellSessionGeneration: 's', signal: new AbortController().signal,
    isCurrentShellSession: () => true, isCurrentBodySession: () => true, isCurrentAuth: () => true, views: ['side'] }), { code: 'invalid_view' });
});

test('a stand that fails keeps the earlier photos; an unexpected reply releases everything', async () => {
  const f = await fixture({ extend: async ({ leaseId }, frame) => ({ leaseId, view: frame.view, status: 'failed',
    replacedFrameId: frame.frameId, reason: 'capture_failed' }) });
  const front = await f.lifecycle.capture('front');
  assert.equal((await f.lifecycle.extend('front', true)).status, 'failed');
  assert.deepEqual(f.lifecycle.getState().frames, [front]);
  await assert.rejects(f.lifecycle.extend('side', false), { code: 'retake_unavailable' });

  for (const change of [{ frameId: 'front-1' }, { view: 'side' }, { leaseId: 'old' }, { replacedFrameId: 'old' }, { path: '/x' }]) {
    const bad = await fixture({ extend: async ({ leaseId }, frame) => ({ leaseId, view: frame.view, status: 'captured',
      frameId: 'front-9', replacedFrameId: frame.frameId, ...change }) });
    await bad.lifecycle.capture('front');
    await assert.rejects(bad.lifecycle.extend('front', false), { code: 'invalid_retake' });
    assert.deepEqual(bad.lifecycle.getState().frames, []);
    assert.equal(bad.calls.at(-1)[0], 'cancel');
  }
});

test('a stand that finishes after close is never kept', async () => {
  const reply = Promise.withResolvers();
  const f = await fixture({ extend: () => reply.promise });
  const front = await f.lifecycle.capture('front');
  const pending = f.lifecycle.extend('front', false);
  const closing = f.lifecycle.close('background');
  reply.resolve({ leaseId: f.lease.leaseId, view: 'front', status: 'captured', frameId: 'late', replacedFrameId: front.frameId });
  await assert.rejects(pending, { code: 'stale_session' });
  assert.equal((await closing).leaseStatus, 'released');
  assert.deepEqual(f.lifecycle.getState().frames, []);
});

test('speech and light stay silent once the session ends, and their failures touch nothing', async () => {
  const f = await fixture();
  f.lifecycle.say('Hold still.'); f.lifecycle.signal('count');
  assert.deepEqual(f.calls, [['say', 'Hold still.'], ['signal', 'count']]);
  assert.throws(() => f.lifecycle.say(' '), { code: 'invalid_prompt' });
  assert.throws(() => f.lifecycle.say('x'.repeat(201)), { code: 'invalid_prompt' });
  f.current.shell = false;
  try { f.lifecycle.say('Too late.'); } catch { /* A closed lifecycle may refuse instead. */ }
  assert.equal(f.calls.some(c => c[1] === 'Too late.'), false);
  const broken = await fixture({ say: () => { throw new Error('synthetic'); }, signal: () => { throw new Error('synthetic'); } });
  broken.lifecycle.say('Hold still.'); broken.lifecycle.signal('done');
  assert.equal(broken.lifecycle.getState().phase, 'active');
});

test('native readings: listen first, stop listening first, and report only a live failure', async () => {
  const calls = [], failures = [];
  const module = fail => ({
    addListener: (event, listener) => { calls.push(['listen', event]); return { remove: () => calls.push(['unlisten']), listener }; },
    live: (_, view) => { calls.push(['live', view]); return fail ? Promise.reject(new Error('synthetic')) : Promise.resolve(); },
  });
  const stop = watchReadings(module(false))({}, 'front', {}, () => {}, () => failures.push('ok'));
  stop();
  assert.deepEqual(calls, [['listen', 'onPositionReading'], ['live', 'front'], ['unlisten'], ['live', null]]);
  watchReadings(module(true))({}, 'side', {}, () => {}, () => failures.push('failed'));
  watchReadings(module(true))({}, 'side', {}, () => {}, () => failures.push('stopped'))();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(failures, ['failed']);
});
