// A picture of the 3D person, drawn by the live one and saved with the app. Native and tests show it, and web shows it while
// the live person loads or where the browser cannot draw 3D.
import { Image, StyleSheet, View } from 'react-native';
import type { FigureProps } from './figureProps';
import { STILLS } from './stills';

export function Still({ move, age = 'older', middle, label, testID }: Pick<FigureProps, 'move' | 'age' | 'label' | 'testID'> & { middle: boolean }) {
  const art = STILLS[age]?.[move]?.[middle ? 1 : 0];
  return (
    <View testID={testID} accessible={!!label} accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, s.fill]}>
      {art === undefined ? null : <Image source={art} resizeMode="contain" accessible={false} style={s.art} />}
    </View>
  );
}
const s = StyleSheet.create({ fill: { pointerEvents: 'none' }, art: { width: '100%', height: '100%' } });
