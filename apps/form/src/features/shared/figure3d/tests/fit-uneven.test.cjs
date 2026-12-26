// Bodies no survey holds, to find where a fit breaks. Apart from the other fit tests because it takes long.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { files, header, ids, judge, off, run, uneven } = require('./fit-people.cjs');

test('bodies with every part up to 12% off are fitted, or say that they were not', () => {
  // A weight a few millimetres into the skin, or a wrist or a coach's range just past its limit. Anything else is a broken lift.
  const small = /^(skin|wrist-side|forearm|rotation|load-line|elbow-jolt|body-jolt|one-leg|range:\w+)$/, strained = [];
  for (const [i, body] of uneven(12).entries()) for (const id of ids) {
    const { exercise, failed } = run(id, body, {}); if (failed) { strained.push(`${id} not fitted`); continue; }
    const { faults } = judge(body, exercise); if (!faults.length) continue;
    assert.deepEqual(faults.filter(f => !small.test(f.code)), [], `${id}, body ${i}`); strained.push(`${id}: ${faults.map(f => f.detail).join(' ')}`);
  }
  assert.ok(strained.length <= 0.1 * 12 * ids.length, `${strained.length} lifts are strained: ${strained.join(' | ')}`);
});

test('one centimetre of body moves no joint more than three degrees', () => {
  const parts = ['thigh', 'shin', 'trunk', 'upper', 'fore', 'hand', 'foot', 'shoulders', 'hips'];
  for (const [heightCm, ankle, lifts] of [[178, 35, ids], [178, 20, ['deadlift']], [160, 22, ['back-squat', 'deadlift', 'reverse-lunge']]]) {
    const at = body => Object.fromEntries(lifts.map(id => { const { top, low } = run(id, body, { ankle }); return [id, [top, low]]; })), own = at(off(heightCm));
    for (const part of parts) for (const cm of [1, -1]) { const other = at(off(heightCm, part, cm)); for (const id of lifts) [0, 1].forEach(end => { for (const joint of ['ankle', 'knee', 'hip', 'elbow', 'lean']) { const by = Math.abs(other[id][end][joint] - own[id][end][joint]); assert.ok(by <= 3, `${id}, ${heightCm} cm, ${part} ${cm} cm: the ${joint} moves ${by.toFixed(2)} degrees`); } }); }
  }
});

test('the grip, chest contact and hanging weights clear the whole rep on uneven builds', () => {
  const { part } = require('./load-engine.cjs');
  const { buildOf } = part('fit/person'), { factorsOf, shapeBody } = part('fit/shape');
  const build = buildOf({ heightCm: 175, group: 'men' });
  build.parts.trunk.cm += 3; build.parts.upper.cm -= 2; build.parts.fore.cm -= 3;
  const cases = [
    ['deadlift', shapeBody(header, factorsOf(build, 'men')).body],
    ['bench-press', off(175, 'upper', -3)], ['back-squat', off(175, 'shoulders', -5)],
    ['overhead-press', off(175, 'fore', 4)], ['overhead-press', off(175, 'fore', -3)],
    ['bent-over-row', off(175, 'upper', 5)], ['biceps-curl', off(175, 'shoulders', -6)],
  ];
  for (const [id, body] of cases) {
    const { exercise, failed } = run(id, body, {});
    assert.equal(failed, undefined, id);
    assert.deepEqual(judge(body, exercise).found, [], id);
  }
});

test('a lunge can lower the swing without shortening the step or snapping the knee', () => {
  const body = off(152, 'foot', 5), id = 'reverse-lunge', { exercise, failed } = run(id, body, {});
  assert.equal(failed, undefined);
  const rear = files[id].feet.rear, fitted = exercise.feet.rear;
  assert.ok(fitted.lift > 0 && fitted.lift < rear.lift);
  assert.deepEqual(fitted.back, rear.back);
  assert.deepEqual(judge(body, exercise).found, []);
});

test('weights clear the legs and arms stay within reach on either figure', () => {
  const { part } = require('./load-engine.cjs');
  const female = require('../../../../../assets/figure/female/anatomy.json');
  const { buildOf } = part('fit/person'), { factorsOf, shapeBody } = part('fit/shape');
  const { createBody } = part('body'), { fitExercise } = part('fit/fit'), { parseExercise } = part('exercise');
  for (const [model, group, heightCm, more, id] of [
    [header, 'women', 152, {}, 'reverse-lunge'],
    [header, 'women', 152, { shoulders: -3, hips: 3 }, 'calf-raise'],
    [header, 'women', 160, { upper: 3, fore: -2 }, 'bent-over-row'],
    [female, 'women', 170, { hips: 4 }, 'reverse-lunge'],
    [female, 'women', 160, { upper: 2, fore: -2 }, 'bench-press'],
    [female, 'women', 170, { upper: -2, fore: 2 }, 'back-squat'],
    [female, 'women', 180, {}, 'back-squat'],
    [header, 'men', 175, { trunk: 5, upper: -3, fore: -3 }, 'romanian-deadlift'],
    [header, 'men', 175, { trunk: 5, upper: -3, fore: -3 }, 'deadlift'],
  ]) {
    const build = buildOf({ heightCm, group });
    for (const [name, cm] of Object.entries(more)) build.parts[name].cm += cm;
    const { body } = shapeBody(model, factorsOf(build));
    const { exercise, failed } = fitExercise(files[id], createBody(model), body);
    assert.equal(failed, undefined, id);
    assert.ok(parseExercise(exercise).ok, id);
    assert.deepEqual(judge(body, exercise).found, [], id);
  }
});

test('extra space at the thigh is bounded and only for hanging weights', () => {
  const { parseExercise } = require('./load-engine.cjs').part('exercise');
  const accepts = (file, space) => parseExercise({ ...file, hands: { ...file.hands, space } }).ok;
  for (const file of [files.deadlift, files['reverse-lunge']]) {
    assert.ok(accepts(file, 0.01));
    for (const value of [-0.01, NaN, 0.09]) assert.equal(accepts(file, value), false);
  }
  for (const id of ['back-squat', 'bent-over-row', 'push-up', 'biceps-curl']) assert.equal(accepts(files[id], 0.01), false, id);
});
