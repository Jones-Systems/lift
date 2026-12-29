import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { p } from './paper.tokens';

/** Going away: a plain panel, until every screen has its own. */
export function Torn({ color, style }: { edge: 'crest' | 'a' | 'b'; color: string; style: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" style={[p.cutout, { backgroundColor: color }, style]} />;
}
