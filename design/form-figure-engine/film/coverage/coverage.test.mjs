import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFor, conditions, motion, panel, shot, tasks } from './panel.mjs';

const profile = id => panel.find(p => p.id === id);

test('each group has isolated contrasts before varying correlated dimensions', () => {
  assert.equal(new Set(panel.map(p => p.id)).size, 36);
  for (const group of ['women', 'men']) {
    const get = name => profile(group + '/' + name);
    const base = get('median'), usual = buildFor(base).parts;
    assert.ok(get('short').heightCm < base.heightCm && base.heightCm < get('tall').heightCm);
    assert.ok(get('light').kg < base.kg && base.kg < get('heavy').kg);
    for (const [axis, parts] of Object.entries({ arm: ['upper', 'fore'], leg: ['thigh', 'shin'], trunk: ['trunk'] })) {
      for (const direction of [-1, 1]) {
        const contrast = get(axis + (direction < 0 ? '-' : '+'));
        assert.equal(contrast.heightCm, base.heightCm);
        const changed = buildFor(contrast).parts;
        for (const key of Object.keys(usual)) {
          assert.equal(Math.sign(changed[key].cm - usual[key].cm), parts.includes(key) ? direction : 0);
        }
      }
    }
    assert.notEqual(buildFor(get('older-ankle')).parts.trunk.cm, buildFor(get('older-ankle')).parts.trunk.usual);
    assert.deepEqual(motion(base, 'squat'), motion(get('age-control'), 'squat'));
  }
});

test('every planned motion fits, with a real turn, the requested cap and distinct heel controls', () => {
  // The solver fits knots and allows 0.6° between them. Pin the actual 25-sample
  // extrema as the references, including the overshoot beyond a requested 18°.
  const peaks = { 'men/ankle': 18.08136, 'men/older-ankle': 18.06252,
    'women/ankle': 18.11222, 'women/older-ankle': 18.08340 };
  for (const p of panel) for (const task of tasks) {
    const clip = motion(p, task);
    const id = p.id + '/' + task;
    assert.equal(clip.failed, undefined, id);
    const { truth, world } = clip;
    assert.equal(truth.heel, task === 'rise', id);
    if (task === 'squat' && p.ankle) assert.ok(Math.abs(truth.ankle - peaks[p.id]) < .00001, id);
    if (task === 'rdl' && p.hinge) assert.ok(truth.hip <= p.hinge + .1, id);
    const heights = world.map(x => x.load[1]);
    assert.ok(Math.max(...heights) - Math.min(...heights) > .04, id);
    assert.ok(Math.abs(heights[0] - heights.at(-1)) < 1e-8, id);
    const { input, truth: side } = shot(clip, 'side');
    assert.ok(side.clear && side.coreClear, id);
    assert.ok(input.bar.every(p => p.confidence === 1), id);
    assert.ok(Object.values(side).every(v => typeof v === 'boolean' || Number.isFinite(v)), id);
  }
});

test('camera and tracker changes preserve the underlying lift', () => {
  const clip = motion(profile('men/tall-heavy'), 'overhead_press');
  const [side, absent, noisy, yaw, close] = conditions.map(c => shot(clip, c));
  assert.deepEqual(absent.input.frames, side.input.frames);
  assert.equal(absent.input.bar, undefined);
  assert.deepEqual(noisy.input.bar, side.input.bar);
  assert.notDeepEqual(noisy.input.frames, side.input.frames);
  assert.equal(yaw.truth.clear, false);
  assert.equal(close.truth.clear, false);
  assert.equal(close.truth.coreClear, true);
  assert.ok(close.input.bar.some(p => !p.confidence));
  for (const other of [absent, noisy, yaw, close]) assert.equal(other.truth.elbow, side.truth.elbow);
});
