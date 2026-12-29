// The 3D person on a phone and in tests, where the WebGL drawing is not available: the space stays quiet and is named.
import { View } from 'react-native';
import type { PersonProps } from './personProps';

export function Person({ label, high, wide = '100%' }: PersonProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: high, width: wide }} />;
}
