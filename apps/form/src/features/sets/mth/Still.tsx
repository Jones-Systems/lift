// Pictures of the same person, drawn by the live view in these clothes. They stand in lists, while the live view loads, and
// wherever 3D cannot be drawn. A still never shows a different movement from the one named beside it.
import { Image, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';
import { useSkin } from './skin';
import { px } from './tokens';

const SMALL: Partial<Record<MoveId, ImageSourcePropType>> = {
  'back-squat': require('./assets/back-squat-small.webp'), 'bench-press': require('./assets/bench-press-small.webp'), 'bent-over-row': require('./assets/bent-over-row-small.webp'),
  'romanian-deadlift': require('./assets/romanian-deadlift-small.webp'), 'calf-raise': require('./assets/calf-raise-small.webp'),
};
const START: ImageSourcePropType = require('./assets/romanian-deadlift-start.webp'), FAR: ImageSourcePropType = require('./assets/romanian-deadlift-far.webp');

export function Still({ move, far, style }: { move: MoveId; far?: boolean; style?: StyleProp<ViewStyle> }) {
  const source = move === 'romanian-deadlift' ? (far ? FAR : START) : SMALL[move];
  return source ? <View style={style}><Image source={source} resizeMode="contain" style={s.fill} accessible={false} /></View> : null;
}
/** A small person in a quiet round spot, for lists. */
export function Thumb({ move, size = px.thumb }: { move: MoveId; size?: number }) {
  const skin = useSkin(), source = SMALL[move], art = size * px.thumbArt / px.thumb;
  return (
    <View style={[s.thumb, { width: art, height: art }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.spot, { width: size, height: size, borderRadius: size, backgroundColor: skin.quiet }]} />
      {source ? <Image source={source} resizeMode="contain" style={s.fill} accessible={false} /> : null}
    </View>
  );
}
const s = StyleSheet.create({ fill: { width: '100%', height: '100%' }, thumb: { alignItems: 'center', justifyContent: 'flex-end' }, spot: { position: 'absolute', bottom: 0 } });
