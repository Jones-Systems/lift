import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { p } from './paper.tokens';

const edges = {
  /** Snipped along the top only. The rest runs off the page. */
  crest: 'M0 9 C40 1 70 7 118 3 S210 0 262 4 S360 1 400 6 V100 H0Z',
  a: 'M0 3 C70 7 150 1 230 5 S350 6 400 2 V97 C330 93 240 99 150 95 S50 98 0 94Z',
  b: 'M0 5 C80 1 160 7 240 3 S360 2 400 6 V95 C320 99 250 92 160 97 S40 94 0 97Z',
} as const;
/** A wide sheet of paper behind a section, cut along its long edges. */
export function Torn({ edge, color, style }: { edge: keyof typeof edges; color: string; style: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[p.cutout, style]}>
    <Svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none"><Path d={edges[edge]} fill={color} /></Svg>
  </View>;
}
