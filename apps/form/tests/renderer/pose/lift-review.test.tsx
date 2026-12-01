import { describe, expect, test } from '@jest/globals';
import { FIXTURE_CLIPS, LIFT_CHECKS, checkClipSetup, findReps, reviewCards, reviewLift, type FixtureClipId, type LiftReview, type ReviewLift } from '../../../src/pose';
import { MOVEMENTS, generateClip } from '../../../src/pose/fixtures';

const statuses = (review: LiftReview) => Object.fromEntries(review.checks.map(c => [c.id, c.status]));

describe('rep counting', () => {
  const cases: [FixtureClipId, ReviewLift][] = [
    ['squat', 'squat'], ['hinge', 'rdl'], ['hinge', 'deadlift'], ['shallowSquat', 'squat'], ['hipsFirstSquat', 'squat'],
  ];
  test.each(cases)('%s reviewed as %s counts five reps', (clip, lift) => {
    const reps = findReps(FIXTURE_CLIPS[clip]().frames, lift);
    expect(reps).toHaveLength(5);
    reps!.forEach((rep, i) => {
      expect(rep.index).toBe(i);
      expect(rep.startT).toBeLessThan(rep.bottomT);
      expect(rep.bottomT).toBeLessThan(rep.endT);
    });
  });

  test('counting does not depend on the frame rate', () => {
    for (const fps of [10, 15, 30]) expect(findReps(FIXTURE_CLIPS.squat(fps).frames, 'squat')).toHaveLength(5);
    expect(findReps(generateClip(MOVEMENTS.squat, { reps: 3 }).frames, 'squat')).toHaveLength(3);
  });

  test('standing still gives no reps and withholds every check', () => {
    const still = generateClip(MOVEMENTS.squat, { reps: 0 });
    const review = reviewLift(still.frames, 'squat');
    expect(review.reps).toEqual([]);
    expect(review.checks.every(c => c.status === 'withheld' && c.reason === 'no_reps' && c.cue === null)).toBe(true);
  });
});

describe('clean clips', () => {
  test('clean squat passes setup and both checks are ok at high confidence', () => {
    const review = reviewLift(FIXTURE_CLIPS.squat().frames, 'squat');
    expect(review.setup).toEqual([]);
    expect(statuses(review)).toEqual({ depth: 'ok', hipsFirst: 'ok' });
    for (const check of review.checks) {
      expect(check.confidence).toBe('high');
      expect(check.cue).toBeNull();
      expect(check.reps).toEqual([0, 1, 2, 3, 4]);
    }
  });

  test('clean hinge is ok as a Romanian deadlift and as a deadlift', () => {
    expect(statuses(reviewLift(FIXTURE_CLIPS.hinge().frames, 'rdl'))).toEqual({ hingeKnees: 'ok' });
    expect(statuses(reviewLift(FIXTURE_CLIPS.hinge().frames, 'deadlift'))).toEqual({ hingeKnees: 'ok', hipsFirst: 'ok' });
  });
});

describe('each faulty clip raises exactly its check', () => {
  test('shallow squat raises depth only, on every rep, with a cue and a time', () => {
    const review = reviewLift(FIXTURE_CLIPS.shallowSquat().frames, 'squat');
    expect(statuses(review)).toEqual({ depth: 'try', hipsFirst: 'ok' });
    const depth = review.checks.find(c => c.id === 'depth')!;
    expect(depth.reps).toEqual([0, 1, 2, 3, 4]);
    expect(depth.cue).toMatch(/\S/);
    expect(depth.t).toBe(review.reps![0]!.bottomT);
  });

  test('hips-first squat raises hips first only', () => {
    expect(statuses(reviewLift(FIXTURE_CLIPS.hipsFirstSquat().frames, 'squat'))).toEqual({ depth: 'ok', hipsFirst: 'try' });
  });

  test('a knee-heavy hinge raises hips back for a Romanian deadlift but not a deadlift', () => {
    const clip = generateClip(MOVEMENTS.kneeHeavyHinge);
    expect(statuses(reviewLift(clip.frames, 'rdl'))).toEqual({ hingeKnees: 'try' });
    expect(statuses(reviewLift(clip.frames, 'deadlift'))).toEqual({ hingeKnees: 'ok', hipsFirst: 'ok' });
  });
});

describe('noisy and badly filmed clips', () => {
  test('noisy clip withholds every check for every lift, with a reason and no cue or rep count', () => {
    for (const lift of ['squat', 'rdl', 'deadlift'] as const) {
      const review = reviewLift(FIXTURE_CLIPS.noisySquat().frames, lift);
      expect(review.reps).toBeNull();
      expect(review.checks).toHaveLength(LIFT_CHECKS[lift].length);
      for (const check of review.checks) {
        expect(check).toMatchObject({ status: 'withheld', confidence: 'low', cue: null, t: null });
        expect(check.reason).not.toBeNull();
        expect(check.seen).toMatch(/^Couldn’t see this clearly\./);
      }
    }
    expect(checkClipSetup(FIXTURE_CLIPS.noisySquat().frames)).toContain('hard_to_see');
  });

  test('a front-on clip is flagged as not side-on and reviewed no further', () => {
    const frames = FIXTURE_CLIPS.squat().frames.map(frame => ({
      ...frame,
      joints: { ...frame.joints, leftShoulder: { ...frame.joints.rightShoulder!, x: frame.joints.rightShoulder!.x - 0.2 } },
    }));
    const review = reviewLift(frames, 'squat');
    expect(review.setup).toContain('not_side_on');
    expect(review.checks.every(c => c.status === 'withheld' && c.reason === 'setup')).toBe(true);
  });

  test('too short a clip asks for a full rep', () => {
    expect(checkClipSetup(FIXTURE_CLIPS.squat().frames.slice(0, 5))).toEqual(['too_short']);
  });

  test('cards: at most three, things to try first', () => {
    const review = reviewLift(FIXTURE_CLIPS.hipsFirstSquat().frames, 'squat');
    const cards = reviewCards(review);
    expect(cards.length).toBeLessThanOrEqual(3);
    expect(cards[0]!.status).toBe('try');
  });
});
