// On iPhone and in tests the live body isn't drawn yet, so its place says what the movement is.
import { View } from 'react-native';
import { boxStyle, Txt } from '../kit';
import type { FigureProps } from './moves';

export function Figure({ height, ground, label }: FigureProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={boxStyle({ h: height, bg: ground, center: true, middle: true, x: 24 })}><Txt soft center>{label}</Txt></View>;
}
