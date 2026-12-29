import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { MovementItem } from '../contract';
import { Mover } from '../figure/Mover';
import { round } from '../theme.tokens';
import { Ground } from './Ground';

/** Someone at a small size, on the same deep ground they always stand on. */
export function Person({ item, playing = false, style }: { item: MovementItem; playing?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, style]}><Ground tone="deep"><Mover item={item} playing={playing} label="" /></Ground></View>;
}
const s = StyleSheet.create({ panel: { borderRadius: round.control, overflow: 'hidden' } });
