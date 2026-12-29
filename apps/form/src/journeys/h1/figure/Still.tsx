// The figure as a picture: small rows, reduced motion, the moment before the 3D body arrives, and wherever there is no WebGL.
import React from 'react';
import { Image, View } from 'react-native';
import { MOVES } from '../data';
import { useForm } from '../store';
import { useLight, wash } from '../theme';
import type { FigureProps } from './contract';
import { STILLS } from './stills';

export function Still({ move, width, height, skin, air }: Pick<FigureProps, 'move' | 'width' | 'height' | 'skin' | 'air'>) {
  const l = useLight(), { skin: chosen } = useForm(), worn = skin ?? chosen, name = MOVES[move]?.name ?? move, all = STILLS[`${l.id}-${worn}`];
  return <View accessible accessibilityRole="image" accessibilityLabel={`${name}, ${worn === 'muscle' ? 'showing the muscles that work' : 'shown by a person in training clothes'}`} style={[{ width, height }, air === 'stage' && wash(l.stage)]}>
    {all?.[move] != null && <Image source={all[move]} resizeMode="contain" fadeDuration={0} style={{ width, height }} />}
  </View>;
}
