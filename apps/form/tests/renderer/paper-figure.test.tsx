import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { FoundationProvider } from '../../src/features/shared/foundation';
import {
  IllustrationProvider, PaperFigure, PoseFigure, paperRigRenderer,
  type FigureRendererProps, type IllustrationRenderer,
} from '../../src/features/shared/illustration';
import { CONTACT_TOLERANCE, compileClip, mixPoses, sampleClip, validateClip, type CompiledClip } from '../../src/features/shared/figure/clip';
import { celebratePose, clipForMovement, exerciseClipFiles, exerciseClips, standingClip } from '../../src/features/shared/figure/exercises';
import {
  clampAngles, contactAt, JOINT_LIMITS, JOINTS, PART_COUNT, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig,
} from '../../src/features/shared/figure/rig';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const squatFile = () => clone(exerciseClipFiles[0]) as Record<string, any>;
const phases = (steps: number) => Array.from({ length: steps }, (_, index) => index / steps);
const solve = (clip: CompiledClip, phase: number) => solveRig(clampAngles(sampleClip(clip, phase)), clip.anchor, clip.at);

describe('paper rig', () => {
  test('has 12–16 rigid cards, each drawn once, with parents before children', () => {
    expect(PART_COUNT).toBeGreaterThanOrEqual(12);
    expect(PART_COUNT).toBeLessThanOrEqual(16);
    expect([...RIG_PAINT_ORDER].sort((a, b) => a - b)).toEqual(RIG_PARTS.map((_, index) => index));
    RIG_PARTS.forEach((part, index) => expect(part.parent).toBeLessThan(index));
    expect(new Set(RIG_PARTS.map((part) => part.joint)).size).toBe(JOINTS.length);
  });

  test('clamps every joint to its anatomical limit', () => {
    const wild = JOINTS.map(() => 999);
    clampAngles(wild).forEach((value, index) => expect(value).toBe(JOINT_LIMITS[JOINTS[index]][1]));
  });
});

describe('exercise clips', () => {
  test('every authored file is valid, small and has 3–6 key poses', () => {
    expect(Object.keys(exerciseClips).sort()).toEqual(['push-up', 'romanian-deadlift', 'squat']);
    for (const file of exerciseClipFiles) {
      expect(validateClip(file)).toEqual([]);
      expect(JSON.stringify(file).length).toBeLessThan(10_000);
      const clip = compileClip(file);
      expect(clip.keys.length).toBeGreaterThanOrEqual(3);
      expect(clip.keys.length).toBeLessThanOrEqual(6);
      expect((file as { source: string }).source).toMatch(/Hand-authored/);
    }
  });

  test('rejects missing joints, out-of-limit angles, bad timing and key counts', () => {
    const missing = squatFile();
    delete missing.keys[1].angles.kneeNear;
    expect(validateClip(missing).join('\n')).toMatch(/keys\[1\]\.angles\.kneeNear is missing/);

    const beyond = squatFile();
    beyond.keys[2].angles.kneeNear = 170;
    expect(validateClip(beyond).join('\n')).toMatch(/kneeNear 170 is outside 0\.\.150/);

    const narrowed = squatFile();
    narrowed.limits = { kneeNear: [0, 90] };
    expect(validateClip(narrowed).join('\n')).toMatch(/kneeNear 110 is outside 0\.\.90/);

    const timing = squatFile();
    timing.keys[0].toNextMs = 10;
    expect(validateClip(timing).join('\n')).toMatch(/toNextMs must be 120–6000/);

    const few = squatFile();
    few.keys = few.keys.slice(0, 2);
    expect(validateClip(few).join('\n')).toMatch(/3–6 key poses/);

    const still = squatFile();
    still.stillKey = 'nowhere';
    expect(validateClip(still).join('\n')).toMatch(/stillKey/);
    expect(() => compileClip(still)).toThrow(/Invalid exercise clip/);
  });

  test('rejects a lag that would let a planted foot slide, and a pose that lifts a planted foot', () => {
    const lag = squatFile();
    lag.lag = { kneeNear: 0.1 };
    expect(validateClip(lag).join('\n')).toMatch(/lag\.kneeNear would let planted nearToe slide/);

    const lifted = squatFile();
    lifted.keys[2].angles.ankleNear = 5; // breaks the flat-foot sum, so the toe rises off the floor
    expect(validateClip(lifted).join('\n')).toMatch(/nearToe is .* off the floor/);
  });
});

describe('motion', () => {
  test('sampling is a pure function of phase, so 60 Hz and 120 Hz frames agree at the same instant', () => {
    for (const clip of Object.values(exerciseClips)) {
      for (let frame = 0; frame < 60; frame += 1) {
        const at60 = sampleClip(clip, ((frame / 60) * 1000) / clip.cycleMs);
        const at120 = sampleClip(clip, (((frame * 2) / 120) * 1000) / clip.cycleMs);
        expect(at120).toEqual(at60);
      }
      expect(sampleClip(clip, 1.25)).toEqual(sampleClip(clip, 0.25));
      expect(sampleClip(clip, 0)).toEqual([...clip.keys[0]]);
    }
  });

  test('hinge-only: every card keeps its distance to its parent through the whole loop', () => {
    for (const clip of Object.values(exerciseClips)) {
      const rest = solveRig(clip.keys[0], clip.anchor, clip.at);
      for (const phase of phases(48)) {
        const frame = solve(clip, phase);
        RIG_PARTS.forEach((part, index) => {
          if (part.parent < 0) return;
          const length = (solved: number[]) => Math.hypot(
            solved[index * 3] - solved[part.parent * 3], solved[index * 3 + 1] - solved[part.parent * 3 + 1]);
          expect(length(frame)).toBeCloseTo(length(rest), 6);
        });
      }
    }
  });

  test('planted contacts stay on the floor between key poses, and anchored feet never slide', () => {
    for (const clip of Object.values(exerciseClips)) {
      const file = exerciseClipFiles.find((item) => (item as { id: string }).id === clip.id) as { planted: string[] };
      const start = solve(clip, 0);
      for (const phase of phases(96)) {
        const frame = solve(clip, phase);
        for (const contact of file.planted) {
          const [x, y] = contactAt(frame, contact as never);
          const [x0] = contactAt(start, contact as never);
          // Feet keep the floor exactly (linear chain); hands follow a nonlinear arm chain within the tolerance.
          expect(Math.abs(y - RIG_BOX.ground)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
          expect(Math.abs(x - x0)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
        }
        const [, headY] = contactAt(frame, 'headTop');
        expect(headY).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('the finish moment overshoots by about 10 % and stays inside the joint limits once clamped', () => {
    const still = standingClip.keys[0];
    const overshoot = clampAngles(mixPoses(still, celebratePose, 1.1));
    overshoot.forEach((value, index) => {
      const [low, high] = JOINT_LIMITS[JOINTS[index]];
      expect(value).toBeGreaterThanOrEqual(low);
      expect(value).toBeLessThanOrEqual(high);
    });
    expect(clipForMovement('row')).toBe(standingClip);
    expect(clipForMovement('push').id).toBe('push-up');
  });
});

function stubRenderer(log: FigureRendererProps[]): IllustrationRenderer {
  return {
    id: 'stub',
    supports: (movement) => movement === 'squat',
    Figure: (props) => {
      log.push(props);
      return <Text testID="stub-figure">{`${props.movement}:${props.state}`}</Text>;
    },
  };
}

describe('renderer seam', () => {
  test('a registered renderer draws what it supports; the paper rig draws everything else', async () => {
    const log: FigureRendererProps[] = [];
    await render(
      <FoundationProvider reduceMotion={false} renderers={[stubRenderer(log)]}>
        <PaperFigure movement="squat" state="demo" size={120} testID="squat" />
        <PaperFigure movement="hinge" state="demo" size={120} testID="hinge" />
      </FoundationProvider>,
    );
    expect(screen.getByTestId('stub-figure', { includeHiddenElements: true }).props.children).toBe('squat:demo');
    expect(log[0].clip.id).toBe('squat');
    expect(screen.getByTestId('hinge-paper-rig-svg', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('hinge-paper-rig-svg-thighNear', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryAllByTestId('stub-figure', { includeHiddenElements: true })).toHaveLength(1);
  });

  test('Reduce Motion hands every renderer the still state, whatever was asked', async () => {
    const log: FigureRendererProps[] = [];
    await render(
      <MotionProvider reduceMotion>
        <IllustrationProvider renderers={[stubRenderer(log)]}>
          <PoseFigure movement="squat" state="celebrate" size={120} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)?.state).toBe('still');
    expect(PoseFigure).toBe(PaperFigure);
  });

  test('the paper rig draws all 15 cards and a movement with no clip still gets a figure', async () => {
    await render(
      <MotionProvider reduceMotion={false}>
        <PaperFigure movement="tpose" state="demo" size={120} testID="fallback" label="Standing figure" />
      </MotionProvider>,
    );
    const figure = screen.getByTestId('fallback');
    expect(figure.props.accessibilityLabel).toBe('Standing figure');
    expect(figure.props.accessibilityRole).toBe('image');
    for (const part of RIG_PARTS) expect(screen.getByTestId(`fallback-paper-rig-svg-${part.id}`)).toBeTruthy();
    expect(paperRigRenderer.supports('tpose', 'demo')).toBe(true);
  });
});
