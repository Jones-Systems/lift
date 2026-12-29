// A picture of the body in the same room: while the live one loads, where a browser cannot draw 3D, and on a phone app.
import { Image, StyleSheet, View } from 'react-native';
import { STILLS } from '../stills';
import { LOOKS } from './looks';
import type { BodyStageProps } from './stageProps';

type Props = Pick<BodyStageProps, 'pose' | 'look' | 'shot' | 'top' | 'bottom' | 'left' | 'right' | 'label' | 'testID'>;
/** Whether the camera stands behind the body. */
const behind = (turn: number): boolean => Math.cos(turn * Math.PI / 180) < -0.3;

export function Stills({ pose, look, shot, top, bottom, left = 0, right = 0, label, testID }: Props) {
  const art = STILLS[look], source = (pose === 'stand' && behind(shot.turn) ? art['stand-back'] : art[pose]) ?? art.stand;
  return (
    <View testID={testID} accessible={!!label} accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: LOOKS[look].edge, paddingTop: top, paddingBottom: bottom, paddingLeft: left, paddingRight: right }]}>
      {source ? <Image source={source} resizeMode="contain" style={s.art} accessible={false} /> : null}
    </View>
  );
}
const s = StyleSheet.create({ art: { flex: 1, width: '100%', height: undefined } });
