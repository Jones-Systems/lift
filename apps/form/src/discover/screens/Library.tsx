import React from 'react';
import { Animated, ScrollView, View } from 'react-native';
import type { Family } from '../contract';
import { Mover } from '../figure/Mover';
import { movements } from '../data/movements';
import { Cutout } from '../paper/Cutout';
import { familyShape } from '../paper/shapes';
import { useSkin, Words } from '../theme';
export function Library({ favourites, family }: { favourites?: boolean; family?: Family }) {
  const skin = useSkin();
  const beats = React.useRef(movements.map(() => new Animated.Value(0))).current;
  return <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', padding: 10 }}>{movements.map((m, i) => <View key={m.id} style={{ width: 180, height: 200 }}>
    <Cutout shape={familyShape[m.family]} color={skin.papers[m.family].sheet} beat={beats[i]} style={{ left: 14, right: 14, top: 14, bottom: 34 }} />
    <View style={{ height: 176 }}><Mover item={m} playing warm={i % 2} beat={beats[i]} label={m.name} /></View><Words as="small" center>{m.name}{favourites ? '' : ''}{family}</Words></View>)}</ScrollView>;
}
