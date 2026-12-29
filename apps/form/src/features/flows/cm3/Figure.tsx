// The person as a picture, on iPhone and in tests. The live body is WebGL2 and only runs on web (Figure.web.tsx).
import { Image, View } from 'react-native';
import type { FigureProps } from './figureProps';
import { stills } from './stills';
import { styles } from './tokens';

export function warmFigure(): void { /* Nothing to fetch: the pictures ship with the app. */ }

export function Figure({ move, top, label }: FigureProps) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.fill, { paddingTop: top }]}>
      <Image source={stills[move]} resizeMode="contain" style={styles.still} accessible={false} />
    </View>
  );
}
