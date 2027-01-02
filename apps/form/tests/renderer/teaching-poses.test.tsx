// Every lesson movement is a body that could exist: bones keep their length and nothing sinks through the floor.
import { expect, test } from '@jest/globals';
import { foot, shin, thigh } from '../../src/movements/figure/athlete/kinematics';
import type { Point } from '../../src/movements/figure/athlete/contract';
import { clipOf, keepTeachClips, madeClips, phaseAt } from '../../src/teaching/figure/clips';

import { lessons } from '../../src/teaching/core/lessons';

keepTeachClips();
const far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
test.each(madeClips)('%s', (name) => {
  for (let i = 0; i <= 40; i += 1) { const pose = clipOf(name).pose(i / 40); for (const l of [pose.left, pose.right]) {
    expect(far(l.hip, l.knee)).toBeCloseTo(thigh, 1); expect(far(l.knee, l.ankle)).toBeCloseTo(shin, 1); expect(far(l.ankle, l.toe)).toBeCloseTo(foot, 1);
    for (const p of Object.values(l)) { expect(p.every(Number.isFinite)).toBe(true); expect(p[1]).toBeGreaterThan(0.005); }
  } }
});
test('a finger can stop a movement anywhere', () => { expect(phaseAt(0)).toBeCloseTo(0.03, 2); expect(phaseAt(1)).toBeCloseTo(0.47, 2); expect(phaseAt(0.5)).toBeCloseTo(0.25, 2); });
test('every step of every lesson has something to show, and every lesson says it is a draft', () => { for (const l of lessons) { expect([l.id, l.beats.length]).toEqual([l.id, l.steps.length]); expect(l.draft).toBe(true); expect(l.clinicianReview).toBe('not yet'); expect(l.stop.length).toBeGreaterThan(20); } });
