import React from 'react';
import { Animated, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSkin } from '../theme';
import { cutouts, type Shape } from './shapes';
import { p } from './paper.tokens';

/**
 * A piece of cut paper. Give it `beat` (0 to 1 through a rep) and it flexes with the person standing on it:
 * wider and lower as they sink, tall again as they rise.
 */
export function Cutout({ shape, color, beat, flex = 1, flat, turn = 0, style }: {
  shape: Shape; color: string; beat?: Animated.Value; flex?: number; flat?: boolean; turn?: number; style?: StyleProp<ViewStyle>;
}) {
  const { shade } = useSkin();
  const art = <Svg width="100%" height="100%" viewBox="0 0 200 200" preserveAspectRatio="none">
    {!flat && <Path d={cutouts[shape]} fill={shade} transform="translate(2.5 4.5)" />}
    <Path d={cutouts[shape]} fill={color} />
  </Svg>;
  const rotate = { transform: [{ rotate: turn + 'deg' }] };
  if (!beat) return <View pointerEvents="none" style={[p.cutout, rotate, style]}>{art}</View>;
  const to = (from: number, end: number) => beat.interpolate({ inputRange: [0, 1], outputRange: [from, end] });
  return <Animated.View pointerEvents="none" style={[p.cutout, style, {
    transform: [{ rotate: beat.interpolate({ inputRange: [0, 1], outputRange: [turn + 'deg', turn + 1.5 * flex + 'deg'] }) },
      { scaleX: to(1, 1 + 0.07 * flex) }, { scaleY: to(1, 1 - 0.06 * flex) }],
  }]}>{art}</Animated.View>;
}
