import { describe, expect, test } from '@jest/globals';
import type { Limb, Movement, Point, Pose } from '../../src/journeys/athlete/contract';
import { clips } from '../../src/journeys/athlete/poses';

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const joints = (p: Pose) => [
  p.head, p.neck, p.ribcage, p.pelvis, ...Object.values(p.left), ...Object.values(p.right),
];
const lengths = (l: Limb) => [
  distance(l.hip, l.knee), distance(l.knee, l.ankle), distance(l.ankle, l.toe),
  distance(l.shoulder, l.elbow), distance(l.elbow, l.wrist), distance(l.wrist, l.grip),
];
const bones = (p: Pose) => [
  ...lengths(p.left), ...lengths(p.right), distance(p.left.hip, p.right.hip),
  distance(p.left.shoulder, p.right.shoulder), distance(p.neck, p.head),
  distance(p.pelvis, p.ribcage), distance(p.ribcage, p.right.shoulder),
];

function planted(movement: Movement, { left, right, head, pelvis }: Pose): Point[] {
  const feet = [left.toe, left.ankle, right.toe, right.ankle];
  const hands = [left.grip, left.wrist, right.grip, right.wrist];
  switch (movement) {
    case 'calf-raise': return [left.toe, right.toe];
    case 'push-up': return [left.toe, right.toe, ...hands];
    case 'forearm-plank': return [left.toe, right.toe, ...hands, left.elbow, right.elbow];
    case 'wall-push-up': return [...feet, ...hands];
    case 'supported-row': return [...feet, left.knee, left.grip, left.wrist];
    case 'floor-press': return [...feet, head, pelvis, left.shoulder, right.shoulder];
    case 'glute-bridge': return [...feet, head, ...hands, left.shoulder, right.shoulder];
    case 'dead-bug': return [head, pelvis, left.shoulder, right.shoulder, left.knee, right.grip];
    default: return feet;
  }
}

const paired: Movement[] = ['floor-press', 'dumbbell-hinge', 'overhead-press', 'bicep-curl'];
const movements = Object.keys(clips) as Movement[];

describe('journey movement geometry', () => {
  test('all clips share one adult skeleton at the same scale', () => {
    expect(movements).toHaveLength(14);
    const setup = clips['bodyweight-squat'].pose(0);
    expect(setup.head[1]).toBeCloseTo(1.64, 1);
    expect(distance(setup.left.hip, setup.right.hip)).toBeCloseTo(0.19);
    expect(distance(setup.left.shoulder, setup.right.shoulder)).toBeCloseTo(0.38);
    expect(lengths(setup.left).map(n => Math.round(1000 * n))).toEqual([435, 422, 194, 305, 256, 85]);
  });

  test.each(movements)('%s loops, retains lengths and holds its contacts through both strokes', movement => {
    const { pose } = clips[movement];
    const setup = pose(0);
    const fixed = planted(movement, setup);
    const reference = bones(clips['bodyweight-squat'].pose(0));
    expect(pose(1)).toEqual(setup);
    expect(pose(0.99)).toEqual(setup);
    expect(pose(0.49)).toEqual(pose(0.51));
    expect(pose(0.5)).not.toEqual(setup);
    let previous = joints(setup);
    let drift = 0, step = 0, lengthError = 0, lowest = Infinity, gazeError = 0;
    for (let i = 0; i <= 128; i++) {
      const current = pose(i / 128);
      const points = joints(current);
      step = Math.max(step, ...points.map((p, j) => distance(p, previous[j])));
      lowest = Math.min(lowest, ...points.map(p => p[1]));
      drift = Math.max(drift, ...planted(movement, current).map((p, j) => distance(p, fixed[j])));
      lengthError = Math.max(lengthError, ...bones(current).map((n, j) => Math.abs(n - reference[j])));
      gazeError = Math.max(gazeError, Math.abs(Math.hypot(...current.forward) - 1));
      previous = points;
    }
    expect(step).toBeLessThan(0.035);
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(drift).toBeLessThan(1e-9);
    expect(lengthError).toBeLessThan(1e-9);
    expect(gazeError).toBeLessThan(1e-9);
  });

  test('weights stay in the correct palms and clear the floor', () => {
    for (const movement of movements) {
      for (const phase of [0, 0.16, 0.31, 0.5, 0.64, 0.84]) {
        const { left, right, weights } = clips[movement].pose(phase);
        if (movement === 'goblet-squat') {
          expect(weights).toHaveLength(1);
          const [{ axis, center }] = weights;
          expect(axis).toEqual([0, 1, 0]);
          expect(center[2]).toBeCloseTo(0);
          for (const { grip } of [left, right]) {
            expect(grip[0]).toBeCloseTo(center[0]);
            expect(grip[1] - center[1]).toBeCloseTo(0.097);
            expect(Math.abs(grip[2])).toBeCloseTo(0.07);
          }
        } else {
          const grips = paired.includes(movement) ? [left.grip, right.grip]
            : movement === 'supported-row' ? [right.grip] : [];
          expect(weights.map(w => w.center)).toEqual(grips);
        }
        for (const { axis, center } of weights) {
          expect(Math.hypot(...axis)).toBeCloseTo(1, 8);
          expect(center[1]).toBeGreaterThan(0.136);
        }
      }
    }
  });

  test('support points actually meet the bench, wall and mat', () => {
    const row = clips['supported-row'].pose(0);
    const bench = row.support!;
    const surface = bench.center[1] + bench.size[1] / 2;
    for (const contact of [row.left.grip, row.left.knee, row.left.toe]) {
      expect(Math.abs(contact[0] - bench.center[0])).toBeLessThan(bench.size[0] / 2);
      expect(Math.abs(contact[2] - bench.center[2])).toBeLessThan(bench.size[2] / 2);
    }
    expect(row.left.grip[1] - surface).toBeCloseTo(0.023);
    expect(row.left.knee[1] - surface).toBeCloseTo(0.058);
    expect(row.right.toe[1]).toBeLessThan(0.03);
    expect(Math.abs(row.right.grip[0] - row.right.shoulder[0])).toBeLessThan(0.05);
    const wall = clips['wall-push-up'].pose(0.5);
    const face = wall.support!.center[0] - wall.support!.size[0] / 2;
    for (const side of ['left', 'right'] as const) {
      expect(face - wall[side].grip[0]).toBeCloseTo(0.023);
      expect(wall[side].wrist[0] - wall[side].elbow[0]).toBeGreaterThan(0.17);
      expect(clips['push-up'].pose(0)[side].grip[1]).toBeCloseTo(0.023);
      expect(clips['forearm-plank'].pose(0)[side].elbow[1]).toBeCloseTo(0.05);
      expect(clips['floor-press'].pose(0)[side].elbow[1]).toBeCloseTo(0.047);
    }
    expect(face - wall.head[0]).toBeGreaterThan(0.12);
  });

  test('the midpoint shows the intended exercise and load path', () => {
    const midpoint = (movement: Movement) => clips[movement].pose(0.5);
    for (const name of ['goblet-squat', 'bodyweight-squat'] as const) {
      const { pelvis, right } = midpoint(name);
      expect(pelvis[1]).toBeLessThan(right.knee[1] + 0.02);
    }
    expect(midpoint('split-squat').left.knee[1]).toBeLessThan(0.1);
    expect(midpoint('calf-raise').right.ankle[1]).toBeGreaterThan(0.17);
    const hinge = midpoint('dumbbell-hinge');
    expect(hinge.right.grip[1]).toBeLessThan(hinge.right.knee[1]);
    expect(hinge.pelvis[1]).toBeGreaterThan(0.8);
    expect(midpoint('supported-row').right.elbow[1]).toBeGreaterThan(1.05);
    expect(midpoint('floor-press').right.grip[1]).toBeGreaterThan(0.72);
    expect(midpoint('overhead-press').right.grip[1]).toBeGreaterThan(2);
    expect(midpoint('bicep-curl').right.grip[1]).toBeCloseTo(1.45, 1);
    expect(midpoint('push-up').ribcage[1]).toBeLessThan(0.24);
    const bridge = midpoint('glute-bridge');
    expect(bridge.pelvis[1]).toBeGreaterThan(0.33);
    const { shoulder, hip, knee } = bridge.right;
    const back = Math.atan2(hip[1] - shoulder[1], hip[0] - shoulder[0]);
    const thigh = Math.atan2(knee[1] - hip[1], knee[0] - hip[0]);
    expect(Math.abs(back - thigh)).toBeLessThan(0.06);
    const bug = midpoint('dead-bug');
    expect(bug.right.ankle[1]).toBeLessThan(0.2);
    expect(bug.left.grip[0]).toBeLessThan(bug.head[0] - 0.35);
  });
});
