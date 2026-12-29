// On iPhone and in tests there is no live 3D yet, so the tone fills the screen and the words carry the flow.
import { useEffect } from 'react';
import { View } from 'react-native';
import type { PersonProps } from './personProps';
import { s, tones } from './to3tokens';

export function Person({ tone, onNone }: PersonProps) {
  useEffect(onNone, [onNone]);
  return <View pointerEvents="none" style={[s.behind, { backgroundColor: tones[tone].bg }]} />;
}
