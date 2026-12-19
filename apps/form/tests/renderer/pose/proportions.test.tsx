import { describe, expect, test } from '@jest/globals';
import {
  FIXTURE_STILLS, RATIO_IDS, checkStill, createFixturePoseProvider, createUnavailablePoseProvider, estimateProportions,
  selectPoseProvider, suggestVariations, SUGGESTION_RULES, PoseUnavailableError, type RatioEstimate,
} from '../../../src/pose';
import { SAMPLE_EXPECTED, SAMPLE_FIGURE, frontStill, sideStill, withConfidence } from '../../../src/pose/fixtures';

// Hand-computed from the documented stick-figure model; tolerance covers 4-decimal landmark rounding.
const TOLERANCE = 0.005;
const shown = (estimate: RatioEstimate) => {
  if (estimate.confidence === 'low') throw new Error(`${estimate.id} unexpectedly low: ${estimate.reason}`);
  return estimate;
};

describe('fixture stills', () => {
  test('clean front and side stills pass the setup check', () => {
    expect(checkStill(FIXTURE_STILLS.front(), 'front')).toEqual([]);
    expect(checkStill(FIXTURE_STILLS.side(), 'side')).toEqual([]);
  });

  test('each ratio matches the hand-computed value with a range and high confidence', () => {
    const result = estimateProportions(FIXTURE_STILLS.front(), FIXTURE_STILLS.side(), 175);
    for (const id of RATIO_IDS) {
      const estimate = shown(result.ratios[id]);
      expect(Math.abs(estimate.value - SAMPLE_EXPECTED[id])).toBeLessThan(TOLERANCE);
      expect(estimate.low).toBeLessThan(estimate.value);
      expect(estimate.high).toBeGreaterThan(estimate.value);
      expect(estimate.confidence).toBe('high');
      expect(estimate.basis.length).toBeGreaterThan(0);
    }
    expect(shown(result.ratios.torsoToLeg).views).toEqual(['front', 'side']);
  });

  test('arm span in centimetres follows the confirmed height', () => {
    const result = estimateProportions(FIXTURE_STILLS.front(), FIXTURE_STILLS.side(), 175);
    expect(result.armSpanCm).not.toBeNull();
    expect(Math.abs(result.armSpanCm!.value - Math.round(SAMPLE_EXPECTED.armSpanToHeight * 175))).toBeLessThanOrEqual(1);
    expect(result.armSpanCm!.low).toBeLessThan(result.armSpanCm!.value);
    expect(result.armSpanCm!.high).toBeGreaterThan(result.armSpanCm!.value);
  });

  test('an implausible height withholds arm span only', () => {
    const result = estimateProportions(FIXTURE_STILLS.front(), FIXTURE_STILLS.side(), 40);
    expect(result.ratios.armSpanToHeight).toMatchObject({ confidence: 'low', value: null, reason: 'height_out_of_range' });
    expect(result.armSpanCm).toBeNull();
    expect(result.ratios.torsoToLeg.confidence).toBe('high');
  });

  test('a side still alone still gives torso to legs; front-only ratios say why they are missing', () => {
    const result = estimateProportions(null, FIXTURE_STILLS.side(), 175);
    expect(shown(result.ratios.torsoToLeg).views).toEqual(['side']);
    expect(result.ratios.shoulderToHip.confidence).toBe('low');
    expect(result.ratios.shoulderToHip.value).toBeNull();
  });
});

describe('ranges widen as joint confidence falls', () => {
  test('width grows monotonically from 0.95 to 0.5 and the level drops to medium', () => {
    const widths = [0.95, 0.8, 0.65, 0.5].map(c => {
      const result = estimateProportions(withConfidence(frontStill(), c), withConfidence(sideStill(), c), 175);
      return RATIO_IDS.map(id => { const e = shown(result.ratios[id]); return { width: e.high - e.low, level: e.confidence }; });
    });
    for (let step = 1; step < widths.length; step += 1) {
      widths[step]!.forEach((current, i) => expect(current.width).toBeGreaterThan(widths[step - 1]![i]!.width));
    }
    expect(widths[0]!.every(w => w.level === 'high')).toBe(true);
    expect(widths[3]!.every(w => w.level === 'medium')).toBe(true);
  });
});

describe('low confidence never carries a number', () => {
  test('noisy stills are low for every ratio, with no suggestions', () => {
    const result = estimateProportions(FIXTURE_STILLS.noisyFront(), FIXTURE_STILLS.noisySide(), 175);
    for (const id of RATIO_IDS) {
      expect(result.ratios[id]).toMatchObject({ confidence: 'low', value: null, low: null, high: null });
      expect(result.ratios[id].reason).not.toBeNull();
    }
    expect(result.armSpanCm).toBeNull();
    expect(result.setup.front).toContain('hard_to_see');
    expect(suggestVariations(result)).toEqual([]);
  });

  test('a front photo with arms down withholds the arm ratios as a setup problem', () => {
    const front = withConfidence(sideStill(), 0.9); // turned side-on with arms hanging, every point clear
    const result = estimateProportions(front, FIXTURE_STILLS.side(), 175);
    expect(result.setup.front).toEqual(expect.arrayContaining(['not_facing_camera']));
    expect(result.ratios.armSpanToHeight).toMatchObject({ confidence: 'low', reason: 'setup' });
    expect(result.ratios.upperArmToForearm).toMatchObject({ confidence: 'low', reason: 'setup' });
  });

  test('a missing aspect ratio is reported instead of guessed', () => {
    const front = { ...frontStill(), aspectRatio: Number.NaN };
    expect(checkStill(front, 'front')).toEqual(['frame_shape_unknown']);
    expect(estimateProportions(front, null, 175).ratios.shoulderToHip.confidence).toBe('low');
  });
});

describe('suggestions', () => {
  test('come only from the rule table, each with a reason', () => {
    const result = estimateProportions(FIXTURE_STILLS.front(), FIXTURE_STILLS.side(), 175);
    const suggestions = suggestVariations(result);
    expect(suggestions.map(s => s.id)).toEqual(['longLegsSquat']);
    const ruleIds = new Set(SUGGESTION_RULES.map(rule => rule.id));
    for (const s of suggestions) {
      expect(ruleIds.has(s.id as never)).toBe(true);
      expect(s.why.length).toBeGreaterThan(0);
      expect(s.tryThis.length).toBeGreaterThan(0);
      expect(s.appliesTo.length).toBeGreaterThan(0);
    }
  });

  test('a long-torso, long-arm figure fires its own rules and nothing else', () => {
    const model = { ...SAMPLE_FIGURE, torso: 0.33, thigh: 0.23, shin: 0.22, upperArm: 0.19, forearm: 0.14 };
    const result = estimateProportions(frontStill(model), sideStill(model), 180);
    expect(suggestVariations(result).map(s => s.id).sort()).toEqual(['longArmsHinge', 'longTorsoSquat', 'longUpperArmPress']);
  });

  test('medium estimates still suggest, and say so', () => {
    const result = estimateProportions(withConfidence(frontStill(), 0.6), withConfidence(sideStill(), 0.6), 175);
    expect(suggestVariations(result)).toEqual([expect.objectContaining({ id: 'longLegsSquat', confidence: 'medium' })]);
  });
});

describe('providers', () => {
  test('fixture provider serves stills and clips and refuses device sources', async () => {
    const provider = createFixturePoseProvider();
    expect(provider.kind).toBe('fixture');
    const caps = await provider.capabilities();
    expect(caps.camera).toEqual({ available: false, reason: 'module_missing' });
    expect(caps.stillPose.available).toBe(true);
    expect(await provider.stillPose({ kind: 'fixture', id: 'front' })).toEqual(FIXTURE_STILLS.front());
    const clip = await provider.videoPose({ kind: 'fixture', id: 'squat' }, { fps: 10 });
    expect(clip.frames.length).toBe(Math.floor(clip.durationS * 10) + 1);
    await expect(provider.stillPose({ kind: 'camera', frameId: 'x' })).rejects.toBeInstanceOf(PoseUnavailableError);
    await expect(provider.deleteClip({ kind: 'fixture', id: 'squat' })).resolves.toBeUndefined();
  });

  test('unavailable provider explains every action', async () => {
    const provider = createUnavailablePoseProvider('simulator_no_camera');
    expect(provider.kind).toBe('unavailable');
    const caps = await provider.capabilities();
    expect(Object.values(caps).every(c => !c.available && c.reason === 'simulator_no_camera')).toBe(true);
    await expect(provider.videoPose({ kind: 'device', clipId: 'c' }, { fps: 15 })).rejects.toMatchObject({ reason: 'simulator_no_camera' });
  });

  test('selection prefers a capable native provider, then fixtures when allowed', async () => {
    const native = { ...createFixturePoseProvider(), kind: 'vision' as const };
    expect((await selectPoseProvider({ native, allowFixture: false })).kind).toBe('vision');
    const incapable = createUnavailablePoseProvider();
    expect((await selectPoseProvider({ native: incapable, allowFixture: true })).kind).toBe('fixture');
    expect((await selectPoseProvider({ native: null, allowFixture: false })).kind).toBe('unavailable');
  });
});
