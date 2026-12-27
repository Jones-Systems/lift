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
const { LENGTH_AVERAGES, RETAKE_GUIDANCE, SCAN_LIMITS, estimateBodyScanFromFrames, formatRange, proportionRange, usedLength } = load('scan/bodyScan');
const { bodyScanSaveInput, savedBodyProportions } = load('scan/proportions');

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

test('a clean pair yields hand-computed ranges for all four ratios', () => {
  for (const variant of [{}, { mirror: true }, { capture: { widthPx: 1600, heightPx: 1200 } }]) {
    const value = pair(consent, { front: variant, side: variant });
    const result = vision(value);
    assert.equal(result.status, 'estimated', JSON.stringify(result));
    assert.equal(result.source, 'vision');
    assert.equal(result.basis, 'projected_2d');
    assert.equal(result.confidence, 'medium');
    close(result.minimumConfidence, 0.95, 'weakest');
    close(result.disagreement, 0, 'disagreement');
    // Half width = 1.28 × the error measured on the bench: 5.5, 11, 6 and 3% of the value.
    range(result, 'torsoToLeg', 0.6, 0.55776, 0.64224, '0.55–0.65');
    range(result, 'shoulderToHip', 0.2 / 0.14, 0.2 / 0.14 * 0.8592, 0.2 / 0.14 * 1.1408, '1.22–1.63');
    range(result, 'upperArmToForearm', 1, 0.9232, 1.0768, '0.92–1.08');
    range(result, 'armSpanToHeight', 0.6 / 0.7, 0.6 / 0.7 * 0.9616, 0.6 / 0.7 * 1.0384, '0.82–0.90');
    // Photos cannot tell people apart by thigh ÷ shin, so everyone gets the average.
    assert.equal(result.femurToTibiaRatio, 1.04);
    assert.equal('lengths' in result, false);
    assert.deepEqual(result.capture, { motion: 'measured', maxTiltDeg: 0.5,
      shortEdgePx: Math.min(variant.capture?.widthPx ?? 1200, variant.capture?.heightPx ?? 1600),
      lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 });
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.ranges) && Object.isFrozen(result.ranges.torsoToLeg));
    assert.equal(JSON.stringify(result).includes('joints'), false);
  }
});

test('the side view is checked but never changes a number', () => {
  const front = vision(pair(consent));
  for (const torso of [0.5, 0.569, 0.631, 0.7]) {
    assert.deepEqual(vision(pair(consent, { sideTorso: sideTorsoFor(torso) })), front);
  }
  assert.deepEqual(estimateBodyScanFromFrames([{ ...observation('front'), view: 'front' }], [], 'vision'), front);
  const bent = pair(consent); at(bent.side.frames[0], 'rightKnee', 0.05);
  withheld(vision(bent), 'side', 'knees_bent');
});

test('landmark scores never narrow a range or raise the confidence', () => {
  const [strong, weak] = [0.99, 0.41].map(score => vision(pair(consent, { score })));
  assert.deepEqual(strong.ranges, weak.ranges);
  assert.deepEqual([strong.confidence, weak.confidence], ['medium', 'medium']);
  close(weak.minimumConfidence, 0.41, 'reported score');
  const unmeasured = { capture: { motion: 'unavailable', pitchDeg: null, rollDeg: null } };
  assert.deepEqual(vision(pair(consent, { front: unmeasured, side: unmeasured })).capture, { motion: 'unavailable', maxTiltDeg: null,
    shortEdgePx: 1200, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 });
  // Without telemetry no tilt can be checked, so even an extreme recorded angle is impossible to supply.
  assert.equal(vision(pair(consent, { side: { capture: { motion: 'unavailable', pitchDeg: 9, rollDeg: null } } })), null);
});

test('landmark confidence is gated on the required near-side chain only', () => {
  const weak = (name, confidence, view = 'side') => {
    const value = pair(consent); value[view].frames[0].joints[name].confidence = confidence;
    for (const part of ['Shoulder', 'Hip', 'Knee', 'Ankle']) value.side.frames[0].joints['left' + part].confidence = 0.1;
    return vision(value);
  };
  const limit = SCAN_LIMITS.minScore;
  withheld(weak('rightHip', limit - 0.001), 'side', 'low_confidence');
  withheld(weak('nose', limit - 0.001), 'side', 'low_confidence');
  withheld(weak('leftWrist', limit - 0.001, 'front'), 'front', 'low_confidence');
  assert.equal(weak('rightHip', limit).status, 'estimated');
  // The far chain may be weak in a profile; it never lowers the reported confidence.
  close(weak('leftKnee', 0.1).minimumConfidence, 0.95, 'far chain ignored');
  // A left-facing profile uses the left chain.
  const left = pair(consent);
  for (const part of ['Shoulder', 'Hip', 'Knee', 'Ankle']) {
    left.side.frames[0].joints['left' + part].confidence = 0.95; left.side.frames[0].joints['right' + part].confidence = 0.3;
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
    ['front', 'out_of_frame', o => { o.joints.rightWrist.x = 0.009; }, o => { o.joints.rightWrist.x = 0.01; }],
    ['front', 'out_of_frame', o => { o.joints.leftWrist.x = 0.991; }, o => { o.joints.leftWrist.x = 0.99; }],
    ['side', 'out_of_frame', o => { o.joints.nose.x = 0.009; }, o => { o.joints.nose.x = 0.01; }],
    ['side', 'out_of_frame', o => { o.joints.nose.x = 0.991; }, o => { o.joints.nose.x = 0.99; }],
    ['side', 'too_far', o => { o.joints.nose.y = 0.9 - 0.399; }, o => { o.joints.nose.y = 0.9 - 0.4; }],
    ['side', 'too_close', o => { o.joints.nose.y = 0.9 - 0.851; }, o => { o.joints.nose.y = 0.9 - 0.85; }],
    ['front', 'off_center', o => { o.capture.opticalCenter.y = 0.324; }, o => { o.capture.opticalCenter.y = 0.325; }],
    ['side', 'off_center', o => { o.capture.opticalCenter.y = 0.726; }, o => { o.capture.opticalCenter.y = 0.725; }],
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

test('ranges come from the measured error and round outward to hundredths', () => {
  const exact = proportionRange(0.6, 0.05);
  close(exact.low, 0.5616, 'low'); close(exact.high, 0.6384, 'high');
  assert.deepEqual(exact.display, { low: 0.56, high: 0.64 });
  // Values already on a hundredth stay there rather than widening by floating-point noise.
  assert.deepEqual(proportionRange(0.5, 0.0625).display, { low: 0.46, high: 0.54 });
});

// A person of known build, 1.75 m tall, in front of a phone that is `tilt` off level and `away` metres from them.
// Each point is at the depth a standing person has it, so undoing tilt and distance must give back the drawn lengths.
const HEIGHT_CM = 175, FOCAL = 940;
function standing({ leg = 0.95, chain = 1.0, away = 2.4, pitch = 0, roll = 0, stand, lens = true } = {}) {
  const span = 0.87 * HEIGHT_CM / 100, ankle = 0.08, hip = ankle + span * leg / 1.75, knee = (ankle + hip) / 2, shoulder = 1.42;
  const reach = span * chain, half = 0.17, arm = (reach / 2 - half) / 2, depth = share => share * HEIGHT_CM / 100;
  const body = { nose: [0, ankle + span, depth(0.095)] };
  for (const [side, way] of [['left', 1], ['right', -1]]) {
    body[side + 'Shoulder'] = [way * half, shoulder, 0];
    body[side + 'Elbow'] = [way * (half + arm), shoulder, depth(-0.025)];
    body[side + 'Wrist'] = [way * (half + 2 * arm), shoulder, 0];
    body[side + 'Hip'] = [way * 0.09, hip, 0];
    body[side + 'Knee'] = [way * 0.09, knee, depth(-0.015)];
    body[side + 'Ankle'] = [way * 0.09, ankle, depth(-0.045)];
  }
  const p = pitch * Math.PI / 180, r = roll * Math.PI / 180, size = 1024, joints = {};
  for (const [name, [x, y, z]] of Object.entries(body)) {
    const up = y - 0.95, back = z - away;
    // World to phone: tip by pitch, then turn within the screen.
    const y1 = up * Math.cos(p) + back * Math.sin(p), z1 = -up * Math.sin(p) + back * Math.cos(p);
    const x2 = x * Math.cos(r) + y1 * Math.sin(r), y2 = -x * Math.sin(r) + y1 * Math.cos(r);
    joints[name] = { x: 0.5 + FOCAL * x2 / -z1 / size, y: 0.5 - FOCAL * y2 / -z1 / size, confidence: 0.6 };
  }
  const g = [-Math.sin(r) * Math.cos(p), -Math.cos(r) * Math.cos(p), Math.sin(p)], deg = 180 / Math.PI;
  return { view: 'front', personCount: 1, poseCount: 1, personAligned: true, aspectRatio: 1, joints, ...(stand ? { stand } : {}),
    capture: { ...observation('front').capture, widthPx: size, heightPx: size,
      pitchDeg: Math.atan2(g[2], -g[1]) * deg, rollDeg: Math.atan2(g[0], -g[1]) * deg,
      ...(lens ? { intrinsics: { fx: FOCAL, fy: FOCAL, cx: size / 2, cy: size / 2 } } : {}) } };
}
const scan = (frames, options = { heightCm: HEIGHT_CM }) => estimateBodyScanFromFrames(frames, [], 'vision', options);

// Distances to the front of the nose, ankles and wrists in the same 2.4 m setup. A positive sweep brings both
// wrists toward the camera, which increases their apparent separation even when the person's reach is unchanged.
function swept(sweep, stand = 1) {
  const frame = standing({ stand }), height = HEIGHT_CM / 100;
  frame.jointDepthM = { nose: 2.4 - 0.095 * height };
  for (const side of ['left', 'right']) {
    frame.jointDepthM[side + 'Ankle'] = 2.4 + 0.025 * height;
    frame.jointDepthM[side + 'Wrist'] = 2.4 - 0.015 * height - sweep;
    const wrist = frame.joints[side + 'Wrist'];
    wrist.x = 0.5 + (wrist.x - 0.5) * 2.4 / (2.4 - sweep);
    wrist.y = 0.5 + (wrist.y - 0.5) * 2.4 / (2.4 - sweep);
  }
  return frame;
}

test('surface depth corrects part of the perspective error in either direction, on arm span only', () => {
  const reference = scan([standing()]).lengths.armSpan.cm;
  for (const sweep of [0.10, -0.10]) {
    const frame = swept(sweep), plain = scan([{ ...frame, jointDepthM: undefined }]);
    const result = scan([frame]), { armSpan, hipToAnkle, depth, correction } = result.lengths;
    assert.equal(depth, 'lidar');
    assert.notEqual(correction.version, plain.lengths.correction.version);
    assert.equal(correction.testedOn, 'public_data');
    assert.ok(Math.abs(armSpan.cm - reference) < Math.abs(plain.lengths.armSpan.cm - reference));
    assert.ok(Math.abs(armSpan.cm / plain.lengths.armSpan.cm - (1 - 0.40 * sweep / 2.4)) < 0.001);
    assert.equal(armSpan.errorCm, plain.lengths.armSpan.errorCm);
    assert.deepEqual(hipToAnkle, plain.lengths.hipToAnkle);
    assert.deepEqual(result.ranges, plain.ranges);
    const saved = bodyScanSaveInput(result, new Date('2026-12-15T10:00:00.000Z'));
    assert.deepEqual(saved.lengths, result.lengths);
    assert.match(saved.lengths.correction.version, /^[A-Za-z0-9._-]{1,32}$/);
    assert.doesNotMatch(JSON.stringify(saved), /joint|photo|frame|wrist|nose|leftAnkle|rightAnkle/i);
  }
});

test('unusable depth leaves the full camera-only result alone, including its provenance', () => {
  const frame = swept(0.08), plain = scan([{ ...frame, jointDepthM: undefined }]);
  for (const part of Object.keys(frame.jointDepthM)) {
    for (const value of [undefined, NaN, Infinity, 0, 10, 4]) {
      assert.deepEqual(scan([{ ...frame, jointDepthM: { ...frame.jointDepthM, [part]: value } }]), plain);
    }
  }
  const scaled = Object.fromEntries(Object.entries(frame.jointDepthM).map(([k, v]) => [k, v * 2]));
  assert.deepEqual(scan([{ ...frame, jointDepthM: scaled }]), plain);
  assert.deepEqual(scan([frame], {}), scan([{ ...frame, jointDepthM: undefined }], {}));
  const bad = swept(0.08);
  bad.joints.leftWrist.confidence = 0.1;
  assert.deepEqual(scan([bad, standing()]), scan([standing()]));
});

test('a mixed scan corrects only the supported stand and never uses depth to rescue an implausible arm', () => {
  const first = swept(-0.09), second = standing({ stand: 2 });
  const both = scan([first, first, second]).lengths;
  assert.equal(both.depth, 'lidar');
  assert.ok(Math.abs(both.armSpan.cm - (scan([first]).lengths.armSpan.cm + scan([second]).lengths.armSpan.cm) / 2) <= 0.1);
  const wrong = standing({ chain: 1.3 });
  assert.deepEqual(scan([{ ...wrong, jointDepthM: swept(0.10).jointDepthM }]), scan([wrong]));
});

test('depth has a bounded effect and cannot invalidate a plausible arm reading', () => {
  const depth = swept(-0.18).jointDepthM;
  const plain = scan([standing()]).lengths.armSpan.cm;
  const capped = scan([{ ...standing(), jointDepthM: depth }]).lengths;
  assert.equal(capped.depth, 'lidar');
  assert.ok(Math.abs(capped.armSpan.cm / plain - 1.028) < 0.0005);
  const nearLimit = standing({ chain: 1.08 });
  assert.ok(scan([nearLimit]).lengths.armSpan);
  assert.deepEqual(scan([{ ...nearLimit, jointDepthM: depth }]), scan([nearLimit]));
});

test('tilt and distance are undone before a length is given', () => {
  const plain = scan([standing()]).lengths;
  assert.deepEqual(Object.keys(plain).sort(), ['armSpan', 'correction', 'depth', 'heightCm', 'hipToAnkle', 'method', 'rounds', 'shotsPerView']);
  assert.equal('insideLeg' in plain, false);
  for (const view of [{ away: 2 }, { away: 3 }, { pitch: 2.5 }, { pitch: -2.5 }, { roll: 2.5 }, { roll: -2, pitch: 2, away: 2 }]) {
    const result = scan([standing(view)]);
    assert.equal(result.status, 'estimated', JSON.stringify([view, result]));
    for (const id of ['armSpan', 'hipToAnkle']) {
      assert.ok(Math.abs(result.lengths[id].cm - plain[id].cm) <= 0.5, `${JSON.stringify(view)} ${id}: ${result.lengths[id].cm} ≠ ${plain[id].cm}`);
    }
  }
  // Longer limbs read longer, in proportion.
  const long = scan([standing({ leg: 0.97, chain: 1.03 })]).lengths;
  assert.ok(Math.abs(long.hipToAnkle.cm / plain.hipToAnkle.cm - 0.97 / 0.95) < 0.003 && Math.abs(long.armSpan.cm / plain.armSpan.cm - 1.03) < 0.003);
});

test('lengths need a typed height, lens data and level data', () => {
  assert.equal('lengths' in scan([standing()], {}), false);
  assert.equal('lengths' in scan([standing({ lens: false })]), false);
  const unlevel = standing(); unlevel.capture = { ...unlevel.capture, motion: 'unavailable', pitchDeg: null, rollDeg: null };
  assert.equal('lengths' in scan([unlevel]), false);
  for (const heightCm of [NaN, 0, 90, 260]) assert.equal('lengths' in scan([standing()], { heightCm }), false);
  // A reading nobody could have is a wrong reading, not a long arm. The other length still stands.
  const wrong = scan([standing({ chain: 1.3 })]);
  assert.equal(wrong.status, 'estimated');
  assert.deepEqual([wrong.lengths.armSpan, typeof wrong.lengths.hipToAnkle.cm], [undefined, 'number']);
});

test('frames of one stand count once, separate stands are averaged, and more stands lower the stated arm error', () => {
  const cm = frames => scan(frames).lengths.hipToAnkle.cm;
  const [short, long] = [cm([standing({ leg: 0.94 })]), cm([standing({ leg: 0.97 })])];
  // Nine frames of the first stand do not outvote one of the second, and one odd frame does not move its stand.
  const first = Array.from({ length: 9 }, (_, i) => standing({ leg: i ? 0.94 : 0.99, stand: 1 }));
  const both = scan([...first, standing({ leg: 0.97, stand: 2 })]);
  assert.ok(Math.abs(both.lengths.hipToAnkle.cm - (short + long) / 2) <= 0.1);
  assert.deepEqual([both.lengths.rounds, both.lengths.shotsPerView], [2, 9]);
  const single = scan([standing({ leg: 0.94 })]).lengths;
  assert.ok(both.lengths.armSpan.errorCm < single.armSpan.errorCm);
  // The pose model misplaces one person's hips the same way each time, so standing again says nothing more about the leg.
  assert.equal(both.lengths.hipToAnkle.errorCm, single.hipToAnkle.errorCm);
  // Rounds that differ too much mean one of them went wrong.
  const apart = [0.86, 1.02].map((leg, i) => standing({ leg, stand: i + 1 }));
  withheld(scan(apart), 'pair', 'views_disagree');
});

test('a refused frame is left out, and a view with none left gives its most common reason', () => {
  const good = standing(), blurred = standing(), bent = standing();
  blurred.joints.leftKnee = { ...blurred.joints.leftKnee, confidence: 0.1 };
  bent.joints.leftWrist = { ...bent.joints.leftWrist, y: bent.joints.leftWrist.y + 0.2 };
  assert.deepEqual(scan([blurred, good, bent]), scan([good]));
  // No height means only the full pose can produce ratios. With height the bent-arm frame still gives legs.
  withheld(scan([bent, blurred, blurred], {}), 'front', 'low_confidence');
  withheld(scan([bent, bent, blurred], {}), 'front', 'arms_position');
  assert.deepEqual(scan([bent, blurred, blurred]), scan([bent]));
  assert.deepEqual(scan([bent, bent, blurred]), scan([bent, bent]));
  withheld(scan([]), 'front', 'no_person');
});

test('a refused frame says nothing about how the scan was taken', () => {
  const good = scan([standing()]);
  const tipped = standing(); tipped.capture = { ...tipped.capture, pitchDeg: 12 };
  const small = standing(); small.capture = { ...small.capture, widthPx: 600, heightPx: 600 };
  const unlevel = standing(); unlevel.capture = { ...unlevel.capture, motion: 'unavailable', pitchDeg: null, rollDeg: null };
  unlevel.joints.leftKnee = { ...unlevel.joints.leftKnee, confidence: 0.1 };
  // The server refuses a scan with more than 3 degrees of tilt or a short edge under 720.
  for (const refused of [tipped, small, unlevel]) assert.deepEqual(scan([standing(), refused]).capture, good.capture);
});

test('shots per view stay within what the server keeps', () => {
  const frames = Array.from({ length: 3 * 25 }, (_, i) => standing({ stand: i % 3 + 1 }));
  assert.equal(scan(frames).lengths.shotsPerView, 25);
  assert.equal(scan(Array.from({ length: 70 }, () => standing())).lengths.shotsPerView, 60);
});

test('lengths are saved with the scan, and a scan without them still saves', () => {
  const save = result => bodyScanSaveInput(result, new Date('2026-12-15T10:00:00.000Z'));
  const estimate = scan([standing()]);
  assert.deepEqual(save(estimate).lengths, estimate.lengths);
  assert.equal('lengths' in save(scan([standing()], {})), false);
});

test('a length is used only as far as its error allows', () => {
  const { perCm, plusCm, spreadCm } = LENGTH_AVERAGES.hipToAnkle, average = perCm * HEIGHT_CM + plusCm;
  const used = errorCm => usedLength('hipToAnkle', { cm: average + 4, errorCm }, HEIGHT_CM);
  close(used(spreadCm).cm, average + 2, 'an error as large as the spread counts half');
  assert.ok(used(0.1).cm > average + 3.9 && used(10).cm < average + 0.3);
  const { cm, low, high } = used(spreadCm);
  close(high - cm, 1.2 * 1.28 * spreadCm * Math.sqrt(0.5), 'the leg range is widened'); close(cm - low, high - cm, 'even range');
  const arm = LENGTH_AVERAGES.armSpan, span = usedLength('armSpan', { cm: 180, errorCm: arm.spreadCm }, HEIGHT_CM);
  close(span.high - span.cm, 1.28 * arm.spreadCm * Math.sqrt(0.5), 'the arm range is not');
});

test('saved proportions carry only displayed ranges and never label a build', () => {
  const estimate = vision(pair(consent, { score: 0.8 }));
  assert.equal(bodyScanSaveInput(measurePhotoPair(pair(consent), consent, true), new Date()), null);
  const input = bodyScanSaveInput(estimate, new Date('2026-12-15T10:00:00.000Z'));
  assert.deepEqual(Object.keys(input).sort(), ['capture', 'confidence', 'consentedAt', 'disagreement', 'femurToTibiaRatio',
    'method', 'minimumConfidence', 'ranges', 'schema'].sort());
  assert.deepEqual(input.ranges.torsoToLeg, { value: 0.6, low: 0.55, high: 0.65 });
  assert.equal(input.consentedAt, '2026-12-15T10:00:00.000Z');
  assert.equal(input.schema, 'form.body-scan/v1');
  assert.equal(/joint|frame|photo|pixel|image/i.test(JSON.stringify(input)), false);

  const saved = { ...input, id: '7d9f0c7e-58a4-4c3f-9d2b-111111111111', createdAt: '2026-12-15T10:00:01.000Z' };
  const proportions = savedBodyProportions(saved);
  assert.deepEqual(proportions, {
    schema: 'form.body-proportions/v1', scanId: saved.id, savedAt: saved.createdAt,
    torsoToLegRange: { low: 0.55, high: 0.65 }, torsoToLegMidpoint: 0.6, femurToTibiaRatio: 1.04,
    shoulderToHip: input.ranges.shoulderToHip.value, upperArmToForearm: 1, armSpanToHeight: input.ranges.armSpanToHeight.value,
    confidence: 'medium',
  });
  assert.ok(Object.isFrozen(proportions));
});

test('only an otherwise usable front can give a screen-only leg estimate without arms', () => {
  const expected = scan([standing()]).lengths;
  for (const side of ['left', 'right']) {
    for (const change of [
      joints => { delete joints[side + 'Wrist']; },
      joints => { delete joints[side + 'Elbow']; delete joints[side + 'Wrist']; },
      joints => { joints[side + 'Elbow'].confidence = 0.39; },
      joints => { joints[side + 'Wrist'].y += 0.2; },
      joints => { joints[side + 'Elbow'].y += 0.1; },
    ]) {
      const frame = swept(0.08);
      change(frame.joints);
      const result = scan([frame]);
      const { armSpan, ...leg } = expected;
      assert.deepEqual(result, { status: 'leg_only', source: 'vision', lengths: leg });
      assert.ok(Object.isFrozen(result) && Object.isFrozen(result.lengths));
      assert.equal(bodyScanSaveInput(result, new Date()), null);
      const full = swept(-0.08, 2);
      assert.deepEqual(scan([frame, full]), scan([full]));
    }
    for (const part of ['Hip', 'Knee', 'Ankle']) {
      for (const bad of ['missing', 'weak', 'edge']) {
        const frame = standing(), name = side + part;
        delete frame.joints.leftElbow;
        if (bad === 'missing') delete frame.joints[name];
        if (bad === 'weak') frame.joints[name].confidence = 0.39;
        if (bad === 'edge') frame.joints[name].x = 0.009;
        assert.equal(scan([frame]).status, 'unable_to_assess', side + part + bad);
      }
    }
  }
});

test('a leg alone still needs scale, posture, person, camera, agreement and plausibility', () => {
  const partial = options => { const f = standing(options); delete f.joints.rightWrist; return f; };
  for (const change of [
    f => { f.poseCount = 2; }, f => { f.personCount = 0; }, f => { f.personAligned = false; },
    f => { f.capture.pitchDeg = 3.1; }, f => { f.capture.lensType = 'other'; },
    f => { f.capture.motion = 'unavailable'; }, f => { f.capture.opticalCenter.y = 0; },
    f => { f.joints.leftKnee.x += 0.06; }, f => { f.joints.leftShoulder.x = f.joints.rightShoulder.x; },
    f => { f.joints.leftShoulder.x += 0.1; f.joints.rightShoulder.x += 0.1; },
  ]) {
    const frame = partial(); change(frame);
    assert.equal(scan([frame]).status, 'unable_to_assess', change.toString());
  }
  for (const heightCm of [undefined, 134.9, 215.1, NaN]) withheld(scan([partial()], { heightCm }), 'front', 'missing_landmarks');
  for (const options of [{ lens: false }, { leg: 0.7 }]) withheld(scan([partial(options)]), 'front', 'missing_landmarks');
  const apart = [0.86, 1.02].map((leg, i) => partial({ leg, stand: i + 1 }));
  withheld(scan(apart), 'pair', 'views_disagree');
  const other = partial(); other.capture.visionRevision++;
  withheld(scan([partial(), other]), 'pair', 'capture_geometry');
  const side = { ...observation('side'), view: 'side' };
  delete side.joints.nose;
  withheld(estimateBodyScanFromFrames([partial()], [side], 'vision', { heightCm: 175 }), 'side', 'missing_landmarks');
  const full = [standing({ leg: 0.86, stand: 1 }), standing({ leg: 1.02, stand: 2 })];
  withheld(scan([...full, partial()]), 'pair', 'views_disagree');
  const both = [partial({ leg: 0.94, stand: 1 }), partial({ leg: 0.97, stand: 2 })];
  const result = scan([...Array(9).fill(both[0]), both[1]]);
  assert.deepEqual(result.lengths.hipToAnkle, scan([standing({ leg: 0.94, stand: 1 }), standing({ leg: 0.97, stand: 2 })]).lengths.hipToAnkle);
  assert.deepEqual([result.lengths.rounds, result.lengths.shotsPerView], [2, 9]);
});
