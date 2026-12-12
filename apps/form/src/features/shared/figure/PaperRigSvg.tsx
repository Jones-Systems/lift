// Default figure renderer: the Open Mat paper rig drawn with react-native-svg and moved with Reanimated.
// Each card is its own small SVG inside a view centred on the card's pivot, so a frame only updates view
// transforms (translate + rotate about the pivot); no SVG is re-rendered while the figure moves. One
// physical material: flat token colours and a thin pale cut edge. No gradients, glows or shadows. A clip's
// prop (the wall) is static scenery drawn like the mat.
//
// Playback: a demo loops on the UI-thread clock at a chosen tempo (slow motion keeps the frame it is on), can be
// frozen on its current frame for inspection, and when it (or the finish moment) ends on screen the figure eases
// into its rest pose instead of snapping, unless that blend would slide or lift a planted hand or foot. A still
// figure can hold any key pose for step-through inspection.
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
import { blendKeepsContacts, mixPoses, nudgePose, sampleClip, type CompiledClip } from './clip';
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
export const CUT_EDGE = 1.6;
/** The mat, a hand-cut paper oval around the floor line (RIG_BOX.ground) that stays inside the canvas. */
const MAT_PATH = 'M14 232 C10 225 42 221.5 120 221 C190 220.5 227 220.5 229.5 226.5 C232 234 199 238.5 130 239 C61 239.5 18 238.5 14 232 Z';
/** A hand-cut paper wall whose left edge is the face at `x` that braced palms touch; its foot stands under the mat. */
const wallPath = (x: number) => `M${x} 231 L${x - 0.6} 30 C${x + 2} 27.5 ${x + 8} 27 ${x + 10.5} 28.5 L${x + 11} 231 Z`;
/** The paper hinge spring: stiffness 300, damping 20.4 (zeta about 0.59), roughly 10 % overshoot, settled by about 0.4 s. */
export const PAPER_HINGE_SPRING = { stiffness: 300, damping: 20.4, mass: 1 } as const;
/** The single bold moment: rise with an overshoot near 10 %, settled well inside a second. */
const CELEBRATE_SPRING = { ...PAPER_HINGE_SPRING, reduceMotion: ReduceMotion.Never } as const;
/** A nod goes in on the app's `snappy` spring and comes back on `gentle`; PaperFigure already applies Reduce Motion. */
export const NOD_IN = { ...motionSpring.snappy, reduceMotion: ReduceMotion.Never } as const;
export const NOD_OUT = { ...motionSpring.gentle, reduceMotion: ReduceMotion.Never } as const;
/**
 * A nod asked for sooner than this after the last one started is dropped, never queued or restarted. It is longer than
 * a whole nod (both springs settle in well under a second), so a new nod never starts while one is still moving.
 */
export const NOD_MIN_GAP_MS = 1200;
/** A demo or finish moment that ends on screen eases into the rest pose over this long instead of snapping to it. */
export const SETTLE_MS = 360;
const SETTLE_TIMING = { duration: SETTLE_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;
/** Playback rates the clock loop accepts; a request outside them is clamped (1 is the authored speed). */
export const TEMPO_RANGE = [0.25, 2] as const;

/** The loop rate a renderer uses for a requested tempo: the authored speed unless a finite rate is asked for, clamped. */
export function loopRate(tempo: number | undefined): number {
  if (tempo === undefined || !Number.isFinite(tempo)) return 1;
  return Math.min(TEMPO_RANGE[1], Math.max(TEMPO_RANGE[0], tempo));
}

/** Milliseconds on a clock that never jumps backwards with the wall clock, for gaps between reactions. */
const monotonicNow = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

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

/**
 * Whether a state change eases into the rest pose instead of snapping. Pure, so the gate is testable without Reanimated.
 * Only a demo or the finish moment that ends on screen (not paused) settles, and only into the rest pose of the same clip:
 * a figure holding a key pose (Reduce Motion, step-through) changes instantly, and a hidden figure has nothing to show.
 */
export function settlePlays(
  previous: 'still' | 'demo' | 'celebrate', next: 'still' | 'demo' | 'celebrate', paused: boolean, holdsRestPose: boolean, sameClip: boolean,
): boolean {
  return next === 'still' && previous !== 'still' && !paused && holdsRestPose && sameClip;
}

/** One clock loop from `from` (0..1) at `cycleMs` per cycle: finish this cycle, then repeat whole cycles (phase wraps). */
function loopFrom(from: number, cycleMs: number) {
  const linear = { easing: Easing.linear, reduceMotion: ReduceMotion.Never } as const;
  return withSequence(
    withTiming(1, { ...linear, duration: Math.max(0, (1 - from) * cycleMs) }),
    withRepeat(withTiming(2, { ...linear, duration: cycleMs }), -1, false),
  );
}

export type PaperRigProps = {
  clip: CompiledClip;
  /** Effective state: Reduce Motion has already turned every request into `still`. */
  state: 'still' | 'demo' | 'celebrate';
  size: number;
  progress?: SharedValue<number>;
  /** Off screen or covered: the loop stops and rests on its first pose, and nothing animates. */
  paused?: boolean;
  /** Playback rate of the clock loop (1 is authored speed, 0.5 slow motion). A change keeps the current frame. */
  tempo?: number;
  /** Holds a playing demo on its current frame for inspection; clearing it resumes from that same frame. */
  frozen?: boolean;
  /** A still figure holds this key pose (0-based, wrapping) for step-through inspection, instead of its rest or key pose. */
  pose?: number;
  /** Which still a `still` figure holds: the loop's rest pose (default) or the clip's Reduce Motion key pose. */
  stillPose?: FigureStillPose;
  /** A one-shot acknowledgment on a still figure; a change of `key` plays it once. PaperFigure strips it under Reduce Motion. */
  reaction?: FigureReaction;
  testID?: string;
};

export function PaperRigSvg({ clip, state, size, progress, paused, tempo, frozen, pose, stillPose = 'rest', reaction, testID }: PaperRigProps) {
  const scale = size / RIG_BOX.width;
  const phase = useSharedValue(0);
  const blend = useSharedValue(0);
  const nod = useSharedValue(0);
  const settle = useSharedValue(0);
  const rate = loopRate(tempo);
  // The clock loop owns the phase while a demo plays on screen without a rep driver; frozen keeps it on its frame.
  const cycling = state === 'demo' && !progress && !paused;
  const running = cycling && !frozen;

  // The finish moment rises from the clip's own still pose when that pose stands on both feet (squat, hinge, calf
  // raise, standing) and only the upper body moves, so the feet stay planted and a calf raise celebrates on its
  // toes. Any other clip (a plank, a hinged row, a split stance, a lying press) rises from the standing pose.
  const base = state === 'celebrate' && !clipStandsStill(clip) ? standingClip : clip;
  // Rising from standing, a clip anchored on the same contact keeps its own position instead of jumping sideways.
  const at = base !== clip && clip.anchor === standingClip.anchor ? clip.at : base.at;
  // Step-through inspection holds any key; Reduce Motion (PaperFigure decides) holds the key pose; every moving or
  // celebrating figure rests on key 0.
  const inspecting = state === 'still' && pose !== undefined && Number.isFinite(pose);
  const count = base.keys.length;
  const restIndex = inspecting
    ? ((Math.trunc(pose as number) % count) + count) % count
    : state === 'still' && stillPose === 'key' ? base.keyPoseIndex : base.stillIndex;
  const still = base.keys[restIndex];
  const holdsRest = !inspecting && stillPose === 'rest';
  const finish = useMemo(() => celebrateTargetFor(still), [still]);
  // What a nod adds to any pose: the chin drop, and a small bow only on a standing figure (no planted hand can slide).
  const nodOffset = useMemo(() => {
    const target = nodTargetFor(still, clipStandsStill(base));
    return target.map((value, index) => value - still[index]);
  }, [still, base]);
  const settleFrom = useSharedValue<readonly number[]>(still);

  // Settle: a demo or finish moment that ends on screen eases from the frame it was showing into the rest pose. Declared
  // before the loop and finish effects, so it reads their last frame before they reset. The blend is straight through
  // joint space, off the clip's own path, so a frame it cannot leave without sliding a planted contact snaps instead.
  const previous = useRef({ state, clip });
  useEffect(() => {
    const before = previous.current;
    previous.current = { state, clip };
    const sameClip = before.clip === clip && (before.state !== 'celebrate' || clipStandsStill(clip));
    if (!settlePlays(before.state, state, !!paused, holdsRest, sameClip)) {
      cancelAnimation(settle);
      settle.value = 0;
      return undefined;
    }
    const last = clampAngles(before.state === 'demo'
      ? sampleClip(clip, progress ? progress.value : phase.value)
      : mixPoses(still, finish, blend.value));
    if (!blendKeepsContacts(base, last, still)) {
      cancelAnimation(settle);
      settle.value = 0;
      return undefined;
    }
    settleFrom.value = last;
    settle.value = 1;
    settle.value = withTiming(0, SETTLE_TIMING);
    return undefined;
    // Runs on a state change only; the poses it reads belong to this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, clip, paused, holdsRest]);

  useEffect(() => {
    if (!cycling) {
      cancelAnimation(phase);
      phase.value = 0;
      return undefined;
    }
    // Frozen: the clock stops where it is, so play resumes from the same frame.
    if (!running) return undefined;
    // A clock-driven loop: progress is a pure function of elapsed time, so 60 and 120 Hz show the same pose. A new
    // tempo or a resume continues from the current frame instead of restarting the rep.
    const from = phase.value - Math.floor(phase.value);
    phase.value = from;
    phase.value = loopFrom(from, clip.cycleMs / rate);
    return () => cancelAnimation(phase);
  }, [cycling, running, rate, clip, phase]);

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
  // one, and never starts while a demo or the finish moment owns the figure or while paused.
  const seenNod = useRef(reaction?.key);
  const lastNodAt = useRef(Number.NEGATIVE_INFINITY);
  useEffect(() => {
    const before = seenNod.current;
    seenNod.current = reaction?.key;
    const now = monotonicNow();
    if (!nodPlays(before, reaction?.key, state, !!paused, now - lastNodAt.current)) return;
    lastNodAt.current = now;
    nod.value = withSequence(withSpring(1, NOD_IN), withSpring(0, NOD_OUT));
    // Runs on a key change only; state and paused are read from this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reaction?.key]);
  // A nod still moving when a demo or the finish moment takes over eases out on top of it instead of snapping the head
  // back; a hidden figure simply drops it.
  useEffect(() => {
    if (paused) {
      cancelAnimation(nod);
      nod.value = 0;
      return undefined;
    }
    if (state !== 'still') nod.value = withSpring(0, NOD_OUT);
    return undefined;
  }, [state, paused, nod]);

  const solved = useDerivedValue(() => {
    let angles: readonly number[] = still;
    if (state === 'demo') angles = sampleClip(clip, progress ? progress.value : phase.value);
    else if (state === 'celebrate') angles = mixPoses(still, finish, blend.value);
    else if (settle.value > 0) angles = mixPoses(still, settleFrom.value, settle.value);
    if (nod.value !== 0) angles = nudgePose(angles, nodOffset, nod.value);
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
