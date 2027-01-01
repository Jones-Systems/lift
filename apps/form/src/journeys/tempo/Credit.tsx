import React from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import figure from '../../../assets/figure/figure.json';
import { useTone } from './Ground';
import { kit, s } from './tokens';
import { T } from './ui';

/** Who made the anatomy behind the 3D person. Every page that shows them says so. */
export function Credit({ style }: { style?: StyleProp<TextStyle> }) {
  return <T kind="credit" style={[useTone() === 'mist' ? s.soft : s.muted, kit.credit, style]}>3D body: {figure.body}. Anatomy: {figure.attribution}.</T>;
}
