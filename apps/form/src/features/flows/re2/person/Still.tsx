// Pictures of the same 3D person at the far end of each movement, drawn by the live one and saved with this flow.
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Move } from '../model';
import { stillArt } from './stillArt';
import { s } from '../tokens';

export function Still({ move, label, style }: { move: Move; label?: string; style?: StyleProp<ViewStyle> }) {
  const art = stillArt[move];
  return (
    <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} style={[s.still, style]}>
      {art ? <Image source={art} resizeMode="contain" style={s.art} accessible={false} /> : null}
    </View>
  );
}
