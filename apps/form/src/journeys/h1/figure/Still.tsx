import React from 'react';
import { View } from 'react-native';
import { MOVES } from '../data';
import { useLight, wash } from '../theme';
import type { FigureProps } from './contract';
export function Still({ move, width, height }: FigureProps) {
  const l = useLight();
  return <View accessibilityRole="image" accessibilityLabel={`${MOVES[move]?.name ?? move}`} style={[{ width, height }, wash(l.stage)]} />;
}
