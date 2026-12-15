const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');

function loadGeometry() {
  const filename = join(__dirname, '../capture/analysis.ts');
  const source = readFileSync(filename, 'utf8');
  const code = transpileCached(ts, filename, source, {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    throw new Error(`Unexpected geometry dependency ${name}`);
  }, mod, mod.exports);
  return mod.exports;
}

const { measurePhotoPair } = loadGeometry();
const consent = Object.freeze({
  purpose: 'on_device_ratios_v1', decision: 'allow', leaseId: 'synthetic-lease', operationId: 'synthetic-operation',
  frontFrameId: 'synthetic-front', sideFrameId: 'synthetic-side',
});
const measure = pair => measurePhotoPair(pair, consent, true);

// A 1000-unit-high grid with x measured from the midline and y up from the bottom.
// Names follow the subject. The subject's left arm is on the right in the unmirrored front view.
const frontAxes = {
  nose: [0, 900],
  leftShoulder: [90, 800], rightShoulder: [-90, 800],
  leftElbow: [210, 778], rightElbow: [-224, 800],
  leftWrist: [330, 800], rightWrist: [-326, 800],
  leftHip: [50, 500], rightHip: [-50, 500],
  leftKnee: [50, 300], rightKnee: [-50, 300],
  leftAnkle: [50, 100], rightAnkle: [-50, 100],
};
const sideAxes = {
  nose: [40, 900],
  leftShoulder: [12, 796], rightShoulder: [-12, 796],
  leftHip: [10, 496], rightHip: [-10, 496],
  leftKnee: [50, 298], rightKnee: [30, 298],
  leftAnkle: [10, 100], rightAnkle: [-10, 100],
};

// Model the normalized bridge payload. These tests exercise JS after the native y inversion.
function frame(view, { width = view === 'front' ? 750 : 500, mirror = false, scale = 1, dx = 0, dy = 0, edits } = {}) {
  const axes = view === 'front' ? frontAxes : sideAxes;
  const joints = {};
  for (const [name, [x, y]] of Object.entries({ ...axes, ...edits })) {
    const column = width / 2 + dx + scale * (mirror ? -x : x);
    const rowFromBottom = 500 + dy + scale * (y - 500);
    joints[name] = { x: column / width, y: 1 - rowFromBottom / 1000, confidence: 0.95 };
  }
  return {
    view, frameId: consent[view + 'FrameId'], aspectRatio: width / 1000, joints,
    poseCount: 1, personCount: 1, personAligned: true, confidence: 0.9,
  };
}

function pair(front, side) {
  return { leaseId: consent.leaseId, operationId: consent.operationId,
    front: frame('front', front), side: frame('side', side) };
}

// The slanted left arm segments are 22-120-122 triangles. Each side-view leg
// has two 40-198-202 triangles. Average arm lengths before dividing, torso ratios after.
const expected = {
  shoulderWidthToHipWidth: 180 / 100,
  upperArmToForearm: (122 + 134) / (122 + 102),
  wristSpanToNoseAnkle: 656 / 800,
  torsoToLeg: (300 / 400 + 300 / 404) / 2,
};

function assertEstimate(input, minimumConfidence = 0.9, confidence = 'high') {
  const result = measure(input);
  assert.equal(result?.status, 'estimated', JSON.stringify(result));
  const { ratios, ...metadata } = result;
  assert.deepEqual(metadata, { status: 'estimated', source: 'synthetic', basis: 'projected_2d',
    qualified: false, minimumConfidence, confidence });
  assert.deepEqual(Object.keys(ratios).sort(), Object.keys(expected).sort());
  for (const [name, value] of Object.entries(expected)) {
    assert.ok(Number.isFinite(ratios[name]) && Math.abs(ratios[name] - value) < 1e-12,
      `${name} expected ${value}, received ${ratios[name]}`);
  }
}

function assertRefusal(input, view, reason, message) {
  assert.deepEqual(measure(input), { status: 'unable_to_assess', view, reason }, message);
}

test('asymmetric pixel lengths survive independent aspect, zoom, translation and horizontal reflection', () => {
  assertEstimate(pair());
  assertEstimate(pair({ width: 1600, mirror: true, dx: 90 }, { width: 500, dx: 90 }));
  assertEstimate(pair({ width: 750, scale: 0.75 }, { width: 1500, scale: 0.8, mirror: true }));
  assertEstimate(pair({ width: 2500, scale: 0.57, mirror: true }, { width: 400, scale: 0.57, mirror: true }));
});

test('an unconverted bottom-left y axis in either view fails upright framing', () => {
  for (const view of ['front', 'side']) {
    const input = pair();
    for (const point of Object.values(input[view].joints)) point.y = 1 - point.y;
    assertRefusal(input, view, 'poor_framing');
  }
});

test('swapping one anatomical pair breaks the front chain even in a reflected image', () => {
  for (const joint of ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Ankle']) {
    const input = pair({ mirror: true });
    const j = input.front.joints;
    const left = 'left' + joint, right = 'right' + joint;
    [j[left], j[right]] = [j[right], j[left]];
    assertRefusal(input, 'front', 'misaligned', joint);
  }
});

test('front knees cannot cross or collapse between correctly labelled hips and ankles', () => {
  for (const x of [-8, 0]) {
    const edits = { leftKnee: [x, 300], rightKnee: [-x, 300] };
    assertRefusal(pair({ edits }), 'front', 'misaligned', `left knee x = ${x}`);
  }
});

test('contradictory profile knees cannot hide behind equal total leg lengths', () => {
  // With the same level hips and ankles, the two knees are a quarter of the standing span apart vertically.
  // One chain measures 98 + 298 and the other 298 + 98 even with a high score on every point.
  const edits = { leftKnee: [10, 398], rightKnee: [-10, 198] };
  assertRefusal(pair({}, { edits }), 'side', 'misaligned');
});

test('a folded arm cannot pass as extended just because both wrists are near shoulder height', () => {
  // Consecutive outward vectors (52, -38) and (52, 84) have a negative dot product.
  const edits = { leftElbow: [142, 762], rightElbow: [-142, 762], leftWrist: [194, 846], rightWrist: [-194, 846] };
  assertRefusal(pair({ edits }), 'front', 'misaligned');
});

test('reject clipped wrists, insufficient head or foot room, off-center, small and extreme-aspect views', () => {
  for (const [view, options] of [
    ['front', { width: 690 }], ['front', { width: 1200, dx: 161 }], ['front', { dy: 31 }],
    ['side', { dy: -51 }], ['side', { scale: 0.56 }], ['side', { width: 399 }], ['front', { width: 2501 }],
  ]) {
    const input = view === 'front' ? pair(options) : pair({}, options);
    assertRefusal(input, view, 'poor_framing', JSON.stringify(options));
  }
});

test('plausible individual views still need consistent scale, floor, center and projected proportions', () => {
  assertRefusal(pair({}, { scale: 0.89 }), 'pair', 'inconsistent_pair', 'scale');
  assertRefusal(pair({ dy: 40, scale: 0.9 }, { dy: -45, scale: 0.9 }), 'pair', 'inconsistent_pair', 'floor');
  assertRefusal(pair({}, { width: 1600, dx: 81 }), 'pair', 'inconsistent_pair', 'center');
  assertRefusal(pair({}, { edits: { leftHip: [10, 540], rightHip: [-10, 540] } }),
    'pair', 'inconsistent_pair', 'torso to leg');
  assertRefusal(pair({}, { edits: { leftHip: [30, 496], rightHip: [-30, 496] } }),
    'pair', 'inconsistent_pair', 'hip separation relative to front');
});

test('a missing or weak profile landmark withholds all ratios even when the other side is clear', () => {
  for (const name of ['leftShoulder', 'rightHip', 'leftKnee', 'rightAnkle']) {
    const input = pair();
    input.side.joints[name].confidence = 0.499;
    assertRefusal(input, 'side', 'low_confidence', name);
    delete input.side.joints[name];
    assertRefusal(input, 'side', 'missing_landmarks', name);
  }
});

test('the weakest accepted detector or landmark controls the score at both cutoffs', () => {
  const input = pair();
  input.front.confidence = 0.8;
  assertEstimate(input, 0.8, 'high');
  input.side.joints.rightKnee.confidence = 0.799;
  assertEstimate(input, 0.799, 'medium');
  input.side.confidence = 0.5;
  assertEstimate(input, 0.5, 'medium');
  input.front.joints.leftWrist.confidence = 0.499;
  assertRefusal(input, 'front', 'low_confidence');
});

test('ambiguous detections return no numbers and contradictory envelopes are invalid', () => {
  const input = pair();
  input.side.personAligned = false;
  assertRefusal(input, 'side', 'uncertain_person');
  input.side.personAligned = true;
  const { frameId, view } = input.front;
  for (const [poseCount, personCount, reason] of [
    [0, 1, 'uncertain_person'], [2, 0, 'multiple_people'], [0, 2, 'multiple_people'], [0, 0, 'no_person'],
  ]) {
    input.front = { frameId, view, poseCount, personCount };
    assertRefusal(input, 'front', reason);
    input.front.joints = {};
    assert.equal(measure(input), null);
  }
});

test('invalid coordinates and scales cannot be hidden by a retakable failure in the other view', () => {
  for (const corrupt of [
    frame => { frame.aspectRatio = 0; }, frame => { frame.aspectRatio = Infinity; },
    frame => { frame.joints.leftKnee.x = -0.001; }, frame => { frame.joints.nose.y = 1.001; },
    frame => { frame.joints.rightHip.y = NaN; }, frame => { frame.joints.leftAnkle.confidence = null; },
  ]) {
    const input = pair();
    delete input.front.joints.rightWrist;
    corrupt(input.side);
    assert.equal(measure(input), null);
  }
});
