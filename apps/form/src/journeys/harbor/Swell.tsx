import React from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { play } from '../shared/alive';
import { ease } from '../shared/alive.tokens';
import { edge, s, sea, slide, swells } from './swell.tokens';

/** One band of water that drifts for as long as it is on screen. */
export function Swell({ index, width, quiet, top = swells[index].top, bottom = sea }: {
  index: number; width: number; quiet: boolean; top?: number; bottom?: number;
}) {
  const { fill, opacity, length, high, ms, back } = swells[index];
  const across = Math.ceil(width / length) + 2;
  let d = `M0 ${high}`;
  for (let i = 0; i < across; i++) d += `q${length / 4} ${-high} ${length / 2} 0t${length / 2} 0`;
  const height = bottom - top;
  return <Animated.View style={[s.swell, { top, width: across * length, height },
    play(slide(length, back), ms, { quiet, loop: 'repeat', ease: ease.drift })]}>
    <Svg width={across * length} height={height}><Path d={`${d}V${height}H0Z`} fill={fill} opacity={opacity} /></Svg>
  </Animated.View>;
}

/** The page laps at the bottom of a picture, so it ends in a wave rather than a line. */
export function Shoreline({ width, quiet }: { width: number; quiet: boolean }) {
  return <View pointerEvents="none" style={s.edge}><Swell index={2} width={width} quiet={quiet} top={0} bottom={edge.height} /></View>;
}
