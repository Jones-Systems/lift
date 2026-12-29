import React from 'react';
import { View, type Animated, type StyleProp, type ViewStyle } from 'react-native';
import { round } from '../theme.tokens';
import { p } from './paper.tokens';
import type { Shape } from './shapes';

/** Going away: a plain soft panel, until every screen has its own. */
export function Cutout({ shape, color, style }: {
  shape: Shape; color: string; beat?: Animated.Value; flex?: number; flat?: boolean; turn?: number; style?: StyleProp<ViewStyle>;
}) {
  return <View pointerEvents="none" style={[p.cutout, { backgroundColor: color, borderRadius: shape === 'dot' ? 999 : round.control }, style]} />;
}
