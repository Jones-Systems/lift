// Every lift on every body, whole reps through the full audit. Apart from the other fit tests because it takes the longest.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { bodies, ids, judge, run } = require('./fit-people.cjs');

test('every lift holds on every body', () => {
  for (const id of ids) for (const [name, body] of Object.entries(bodies)) assert.deepEqual(judge(body, run(id, body, {}).exercise).found, [], `${id}, ${name}`);
});

test('stiff ankles are never bent past their limit, at any moment, and the lift still holds', () => {
  for (const id of ['back-squat', 'reverse-lunge', 'deadlift']) for (const limit of [20, 14]) for (const [name, body] of Object.entries(bodies)) {
    const { exercise } = run(id, body, { ankle: limit }), { found, ankle } = judge(body, exercise);
    assert.deepEqual(found, [], `${id} at ${limit} degrees, ${name}`); assert.ok(ankle < limit + 0.6, `${id}, ${name}: the ankle reaches ${ankle.toFixed(1)} of ${limit}`);
  }
});
