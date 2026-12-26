// "Go easy on": the paper figure in a soft half-squat, with a warm glow on every spot chosen. The chips below it are the
// controls and say everything in words; the figure only shows where.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Arrive } from '../shared/arrive';
import { clipForMovement } from '../shared/figure/exercises';
import { PaperRigStill, solveStill } from '../shared/figure/PaperRigSvg';
import { RIG_BOX, RIG_PARTS } from '../shared/figure/rig';
import { motionDuration, timingConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import type { EaseArea } from './model';
import { onboardingColor as C, onboardingLayout as L } from './tokens';

const clip = clipForMovement('squat');
const pose = solveStill(clip, L.bodyMap.pose);
const joint = (id: string): [number, number] => {
  const index = RIG_PARTS.findIndex((part) => part.id === id);
  return [pose[index * 3], pose[index * 3 + 1]];
};
const [pelvisX, pelvisY] = joint('pelvis');
const [footX, footY] = joint('footNear');

/** Where each area sits on the figure, read from the pose itself (rig units). */
const SPOTS: Record<EaseArea, readonly [number, number]> = {
  shoulders: joint('upperArmNear'),
  back: [pelvisX - 9, pelvisY - 17],
  hips: joint('thighNear'),
  wrists: joint('handNear'),
  knees: joint('shinNear'),
  balance: [footX + 8, footY + 6],
};

export function BodyMap({ areas, size }: { areas: readonly EaseArea[]; size: number }) {
  const scale = size / RIG_BOX.width;
  return (
    <View testID="onboarding-body-map" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size }}>
      <PaperRigStill clip={clip} at={L.bodyMap.pose} size={size} />
      {areas.map((area) => <Glow key={area} x={SPOTS[area][0] * scale} y={SPOTS[area][1] * scale} flat={area === 'balance'} />)}
    </View>
  );
}

/** Lands on its spot with one soft ring, then stays lit. */
function Glow({ x, y, flat }: { x: number; y: number; flat: boolean }) {
  const reduce = useReduceMotion();
  const { glow, core, edge } = L.bodyMap;
  const ring = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) ring.value = withTiming(1, timingConfig(motionDuration.value, false)); }, [reduce, ring]);
  const spread = useAnimatedStyle(() => ({ opacity: 1 - ring.value, transform: [{ scale: 1 + ring.value }] }));
  const round = { width: glow, height: glow, borderRadius: glow / 2 };
  return (
    <View style={[s.spot, round, { left: x - glow / 2, top: y - glow / 2 }, flat && s.flat]}>
      <Reanimated.View style={[s.layer, round, { backgroundColor: C.glow }, spread]} />
      <Arrive from="pop" style={[s.layer, s.center, round, { backgroundColor: C.glow }]}>
        <View style={{ width: core, height: core, borderRadius: core / 2, backgroundColor: C.sunDisc, borderWidth: edge, borderColor: C.cut.edge }} />
      </Arrive>
    </View>
  );
}

const s = StyleSheet.create({
  spot: { position: 'absolute' },
  // Balance is the floor under both feet, so its light lies flat.
  flat: { transform: [{ scaleX: 1.9 }, { scaleY: 0.62 }] },
  layer: { position: 'absolute', left: 0, top: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
