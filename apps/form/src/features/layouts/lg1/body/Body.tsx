// On iPhone and in tests: a picture of the 3D body. The live body is WebGL2 and only runs on web (Body.web.tsx).
import { Image, StyleSheet, View } from 'react-native';
import { poseArt } from '../../../../variants/d/body/stillAssets';
import type { BodyProps } from './props';

export function Body({ move, mode, top = 0, bottom = 0 }: BodyProps) {
  return (
    <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, { paddingTop: top, paddingBottom: bottom }]}>
      <Image source={poseArt[move][mode === 'stand' || mode === 'once' ? 0 : 1]} resizeMode="contain" style={s.art} />
    </View>
  );
}
const s = StyleSheet.create({ art: { flex: 1, width: '100%' } });
