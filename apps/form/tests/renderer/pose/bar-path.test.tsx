import { describe, expect, test } from '@jest/globals';
import {
  analyzeLiftSet, barCoverage, createBarTracker, findReps, smoothBarTrack, splitBarPath, stickingSlowdown, type BarTrackPoint,
} from '../../../src/pose';
import { BAR_REACQUIRE_AFTER } from '../../../src/pose/thresholds';
import { MOVEMENTS, benchMovement, generateClip, hingeMovement, plateCalibrationFor, seededRandom } from '../../../src/pose/fixtures';

const ASPECT = 1;
/** A bar moving at constant velocity (normalised units per second), with seeded measurement noise. */
function line(options: { seconds?: number; fps?: number; noise?: number; seed?: number } = {}) {
  const fps = options.fps ?? 30; const n = Math.round((options.seconds ?? 2) * fps);
  const random = seededRandom(options.seed ?? 7); const noise = options.noise ?? 0.004;
  const truth = (t: number) => ({ x: 0.3 + 0.05 * t, y: 0.7 - 0.2 * t });
  const points: BarTrackPoint[] = Array.from({ length: n }, (_, i) => {
    const t = i / fps; const p = truth(t);
    return { t, x: p.x + (random() - 0.5) * 2 * noise, y: p.y + (random() - 0.5) * 2 * noise, confidence: 0.9 };
  });
  return { points, truth };
}
const rms = (values: number[]) => Math.sqrt(values.reduce((s, v) => s + v * v, 0) / values.length);

describe('Kalman smoothing', () => {
  test('smoothing removes most measurement noise, and the backward pass beats the forward filter', () => {
    const { points, truth } = line();
    const raw = rms(points.map(p => p.y - truth(p.t).y));
    const forward = smoothBarTrack(points, { aspectRatio: ASPECT, smoother: 'forward' });
    const rts = smoothBarTrack(points, { aspectRatio: ASPECT });
    const error = (track: typeof rts) => rms(track.slice(10).map(p => p.y - truth(p.t).y));
    expect(error(forward)).toBeLessThan(raw);
    expect(error(rts)).toBeLessThan(error(forward));
    expect(error(rts)).toBeLessThan(raw * 0.85);
    // Velocity is part of the state: on average −0.2 frame heights per second upward, 0.05 sideways.
    const middle = rts.slice(10, 50);
    expect(middle.reduce((s, p) => s + p.vy, 0) / middle.length).toBeCloseTo(-0.2, 1);
    expect(middle.reduce((s, p) => s + p.vx, 0) / middle.length).toBeCloseTo(0.05, 1);
    expect(rts.every(p => p.status === 'measured')).toBe(true);
  });

  test('the live tracker matches the offline forward filter point for point', () => {
    const { points } = line({ seconds: 3 });
    const tracker = createBarTracker({ aspectRatio: ASPECT });
    const live = points.map(p => tracker.push(p));
    expect(live).toEqual(smoothBarTrack(points, { aspectRatio: ASPECT, smoother: 'forward' }));
    expect(tracker.points()).toHaveLength(points.length);
    expect(tracker.push(points[5]!)).toBeNull(); // out of order
  });

  test('wild jumps are rejected and the path stays on course', () => {
    const { points, truth } = line();
    const jumps = new Set([15, 40]);
    const corrupted = points.map((p, i) => (jumps.has(i) ? { ...p, x: p.x + 0.2, y: p.y - 0.15 } : p));
    const track = smoothBarTrack(corrupted, { aspectRatio: ASPECT });
    for (const i of jumps) {
      expect(track[i]!.status).toBe('rejected');
      expect(Math.abs(track[i]!.y - truth(track[i]!.t).y)).toBeLessThan(0.01);
      expect(Math.abs(track[i]!.x - truth(track[i]!.t).x)).toBeLessThan(0.01);
    }
    expect(barCoverage(track)).toBeCloseTo((points.length - 2) / points.length);
  });

  test('a lasting move to a new place is re-acquired after a few rejected points', () => {
    const { points } = line({ noise: 0.001 });
    const moved = points.map((p, i) => (i >= 30 ? { ...p, x: p.x + 0.2 } : p));
    const track = smoothBarTrack(moved, { aspectRatio: ASPECT, smoother: 'forward' });
    expect(track.slice(30, 30 + BAR_REACQUIRE_AFTER - 1).every(p => p.status === 'rejected')).toBe(true);
    expect(track[30 + BAR_REACQUIRE_AFTER - 1]!.status).toBe('measured');
    expect(Math.abs(track[45]!.x - moved[45]!.x)).toBeLessThan(0.01);
  });

  test('short occlusions are bridged by prediction; long ones are gaps that are interpolated, then restarted', () => {
    const { points, truth } = line({ seconds: 3 });
    const hidden = (from: number, to: number) => points.map((p, i) => (i >= from && i < to ? { ...p, confidence: 0.1 } : p));
    const short = smoothBarTrack(hidden(20, 26), { aspectRatio: ASPECT });
    expect(short.slice(20, 26).every(p => p.status === 'predicted')).toBe(true);
    expect(Math.abs(short[23]!.y - truth(short[23]!.t).y)).toBeLessThan(0.01);
    const long = smoothBarTrack(hidden(20, 50), { aspectRatio: ASPECT });
    expect(long.slice(35, 50).every(p => p.status === 'gap')).toBe(true);
    expect(long.slice(20, 50).every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
    expect(Math.abs(long[42]!.y - truth(long[42]!.t).y)).toBeLessThan(0.01);
    expect(long[50]!.status).toBe('measured');
    expect(barCoverage(long)).toBeCloseTo((points.length - 30) / points.length);
  });

  test('nothing usable gives a track of gaps, never invented positions', () => {
    const { points } = line();
    const track = smoothBarTrack(points.map(p => ({ ...p, confidence: 0 })), { aspectRatio: ASPECT });
    expect(track.every(p => p.status === 'gap' && Number.isNaN(p.x))).toBe(true);
    expect(barCoverage(track)).toBe(0);
  });
});

describe('rep and phase pieces for replay ribbons', () => {
  test('a squat splits into lowering, bottom and lifting pieces per rep that join end to end', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30 });
    const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar });
    const segments = analysis.bar.segments;
    expect(segments.map(s => `${s.rep}:${s.phase}`).slice(0, 3)).toEqual(['0:eccentric', '0:bottom', '0:concentric']);
    expect(new Set(segments.map(s => s.rep))).toEqual(new Set([0, 1, 2, 3, 4]));
    for (let i = 1; i < segments.length; i += 1) {
      if (segments[i]!.rep !== segments[i - 1]!.rep) continue;
      expect(segments[i]!.points[0]).toEqual(segments[i - 1]!.points[segments[i - 1]!.points.length - 1]);
    }
    const lowering = segments[0]!;
    expect(lowering.points[lowering.points.length - 1]!.y).toBeGreaterThan(lowering.points[0]!.y); // moves down the screen
  });

  test('a deadlift from the floor lifts first, holds the lockout, then lowers', () => {
    const clip = generateClip(MOVEMENTS.deadlift, { fps: 30 });
    const analysis = analyzeLiftSet({ exercise: 'deadlift', frames: clip.frames, bar: clip.bar });
    const segments = splitBarPath(analysis.bar.track, analysis.reps);
    expect(segments).toEqual(analysis.bar.segments);
    expect(segments.slice(0, 3).map(s => s.phase)).toEqual(['concentric', 'lockout', 'eccentric']);
  });
});

describe('drift, plumb line and path shape', () => {
  test('a vertical squat bar path stays on its plumb line and over mid-foot', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30 });
    const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar });
    for (const rep of analysis.reps) {
      expect(rep.bar!.source).toBe('tracker');
      expect(rep.bar!.plumbDriftShareOfTravel).toBeLessThan(0.05);
      expect(Math.abs(rep.bar!.midfootOffsetMaxShareOfHeight!)).toBeLessThan(0.01);
      expect(rep.bar!.loopWidthShareOfTravel!).toBeLessThan(0.02);
      expect(rep.bar!.plumbDriftCm).toBeNull(); // no confirmed plate
    }
  });

  test('a deadlift bar 6 percent of height ahead of mid-foot is measured as such, from either side', () => {
    for (const mirror of [false, true]) {
      const clip = generateClip(hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom', barDrift: 0.06 }), { fps: 30, mirror });
      const analysis = analyzeLiftSet({ exercise: 'deadlift', frames: clip.frames, bar: clip.bar, calibration: plateCalibrationFor(clip) });
      for (const rep of analysis.reps) {
        expect(rep.bar!.midfootOffsetMaxShareOfHeight!).toBeGreaterThan(0.05);
        expect(rep.bar!.midfootOffsetMaxShareOfHeight!).toBeLessThan(0.07);
        // 6 percent of a 1.75 m figure is about 10.5 cm.
        expect(rep.bar!.midfootOffsetMaxCm!).toBeGreaterThan(9);
        expect(rep.bar!.midfootOffsetMaxCm!).toBeLessThan(12);
      }
    }
  });

  test('bench: the usual J-curve shifts back towards the head; a path towards the feet shifts the other way', () => {
    const shift = (clip: ReturnType<typeof generateClip>) =>
      analyzeLiftSet({ exercise: 'bench_press', frames: clip.frames, bar: clip.bar }).reps.map(r => r.bar!.concentricShiftShareOfTravel);
    for (const s of shift(generateClip(MOVEMENTS.bench, { fps: 30 }))) expect(s).toBeGreaterThan(0.2);
    for (const s of shift(generateClip(benchMovement({ lockoutShift: -0.12, curve: 'straight' }), { fps: 30 }))) expect(s).toBeLessThan(-0.2);
    const bench = generateClip(MOVEMENTS.bench, { fps: 30 });
    const loop = analyzeLiftSet({ exercise: 'bench_press', frames: bench.frames, bar: bench.bar }).reps[0]!.bar!.loopWidthShareOfTravel!;
    expect(loop).toBeGreaterThan(0.02); // lowered straight, pressed on a curve
  });

  test('without a tracker the shoulder or hands stand in for the bar, and say so', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30, bar: false });
    const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames });
    expect(analysis.bar.source).toBe('pose_proxy');
    expect(analysis.reps.every(r => r.bar?.source === 'pose_proxy')).toBe(true);
  });

  test('a bar lost for most of the clip withholds bar checks rather than guessing', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30, bar: { occlusions: [[1, 12]] } });
    const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar, calibration: plateCalibrationFor(clip) });
    expect(analysis.bar.coverage).toBeLessThan(0.7);
    expect(analysis.bar.source).toBeNull();
    expect(analysis.checks.find(c => c.id === 'barOverMidfoot')).toMatchObject({ status: 'withheld', reason: 'bar_not_seen' });
    expect(analysis.velocity).toMatchObject({ status: 'withheld', reason: 'bar_not_seen', bestMeanMps: null });
    expect(analysis.reps).toHaveLength(5); // reps still come from the hips
  });

  test('tracker outliers in a real clip do not disturb the path', () => {
    const clean = generateClip(MOVEMENTS.squat, { fps: 30 });
    const noisy = generateClip(MOVEMENTS.squat, { fps: 30, bar: { outliers: [2, 5.5, 9, 13] } });
    const a = analyzeLiftSet({ exercise: 'squat', frames: clean.frames, bar: clean.bar });
    const b = analyzeLiftSet({ exercise: 'squat', frames: noisy.frames, bar: noisy.bar });
    expect(b.bar.track.filter(p => p.status === 'rejected')).toHaveLength(4);
    b.reps.forEach((rep, i) => expect(rep.bar!.plumbDriftShareOfTravel).toBeCloseTo(a.reps[i]!.bar!.plumbDriftShareOfTravel, 1));
  });
});

describe('velocity', () => {
  const timing = (r: number) => ({ concentricS: [1, 1.05, 1.15, 1.3, 1.5][r] });

  test('with a confirmed 450 mm plate, mean concentric speed matches the clip within 5 percent', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30, timing });
    const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar, calibration: plateCalibrationFor(clip, 450) });
    expect(analysis.calibration.calibrated).toBe(true);
    analysis.reps.forEach((rep, i) => {
      const truth = clip.truth.reps[i]!;
      const expected = (truth.barTravel! * clip.truth.metresPerFrameHeight) / truth.concentricS;
      if (rep.velocity.status !== 'measured') throw new Error(`rep ${i} withheld: ${rep.velocity.reason}`);
      expect(Math.abs(rep.velocity.meanConcentricMps - expected) / expected).toBeLessThan(0.05);
      expect(rep.velocity.peakConcentricMps).toBeGreaterThan(rep.velocity.meanConcentricMps);
      expect(rep.bar!.plumbDriftCm).not.toBeNull();
    });
    // Slower each rep: about a third slower at the end.
    expect(analysis.velocity.status).toBe('measured');
    expect(analysis.velocity.lossPct!).toBeGreaterThan(28);
    expect(analysis.velocity.lossPct!).toBeLessThan(38);
    expect(analysis.reps[0]!.velocity.lossVsBestPct).toBe(0);
    expect(analysis.checks.find(c => c.id === 'velocityLoss')).toMatchObject({ status: 'warn', reps: [3, 4] });
  });

  test('without a confirmed plate every speed is withheld with the reason, never estimated', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: 30, timing });
    for (const calibration of [undefined, null, { calibrated: false as const },
      { calibrated: true as const, plateDiameterMm: 45, plateDiameterFrameHeight: 0.2 }]) {
      const analysis = analyzeLiftSet({ exercise: 'squat', frames: clip.frames, bar: clip.bar, calibration });
      expect(analysis.calibration).toEqual({ calibrated: false, metresPerFrameHeight: null });
      expect(analysis.velocity).toEqual({ status: 'withheld', bestMeanMps: null, lastMeanMps: null, lossPct: null, reason: 'not_calibrated' });
      for (const rep of analysis.reps) {
        expect(rep.velocity).toEqual({ status: 'withheld', meanConcentricMps: null, peakConcentricMps: null, stickingSlowdown: null,
          lossVsBestPct: null, reason: 'not_calibrated' });
        expect(rep.bar!.plumbDriftCm).toBeNull();
        expect(rep.bar!.midfootOffsetMaxCm).toBeNull();
      }
      expect(analysis.checks.find(c => c.id === 'velocityLoss')).toMatchObject({ status: 'withheld', reason: 'not_calibrated' });
    }
  });

  test('sticking point: a dip in speed that recovers is measured; slowing only to lock out is not', () => {
    expect(stickingSlowdown([0.1, 0.4, 0.6, 0.7, 0.6, 0.3, 0.1])).toBe(0);
    expect(stickingSlowdown([0.1, 0.5, 0.8, 0.4, 0.3, 0.6, 0.7, 0.2])).toBeCloseTo((0.7 - 0.3) / 0.8);
    expect(stickingSlowdown([])).toBe(0);
  });
});

describe('rep boundaries when the plate disappears', () => {
  const clip = generateClip(MOVEMENTS.deadlift, { fps: 30, reps: 5 });
  const { turnT } = clip.truth.reps[2]!;
  const read = (points: readonly BarTrackPoint[]) => findReps(clip.frames, 'deadlift', {
    bar: smoothBarTrack(points, { aspectRatio: clip.truth.aspectRatio }),
  })!;

  test.each(['missing', 'low confidence'])('discard the interrupted rep with %s samples', mode => {
    const visible = (p: BarTrackPoint) => p.t < turnT - 0.55 || p.t > turnT + 0.15;
    const reps = read(mode === 'missing' ? clip.bar!.filter(visible)
      : clip.bar!.map(p => visible(p) ? p : { ...p, confidence: 0 }));
    expect(reps.map(r => r.index)).toEqual([0, 1, 2, 3]);
    expect(reps.every(r => r.start === 'bottom')).toBe(true);
    expect(reps[1]!.endT).toBeLessThan(turnT - 0.55);
    expect(reps[2]!.startT).toBeGreaterThan(clip.truth.reps[2]!.endT);
    expect(reps[3]!.endT).toBeCloseTo(clip.truth.reps[4]!.endT, 0);
  });

  test('an uninterrupted set, a short loss and a joint-only set keep all five reps', () => {
    expect(read(clip.bar!)).toHaveLength(5);
    expect(read(clip.bar!.filter(p => Math.abs(p.t - turnT) > 0.15))).toHaveLength(5);
    expect(findReps(clip.frames.filter(f => Math.abs(f.t - turnT) > 0.35), 'deadlift')).toHaveLength(5);
  });
});

test('high-confidence fills stay unmeasured in the forward filter and backward smoother', () => {
  const { points } = line({ noise: 0 });
  points[1] = { ...points[1]!, source: 'interpolated', confidence: 1 };
  points[2] = { ...points[2]!, interpolated: true, confidence: 1 };
  const tracker = createBarTracker({ aspectRatio: ASPECT });
  points.forEach(p => tracker.push(p));
  for (const track of [tracker.points(), smoothBarTrack(points, { aspectRatio: ASPECT })]) {
    expect(track[1]).toMatchObject({ source: 'interpolated', interpolated: true, status: 'predicted' });
    expect(track[2]?.status).toBe('predicted');
    expect(barCoverage(track)).toBe((points.length - 2) / points.length);
  }
});
