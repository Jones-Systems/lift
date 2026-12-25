const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const { observation, pair, sideTorsoFor, consent, ASPECT } = require('./scanFixture.cjs');

// Pure modules only: the analysis envelope, the scan engine and the saved-proportions shape.
const allowed = new Set(['scan/bodyScan.ts', 'scan/proportions.ts',
  ...['analysis', 'estimate', 'limits', 'observation', 'viewCheck'].map(name => `capture/${name}.ts`)]);
const modules = new Map();
function load(relative, from = join(__dirname, '..')) {
  const filename = resolve(from, relative.endsWith('.ts') ? relative : relative + '.ts');
  const key = filename.slice(join(__dirname, '..').length + 1);
  if (!allowed.has(key)) throw new Error(`Unexpected geometry dependency ${relative}`);
  if (modules.has(key)) return modules.get(key);
  const code = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  });
  const mod = { exports: {} };
  modules.set(key, mod.exports);
  new Function('require', 'module', 'exports', code)(name => load(name, join(filename, '..')), mod, mod.exports);
  return mod.exports;
}
const { measurePhotoPair } = load('capture/analysis');
const { RETAKE_GUIDANCE, SCAN_LIMITS, proportionRange, formatRange } = load('scan/bodyScan');
const { bodyScanSaveInput, savedBodyProportions, structuralNotes } = load('scan/proportions');

const vision = value => measurePhotoPair(value, consent, false);
const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual} ≠ ${expected}`);
// Edit one joint in image-height units (x from the midline), matching the fixture's authoring space.
function at(obs, name, x, y, aspect = ASPECT) {
  obs.joints[name] = { ...obs.joints[name], x: 0.5 + x / aspect, ...(y === undefined ? {} : { y }) };
  return obs;
}
function withheld(result, view, reason) {
  assert.deepEqual(result, { status: 'unable_to_assess', view, reason, guidance: RETAKE_GUIDANCE[reason] });
  assert.ok(Object.isFrozen(result));
}
function range(result, id, value, low, high, display) {
  const r = result.ranges[id];
  close(r.value, value, id + ' value'); close(r.low, low, id + ' low'); close(r.high, high, id + ' high');
  assert.equal(formatRange(r), display, id);
}

test('a clean pair yields hand-computed High ranges for all four ratios', () => {
  for (const variant of [{}, { mirror: true }, { capture: { widthPx: 1600, heightPx: 1200 } }]) {
    const value = pair(consent, { front: variant, side: variant });
    const result = vision(value);
    assert.equal(result.status, 'estimated', JSON.stringify(result));
    assert.equal(result.source, 'vision');
    assert.equal(result.basis, 'projected_2d');
    assert.equal(result.confidence, 'high');
    close(result.minimumConfidence, 0.95, 'weakest');
    close(result.disagreement, 0, 'disagreement');
    // Half width = value × (0.04 + 0.20 × (1 − 0.95)) = value × 0.05.
    range(result, 'torsoToLeg', 0.6, 0.57, 0.63, '0.57–0.63');
    range(result, 'shoulderToHip', 0.2 / 0.14, 0.2 / 0.14 * 0.95, 0.2 / 0.14 * 1.05, '1.35–1.50');
    range(result, 'upperArmToForearm', 1, 0.95, 1.05, '0.95–1.05');
    range(result, 'armSpanToHeight', 0.6 / 0.7, 0.6 / 0.7 * 0.95, 0.6 / 0.7 * 1.05, '0.81–0.90');
    close(result.femurToTibiaRatio, 1, 'femur ÷ tibia');
    assert.deepEqual(result.capture, { motion: 'measured', maxTiltDeg: 0.5,
      shortEdgePx: Math.min(variant.capture?.widthPx ?? 1200, variant.capture?.heightPx ?? 1600),
      lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 });
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.ranges) && Object.isFrozen(result.ranges.torsoToLeg));
    assert.equal(JSON.stringify(result).includes('joints'), false);
  }
});

test('the marginal pair passes at exactly 0.030 disagreement and 0.80 scores as 0.55–0.68 Medium', () => {
  const result = vision(pair(consent, { score: 0.8, sideTorso: sideTorsoFor(0.63) }));
  assert.equal(result.status, 'estimated', JSON.stringify(result));
  assert.equal(result.confidence, 'medium');
  close(result.disagreement, 0.03, 'disagreement');
  // 0.615 × (0.04 + 0.20 × 0.20) + 0.030 / 2 = 0.0642.
  range(result, 'torsoToLeg', 0.615, 0.5508, 0.6792, '0.55–0.68');
});

test('0.031 disagreement abstains even with near-perfect landmarks', () => {
  withheld(vision(pair(consent, { score: 0.99, sideTorso: sideTorsoFor(0.631) })), 'pair', 'views_disagree');
  withheld(vision(pair(consent, { score: 0.99, sideTorso: sideTorsoFor(0.569) })), 'pair', 'views_disagree');
  assert.equal(vision(pair(consent, { sideTorso: sideTorsoFor(0.57) })).status, 'estimated');
});

test('High needs 0.90 landmarks, 0.015 agreement and measured leveling', () => {
  assert.equal(vision(pair(consent, { score: 0.9, sideTorso: sideTorsoFor(0.615) })).confidence, 'high');
  assert.equal(vision(pair(consent, { score: 0.9, sideTorso: sideTorsoFor(0.6151) })).confidence, 'medium');
  assert.equal(vision(pair(consent, { score: 0.899 })).confidence, 'medium');
  const unmeasured = { capture: { motion: 'unavailable', pitchDeg: null, rollDeg: null } };
  const result = vision(pair(consent, { score: 0.99, front: unmeasured, side: unmeasured }));
  assert.equal(result.confidence, 'medium');
  assert.deepEqual(result.capture, { motion: 'unavailable', maxTiltDeg: null, shortEdgePx: 1200,
    lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 });
  // Without telemetry no tilt can be checked, so even an extreme recorded angle is impossible to supply.
  assert.equal(vision(pair(consent, { side: { capture: { motion: 'unavailable', pitchDeg: 9, rollDeg: null } } })), null);
});

test('landmark confidence is gated at 0.80 on the required near-side chain only', () => {
  const weak = (name, confidence, view = 'side') => {
    const value = pair(consent); value[view].frames[0].joints[name].confidence = confidence; return vision(value);
  };
  withheld(weak('rightHip', 0.799), 'side', 'low_confidence');
  withheld(weak('nose', 0.799), 'side', 'low_confidence');
  withheld(weak('leftWrist', 0.799, 'front'), 'front', 'low_confidence');
  assert.equal(weak('rightHip', 0.8).status, 'estimated');
  // The far chain may be weak in a profile; it never lowers the reported confidence.
  close(weak('leftKnee', 0.1).minimumConfidence, 0.95, 'far chain ignored');
  // A left-facing profile uses the left chain.
  const left = pair(consent);
  for (const part of ['Shoulder', 'Hip', 'Knee', 'Ankle']) {
    left.side.frames[0].joints['left' + part].confidence = 0.95; left.side.frames[0].joints['right' + part].confidence = 0.6;
  }
  assert.equal(vision(left).status, 'estimated');
});

test('leveling, framing margins, span and hip centering have inclusive endpoints', () => {
  const edit = (view, change) => { const value = pair(consent); change(value[view].frames[0]); return vision(value); };
  const cases = [
    ['side', 'not_level', o => { o.capture.pitchDeg = 3.1; }, o => { o.capture.pitchDeg = 3; }],
    ['side', 'not_level', o => { o.capture.rollDeg = -3.1; }, o => { o.capture.rollDeg = -3; }],
    ['front', 'not_level', o => { o.capture.pitchDeg = -3.1; }, o => { o.capture.pitchDeg = -3; }],
    // The subject's right wrist is on the image's left edge in an unmirrored front view.
    ['front', 'out_of_frame', o => { o.joints.rightWrist.x = 0.039; }, o => { o.joints.rightWrist.x = 0.04; }],
    ['front', 'out_of_frame', o => { o.joints.leftWrist.x = 0.961; }, o => { o.joints.leftWrist.x = 0.96; }],
    ['side', 'out_of_frame', o => { o.joints.nose.x = 0.039; }, o => { o.joints.nose.x = 0.04; }],
    ['side', 'out_of_frame', o => { o.joints.nose.x = 0.961; }, o => { o.joints.nose.x = 0.96; }],
    ['side', 'too_far', o => { o.joints.nose.y = 0.9 - 0.549; }, o => { o.joints.nose.y = 0.9 - 0.55; }],
    ['side', 'too_close', o => { o.joints.nose.y = 0.9 - 0.851; }, o => { o.joints.nose.y = 0.9 - 0.85; }],
    ['front', 'off_center', o => { o.capture.opticalCenter.y = 0.424; }, o => { o.capture.opticalCenter.y = 0.425; }],
    ['side', 'off_center', o => { o.capture.opticalCenter.y = 0.626; }, o => { o.capture.opticalCenter.y = 0.625; }],
  ];
  for (const [view, reason, outside, boundary] of cases) {
    withheld(edit(view, outside), view, reason);
    assert.equal(edit(view, boundary).status, 'estimated', `${view} ${reason} boundary`);
  }
  assert.equal(RETAKE_GUIDANCE.too_close, 'Step back so head and ankles are inside the frame.');
  assert.equal(RETAKE_GUIDANCE.out_of_frame, 'Step back so head and ankles are inside the frame.');
  assert.match(RETAKE_GUIDANCE.not_level, /^Level the phone vertically/);
});

test('straight knees, upright torso, square front and a 90° side profile are required', () => {
  const edit = (view, change) => { const value = pair(consent); change(value[view].frames[0]); return vision(value); };
  const knee = deg => 0.1875 * Math.tan((180 - deg) / 2 * Math.PI / 180);
  withheld(edit('side', o => at(o, 'rightKnee', knee(164.9))), 'side', 'knees_bent');
  assert.equal(edit('side', o => at(o, 'rightKnee', knee(165.1))).status, 'estimated');
  withheld(edit('front', o => at(o, 'leftKnee', 0.07 + knee(164.9))), 'front', 'knees_bent');
  const lean = deg => 0.225 * Math.tan(deg * Math.PI / 180);
  withheld(edit('side', o => at(o, 'rightShoulder', lean(8.1))), 'side', 'leaning');
  assert.equal(edit('side', o => at(o, 'rightShoulder', lean(7.9))).status, 'estimated');
  // Shoulder width ÷ torso below 0.50 is not a square front view.
  withheld(edit('front', o => { at(o, 'leftShoulder', 0.0562); at(o, 'rightShoulder', -0.0562); }), 'front', 'not_facing');
  assert.equal(edit('front', o => { at(o, 'leftShoulder', 0.0563); at(o, 'rightShoulder', -0.0563); }).status, 'estimated');
  // A visible far shoulder more than 0.30 torso lengths away is not a profile.
  withheld(edit('side', o => at(o, 'leftShoulder', 0.0676)), 'side', 'not_side_on');
  assert.equal(edit('side', o => at(o, 'leftShoulder', 0.0674)).status, 'estimated');
  assert.equal(RETAKE_GUIDANCE.not_side_on, 'Turn 90° for a clean side profile.');
  withheld(edit('front', o => { o.joints.leftWrist.y = 0.45; }), 'front', 'arms_position');
  withheld(edit('front', o => at(o, 'leftElbow', 0.13)), 'front', 'arms_position');
});

test('capture geometry, people and landmarks abstain before any ratio is computed', () => {
  const edit = (view, change) => { const value = pair(consent); change(value[view].frames[0]); return vision(value); };
  for (const change of [
    o => { o.capture.widthPx = 719; o.capture.heightPx = Math.round(719 / ASPECT); o.aspectRatio = 719 / o.capture.heightPx; },
    o => { o.capture.zoomFactor = 2; }, o => { o.capture.zoomFactor = 0.5; }, o => { o.capture.lensType = 'other'; },
    o => { o.aspectRatio = 1; }, o => { o.capture.visionRevision = 0; },
  ]) withheld(edit('side', change), 'side', 'capture_geometry');
  withheld(edit('side', o => { o.capture.deviceModel = 'iPhone15,2'; }), 'pair', 'capture_geometry');
  withheld(edit('side', o => { o.capture.visionRevision = 2; }), 'pair', 'capture_geometry');
  const counts = (poseCount, personCount) => o => {
    for (const key of ['personAligned', 'aspectRatio', 'joints', 'confidence']) delete o[key];
    o.poseCount = poseCount; o.personCount = personCount;
  };
  withheld(edit('side', counts(0, 0)), 'side', 'no_person');
  withheld(edit('side', counts(1, 2)), 'side', 'multiple_people');
  withheld(edit('front', counts(2, 1)), 'front', 'multiple_people');
  withheld(edit('side', counts(1, 0)), 'side', 'uncertain_person');
  withheld(edit('front', o => { o.personAligned = false; }), 'front', 'uncertain_person');
  withheld(edit('front', o => { delete o.joints.leftElbow; }), 'front', 'missing_landmarks');
  withheld(edit('side', o => { delete o.joints.nose; }), 'side', 'missing_landmarks');
});

test('malformed envelopes are invalid, never a quiet estimate', () => {
  const edit = change => { const value = pair(consent); change(value); return vision(value); };
  for (const change of [
    v => { delete v.front.frames[0].capture; }, v => { v.side.frames[0].capture.extra = 1; }, v => { v.side.frames[0].capture.pitchDeg = null; },
    v => { v.side.frames[0].capture.motion = 'guessed'; }, v => { v.side.frames[0].capture.deviceModel = 'iPhone 16'; },
    v => { v.side.frames[0].capture.opticalCenter = { x: 0.5, y: 1.2 }; }, v => { v.front.frames[0].capture.widthPx = 1200.5; },
    v => { v.side.frames[0].joints.leftElbow = { x: 0.5, y: 0.3, confidence: 0.9 }; }, v => { v.front.frames[0].joints.nose.extra = 1; },
    v => { v.front.uri = 'unexpected'; }, v => { v.front.frames[0].uri = 'unexpected'; }, v => { v.side.view = 'front'; }, v => { v.leaseId = 'other'; },
    v => { v.front.frames[0].joints.leftHip.x = Infinity; }, v => { v.front.frames[0].personCount = '1'; },
  ]) assert.equal(edit(change), null);
  assert.equal(measurePhotoPair(pair(consent), { ...consent, sideFrameId: consent.frontFrameId }, false), null);
  assert.equal(observation('front').capture.motion, 'measured');
});

test('ranges widen with weaker landmarks and round outward to hundredths', () => {
  const limits = SCAN_LIMITS;
  assert.equal(limits.maxDisagreement, 0.03);
  assert.equal(limits.minScore, 0.8);
  const exact = proportionRange(0.6, 1);
  close(exact.low, 0.576, 'low'); close(exact.high, 0.624, 'high');
  assert.deepEqual(exact.display, { low: 0.57, high: 0.63 });
  // Values already on a hundredth stay there rather than widening by floating-point noise.
  assert.deepEqual(proportionRange(0.55 / 0.96, 1).display, { low: 0.55, high: 0.6 });
  const weaker = proportionRange(0.6, 0.8);
  assert.ok(weaker.high - weaker.low > exact.high - exact.low);
  assert.deepEqual(weaker.display, { low: 0.55, high: 0.65 });
});

test('saved proportions carry only displayed ranges and deterministic structural notes', () => {
  const estimate = vision(pair(consent, { score: 0.8, sideTorso: sideTorsoFor(0.63) }));
  assert.equal(bodyScanSaveInput(measurePhotoPair(pair(consent), consent, true), new Date()), null);
  const input = bodyScanSaveInput(estimate, new Date('2026-12-15T10:00:00.000Z'));
  assert.deepEqual(Object.keys(input).sort(), ['capture', 'confidence', 'consentedAt', 'disagreement', 'femurToTibiaRatio',
    'method', 'minimumConfidence', 'ranges', 'schema'].sort());
  assert.deepEqual(input.ranges.torsoToLeg, { value: 0.615, low: 0.55, high: 0.68 });
  assert.equal(input.consentedAt, '2026-12-15T10:00:00.000Z');
  assert.equal(input.schema, 'form.body-scan/v1');
  assert.equal(/joint|frame|photo|pixel|image/i.test(JSON.stringify(input)), false);

  const saved = { ...input, id: '7d9f0c7e-58a4-4c3f-9d2b-111111111111', createdAt: '2026-12-15T10:00:01.000Z' };
  const proportions = savedBodyProportions(saved);
  assert.deepEqual(proportions, {
    schema: 'form.body-proportions/v1', scanId: saved.id, savedAt: saved.createdAt,
    torsoToLegRange: { low: 0.55, high: 0.68 }, torsoToLegMidpoint: 0.615, femurToTibiaRatio: 1,
    shoulderToHip: input.ranges.shoulderToHip.value, upperArmToForearm: 1, armSpanToHeight: input.ranges.armSpanToHeight.value,
    confidence: 'medium', structuralNotes: proportions.structuralNotes,
  });
  // Wrist span ÷ height 0.857 widened at 0.80 confidence stays wholly below 0.95.
  assert.deepEqual(proportions.structuralNotes.map(note => note.id), ['short_arms']);
  assert.ok(Object.isFrozen(proportions) && Object.isFrozen(proportions.structuralNotes));
  const notes = (torso, femur, span) => structuralNotes({
    ranges: { torsoToLeg: torso, armSpanToHeight: span, shoulderToHip: torso, upperArmToForearm: torso },
    femurToTibiaRatio: femur,
  }).map(note => `${note.id}:${note.expectation}`);
  const r = (low, high) => ({ value: (low + high) / 2, low, high });
  assert.deepEqual(notes(r(0.5, 0.57), 1, r(0.9, 1)), ['long_legs_relative_to_torso:more_forward_torso_lean']);
  assert.deepEqual(notes(r(0.5, 0.58), 1, r(0.9, 1)), []);
  assert.deepEqual(notes(r(0.69, 0.75), 1.2, r(1.06, 1.1)), ['long_torso_relative_to_legs:more_upright_torso',
    'long_thigh_relative_to_shin:more_hip_travel', 'long_arms:shorter_pull']);
  assert.deepEqual(notes(r(0.6, 0.65), 0.9, r(0.85, 0.94)), ['long_shin_relative_to_thigh:more_knee_travel',
    'short_arms:longer_pull']);
});
