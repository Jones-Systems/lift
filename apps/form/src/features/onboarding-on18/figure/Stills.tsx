// A picture of the body in the same room: while the live one loads, where a browser cannot draw 3D, and on a phone app.
import { Image, StyleSheet, View } from 'react-native';
import { STILLS, type StillId } from '../stills';
import { WALLS } from './looks';
import type { BodyStageProps, PoseId } from './stageProps';

type Props = Pick<BodyStageProps, 'pose' | 'mode' | 'at' | 'look' | 'wall' | 'shot' | 'top' | 'bottom' | 'left' | 'right' | 'label' | 'testID'>;
/** Whether the camera stands behind the body. */
const behind = (turn: number): boolean => Math.cos(turn * Math.PI / 180) < -0.3;
/** Movements without equipment begin in a plain stand, so its picture serves for their first moment. */
const FROM_STANDING: readonly PoseId[] = ['stand', 'sit-to-stand', 'bodyweight-hinge', 'step-back-lunge', 'bodyweight-calf-raise', 'reach-up'];
function stillOf(pose: PoseId, at: number, turn: number): StillId {
  if (pose === 'stand' || (at < 0.25 && FROM_STANDING.includes(pose))) return behind(turn) ? 'stand-back' : 'stand';
  return pose === 'push-up' && at < 0.25 ? 'push-up-top' : pose;
}

export function Stills({ pose, mode, at = 0, look, wall = 'green', shot, top, bottom, left = 0, right = 0, label, testID }: Props) {
  const source = STILLS[look][stillOf(pose, mode === 'hold' ? at : 1, shot.turn)] ?? STILLS[look].stand!;
  return (
    <View testID={testID} accessible={!!label} accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: WALLS[look][wall].edge, paddingTop: top, paddingBottom: bottom, paddingLeft: left, paddingRight: right }]}>
      <Image source={source} resizeMode="contain" style={s.art} accessible={false} />
    </View>
  );
}
const s = StyleSheet.create({ art: { flex: 1, width: '100%', height: undefined } });
