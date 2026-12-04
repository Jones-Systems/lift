import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { FoundationProvider } from '../../src/features/shared/foundation';
import {
  IllustrationProvider, PaperFigure, PoseFigure, paperRigRenderer,
  type FigureRendererProps, type IllustrationRenderer,
} from '../../src/features/shared/illustration';
import { CONTACT_TOLERANCE, compileClip, mixPoses, sampleClip, validateClip, type CompiledClip } from '../../src/features/shared/figure/clip';
import {
  celebratePose, celebrateTargetFor, clipForMovement, clipStandsStill, exerciseClipFiles, exerciseClips, NOD_NECK, NOD_SPINE, nodTargetFor,
  standingClip,
} from '../../src/features/shared/figure/exercises';
import { NOD_MIN_GAP_MS, nodPlays } from '../../src/features/shared/figure/PaperRigSvg';
import { CLIP_HOLD_MS, CLIP_MS } from '../../src/features/onboarding/v3/motionLocal';
import { GalleryPageView } from '../../src/gallery/registry';
import {
  clampAngles, contactAt, contactPoint, JOINT_LIMITS, JOINTS, PART_COUNT, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig,
} from '../../src/features/shared/figure/rig';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const squatFile = () => clone(exerciseClipFiles[0]) as Record<string, any>;
const phases = (steps: number) => Array.from({ length: steps }, (_, index) => index / steps);
const solve = (clip: CompiledClip, phase: number) => solveRig(clampAngles(sampleClip(clip, phase)), clip.anchor, clip.at);
const fileFor = (id: string) => exerciseClipFiles.find((item) => (item as { id: string }).id === id) as Record<string, any>;
const angleOf = (pose: readonly number[], joint: (typeof JOINTS)[number]) => pose[JOINTS.indexOf(joint)];

/** Points along a card's outline (its M/L/C/Z path) in rest-pose rig space, so tests can bound the drawn card. */
function outline(path: string): [number, number][] {
  const tokens = path.match(/[MLCZ]|-?\d*\.?\d+/g) ?? [];
  const points: [number, number][] = [];
  let index = 0;
  let command = '';
  let at: [number, number] = [0, 0];
  const read = () => Number(tokens[index++]);
  while (index < tokens.length) {
    if (/[MLCZ]/.test(tokens[index])) command = tokens[index++];
    if (command === 'Z') continue;
    if (command === 'M' || command === 'L') { at = [read(), read()]; points.push(at); continue; }
    const [c1, c2, end]: [number, number][] = [[read(), read()], [read(), read()], [read(), read()]];
    for (let step = 1; step <= 12; step += 1) {
      const u = step / 12; const v = 1 - u;
      points.push([0, 1].map((axis) => v * v * v * at[axis] + 3 * v * v * u * c1[axis] + 3 * v * u * u * c2[axis] + u * u * u * end[axis]) as [number, number]);
    }
    at = end;
  }
  return points;
}
const OUTLINES = RIG_PARTS.map((part) => outline(part.path));
/** Every drawn card point in canvas space for one solved frame. */
function cardPoints(solved: number[]): [number, number][] {
  return RIG_PARTS.flatMap((part, index) => OUTLINES[index].map(([x, y]) => contactPoint(solved, index, [x - part.pivot[0], y - part.pivot[1]])));
}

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
    expect(Object.keys(exerciseClips).sort()).toEqual([
      'bicep-curl', 'calf-raise', 'dead-bug', 'floor-press', 'forearm-plank', 'glute-bridge', 'overhead-press', 'push-up',
      'romanian-deadlift', 'split-squat', 'squat', 'supported-row', 'wall-push-up',
    ]);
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

  test('every still pose is the first key and held at least 300 ms, so a finished or paused demo rests on it', () => {
    for (const clip of Object.values(exerciseClips)) {
      expect(clip.stillIndex).toBe(0);
      expect(clip.holds[0]).toBeGreaterThanOrEqual(300);
    }
  });

  test('rejects a late still pose, a brace without a wall, a misplaced wall, a palm off the wall and a bad demo count', () => {
    const late = squatFile();
    late.stillKey = 'bottom';
    expect(validateClip(late).join('\n')).toMatch(/stillKey must be the first key/);

    const loose = squatFile();
    loose.braced = ['nearPalm'];
    expect(validateClip(loose).join('\n')).toMatch(/braced contacts need a prop/);

    const wall = squatFile();
    wall.prop = { kind: 'wall', x: 60 };
    expect(validateClip(wall).join('\n')).toMatch(/prop must be/);

    const cycles = squatFile();
    cycles.demoCycles = 4;
    expect(validateClip(cycles).join('\n')).toMatch(/demoCycles must be 1, 2 or 3/);

    const away = clone(fileFor('wall-push-up'));
    away.prop.x += 6;
    expect(validateClip(away).join('\n')).toMatch(/nearPalm is -6\.0 off the wall/);

    const sliding = clone(fileFor('wall-push-up'));
    sliding.lag = { elbowNear: 0.1 };
    expect(validateClip(sliding).join('\n')).toMatch(/lag\.elbowNear would let planted nearPalm slide/);

    const arched = clone(fileFor('floor-press'));
    arched.keys[0].angles.spine = -10;
    expect(validateClip(arched).join('\n')).toMatch(/upperBack is .* off the floor/);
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
    expect(clipForMovement('side')).toBe(standingClip);
    expect(clipForMovement('push').id).toBe('push-up');
    expect(clipForMovement('row').id).toBe('supported-row');
    expect(clipForMovement('press').id).toBe('floor-press');
    expect(clipForMovement('overhead').id).toBe('overhead-press');
    expect(clipForMovement('bridge').id).toBe('glute-bridge');
    expect(clipForMovement('plank').id).toBe('forearm-plank');
    expect(clipForMovement('curl').id).toBe('bicep-curl');
  });

  test('no card sinks through the floor or leaves the canvas at any point of any loop', () => {
    for (const clip of Object.values(exerciseClips)) {
      for (const phase of phases(48)) {
        for (const [x, y] of cardPoints(solve(clip, phase))) {
          expect(y).toBeLessThanOrEqual(RIG_BOX.ground + CONTACT_TOLERANCE);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(RIG_BOX.width);
        }
      }
    }
  });

  test('braced palms stay on the wall face through the loop, and no card passes through the wall', () => {
    const clip = exerciseClips['wall-push-up'];
    const wall = clip.prop!;
    expect(wall.kind).toBe('wall');
    const start = solve(clip, 0);
    for (const phase of phases(96)) {
      const frame = solve(clip, phase);
      for (const contact of fileFor('wall-push-up').braced as ('nearPalm' | 'farPalm')[]) {
        const [x, y] = contactAt(frame, contact);
        expect(Math.abs(x - wall.x)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
        expect(Math.abs(y - contactAt(start, contact)[1])).toBeLessThanOrEqual(CONTACT_TOLERANCE);
      }
      for (const [x] of cardPoints(frame)) expect(x).toBeLessThanOrEqual(wall.x + CONTACT_TOLERANCE);
    }
  });

  test('only a still pose standing on both feet celebrates in place, and only the upper body moves', () => {
    const standing = Object.values(exerciseClips).filter(clipStandsStill).map((clip) => clip.id).sort();
    expect(standing).toEqual(['bicep-curl', 'calf-raise', 'overhead-press', 'romanian-deadlift', 'squat']);
    expect(clipStandsStill(standingClip)).toBe(true);
    expect(celebrateTargetFor(standingClip.keys[0])).toEqual([...celebratePose]);
    const calf = exerciseClips['calf-raise'];
    const finish = celebrateTargetFor(calf.keys[0]);
    expect(angleOf(finish, 'ankleNear')).toBe(angleOf(calf.keys[0], 'ankleNear'));
    expect(angleOf(finish, 'shoulderNear')).toBe(angleOf(celebratePose, 'shoulderNear'));
    const overshoot = solveRig(clampAngles(mixPoses(calf.keys[0], finish, 1.1)), calf.anchor, calf.at);
    for (const toe of ['nearToe', 'farToe'] as const) expect(contactAt(overshoot, toe)[1]).toBeCloseTo(RIG_BOX.ground, 6);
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

function catchAllRenderer(log: FigureRendererProps[]): IllustrationRenderer {
  return { id: 'catch-all', supports: () => true, Figure: (props) => { log.push(props); return <Text testID="catch-all-figure">{props.state}</Text>; } };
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

  test('Reduce Motion holds the key pose for a figure that would play its exercise, and the rest pose for the finish moment', async () => {
    const log: FigureRendererProps[] = [];
    await render(
      <MotionProvider reduceMotion>
        <IllustrationProvider renderers={[catchAllRenderer(log)]}>
          <PaperFigure movement="squat" state="demo" size={120} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)).toMatchObject({ state: 'still', stillPose: 'key' });
    await render(
      <MotionProvider reduceMotion>
        <IllustrationProvider renderers={[catchAllRenderer(log)]}>
          <PaperFigure movement="squat" state="celebrate" size={120} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)).toMatchObject({ state: 'still', stillPose: 'rest' });
    await render(
      <MotionProvider reduceMotion={false}>
        <IllustrationProvider renderers={[catchAllRenderer(log)]}>
          <PaperFigure movement="squat" state="still" size={120} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)).toMatchObject({ state: 'still', stillPose: 'rest' });
  });

  test('a reaction reaches the renderer on a figure that moves, and Reduce Motion drops it', async () => {
    const log: FigureRendererProps[] = [];
    await render(
      <MotionProvider reduceMotion>
        <IllustrationProvider renderers={[catchAllRenderer(log)]}>
          <PaperFigure movement="squat" state="demo" size={120} reaction={{ kind: 'nod', key: 3 }} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)).toMatchObject({ state: 'still', stillPose: 'key' });
    expect(log.at(-1)?.reaction).toBeUndefined();
    await screen.unmount();
    await render(
      <MotionProvider reduceMotion={false}>
        <IllustrationProvider renderers={[catchAllRenderer(log)]}>
          <PaperFigure movement="stand" state="still" size={120} reaction={{ kind: 'nod', key: 3 }} />
        </IllustrationProvider>
      </MotionProvider>,
    );
    expect(log.at(-1)).toMatchObject({ state: 'still', stillPose: 'rest' });
    expect(log.at(-1)?.reaction).toEqual({ kind: 'nod', key: 3 });
  });

  test('the wall push-up draws its wall as scenery; a clip without a prop draws none', async () => {
    await render(
      <MotionProvider reduceMotion={false}>
        <PaperFigure movement="wallpush" state="still" size={120} testID="wall" />
        <PaperFigure movement="squat" state="still" size={120} testID="plain" />
      </MotionProvider>,
    );
    expect(screen.getByTestId('wall-paper-rig-svg-wall', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('plain-paper-rig-svg-wall', { includeHiddenElements: true })).toBeNull();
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

describe('Reduce Motion key poses', () => {
  test('squat and the RDL show their bottom; press, bridge and curl their top; every other clip its rest pose', () => {
    expect(exerciseClips.squat.keyPoseIndex).toBe(2);
    expect(exerciseClips.squat.stillIndex).toBe(0);
    expect(exerciseClips['romanian-deadlift'].keyPoseIndex).toBe(2);
    expect(exerciseClips['romanian-deadlift'].stillIndex).toBe(0);
    expect(exerciseClips['overhead-press'].keyPoseIndex).toBe(2);
    expect(exerciseClips['glute-bridge'].keyPoseIndex).toBe(2);
    expect(exerciseClips['bicep-curl'].keyPoseIndex).toBe(2);
    expect(exerciseClips['forearm-plank'].keyPoseIndex).toBe(exerciseClips['forearm-plank'].stillIndex);
    for (const id of ['push-up', 'floor-press', 'supported-row', 'calf-raise', 'split-squat', 'dead-bug', 'wall-push-up']) {
      expect(exerciseClips[id].keyPoseIndex).toBe(exerciseClips[id].stillIndex);
    }
    expect(standingClip.keyPoseIndex).toBe(0);
    const unknown = squatFile();
    unknown.keyPoseKey = 'nowhere';
    expect(validateClip(unknown).join('\n')).toMatch(/keyPoseKey must name a key/);
    expect(() => compileClip(unknown)).toThrow(/keyPoseKey must name a key/);
  });

  test('the key pose changes nothing about the onboarding loop timing', () => {
    expect(exerciseClips.squat.cycleMs).toBe(CLIP_MS);
    expect(exerciseClips.squat.holds[0]).toBe(CLIP_HOLD_MS);
    expect(exerciseClips['romanian-deadlift'].cycleMs).toBe(3650);
  });

  test('each key pose is the frame that names its exercise', () => {
    const keyOf = (id: string) => exerciseClips[id].keys[exerciseClips[id].keyPoseIndex];
    expect(angleOf(keyOf('squat'), 'kneeNear')).toBeGreaterThanOrEqual(100);
    expect(angleOf(keyOf('romanian-deadlift'), 'pelvis')).toBeGreaterThanOrEqual(70);
    expect(angleOf(keyOf('romanian-deadlift'), 'kneeNear')).toBeLessThanOrEqual(25);
    expect(angleOf(keyOf('overhead-press'), 'shoulderNear')).toBeGreaterThanOrEqual(150);
    expect(angleOf(keyOf('bicep-curl'), 'elbowNear')).toBeGreaterThanOrEqual(120);
    const bridge = exerciseClips['glute-bridge'];
    const rest = solveRig(clampAngles(bridge.keys[bridge.stillIndex]), bridge.anchor, bridge.at);
    const top = solveRig(clampAngles(keyOf('glute-bridge')), bridge.anchor, bridge.at);
    expect(RIG_BOX.ground - contactAt(top, 'sacrum')[1]).toBeGreaterThanOrEqual(15);
    expect(RIG_BOX.ground - contactAt(rest, 'sacrum')[1]).toBeLessThan(5);
  });

  test('the pelvis may rise above the shoulders, and the new contacts reject a lifted shoulder, a sliding elbow and a floating elbow', () => {
    expect(JOINT_LIMITS.pelvis[0]).toBe(-120);

    const sliding = clone(fileFor('forearm-plank'));
    sliding.lag = { elbowFar: 0.1 };
    expect(validateClip(sliding).join('\n')).toMatch(/lag\.elbowFar would let planted farElbow slide/);

    const lifted = clone(fileFor('glute-bridge'));
    lifted.keys[2].angles.pelvis = -100;
    expect(validateClip(lifted).join('\n')).toMatch(/shoulders is .* off the floor/);

    const floating = clone(fileFor('forearm-plank'));
    floating.keys[0].angles.shoulderNear = 60; // the elbow rises off the floor while the toes stay planted
    expect(validateClip(floating).join('\n')).toMatch(/nearElbow is .* off the floor/);
  });

  test('the glute bridge lifts the hips while the shoulders and feet stay on the floor', () => {
    const clip = exerciseClips['glute-bridge'];
    for (const phase of phases(48)) {
      const frame = solve(clip, phase);
      for (const contact of ['shoulders', 'nearToe', 'nearHeel'] as const) {
        expect(Math.abs(contactAt(frame, contact)[1] - RIG_BOX.ground)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
      }
    }
  });
});

describe('figure gallery key poses', () => {
  test('lists every clip under Reduce Motion and keeps the demo cards', async () => {
    await render(<GalleryPageView id="figure" onOpen={() => undefined} />);
    expect(screen.getByTestId('figure-card-key-poses')).toBeTruthy();
    expect(screen.getByText('Reduce Motion key poses')).toBeTruthy();
    expect(screen.getByTestId('figure-key-squat', { includeHiddenElements: true })).toBeTruthy();
    expect(Object.keys(exerciseClips)).toHaveLength(13);
    for (const clip of Object.values(exerciseClips)) {
      expect(screen.getByTestId(`figure-key-${clip.id}`, { includeHiddenElements: true })).toBeTruthy();
    }
    expect(screen.getByTestId('figure-card-overhead-press')).toBeTruthy();
  });
});

describe('the nod reaction', () => {
  const diffs = (a: readonly number[], b: readonly number[]) => JOINTS.map((joint, index) => [joint, b[index] - a[index]] as const).filter(([, delta]) => delta !== 0);

  test('a standing figure drops the chin and bows a little; nothing else moves', () => {
    const still = standingClip.keys[0];
    expect(diffs(still, nodTargetFor(still, true))).toEqual([['spine', NOD_SPINE], ['neck', NOD_NECK]].sort(
      (a, b) => JOINTS.indexOf(a[0] as never) - JOINTS.indexOf(b[0] as never)));
    expect(NOD_NECK).toBe(14);
    expect(NOD_SPINE).toBe(3);
  });

  test('a figure that is not standing keeps its spine, so a planted hand never slides', () => {
    const push = exerciseClips['push-up'];
    const still = push.keys[push.stillIndex];
    expect(diffs(still, nodTargetFor(still, false))).toEqual([['neck', NOD_NECK]]);
    expect(clipStandsStill(push)).toBe(false);
    const rest = solveRig(clampAngles(still), push.anchor, push.at);
    const nodded = solveRig(clampAngles(nodTargetFor(still, false)), push.anchor, push.at);
    for (const palm of ['nearPalm', 'farPalm'] as const) {
      const [x, y] = contactAt(rest, palm);
      const [nx, ny] = contactAt(nodded, palm);
      expect(Math.abs(nx - x)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
      expect(Math.abs(ny - y)).toBeLessThanOrEqual(CONTACT_TOLERANCE);
    }
  });

  test('the chin stops at the neck limit', () => {
    const bridge = exerciseClips['glute-bridge'];
    const top = bridge.keys[bridge.keyPoseIndex];
    expect(angleOf(clampAngles(nodTargetFor(top, false)), 'neck')).toBe(JOINT_LIMITS.neck[1]);
    expect(JOINT_LIMITS.neck[1]).toBe(50);
  });

  test('the gate plays the first change only, and only for a resting, unpaused figure after the gap', () => {
    expect(nodPlays(0, 1, 'still', false, Number.POSITIVE_INFINITY)).toBe(true);
    expect(nodPlays(undefined, 1, 'still', false, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, undefined, 'still', false, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, 1, 'still', false, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, 2, 'demo', false, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, 2, 'celebrate', false, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, 2, 'still', true, Number.POSITIVE_INFINITY)).toBe(false);
    expect(nodPlays(1, 2, 'still', false, NOD_MIN_GAP_MS - 1)).toBe(false);
    expect(nodPlays(1, 2, 'still', false, NOD_MIN_GAP_MS)).toBe(true);
    expect(NOD_MIN_GAP_MS).toBe(1200);
  });

  test('a new reaction key re-renders the real figure with all 15 cards and does not throw', async () => {
    const view = await render(
      <MotionProvider reduceMotion={false}>
        <PaperFigure movement="stand" size={120} reaction={{ kind: 'nod', key: 0 }} testID="nodder" />
      </MotionProvider>,
    );
    await view.rerender(
      <MotionProvider reduceMotion={false}>
        <PaperFigure movement="stand" size={120} reaction={{ kind: 'nod', key: 1 }} testID="nodder" />
      </MotionProvider>,
    );
    for (const part of RIG_PARTS) expect(screen.getByTestId(`nodder-paper-rig-svg-${part.id}`, { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('figure gallery nod', () => {
  test('offers a Nod card with a play action', async () => {
    await render(<GalleryPageView id="figure" onOpen={() => undefined} />);
    expect(screen.getByTestId('figure-card-nod')).toBeTruthy();
    expect(screen.getByTestId('figure-nod', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('figure-nod-play')).toBeTruthy();
  });
});
