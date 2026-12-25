const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./load.cjs');
const scan = require('../../__tests__/scanFixture.cjs');

const { measurePhotoPair, SAMPLE_DEVICE_MODEL } = load('./analysis');
const { parseObservation, parseReading } = load('./observation');
const { bestFrame } = load('./estimate');
const { viewIssue, weakestLandmark } = load('./viewCheck');
const { BURST_FRAMES, MAX_STANDS } = load('./limits');
const { consent } = scan;
const vision = (value, options) => measurePhotoPair(value, consent, false, options);
const crop = { x: 120, y: 200, width: 1200, height: 1600, sourceWidthPx: 1440, sourceHeightPx: 1920 };
const intrinsics = { fx: 1400, fy: 1400, cx: 600, cy: 800 };
const joints3d = { space: 'root_relative', unit: 'm', joints: { root: { x: 0, y: 0, z: 0 }, topHead: { x: 0, y: 0.9, z: 0.01 } } };
const outline = { left: 0.05, right: 0.95, top: 0.1, bottom: 0.93 };
const rich = (view, changes = {}) => ({ ...scan.observation(view, { capture: { intrinsics, crop } }),
  joints3d, bodyHeightM: 1.8, heightEstimation: 'reference', outline, ...changes });

test('a burst with every optional field is accepted, frozen and kept in order', () => {
  const value = scan.pair(consent);
  value.front.frames = [1, 1, 2, 3].map(stand => rich('front', { stand }));
  assert.equal(vision(value).status, 'estimated');
  const parsed = parseObservation(rich('front'), 'front');
  assert.deepEqual(parsed.capture.intrinsics, intrinsics);
  assert.deepEqual(parsed.capture.crop, crop);
  assert.deepEqual(parsed.outline, outline);
  assert.deepEqual({ height: parsed.bodyHeightM, how: parsed.heightEstimation }, { height: 1.8, how: 'reference' });
  for (const part of [parsed, parsed.capture, parsed.capture.crop, parsed.capture.intrinsics, parsed.joints, parsed.joints3d.joints, parsed.outline]) {
    assert.ok(Object.isFrozen(part));
  }
  // The same fields are absent, not empty, when the phone cannot supply them.
  assert.deepEqual(['joints3d', 'bodyHeightM', 'heightEstimation', 'outline'].filter(key => key in parseObservation(scan.observation('front'), 'front')), []);
});

test('one malformed frame anywhere in a burst makes the whole reply invalid', () => {
  const edits = [
    f => { f.stand = 0; }, f => { f.stand = MAX_STANDS + 1; }, f => { delete f.stand; }, f => { f.path = '/x'; },
    f => { f.capture.intrinsics.fx = 0; }, f => { f.capture.intrinsics.extra = 1; }, f => { delete f.capture.intrinsics.cy; },
    // A crop outside the camera frame, an enlarged image and a stretched image were never captured that way.
    f => { f.capture.crop.x = 300; }, f => { f.capture.crop.width = 1100; }, f => { f.capture.crop.height = 1500; },
    f => { f.capture.crop.y = -1; }, f => { f.joints3d.space = 'camera'; }, f => { f.joints3d.joints.root.x = 9; },
    f => { f.joints3d.joints.nose = { x: 0, y: 0, z: 0 }; }, f => { delete f.heightEstimation; },
    f => { f.heightEstimation = 'guessed'; }, f => { f.bodyHeightM = 0; }, f => { delete f.joints3d; },
    f => { f.outline.left = 0.96; }, f => { f.outline.top = -0.1; }, f => { f.outline.mask = []; },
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

test('the clearest passing frame is measured, and a burst with none reports its most common problem', () => {
  const good = scan.observation('front', { score: 0.86 }), clear = scan.observation('front', { score: 0.97 });
  const dim = scan.observation('front', { score: 0.7 }), bent = structuredClone(good);
  bent.joints.leftWrist.y = 0.6;
  const parse = value => parseObservation(value, 'front');
  assert.equal(weakestLandmark(bestFrame([dim, good, clear, bent].map(parse))), 0.97);
  assert.equal(viewIssue(bestFrame([dim, bent, dim].map(parse))), 'low_confidence');
  const value = scan.pair(consent);
  value.front.frames = [bent, dim, bent];
  assert.deepEqual([vision(value).view, vision(value).reason], ['front', 'arms_position']);
  // One blink of a bad frame no longer costs a retake.
  value.front.frames = [bent, dim, good];
  assert.equal(vision(value).status, 'estimated');
});

test('the drawn simulator figure can only ever produce a sample', () => {
  const value = scan.pair(consent, { front: { capture: { deviceModel: SAMPLE_DEVICE_MODEL } }, side: { capture: { deviceModel: SAMPLE_DEVICE_MODEL } } });
  assert.equal(vision(value).source, 'synthetic');
  assert.equal(vision(scan.pair(consent)).source, 'vision');
});

test('a view passes live checks exactly when the estimator accepts it', () => {
  for (const view of ['front', 'side']) {
    assert.equal(viewIssue(parseObservation(scan.observation(view), view)), null);
    for (const [edit, reason] of [
      [o => { o.capture.rollDeg = 4; }, 'not_level'], [o => { o.joints.nose.y = 0.4; }, 'too_far'],
      [o => { o.joints.rightAnkle.confidence = 0.5; }, 'low_confidence'], [o => { o.capture.zoomFactor = 2; }, 'capture_geometry'],
    ]) {
      const value = scan.pair(consent); edit(value[view].frames[0]);
      const result = vision(value);
      assert.deepEqual([result.view, result.reason], [view, reason]);
      assert.equal(viewIssue(parseObservation(value[view].frames[0], view)), reason);
    }
  }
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
