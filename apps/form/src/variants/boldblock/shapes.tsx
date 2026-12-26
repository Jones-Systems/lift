// The blocks themselves, and the heap that a workout builds.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SHAPES, type ShapeName } from './tokens';

export function Shape({ name, size, height = size, fill, style }: { name: ShapeName; size: number; height?: number; fill: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[{ width: size, height }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={size} height={height} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={SHAPES[name]} fill={fill} /></Svg>
    </View>
  );
}
