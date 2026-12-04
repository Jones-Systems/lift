// Default figure renderer: the Open Mat paper rig drawn with react-native-svg and moved with Reanimated.
// Each card is its own small SVG inside a view centred on the card's pivot, so a frame only updates view
// transforms (translate + rotate about the pivot); no SVG is re-rendered while the figure moves. One
// physical material: flat token colours and a thin pale cut edge. No gradients, glows or shadows.
import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { t } from '../tokens';
import { mixPoses, sampleClip, type CompiledClip } from './clip';
import { celebratePose, standingClip } from './exercises';
import { clampAngles, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig, type PaperTone } from './rig';

const TONE: Record<PaperTone, string> = {
  skin: t.color.art.skin,
  shirt: t.color.art.shirt,
  trousers: t.color.art.trousers,
  shoe: t.color.art.shoe,
};
/** Thin cut edge, in rig units, in the paper's own pale colour. */
const CUT_EDGE = 1.6;
const MAT_PATH = 'M14 229 C10 222 42 218.5 120 218 C190 217.5 227 217.5 229.5 223.5 C232 231 199 235.5 130 236 C61 236.5 18 235.5 14 229 Z';
/** The single bold moment: rise with an overshoot near 10 %, settled well inside a second. */
const CELEBRATE_SPRING = { stiffness: 300, damping: 20.4, mass: 1, reduceMotion: ReduceMotion.Never } as const;

export type PaperRigProps = {
  clip: CompiledClip;
  /** Effective state: Reduce Motion has already turned every request into `still`. */
  state: 'still' | 'demo' | 'celebrate';
  size: number;
  progress?: SharedValue<number>;
  paused?: boolean;
  testID?: string;
};

export function PaperRigSvg({ clip, state, size, progress, paused, testID }: PaperRigProps) {
  const scale = size / RIG_BOX.width;
  const phase = useSharedValue(0);
  const blend = useSharedValue(0);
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

  const base = state === 'celebrate' ? standingClip : clip;
  // A clip anchored on the same contact as standing keeps its own position, so the squat or hinge still pose
  // raises its arms in place instead of jumping about 7 rig units sideways to the standing clip's anchor.
  const at = state === 'celebrate' && clip.anchor === standingClip.anchor ? clip.at : base.at;
  const still = base.keys[base.stillIndex];
  const solved = useDerivedValue(() => {
    let angles: readonly number[] = still;
    if (state === 'demo') angles = sampleClip(clip, progress ? progress.value : phase.value);
    else if (state === 'celebrate') angles = mixPoses(still, celebratePose, blend.value);
    return solveRig(clampAngles(angles), base.anchor, at);
  });

  return (
    <View testID={testID} style={{ width: size, height: RIG_BOX.height * scale }}>
      <Svg width={size} height={RIG_BOX.height * scale} viewBox={`0 0 ${RIG_BOX.width} ${RIG_BOX.height}`} style={{ position: 'absolute' }}>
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
        <Path d={part.path} fill={TONE[part.tone]} stroke={t.color.surface} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
  );
}
