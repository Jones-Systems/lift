// iPhone and tests: a saved picture of the 3D person. The live one is WebGL and runs on web (Figure.web.tsx).
import { Image, StyleSheet, View } from 'react-native';
import type { FigureProps } from './figureProps';
import { pictureOf } from './pictures';

export function Figure({ move, bg, light = 'day', side = 1, hold = 'far', top = 0, bottom = 8, label }: FigureProps) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: bg, paddingTop: top, paddingBottom: bottom, paddingLeft: `${(1 - side) * 100}%` }]}>
      <Image source={pictureOf(move, hold, light)} resizeMode="contain" style={{ flex: 1, width: '100%' }} accessible={false} />
    </View>
  );
}
