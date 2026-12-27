import { describe, expect, test } from '@jest/globals';
import type { MovementBarPoint } from '../../../src/native/movementVision';
import { readRepBarEvidence } from '../../../src/pose/barEvidence';
import { smoothBarTrack } from '../../../src/pose/barPath';

function clip(n = 10) {
  const barPath: MovementBarPoint[] = Array.from({ length: n }, (_, i) => ({
    timestampSec: i / 30, x: 0.4, y: 0.9 - i / (2 * n), confidence: 0.8, source: 'tracked',
  }));
  return {
    barPath, framesAnalyzed: n, frameWidth: 720, frameHeight: 1280,
    calibration: { detection: 'contour' as const },
  };
}

const times = (c: ReturnType<typeof clip>) => c.barPath.map(p => p.timestampSec);
const automatic = { kind: 'automatic' } as const;
const hidden = { source: 'occluded', x: null, y: null, confidence: 0 } as const;

describe('bar evidence before smoothing', () => {
  test('keeps a delayed tap and the locator centre separate across reps without inferring plate identity', () => {
    const c = clip();
    Object.assign(c.barPath[0], hidden);
    const start = { kind: 'user_tap', anchor: { x: 0, y: 1, frameTimeSec: 0.03 } } as const;
    const rep = readRepBarEvidence(c, start, times(c).slice(5));
    expect(rep.start).toEqual(start);
    expect(rep.seed).toEqual({ point: c.barPath[1], detection: 'contour' });
    expect(rep.aspectRatio).toBe(720 / 1280);
    expect(rep.samples.map(({ direct, ...p }) => p)).toEqual(c.barPath.slice(5));
    expect(rep.coverage).toMatchObject({ directShare: 1, longestGapSec: 0, longestGapSamples: 0 });
    expect(rep.evidenceIssues).toEqual([]);
    expect(rep.plateIdentity).toBe('unconfirmed');
    expect(rep.withholdReason).toContain('right plate');
  });

  test.each([89, 90, 91])('%i of 100 direct samples', count => {
    const c = clip(100);
    for (const point of c.barPath.slice(1, 101 - count)) point.source = 'interpolated';
    const rep = readRepBarEvidence(c, automatic, times(c));
    expect(rep.start).toEqual(automatic);
    expect(rep.coverage?.directShare).toBe(count / 100);
    expect(rep.samples[1]).toMatchObject({ source: 'interpolated', direct: false, confidence: 0.8 });
    expect(rep.evidenceIssues.length).toBe(count < 90 ? 1 : 0);
    expect(rep.withholdReason).toContain('right plate');
  });

  test('keeps the original automatic anchor if the caller later moves it', () => {
    const c = clip();
    const anchor = { x: 0.25, y: 0.75, diameterMm: 450 };
    const rep = readRepBarEvidence(c, { kind: 'automatic', anchor }, times(c));
    anchor.x = 0.5;
    expect(rep.start).toEqual({ kind: 'automatic', anchor: { x: 0.25, y: 0.75 } });
  });

  test('hidden and filled positions form one gap on their own clock, even at high confidence', () => {
    const c = clip(30);
    c.barPath[3].timestampSec = 0.09123;
    Object.assign(c.barPath[4], hidden);
    Object.assign(c.barPath[5], { source: 'interpolated', confidence: 1 });
    const rep = readRepBarEvidence(c, automatic, times(c));
    expect(rep.samples[4]).toMatchObject({ ...hidden, direct: false, timestampSec: 4 / 30 });
    expect(rep.coverage).toMatchObject({ longestGapSamples: 2, longestGapSec: 6 / 30 - 0.09123, directCount: 28 });
    expect(rep.withholdReason).toContain('position is missing');
  });

  test('a smoothed measurement or prediction cannot provide a direct sample', () => {
    const c = clip();
    const smooth = smoothBarTrack(c.barPath.map((p, i) => ({
      t: p.timestampSec, x: p.x!, y: p.y!, confidence: i === 2 ? 0 : 1,
    })), { aspectRatio: 1 });
    expect(smooth.some(p => p.status === 'predicted')).toBe(true);
    expect(smooth.some(p => p.status === 'measured')).toBe(true);
    // @ts-expect-error The smoothed path lacks native times and source flags.
    expect(readRepBarEvidence({ ...c, barPath: smooth }, automatic, times(c)).coverage).toBeNull();
    Object.assign(c.barPath[0], smooth[0]);
    expect(readRepBarEvidence(c, automatic, times(c)).coverage).toBeNull();
  });

  test('does not credit a seed copied from the anchor or a filled end', () => {
    const c = clip(20);
    c.barPath[19].source = 'interpolated';
    const rep = readRepBarEvidence({ ...c, calibration: { detection: 'roi_fallback' } }, automatic, times(c));
    expect(rep.samples[0]).toMatchObject({ source: 'tracked', direct: false });
    expect(rep.coverage).toMatchObject({ startDirect: false, endDirect: false, directShare: 0.9 });
    expect(rep.evidenceIssues).toHaveLength(2);
    expect(rep.coverage?.longestGapSec).toBeCloseTo(1 / 30);
  });

  test('cannot shrink the grid by dropping points, swapping times or omitting supports', () => {
    const c = clip();
    const grid = times(c);
    for (const badGrid of [null, grid.slice(0, 3), grid.filter((_, i) => i !== 4), [...grid, 2]]) {
      expect(readRepBarEvidence(c, automatic, badGrid).coverage).toBeNull();
    }
    c.barPath[5].timestampSec = c.barPath[4].timestampSec;
    expect(readRepBarEvidence(c, automatic, times(c)).coverage).toBeNull();
    c.barPath.splice(5, 1);
    expect(readRepBarEvidence(c, automatic, times(c)).coverage).toBeNull();
  });

  test('keeps a stationary path diagnostic and refuses unknown origins, invalid points and absent bar data', () => {
    const c = clip();
    c.barPath.forEach(p => { p.y = 0.5; });
    const rep = readRepBarEvidence(c, null, times(c));
    expect(rep.start).toBeNull();
    expect(rep.withholdReason).toContain('tap location');
    expect(rep.withholdReason).toContain('upward');
    expect(rep.samples).toHaveLength(10);
    expect(readRepBarEvidence(c, { kind: 'user_tap', anchor: { x: 2, y: 0 } }, times(c)).start).toBeNull();
    c.barPath[1].x = null;
    expect(readRepBarEvidence(c, automatic, times(c)).coverage).toBeNull();
    expect(readRepBarEvidence({ ...c, barPath: [] }, automatic, times(c)).withholdReason).toContain('right plate');
  });
});
