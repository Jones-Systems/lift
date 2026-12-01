import { describe, expect, test } from '@jest/globals';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { RATIO_IDS, estimateProportions, rangeHalfShare, reviewLift, type PoseFrame } from '../../../src/pose';
import * as T from '../../../src/pose/thresholds';
import { FIXTURE_CLIPS, frontStill, sideStill, withConfidence } from '../../../src/pose/fixtures';

const POSE_DIR = path.resolve(__dirname, '../../../src/pose');

describe('the gate', () => {
  test('is 0.5 per joint and 70 percent of the frames of each rep', () => {
    expect(T.JOINT_CONFIDENCE_GATE).toBe(0.5);
    expect(T.REP_FRAME_COVERAGE_GATE).toBe(0.7);
  });

  test('stills at the gate show numbers; just below it, none', () => {
    const at = estimateProportions(withConfidence(frontStill(), 0.5), withConfidence(sideStill(), 0.5), 175);
    const below = estimateProportions(withConfidence(frontStill(), 0.49), withConfidence(sideStill(), 0.49), 175);
    for (const id of RATIO_IDS) {
      expect(at.ratios[id].confidence).toBe('medium');
      expect(typeof at.ratios[id].value).toBe('number');
      expect(below.ratios[id]).toMatchObject({ confidence: 'low', value: null, low: null, high: null });
    }
    expect(below.armSpanCm).toBeNull();
  });

  test('one unseen joint withholds only the ratios that use it', () => {
    const front = frontStill();
    const hidden: PoseFrame = { ...front, joints: { ...front.joints, leftElbow: { ...front.joints.leftElbow!, confidence: 0.3 } } };
    const result = estimateProportions(hidden, sideStill(), 175);
    expect(result.ratios.upperArmToForearm).toMatchObject({ confidence: 'low', reason: 'joints_not_seen' });
    expect(result.ratios.shoulderToHip.confidence).toBe('high');
  });

  test('a check is withheld once one rep falls below 70 percent coverage, and kept at 70 percent', () => {
    const { frames } = FIXTURE_CLIPS.squat();
    const review = reviewLift(frames, 'squat');
    const rep = review.reps![2]!;
    const inRep = frames.map((f, i) => [f, i] as const).filter(([f]) => f.t >= rep.startT && f.t <= rep.endT).map(([, i]) => i);
    const hideKnee = (count: number) => {
      const hide = new Set(inRep.slice(0, count));
      return frames.map((frame, i) => (hide.has(i)
        ? { ...frame, joints: { ...frame.joints, rightKnee: { ...frame.joints.rightKnee!, confidence: 0.2 } } } : frame));
    };
    const allowed = Math.floor(inRep.length * (1 - 0.7)); // hidden frames that still leave 70 percent seen
    const kept = reviewLift(hideKnee(allowed), 'squat');
    expect(kept.checks.find(c => c.id === 'depth')!.status).not.toBe('withheld');
    const dropped = reviewLift(hideKnee(allowed + 1), 'squat');
    expect(dropped.checks.find(c => c.id === 'depth')).toMatchObject({ status: 'withheld', reason: 'joints_not_seen', cue: null });
    // The torso-only check does not use the knee and stays.
    expect(dropped.checks.find(c => c.id === 'hipsFirst')!.status).toBe('ok');
  });
});

describe('ranges', () => {
  test('half-width rises as the weakest joint falls', () => {
    const shares = [1, 0.9, 0.75, 0.6, 0.5].map(rangeHalfShare);
    shares.slice(1).forEach((share, i) => expect(share).toBeGreaterThan(shares[i]!));
    expect(rangeHalfShare(1)).toBeCloseTo(T.RANGE_BASE_HALF_WIDTH);
  });
});

describe('thresholds live in one file', () => {
  test('no other pose module declares a numeric constant', () => {
    const offenders: string[] = [];
    for (const name of fs.readdirSync(POSE_DIR)) {
      if (name === 'thresholds.ts' || name === 'fixtures.ts' || !name.endsWith('.ts')) continue;
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8');
      for (const match of source.matchAll(/^(?:export\s+)?const\s+([A-Z][A-Z0-9_]+)\s*(?::[^=]+)?=\s*(-?[\d.]+)/gm)) offenders.push(`${name}: ${match[1]}`);
    }
    expect(offenders).toEqual([]);
  });

  test('analysis modules import thresholds rather than restating the gate', () => {
    for (const name of ['geometry.ts', 'proportions.ts', 'liftReview.ts']) {
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8');
      expect(source).toMatch(/from '\.\/thresholds'/);
      expect(source).not.toMatch(/\b0\.5\b|\b0\.7\b/);
    }
  });
});
