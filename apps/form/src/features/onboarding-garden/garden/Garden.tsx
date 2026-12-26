import { View } from 'react-native';
import type { GardenProps } from './types';

export function Garden({ width, height }: GardenProps) {
  return <View pointerEvents="none" style={{ width, height }} />;
}
