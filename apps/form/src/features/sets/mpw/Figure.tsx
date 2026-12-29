// The 3D person needs WebGL, which only the web preview has. Elsewhere the panel stays calm and empty: no stand-in person.
import { View } from 'react-native';
import type { FigureProps } from './figureProps';

export function Figure({ bg, label, style }: FigureProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: bg }, style]} />;
}
