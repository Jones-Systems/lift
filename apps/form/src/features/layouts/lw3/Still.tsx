// A still moment of a movement: how it starts, or its far end.
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';
import { pictures } from './pictures';

export function Still({ move, moment = 'far', tone, label, fill, style }: { move: MoveId; moment?: 'start' | 'far'; tone?: string; label?: string; fill?: boolean; style?: StyleProp<ViewStyle> }) {
  const art = pictures[move]?.[moment === 'start' ? 0 : 1];
  return (
    <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label || undefined} accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      style={[fill && StyleSheet.absoluteFill, tone ? { backgroundColor: tone } : null, style]}>
      {art ? <Image source={art} resizeMode="contain" style={s.art} accessible={false} /> : null}
    </View>
  );
}
const s = StyleSheet.create({ art: { width: '100%', height: '100%' } });
