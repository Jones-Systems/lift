// A picture of the person at the telling moment of a movement, drawn by the live renderer and saved with the app. Its
// background is clear, so it sits on any quiet colour.
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import type { PersonMove } from './moves';
import { STILLS } from './stills';

export function PersonStill({ move, size, label, style }: { move: PersonMove | 'standing'; size: number; label?: string; style?: StyleProp<ViewStyle> }) {
  const box = { width: size, height: size };
  const picture = <Image source={STILLS[move]} resizeMode="contain" style={box} accessible={false} />;
  if (!label) return <View style={[box, style]} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>{picture}</View>;
  return <View style={[box, style]} accessible accessibilityRole="image" accessibilityLabel={label}>{picture}</View>;
}
