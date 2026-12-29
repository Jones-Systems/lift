// Where there is no live 3D yet, the space keeps its size and its words.
import { View } from 'react-native';
import type { PersonProps } from './contract';

export function Person({ label, testID, style }: PersonProps) {
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style} />;
}
