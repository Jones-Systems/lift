const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const scan = require('../../__tests__/scanFixture.cjs');

const { measurePhotoPair, SAMPLE_DEVICE_MODEL } = load('./analysis');
const { parseObservation, parseReading } = load('./observation');
const { viewIssue } = load('./viewCheck');
const { BURST_FRAMES, MAX_STANDS } = load('./limits');
const { SCAN_LIMITS } = load('../scan/bodyScan');
const { consent } = scan;
const vision = (value, options) => measurePhotoPair(value, consent, false, options);
const crop = { x: 120, y: 200, width: 1200, height: 1600, sourceWidthPx: 1440, sourceHeightPx: 1920 };
const intrinsics = { fx: 1400, fy: 1400, cx: 600, cy: 800 };
const rich = (view, changes = {}) => ({ ...scan.observation(view, { capture: { intrinsics, crop } }),
  jointDepthM: { nose: 2.98 }, ...changes });

test('a burst with every optional field is accepted, frozen and kept in order', () => {
  const value = scan.pair(consent);
  value.front.frames = [1, 1, 2, 3].map(stand => rich('front', { stand }));
  assert.equal(vision(value).status, 'estimated');
  const parsed = parseObservation(rich('front'), 'front');
  assert.deepEqual(parsed.capture.intrinsics, intrinsics);
  assert.deepEqual(parsed.capture.crop, crop);
  assert.deepEqual(parsed.jointDepthM, { nose: 2.98 });
  for (const part of [parsed, parsed.capture, parsed.capture.crop, parsed.capture.intrinsics, parsed.joints, parsed.jointDepthM]) {
    assert.ok(Object.isFrozen(part));
  }
  // The field is absent, not empty, when the phone cannot supply them.
  assert.equal('jointDepthM' in parseObservation(scan.observation('front'), 'front'), false);
});

test('one malformed frame anywhere in a burst makes the whole reply invalid', () => {
  const edits = [
    f => { f.stand = 0; }, f => { f.stand = MAX_STANDS + 1; }, f => { delete f.stand; }, f => { f.path = '/x'; },
    f => { f.capture.intrinsics.fx = 0; }, f => { f.capture.intrinsics.extra = 1; }, f => { delete f.capture.intrinsics.cy; },
    // A crop outside the camera frame, an enlarged image and a stretched image were never captured that way.
    f => { f.capture.crop.x = 300; }, f => { f.capture.crop.width = 1100; }, f => { f.capture.crop.height = 1500; },
    // Apple's 3D pose is the same for everyone, so Form neither asks for it nor accepts it.
    f => { f.capture.crop.y = -1; }, f => { f.joints3d = {}; },
    f => { f.jointDepthM.nose = 0; }, f => { f.jointDepthM.nose = 11; }, f => { f.jointDepthM.tail = 3; }, f => { f.jointDepthM = []; },
  ];
  for (const edit of edits) {
    const value = scan.pair(consent), bad = structuredClone(rich('front'));
    edit(bad);
    value.front.frames = [rich('front'), bad];
    assert.equal(vision(value), null, edit.toString());
  }
  for (const frames of [[], null, {}, Array.from({ length: MAX_STANDS * BURST_FRAMES + 1 }, () => scan.observation('front')),
    // Frames out of order would let one stand stand in for another.
    [{ ...scan.observation('front'), stand: 2 }, scan.observation('front')]]) {
    const value = scan.pair(consent); value.front.frames = frames;
    assert.equal(vision(value), null);
  }
});

test('every passing frame of both rounds is measured, and a burst with none reports its most common problem', () => {
  const good = scan.observation('front', { score: 0.86 });
  const dim = scan.observation('front', { score: SCAN_LIMITS.minScore - 0.1 }), bent = structuredClone(good);
  bent.joints.leftWrist.y = 0.6;
  const value = scan.pair(consent);
  value.front.frames = [bent, dim, bent];
  assert.deepEqual([vision(value).view, vision(value).reason], ['front', 'arms_position']);
  // One blink of a bad frame no longer costs a retake.
  value.front.frames = [bent, dim, good];
  assert.equal(vision(value).status, 'estimated');
  // The rounds are averaged, however many frames each has.
  const round = (stand, torso, frames) => Array.from({ length: frames }, () => ({ ...scan.observation('front', { torso }), stand }));
  value.front.frames = [...round(1, 0.225, 9), ...round(2, 0.234, 3)];
  assert.ok(Math.abs(vision(value).ranges.torsoToLeg.value - (0.6 + 0.624) / 2) < 1e-6);
});

test('the drawn simulator figure can only ever produce a sample', () => {
  const value = scan.pair(consent, { front: { capture: { deviceModel: SAMPLE_DEVICE_MODEL } }, side: { capture: { deviceModel: SAMPLE_DEVICE_MODEL } } });
  assert.equal(vision(value).source, 'synthetic');
  assert.equal(vision(scan.pair(consent)).source, 'vision');
});

test('lengths need the height, the lens and a level reading, and count the rounds the camera sent', () => {
  const lens = { fx: 2250, fy: 2250, cx: 600, cy: 800 };
  const send = (capture, options) => {
    const value = scan.pair({ ...consent, sideFrameId: null });
    value.front.frames = [1, 1, 1, 2, 2].map(stand => ({ ...scan.observation('front', { capture }), stand }));
    return measurePhotoPair(value, { ...consent, sideFrameId: null }, false, options);
  };
  const { lengths } = send({ intrinsics: lens }, { heightCm: 175 });
  assert.deepEqual([lengths.heightCm, lengths.rounds], [175, 2]);
  assert.ok(lengths.hipToAnkle.cm > 0);
  for (const [capture, options] of [[{ intrinsics: lens }, {}], [{}, { heightCm: 175 }], [{ intrinsics: lens }, { heightCm: 134 }],
    [{ intrinsics: lens, motion: 'unavailable', pitchDeg: null, rollDeg: null }, { heightCm: 175 }]]) {
    const result = send(capture, options);
    assert.deepEqual([result.status, 'lengths' in result], ['estimated', false]);
  }
});

test('a view passes live checks exactly when the estimator accepts it', () => {
  for (const view of ['front', 'side']) {
    assert.equal(viewIssue(parseObservation(scan.observation(view), view)), null);
    for (const [edit, reason] of [
      [o => { o.capture.rollDeg = 4; }, 'not_level'], [o => { o.joints.nose.y = 0.9 - SCAN_LIMITS.minBodySpan + 0.01; }, 'too_far'],
      [o => { for (const side of ['left', 'right']) o.joints[side + 'Ankle'].confidence = SCAN_LIMITS.minScore - 0.01; }, 'low_confidence'], [o => { o.capture.zoomFactor = 2; }, 'capture_geometry'],
    ]) {
      const value = scan.pair(consent); edit(value[view].frames[0]);
      const result = vision(value);
      assert.deepEqual([result.view, result.reason], [view, reason]);
      assert.equal(viewIssue(parseObservation(value[view].frames[0], view)), reason);
    }
  }
});

test('a front-only scan is measured from the front alone and refuses a side view it did not ask for', () => {
  const alone = { ...consent, sideFrameId: null };
  // Real poses are never perfectly straight, so the front's own lengths must survive exactly.
  const front = scan.observation('front', { score: 0.9, torso: 0.21 });
  front.joints.leftKnee.x += 0.01; front.joints.rightAnkle.x -= 0.008;
  const reply = { ...scan.pair(alone), front: { ...scan.pair(alone).front, frames: [front] } };
  const result = measurePhotoPair(reply, alone, false);
  const at = name => [front.joints[name].x * front.aspectRatio, front.joints[name].y];
  const span = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
  const leg = ['left', 'right'].reduce((sum, s) => sum + span(`${s}Hip`, `${s}Knee`) + span(`${s}Knee`, `${s}Ankle`), 0) / 2;
  assert.equal(result.status, 'estimated');
  assert.ok(Math.abs(result.ranges.torsoToLeg.value - 0.21 / leg) < 1e-9);
  assert.ok(result.disagreement < 1e-9);
  assert.equal(measurePhotoPair(scan.pair(consent), alone, false), null);
  assert.equal(measurePhotoPair(reply, consent, false), null);
  const unclear = structuredClone(reply); delete unclear.front.frames[0].joints.leftHip;
  assert.deepEqual([measurePhotoPair(unclear, alone, false).view, measurePhotoPair(unclear, alone, false).reason], ['front', 'missing_landmarks']);
});

test('a live reading belongs to one exact lease operation, view and shape', () => {
  const owner = { leaseId: 'lease', operationId: 'operation' };
  const reading = { ...owner, view: 'side', sequence: 4, held: true, observation: scan.observation('side') };
  assert.deepEqual([parseReading(reading, owner, 'side').sequence, parseReading(reading, owner, 'side').held], [4, true]);
  for (const change of [{ leaseId: 'old' }, { operationId: 'old' }, { view: 'front' }, { sequence: -1 }, { sequence: 1.5 },
    { held: 'yes' }, { extra: 1 }, { observation: null }]) {
    assert.equal(parseReading({ ...reading, ...change }, owner, 'side'), null, JSON.stringify(Object.keys(change)));
  }
  assert.equal(parseReading(reading, owner, 'front'), null);
});
