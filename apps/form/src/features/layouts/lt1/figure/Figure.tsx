// The 3D person as a picture, on iPhone and in tests. The live one is WebGL2 and runs on web only (Figure.web.tsx).
import { Image, StyleSheet, View } from 'react-native';
import type { FigureProps } from './props';
import { stillArt } from './stills';

export function Figure({ move, play, at, load, ground, label, testID }: FigureProps) {
  const far = !load && (play || (at ?? 0) > 0.2);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: ground }]}>
      <Image source={stillArt[load ? 'calf-raise' : move][far ? 1 : 0]} resizeMode="contain" style={s.art} accessible={false} />
    </View>
  );
}
const s = StyleSheet.create({ art: { width: '100%', height: '100%' } });
