import React, { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Toned, useSkin } from '../theme';
import type { Tone } from '../theme.tokens';
import { p } from './paper.tokens';

/** One colour behind a whole screen, a little lighter at the top as if lit from above. Nothing is ever drawn in it. */
export function Ground({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Toned tone={tone}><Light />{children}</Toned>;
}
function Light() {
  const skin = useSkin();
  const id = 'ground-' + skin.name + '-' + skin.tone;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: skin.page }]}>
    <Svg width="100%" height="100%" style={p.light}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0.25" y2="1">
        <Stop offset="0" stopColor={skin.wash} /><Stop offset="0.55" stopColor={skin.page} /><Stop offset="1" stopColor={skin.page} />
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  </View>;
}
