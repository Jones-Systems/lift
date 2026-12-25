import assert from 'node:assert/strict';
import test from 'node:test';
import { E1RM_MAX_REPS, brzycki, epley, estimateOneRepMax } from '../../src/training-stats/e1rm.js';

// Hand-computed Epley values for 100 kg: 100 × (1 + reps ÷ 30), rounded to 0.01 kg; one rep is the weight.
const epleyTable: [number, number][] = [
  [1, 100], [2, 106.67], [3, 110], [4, 113.33], [5, 116.67], [6, 120],
  [7, 123.33], [8, 126.67], [9, 130], [10, 133.33], [11, 136.67], [12, 140],
];

test('Epley matches the hand-computed table for 1 to 12 repetitions', () => {
  for (const [reps, expected] of epleyTable) assert.equal(epley(100, reps), expected, `${reps} reps`);
  assert.equal(epley(62.5, 5), 72.92);
  assert.equal(estimateOneRepMax, epley, 'responses use Epley');
});

test('above the rep cap, or for invalid input, the estimate is null', () => {
  assert.equal(E1RM_MAX_REPS, 12);
  for (const reps of [13, 20, 100, 0, -1, 2.5]) assert.equal(epley(100, reps), null, `${reps} reps`);
  for (const weight of [Number.NaN, Number.POSITIVE_INFINITY, -5]) assert.equal(epley(weight, 5), null);
  assert.equal(epley(0, 5), 0, 'an unloaded set estimates zero');
});

test('Brzycki stays within four percent of Epley up to ten repetitions', () => {
  assert.equal(brzycki(100, 1), 100);
  assert.equal(brzycki(100, 10), 133.33);
  assert.equal(brzycki(100, 13), null);
  for (let reps = 1; reps <= 10; reps++) {
    const a = epley(100, reps)!, b = brzycki(100, reps)!;
    assert.ok(Math.abs(a - b) / a <= 0.04, `${reps} reps: ${a} vs ${b}`);
  }
});
