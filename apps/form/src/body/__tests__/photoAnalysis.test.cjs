const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');

const modules = new Map();
function load(name) {
  if (!/^\.\/(adapter|analysis|choices|lifecycle|native|types)$/.test(name)) throw new Error('Unexpected dependency');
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

// Stick figure in frame-height units. Project into each image independently, with optional mirroring.
function observation(view, frameId, aspectRatio, scale = 1, mirror = 1) {
  const point = (x, y) => ({ x: 0.5 + x * scale * mirror / aspectRatio, y: 0.5 + (y - 0.5) * scale, confidence: 0.95 });
  const joints = { nose: point(0, 0.1) };
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    const leg = (view === 'front' ? 0.06 : 0.01) * sign;
    joints[side + 'Shoulder'] = point((view === 'front' ? 0.09 : 0.01) * sign, 0.2);
    joints[side + 'Hip'] = point(leg, 0.5);
    joints[side + 'Knee'] = point(leg, 0.7);
    joints[side + 'Ankle'] = point(leg, 0.9);
    if (view === 'front') {
      joints[side + 'Elbow'] = point(0.21 * sign, 0.2);
      joints[side + 'Wrist'] = point(0.31 * sign, 0.2);
    }
  }
  return { view, frameId, poseCount: 1, personCount: 1, personAligned: true, aspectRatio, confidence: 0.9, joints };
}
function pair(decision) {
  return { leaseId: decision.leaseId, operationId: decision.operationId,
    front: observation('front', decision.frontFrameId, 0.75), side: observation('side', decision.sideFrameId, 1.5) };
}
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
    createRequestId: () => 'synthetic-request', isAnalysisConsentCurrent: () => current.consent, ...context,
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

test('projected ratios survive aspect changes, scale and mirror, without returning handles, landmarks or lengths', async () => {
  for (const [aspect, scale, mirror] of [[0.75, 1, 1], [1.6, 0.75, -1]]) {
    const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) => ({
      ...pair(consent), front: observation('front', consent.frontFrameId, aspect, scale, mirror),
      side: observation('side', consent.sideFrameId, 0.7, scale),
    }) } });
    const result = await lifecycle.analyze(decision);
    const { ratios, ...rest } = result;
    assert.deepEqual(rest, { status: 'estimated', source: 'synthetic', qualified: false, basis: 'projected_2d',
      minimumConfidence: 0.9, confidence: 'high' });
    const expected = { shoulderWidthToHipWidth: 0.18 / 0.12, upperArmToForearm: 0.12 / 0.1,
      wristSpanToNoseAnkle: 0.62 / 0.8, torsoToLeg: 0.3 / 0.4 };
    assert.deepEqual(Object.keys(ratios).sort(), Object.keys(expected).sort());
    for (const [name, value] of Object.entries(expected)) assert.ok(Math.abs(ratios[name] - value) < 1e-9, name);
    assert.ok(Object.isFrozen(result) && Object.isFrozen(ratios));
    assert.equal(lifecycle.getState().analysis, result);
    await lifecycle.close('unmount');
    assert.equal(lifecycle.getState().analysis, null);
  }
});

test('the weaker view controls confidence and both views contribute to the projected ratio', async () => {
  const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) => {
    const value = pair(consent);
    value.side.joints.leftKnee.confidence = 0.5;
    value.side.joints.leftHip.y = value.side.joints.rightHip.y = 0.51;
    return value;
  } } });
  const result = await lifecycle.analyze(decision);
  assert.equal(result.confidence, 'medium');
  assert.equal(result.minimumConfidence, 0.5);
  assert.ok(Math.abs(result.ratios.torsoToLeg - (0.75 + 0.31 / 0.39) / 2) < 1e-9);
  await lifecycle.close('cancel');
});

test('quality failures withhold all numbers, identify the affected view and allow a retake', async () => {
  const counts = (poseCount, personCount) => value => {
    const { view, frameId } = value.side;
    value.side = { view, frameId, poseCount, personCount };
  };
  for (const [view, reason, change] of [
    ['side', 'no_person', counts(0, 0)], ['side', 'multiple_people', counts(1, 2)],
    ['side', 'multiple_people', counts(2, 1)], ['side', 'uncertain_person', counts(1, 0)],
    ['front', 'uncertain_person', v => { v.front.personAligned = false; }],
    ['front', 'missing_landmarks', v => { delete v.front.joints.leftElbow; }],
    ['side', 'low_confidence', v => { v.side.joints.leftAnkle.confidence = 0.49; }],
    ['front', 'low_confidence', v => { v.front.confidence = 0.35; }],
    ['front', 'poor_framing', v => { v.front.joints.leftWrist.x = 0.99; }],
    ['side', 'poor_framing', v => { v.side = observation('side', v.side.frameId, 1, 0.45); }],
    ['side', 'misaligned', v => { v.side.joints.leftShoulder.x += 0.1; }],
    ['front', 'misaligned', v => { v.front.joints.leftWrist.y = 0.6; }],
    ['front', 'misaligned', v => { v.front.joints.leftHip = v.front.joints.rightHip; }],
    ['side', 'misaligned', v => { v.side.joints.leftKnee.y = 0.5; }],
    ['pair', 'inconsistent_pair', v => { v.side = observation('side', v.side.frameId, 1, 0.8); }],
    ['pair', 'inconsistent_pair', v => { for (const point of Object.values(v.side.joints)) point.x += 0.07; }],
  ]) {
    const { lifecycle, decision } = await fixture({ port: { analyze: async (_, consent) => {
      const value = pair(consent); change(value); return value;
    } } });
    assert.deepEqual(await lifecycle.analyze(decision), { status: 'unable_to_assess', view, reason });
    assert.equal(lifecycle.getState().phase, 'active');
    await lifecycle.close('cancel');
  }
});

test('capability, session-only choices, both frames and separate current consent are required before dispatch', async () => {
  for (const [options, code] of [
    [{ port: { synthetic: undefined } }, 'analysis_unqualified'],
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
    v => { v.side.view = 'front'; }, v => { v.front.uri = 'unexpected'; }, v => { v.side.joints.nose.bytes = []; },
    v => { v.side.aspectRatio = NaN; }, v => { v.front.joints.leftHip.x = Infinity; },
    v => { v.front.joints.nose.confidence = 1.1; }, v => { v.front.personCount = '1'; },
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
