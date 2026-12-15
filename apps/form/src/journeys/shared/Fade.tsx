import React, { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { edge, s } from './tokens';

/**
 * Softens the line where scrolling content passes under a pinned bar. Place it first inside the
 * bar; it sits just above the bar and never takes touches.
 */
export function Fade({ tint, height }: { tint: string; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    testID="scroll-edge" style={[s.fade, { height, top: -height }]}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          {edge.map(stop => <Stop key={stop.at} offset={stop.at} stopColor={tint} stopOpacity={stop.opacity} />)}
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
    </Svg>
  </View>;
}
