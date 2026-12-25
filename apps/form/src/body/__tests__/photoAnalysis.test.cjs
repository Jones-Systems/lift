const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');

const modules = new Map();
function load(name) {
  if (!/^(\.\/(adapter|analysis|choices|estimate|lifecycle|limits|native|observation|types|viewCheck)|\.\.\/scan\/bodyScan)$/.test(name)) throw new Error('Unexpected dependency');
  if (modules.has(name)) return modules.get(name);
  const filename = join(__dirname, '../capture', name + '.ts');
  const code = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(load, mod, mod.exports);
  modules.set(name, mod.exports);
  return mod.exports;
}
const { createPhotoCaptureLifecycle } = load('./lifecycle');

const scan = require('./scanFixture.cjs');
const pair = (decision, options) => scan.pair(decision, options);
const { observation } = scan;
const fence = { accountId: 'synthetic', generation: 1 };
const session = { choice: 'session_only', consentVersion: null };
const source = { ...fence, choices: { photos: session, derived: session } };
const retained = { choice: 'retain', consentVersion: 'synthetic-version' };

async function fixture({ port = {}, context = {}, choices = source, oneView = false } = {}) {
  const calls = [], cancellations = [];
  const current = { auth: true, shell: true, body: true, consent: true, native: true };
  const lifecycle = createPhotoCaptureLifecycle({
    bodyFence: fence, shellSessionGeneration: 'synthetic-shell', signal: new AbortController().signal,
    isCurrentShellSession: () => current.shell, isCurrentBodySession: () => current.body, isCurrentAuth: () => current.auth,
    views: ['front', 'side'], createRequestId: () => 'synthetic-request', isAnalysisConsentCurrent: () => current.consent, ...context,
  }, {
    synthetic: true,
    availability: async () => ({ ready: true, reason: 'ready' }),
    acquire: async ({ leaseId, requestId }) => ({ leaseId, requestId, operationId: 'synthetic-operation' }),
    capture: async ({ leaseId }, view) => ({ leaseId, view, frameId: 'synthetic-' + view }),
    retake: async ({ leaseId }, frame) => ({ leaseId, view: frame.view, status: 'captured',
      frameId: 'replacement', replacedFrameId: frame.frameId }),
    cancel: async lease => { cancellations.push(lease); return { leaseId: lease.leaseId, status: 'released' }; },
    isAnalysisCurrent: () => current.native,
    analyze: async (lease, consent, scope) => { calls.push({ lease, consent, scope }); return pair(consent); },
    ...port,
  });
  const lease = await lifecycle.acquire(choices);
  const front = await lifecycle.capture('front');
  const side = oneView ? null : await lifecycle.capture('side');
  const decision = { purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: lease.leaseId, operationId: lease.operationId,
    frontFrameId: front.frameId, sideFrameId: side?.frameId };
  return { lifecycle, lease, decision, calls, cancellations, current };
}

test('projected ranges survive aspect changes and mirroring, without returning handles, landmarks or lengths', async () => {
  for (const variant of [{ mirror: true }, { capture: { widthPx: 1600, heightPx: 1200 } }]) {
    const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) => pair(consent, { front: variant, side: variant }) } });
    const result = await lifecycle.analyze(decision);
    const { ranges, capture, ...rest } = result;
    assert.deepEqual(rest, { status: 'estimated', source: 'synthetic', basis: 'projected_2d',
      minimumConfidence: 0.95, confidence: 'medium', disagreement: 0, femurToTibiaRatio: 1.04 });
    const expected = { shoulderToHip: 0.2 / 0.14, upperArmToForearm: 1, armSpanToHeight: 0.6 / 0.7, torsoToLeg: 0.6 };
    assert.deepEqual(Object.keys(ranges).sort(), Object.keys(expected).sort());
    for (const [name, value] of Object.entries(expected)) {
      assert.ok(Math.abs(ranges[name].value - value) < 1e-9, name);
      // Displayed endpoints contain the widened range; exact hundredths snap without floating-point widening.
      assert.ok(ranges[name].display.low <= ranges[name].low + 1e-9 && ranges[name].high <= ranges[name].display.high + 1e-9, name);
    }
    assert.equal(capture.motion, 'measured');
    assert.equal(/frame|lease|joint|nose|Px"/.test(JSON.stringify(ranges)), false);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(ranges));
    assert.equal(lifecycle.getState().analysis, result);
    await lifecycle.close('unmount');
    assert.equal(lifecycle.getState().analysis, null);
  }
});

test('the weaker view sets the reported score, and only the front view is measured', async () => {
  const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) =>
    pair(consent, { sideScore: 0.85, sideTorso: scan.sideTorsoFor(0.62) }) } });
  const result = await lifecycle.analyze(decision);
  assert.equal(result.confidence, 'medium');
  assert.equal(result.minimumConfidence, 0.85);
  assert.ok(Math.abs(result.ranges.torsoToLeg.value - 0.6) < 1e-9);
  assert.equal(result.disagreement, 0);
  await lifecycle.close('cancel');
});

test('quality failures withhold all numbers, name the view, give retake guidance and allow a retake', async () => {
  const counts = (poseCount, personCount) => value => {
    const { stand, capture } = value.side.frames[0];
    value.side.frames = [{ stand, poseCount, personCount, capture }];
  };
  for (const [view, reason, change] of [
    ['side', 'no_person', counts(0, 0)], ['side', 'multiple_people', counts(1, 2)],
    ['side', 'multiple_people', counts(2, 1)], ['side', 'uncertain_person', counts(1, 0)],
    ['front', 'uncertain_person', v => { v.front.frames[0].personAligned = false; }],
    ['front', 'missing_landmarks', v => { delete v.front.frames[0].joints.leftElbow; }],
    ['side', 'low_confidence', v => { v.side.frames[0].joints.rightAnkle.confidence = 0.39; v.side.frames[0].joints.leftAnkle.confidence = 0.1; }],
    ['front', 'out_of_frame', v => { v.front.frames[0].joints.leftWrist.x = 0.995; }],
    ['side', 'not_level', v => { v.side.frames[0].capture.rollDeg = 4; }],
    ['side', 'capture_geometry', v => { v.side.frames[0].capture.zoomFactor = 2; }],
    ['front', 'arms_position', v => { v.front.frames[0].joints.leftWrist.y = 0.6; }],
    ['pair', 'capture_geometry', v => { v.side.frames[0].capture.deviceModel = 'iPhone15,2'; }],
  ]) {
    const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) => {
      const value = pair(consent); change(value); return value;
    } } });
    const result = await lifecycle.analyze(decision);
    assert.equal(result.status, 'unable_to_assess');
    assert.deepEqual({ view: result.view, reason: result.reason }, { view, reason });
    assert.ok(result.guidance.length > 10);
    assert.equal('ranges' in result, false);
    assert.equal(lifecycle.getState().phase, 'active');
    await lifecycle.close('cancel');
  }
});

test('capability, session-only choices, both frames and separate current consent are required before dispatch', async () => {
  for (const [options, code] of [
    [{ port: { isAnalysisCurrent: undefined } }, 'analysis_unavailable'],
    [{ oneView: true }, 'pair_required'],
    [{ context: { isAnalysisConsentCurrent: undefined } }, 'analysis_consent_required'],
    [{ choices: { ...fence, choices: { photos: retained, derived: session } } }, 'analysis_consent_required'],
    [{ choices: { ...fence, choices: { photos: session, derived: retained } } }, 'analysis_consent_required'],
    [{ context: { isAnalysisConsentCurrent: () => false } }, 'stale_session'],
  ]) {
    const f = await fixture(options);
    await assert.rejects(f.lifecycle.analyze(f.decision), { code });
    assert.deepEqual(f.calls, []);
    await f.lifecycle.close('cancel');
  }
  // Source enablement admits a real (non-synthetic) port; its result is labelled as personal Vision output.
  const real = await fixture({ port: { synthetic: undefined } });
  assert.equal((await real.lifecycle.analyze(real.decision)).source, 'vision');
  await real.lifecycle.close('cancel');
  const f = await fixture();
  for (const decision of [null, {}, { ...f.decision, decision: 'decline' }, { ...f.decision, purpose: 'manual_entry' },
    { ...f.decision, operationId: 'old' },
    { ...f.decision, frontFrameId: f.decision.sideFrameId }, { ...f.decision, extra: 'untrusted' }]) {
    await assert.rejects(f.lifecycle.analyze(decision), { code: 'analysis_consent_required' });
  }
  assert.deepEqual(f.calls, []);
  await f.lifecycle.close('cancel');
});

test('malformed or cross-operation replies retire the original lease and never expose provider payloads', async () => {
  for (const change of [
    v => { v.leaseId = 'another'; }, v => { v.operationId = 'old'; }, v => { v.front.frameId = v.side.frameId; },
    v => { v.side.view = 'front'; }, v => { v.front.uri = 'unexpected'; }, v => { v.side.frames[0].joints.nose.bytes = []; },
    v => { v.side.frames[0].aspectRatio = NaN; }, v => { v.front.frames[0].joints.leftHip.x = Infinity; },
    v => { v.front.frames[0].joints.nose.confidence = 1.1; }, v => { v.front.frames[0].personCount = '1'; },
  ]) {
    const f = await fixture({ port: { analyze: async (_, consent) => {
      const value = pair(consent); change(value); return value;
    } } });
    await assert.rejects(f.lifecycle.analyze(f.decision), { code: 'invalid_analysis' });
    assert.deepEqual(f.cancellations, [f.lease]);
    assert.equal(f.lifecycle.getState().analysis, null);
    assert.deepEqual(f.lifecycle.getState().frames, []);
  }
});

test('a replacement invalidates the old assessment synchronously and needs its own affirmative decision', async () => {
  const f = await fixture();
  await f.lifecycle.analyze(f.decision);
  assert.equal(f.calls[0].lease, f.lease);
  assert.deepEqual(f.calls[0].scope, f.lifecycle.getScope());
  assert.ok(Object.isFrozen(f.calls[0].consent));
  const retaking = f.lifecycle.retake('front');
  assert.equal(f.lifecycle.getState().analysis, null);
  const replacement = await retaking;
  await assert.rejects(f.lifecycle.analyze(f.decision), { code: 'analysis_consent_required' });
  assert.equal(f.calls.length, 1);
  const fresh = await f.lifecycle.analyze({ ...f.decision, frontFrameId: replacement.frameId });
  assert.equal(fresh.status, 'estimated');
  f.current.native = false;
  assert.equal(f.lifecycle.getState().analysis, null);
  assert.equal(f.lifecycle.getScope(), null);
  assert.equal(f.lifecycle.getChoice(), null);
  await f.lifecycle.close('cancel');
  assert.deepEqual(f.cancellations, [f.lease]);
});

test('provider failures are redacted and uncertain cleanup stays attached to the exact lease', async () => {
  const f = await fixture({ port: {
    analyze: async () => { throw new Error('synthetic provider detail'); },
    cancel: async lease => ({ leaseId: lease.leaseId, status: 'unknown' }),
  } });
  await assert.rejects(f.lifecycle.analyze(f.decision), { code: 'analysis_unavailable', message: 'analysis_unavailable' });
  const cleanup = await f.lifecycle.close('cancel');
  assert.equal(cleanup.lease, f.lease);
  assert.equal(cleanup.status, 'unknown');
  assert.equal(f.lifecycle.getState().analysis, null);
});

test('a failed retake cannot restore the prior result or reuse a retired frame ID', async () => {
  const f = await fixture({ port: { retake: async (lease, frame) => ({ status: 'failed', leaseId: lease.leaseId,
    view: frame.view, replacedFrameId: frame.frameId, reason: 'capture_failed' }) } });
  await f.lifecycle.analyze(f.decision);
  await f.lifecycle.retake('side');
  assert.equal(f.lifecycle.getState().analysis, null);
  await assert.rejects(f.lifecycle.analyze(f.decision), { code: 'pair_required' });
  await assert.rejects(f.lifecycle.capture('side'), { code: 'invalid_frame' });
  assert.deepEqual(f.cancellations, [f.lease]);
});

test('late results lose authority on consent, session, lease and background changes, with exact cleanup', async () => {
  for (const guard of ['consent', 'auth', 'shell', 'body', 'native', 'background']) {
    const entered = Promise.withResolvers(), reply = Promise.withResolvers();
    const f = await fixture({ port: { analyze: (_, consent) => { entered.resolve(consent); return reply.promise; } } });
    const pending = f.lifecycle.analyze(f.decision);
    const snapshot = await entered.promise;
    await assert.rejects(f.lifecycle.retake('front'), { code: 'retake_unavailable' });
    if (guard === 'background') void f.lifecycle.close('background');
    else f.current[guard] = false;
    reply.resolve(pair(snapshot));
    await assert.rejects(pending, { code: 'stale_session' });
    assert.equal(f.lifecycle.getState().analysis, null);
    assert.equal((await f.lifecycle.close('cancel')).erasureConfirmed, false);
    assert.deepEqual(f.cancellations, [f.lease]);
  }
});
