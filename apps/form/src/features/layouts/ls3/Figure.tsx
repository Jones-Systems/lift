// iPhone and tests: a saved picture of the 3D person. The live one is WebGL and runs on web (Figure.web.tsx).
import { Image, StyleSheet, View } from 'react-native';
import type { FigureProps } from './figureProps';
import { pictures } from './pictures';

export function Figure({ move, bg, hold = 'far', top = 0, bottom = 0, label }: FigureProps) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: bg, paddingTop: top, paddingBottom: bottom }]}>
      <Image source={pictures[move][hold === 'far' ? 1 : 0]} resizeMode="contain" style={{ flex: 1, width: '100%' }} accessible={false} />
    </View>
  );
}
