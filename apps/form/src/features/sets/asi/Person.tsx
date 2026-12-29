// On iPhone and in tests the person is not drawn yet: the tone stays and the words carry the movement.
import { StyleSheet, View } from 'react-native';
import { person } from './look';
import type { PersonProps } from './personProps';

export function Person({ label }: PersonProps) {
  return <View testID="asi-person" accessible accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: person.sky[1] }]} />;
}
