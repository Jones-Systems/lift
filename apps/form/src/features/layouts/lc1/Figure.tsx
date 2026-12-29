// Without WebGL2 (a phone build, tests) the words beside the figure carry the movement, so nothing is drawn in its place.
import { View } from 'react-native';
import type { FigureProps } from './figureProps';
export function Figure({ label, sky }: FigureProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1, backgroundColor: sky[1] }} />;
}
