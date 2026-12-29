// Where there is no 3D view yet (iPhone builds and tests), a still picture of the same person stands in.
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './personProps';
import { Still } from './Still';

export function Person({ move = 'romanian-deadlift', at = 0, room, label, style, testID }: PersonProps) {
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[s.box, { backgroundColor: room }, style]}>
      <Still move={move} far={at > 0.2} style={StyleSheet.absoluteFill} />
    </View>
  );
}
const s = StyleSheet.create({ box: { overflow: 'hidden' } });
