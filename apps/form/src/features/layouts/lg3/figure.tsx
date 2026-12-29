// The person on iPhone and in tests: a picture of the 3D body. The live body is WebGL2 and web only (figure.web.tsx).
import { Image, StyleSheet, View } from 'react-native';
import { poseArt } from '../../../variants/d/body/stillAssets';
import type { PersonProps } from './figure.types';

export function Person({ move, bg, top = 0, bottom = 0, label }: PersonProps) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: bg, paddingTop: top, paddingBottom: bottom }]}>
      <Image source={poseArt[move][1]} resizeMode="contain" style={s.art} accessible={false} />
    </View>
  );
}
const s = StyleSheet.create({ art: { flex: 1, width: '100%' } });
