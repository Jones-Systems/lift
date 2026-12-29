// Where there is no live 3D (a phone build today, or tests), the person is a still picture of the same movement.
import { Image, StyleSheet, View } from 'react-native';
import { deepArt } from './art';
import type { PersonProps } from './personProps';

export function Person({ move, label, onLive }: PersonProps) {
  void onLive;
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}><Image source={deepArt[move]} resizeMode="contain" style={StyleSheet.absoluteFill} accessible={false} /></View>;
}
