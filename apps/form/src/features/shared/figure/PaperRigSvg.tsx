// Default figure renderer: the Open Mat paper rig drawn with react-native-svg and moved with Reanimated.
// Each card is its own small SVG inside a view centred on the card's pivot, so a frame only updates view
// transforms (translate + rotate about the pivot); no SVG is re-rendered while the figure moves. One
// physical material: flat token colours and a thin pale cut edge. No gradients, glows or shadows. A clip's
// prop (the wall) is static scenery drawn like the mat.
import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { t, variantTheme } from '../tokens';
import type { FigureReaction, FigureStillPose } from '../illustration';
import { motionSpring } from '../motion';
import { mixPoses, sampleClip, type CompiledClip } from './clip';
import { celebrateTargetFor, clipStandsStill, nodTargetFor, standingClip } from './exercises';
import { clampAngles, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig, type PaperTone } from './rig';

const PAPER_CUT = variantTheme?.color.art.paperCut ?? t.color.surface;

const TONE: Record<PaperTone, string> = {
  skin: t.color.art.skin,
  shirt: t.color.art.shirt,
  trousers: t.color.art.trousers,
  shoe: t.color.art.shoe,
};
/** Thin cut edge, in rig units, in the paper's own pale colour. */
const CUT_EDGE = 1.6;
const MAT_PATH = 'M14 229 C10 222 42 218.5 120 218 C190 217.5 227 217.5 229.5 223.5 C232 231 199 235.5 130 236 C61 236.5 18 235.5 14 229 Z';
/** A hand-cut paper wall whose left edge is the face at `x` that braced palms touch; its foot stands under the mat. */
const wallPath = (x: number) => `M${x} 228 L${x - 0.6} 30 C${x + 2} 27.5 ${x + 8} 27 ${x + 10.5} 28.5 L${x + 11} 228 Z`;
/** The paper hinge spring: stiffness 300, damping 20.4 (zeta about 0.59), roughly 10 % overshoot, settled by about 0.4 s. */
export const PAPER_HINGE_SPRING = { stiffness: 300, damping: 20.4, mass: 1 } as const;
/** The single bold moment: rise with an overshoot near 10 %, settled well inside a second. */
const CELEBRATE_SPRING = { ...PAPER_HINGE_SPRING, reduceMotion: ReduceMotion.Never } as const;
/** A nod goes in on the app's `snappy` spring and comes back on `gentle`; PaperFigure already applies Reduce Motion. */
const NOD_IN = { ...motionSpring.snappy, reduceMotion: ReduceMotion.Never } as const;
const NOD_OUT = { ...motionSpring.gentle, reduceMotion: ReduceMotion.Never } as const;
/** A nod asked for sooner than this after the last one is dropped, never queued or restarted. */
export const NOD_MIN_GAP_MS = 1200;

/**
 * Whether a reaction key change plays a nod now. Pure, so the gate is testable without Reanimated. The first key a
 * figure sees never plays, and only a resting, unpaused figure nods (a demo or the finish moment owns the pose).
 */
export function nodPlays(
  previous: number | undefined, key: number | undefined, state: 'still' | 'demo' | 'celebrate', paused: boolean, sinceLastMs: number,
): boolean {
  if (key === undefined || previous === undefined || key === previous) return false;
  return state === 'still' && !paused && sinceLastMs >= NOD_MIN_GAP_MS;
}

export type PaperRigProps = {
  clip: CompiledClip;
  /** Effective state: Reduce Motion has already turned every request into `still`. */
  state: 'still' | 'demo' | 'celebrate';
  size: number;
  progress?: SharedValue<number>;
  paused?: boolean;
  /** Which still a `still` figure holds: the loop's rest pose (default) or the clip's Reduce Motion key pose. */
  stillPose?: FigureStillPose;
  /** A one-shot acknowledgment on a still figure; a change of `key` plays it once. PaperFigure strips it under Reduce Motion. */
  reaction?: FigureReaction;
  testID?: string;
};

export function PaperRigSvg({ clip, state, size, progress, paused, stillPose = 'rest', reaction, testID }: PaperRigProps) {
  const scale = size / RIG_BOX.width;
  const phase = useSharedValue(0);
  const blend = useSharedValue(0);
  const nod = useSharedValue(0);
  const looping = state === 'demo' && !progress && !paused;

  useEffect(() => {
    if (!looping) {
      cancelAnimation(phase);
      phase.value = 0;
      return undefined;
    }
    // A clock-driven loop: progress is a pure function of elapsed time, so 60 and 120 Hz show the same pose.
    phase.value = 0;
    phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [looping, clip, phase]);

  useEffect(() => {
    if (state !== 'celebrate') {
      cancelAnimation(blend);
      blend.value = 0;
      return undefined;
    }
    blend.value = 0;
    blend.value = withSpring(1, CELEBRATE_SPRING);
    return () => cancelAnimation(blend);
  }, [state, blend]);

  // One nod per reaction key change, from the resting pose. It is dropped (never queued) inside NOD_MIN_GAP_MS of the last
  // one, and never plays while a demo or the finish moment owns the figure or while paused.
  const seenNod = useRef(reaction?.key);
  const lastNodAt = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    const previous = seenNod.current;
    seenNod.current = reaction?.key;
    const now = Date.now();
    if (!nodPlays(previous, reaction?.key, state, !!paused, now - lastNodAt.current)) return;
    lastNodAt.current = now;
    nod.value = withSequence(withSpring(1, NOD_IN), withSpring(0, NOD_OUT));
    // Runs on a key change only; state and paused are read from this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reaction?.key]);
  useEffect(() => {
    if (state === 'still' && !paused) return undefined;
    cancelAnimation(nod);
    nod.value = 0;
    return undefined;
  }, [state, paused, nod]);

  // The finish moment rises from the clip's own still pose when that pose stands on both feet (squat, hinge, calf
  // raise, standing) and only the upper body moves, so the feet stay planted and a calf raise celebrates on its
  // toes. Any other clip (a plank, a hinged row, a split stance, a lying press) rises from the standing pose.
  const base = state === 'celebrate' && !clipStandsStill(clip) ? standingClip : clip;
  // Rising from standing, a clip anchored on the same contact keeps its own position instead of jumping sideways.
  const at = base !== clip && clip.anchor === standingClip.anchor ? clip.at : base.at;
  // Reduce Motion (PaperFigure decides) holds the key pose; every moving or celebrating figure rests on key 0.
  const restIndex = state === 'still' && stillPose === 'key' ? base.keyPoseIndex : base.stillIndex;
  const still = base.keys[restIndex];
  const finish = useMemo(() => celebrateTargetFor(still), [still]);
  const nodTarget = useMemo(() => nodTargetFor(still, clipStandsStill(base)), [still, base]);
  const solved = useDerivedValue(() => {
    let angles: readonly number[] = still;
    if (state === 'demo') angles = sampleClip(clip, progress ? progress.value : phase.value);
    else if (state === 'celebrate') angles = mixPoses(still, finish, blend.value);
    else if (nod.value !== 0) angles = mixPoses(still, nodTarget, nod.value);
    return solveRig(clampAngles(angles), base.anchor, at);
  });
  const canvas = { width: size, height: RIG_BOX.height * scale, viewBox: `0 0 ${RIG_BOX.width} ${RIG_BOX.height}`, style: { position: 'absolute' as const } };

  return (
    <View testID={testID} style={{ width: size, height: RIG_BOX.height * scale }}>
      {clip.prop?.kind === 'wall' ? (
        <Svg testID={testID ? `${testID}-wall` : undefined} {...canvas}>
          <Path d={wallPath(clip.prop.x)} fill={t.color.art.mat} stroke={PAPER_CUT} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
        </Svg>
      ) : null}
      <Svg {...canvas}>
        <Path d={MAT_PATH} fill={t.color.art.mat} />
      </Svg>
      {RIG_PAINT_ORDER.map((index) => (
        <PaperCard key={RIG_PARTS[index].id} index={index} solved={solved} scale={scale} testID={testID ? `${testID}-${RIG_PARTS[index].id}` : undefined} />
      ))}
    </View>
  );
}

function PaperCard({ index, solved, scale, testID }: { index: number; solved: SharedValue<number[]>; scale: number; testID?: string }) {
  const part = RIG_PARTS[index];
  const [px, py] = part.pivot;
  const reach = part.reach;
  const motion = useAnimatedStyle(() => {
    const frame = solved.value;
    return {
      transform: [
        { translateX: (frame[index * 3] - px) * scale },
        { translateY: (frame[index * 3 + 1] - py) * scale },
        { rotate: `${frame[index * 3 + 2]}deg` },
      ],
    };
  });
  const box = reach * 2 * scale;
  return (
    <Reanimated.View testID={testID} pointerEvents="none"
      style={[{ position: 'absolute', left: (px - reach) * scale, top: (py - reach) * scale, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={`${px - reach} ${py - reach} ${reach * 2} ${reach * 2}`}>
        <Path d={part.path} fill={TONE[part.tone]} stroke={PAPER_CUT} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
  );
}
