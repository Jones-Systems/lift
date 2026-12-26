// The stage where 3D is not available (the phone apps, for now, and tests): the same room with a still picture of the host.
// It cannot be turned, so nothing says it can. Places on the body are chosen from the list beside it.
import { StyleSheet, View } from 'react-native';
import { Still } from './Still';
import type { StageProps } from './types';

export const CAN_TURN = false;
export function Stage({ act, cue, top, bottom, side, shot, light, easy, spots, yaw, glow, label, children }: StageProps) {
  return (
    <View style={s.fill} testID="on2-stage">
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={s.fill}><Still act={act} cue={cue} top={top} bottom={bottom} side={side} shot={shot} light={light} easy={easy} spots={spots} yaw={yaw} glow={glow} /></View>
      {children}
    </View>
  );
}
const s = StyleSheet.create({ fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' } });
