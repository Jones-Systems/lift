import { expect, test } from '@jest/globals';
import anatomy from '../../assets/figure/anatomy.json';
import { createMovement, type MoveId } from '../../src/coreLab/athlete3d/moves';
import { layTrail } from '../../src/coreLab/pieces/trail';
import { createBody, type AnatomyHeader } from '../../src/features/shared/figure3d/body';
import { sampleTrack, STRIDE } from '../../src/features/shared/figure3d/track';

test('the trail moves an equal share of the way to the next exercise for each set', () => {
  const { marks, stops } = layTrail([3, 2, 2], 346, 24);
  expect(marks).toHaveLength(4);
  expect(stops).toHaveLength(8);
  expect(stops[1] - marks[0]).toBeCloseTo((marks[1] - marks[0]) / 3);
  expect(stops[3]).toBeCloseTo(marks[1]);
  expect(stops[5]).toBeCloseTo(marks[2]);
  expect(stops[7]).toBeCloseTo(346 - 12);
});

test('marks never overlap on a small phone, even when one-set exercises sit between long ones', () => {
  const { marks } = layTrail([1, 1, 1, 5, 5, 5, 5, 5], 288, 20);
  marks.slice(1).forEach((x, i) => expect(x - marks[i]).toBeGreaterThanOrEqual(20));
});

const moves: MoveId[] = ['squat', 'goblet', 'wallpush', 'press', 'row', 'bridge', 'calf', 'deadbug', 'hinge', 'curl', 'push', 'breathe', 'cheer'];
const body = createBody(anatomy as unknown as AnatomyHeader);

test.each(moves)('the turnable athlete can do %s and comes back to where it began', id => {
  const { track } = createMovement(body, id);
  const first = new Float32Array(track.row), last = new Float32Array(track.row), middle = new Float32Array(track.row);
  sampleTrack(track, 0, first);
  sampleTrack(track, 0.5, middle);
  sampleTrack(track, 0.9999, last);
  expect([...first, ...middle, ...last].every(Number.isFinite)).toBe(true);
  // Every bone ends a repeat within a centimetre of where the next one starts, so the loop has no jump.
  for (let bone = 0; bone < track.bones; bone++) {
    for (let axis = 4; axis < STRIDE; axis++) expect(Math.abs(first[bone * STRIDE + axis] - last[bone * STRIDE + axis])).toBeLessThan(0.01);
  }
});
