// Off the web there is no live 3D view yet: the space stays quiet and the words carry the movement.
import { View } from 'react-native';
import type { PersonProps } from './types';

export function Person({ label, style, testID }: PersonProps) {
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style} />;
}
