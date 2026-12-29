// Where there is no live 3D yet, a picture of the same person holds the place.
import { Image, StyleSheet, View } from 'react-native';
import type { PersonProps } from './contract';
import { stillOf } from './still';

export function Person({ move, mode, at, easier, load, scene, label, testID, style }: PersonProps) {
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.box, style]}><Image source={stillOf(move, easier, mode === 'still' ? at ?? 0 : 1, load, scene)} resizeMode="contain" fadeDuration={0} style={styles.fill} /></View>;
}
const styles = StyleSheet.create({ box: { overflow: 'hidden' }, fill: { width: '100%', height: '100%' } });
