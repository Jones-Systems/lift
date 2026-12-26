import { memo, useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { mixPoses, poseFrom } from '../../features/shared/figure/clip';
import { clampAngles, contactAt, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig, type Joint } from '../../features/shared/figure/rig';
import type { Edition } from '../contract';
import { AthleteEdition } from '../athlete';
import { Forearm, Hand, Sleeve } from '../athlete/Arms';
import { Calf, Head, Jersey, Shoe, Thigh, Waist } from '../athlete/Body';
import { inks } from '../athlete/inks';
import { r } from './recap.tokens';

/*
 * The paper athlete on the move. The exercise clips stay in one place, so walking and jogging have their own
 * hand-set strides here: eight poses of one leg through a full step, with the other leg half a step behind.
 * The lower foot always stands on the ground line, so feet never float or sink.
 */
export type Gait = 'stroll' | 'jog';
type Stride = { hip: number[]; knee: number[]; ankle: number[]; lean: number; swing: number; reach: number; elbow: number; spring: number };
const strides: Record<Gait, Stride> = {
  stroll: {
    hip: [24, 19, 6, -8, -18, -8, 16, 28], knee: [4, 13, 8, 4, 12, 50, 58, 24], ankle: [0, -1, 3, 7, 4, 0, 8, 4],
    lean: 2, swing: 25, reach: 5, elbow: 20, spring: 0,
  },
  jog: {
    hip: [32, 18, -4, -20, -12, 18, 42, 44], knee: [16, 36, 28, 14, 62, 100, 88, 40], ankle: [0, 25, 27, -8, 0, 0, 10, 10],
    lean: 8, swing: 38, reach: -4, elbow: 92, spring: 11,
  },
};
/** Ground covered by one full step cycle, as a share of the figure's width. Pages use it to match speed to feet. */
export const strideLength: Record<Gait, number> = { stroll: 0.62, jog: 0.95 };

const standing = poseFrom({ shoulderNear: 4, shoulderFar: -3 });
const cheering = poseFrom({ spine: -6, neck: -12, shoulderNear: 152, elbowNear: 14, shoulderFar: 138, elbowFar: 20 });

function around(values: readonly number[], at: number) {
  'worklet';
  const n = values.length;
  const x = (at - Math.floor(at)) * n;
  const i = Math.floor(x);
  const t = x - i;
  const [a, b, c, d] = [values[(i + n - 1) % n], values[i % n], values[(i + 1) % n], values[(i + 2) % n]];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** Joint angles in the rig's own order for one moment of a stride. */
function stepping(gait: Stride, at: number) {
  'worklet';
  const swing = Math.cos(at * 2 * Math.PI);
  return [
    gait.lean, 0, -gait.lean * 0.6,
    gait.reach - gait.swing * swing, gait.elbow - gait.elbow * 0.2 * swing, 0,
    gait.reach + gait.swing * swing, gait.elbow + gait.elbow * 0.2 * swing, 0,
    around(gait.hip, at), around(gait.knee, at), around(gait.ankle, at),
    around(gait.hip, at + 0.5), around(gait.knee, at + 0.5), around(gait.ankle, at + 0.5),
  ];
}

export type Drive = {
  /** Steps taken so far. One whole number is a left and a right foot. */
  phase: SharedValue<number>;
  /** 1 is in full stride and 0 is standing. */
  pace: SharedValue<number>;
  /** 1 has both arms in the air. */
  cheer: SharedValue<number>;
  /** Height off the ground, 0 to 1. */
  hop: SharedValue<number>;
};

function Artwork({ joint, far, edition }: { joint: Joint; far: boolean; edition: Edition }) {
  const paper = inks[edition];
  if (joint === 'neck') return <Head p={paper} edition={edition} supine={false} />;
  if (joint === 'spine') return <Jersey p={paper} edition={edition} />;
  if (joint === 'pelvis') return <Waist p={paper} />;
  if (joint.startsWith('shoulder')) return <Sleeve p={paper} far={far} />;
  if (joint.startsWith('elbow')) return <Forearm p={paper} far={far} />;
  if (joint.startsWith('wrist')) return <Hand p={paper} far={far} move="stand" grip="empty" />;
  if (joint.startsWith('hip')) return <Thigh p={paper} far={far} />;
  return joint.startsWith('knee') ? <Calf p={paper} far={far} /> : <Shoe p={paper} far={far} />;
}

const Piece = memo(function Piece({ index, solved, edition }: { index: number; solved: SharedValue<number[]>; edition: Edition }) {
  const { joint, reach, side } = RIG_PARTS[index];
  const far = side === 'far';
  // The far limbs sit a little forward, so matching limbs never hide each other.
  const offset = !far ? 0 : /hip|knee|ankle/.test(joint) ? 8 : 6;
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: solved.value[index * 3] + offset }, { translateY: solved.value[index * 3 + 1] },
      { rotate: `${solved.value[index * 3 + 2]}deg` },
    ],
  }));
  const half = joint === 'neck' ? 40 : reach + 4;
  return (
    <Animated.View style={[s.piece, { left: -half, top: -half, width: half * 2, height: half * 2 }, motion]}>
      <Svg width={half * 2} height={half * 2} viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}>
        <Artwork joint={joint} far={far} edition={edition} />
      </Svg>
    </Animated.View>
  );
});

/** `size` is the width and height of the box the figure moves in. Its hips stay at the middle, its feet on the lower edge. */
export const Strider = memo(function Strider({ size, gait, drive }: { size: number; gait: Gait; drive: Drive }) {
  const edition = useContext(AthleteEdition);
  const { phase, pace, cheer, hop } = drive;
  const stride = strides[gait];
  const solved = useDerivedValue(() => {
    const at = phase.value;
    const walking = mixPoses(standing, stepping(stride, at), pace.value);
    const pose = solveRig(clampAngles(mixPoses(walking, cheering, cheer.value)), 'sacrum', [RIG_BOX.width / 2 - 13.5, 120]);
    const lowest = Math.max(contactAt(pose, 'nearToe')[1], contactAt(pose, 'nearHeel')[1], contactAt(pose, 'farToe')[1], contactAt(pose, 'farHeel')[1]);
    const half = at * 2 - Math.floor(at * 2);
    const flight = half > 0.74 ? Math.sin(((half - 0.74) / 0.26) * Math.PI) * stride.spring * pace.value : 0;
    const shift = RIG_BOX.ground - lowest - flight - hop.value * 26;
    for (let i = 1; i < pose.length; i += 3) pose[i] += shift;
    return pose;
  });
  const shadow = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - hop.value * 0.35 + pace.value * 0.15 }] }));
  const scale = size / RIG_BOX.width;
  return (
    <View pointerEvents="none" style={{ width: size, height: RIG_BOX.ground * scale }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.rig, { width: RIG_BOX.width, height: RIG_BOX.height, transform: [{ scale }] }]}>
        <Animated.View style={[s.shadow, shadow]}>
          <Svg width={90} height={12} viewBox="0 0 90 12"><Path d="M2 6C8 1 30 0 48 0C72 0 86 2 88 6C86 10 66 12 44 12C22 12 6 11 2 6Z" fill={r.color.shadow} /></Svg>
        </Animated.View>
        {RIG_PAINT_ORDER.map(index => <Piece key={RIG_PARTS[index].id} index={index} solved={solved} edition={edition} />)}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  rig: { transformOrigin: 'top left' },
  piece: { position: 'absolute' },
  shadow: { position: 'absolute', left: RIG_BOX.width / 2 - 36, top: RIG_BOX.ground - 5 },
});
