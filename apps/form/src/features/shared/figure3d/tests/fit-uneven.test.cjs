// Bodies no survey holds, to find where a fit breaks. Apart from the other fit tests because it takes long.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ids, judge, off, run, uneven } = require('./fit-people.cjs');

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
  for (const [heightCm, ankle, lifts] of [[178, 35, ids], [160, 22, ['back-squat', 'deadlift', 'reverse-lunge']]]) {
    const at = body => Object.fromEntries(lifts.map(id => { const { top, low } = run(id, body, { ankle }); return [id, [top, low]]; })), own = at(off(heightCm));
    for (const part of parts) for (const cm of [1, -1]) { const other = at(off(heightCm, part, cm)); for (const id of lifts) [0, 1].forEach(end => { for (const joint of ['ankle', 'knee', 'hip', 'elbow', 'lean']) { const by = Math.abs(other[id][end][joint] - own[id][end][joint]); assert.ok(by <= 3, `${id}, ${heightCm} cm, ${part} ${cm} cm: the ${joint} moves ${by.toFixed(2)} degrees`); } }); }
  }
});
