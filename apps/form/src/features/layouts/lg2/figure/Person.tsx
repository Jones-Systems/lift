// On iPhone and in tests there is no live figure yet, so the space stays quiet and the words around it carry the page.
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './props';

export function Person({ label }: PersonProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill} />;
}
