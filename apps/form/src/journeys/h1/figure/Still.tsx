// The figure as a picture: small rows, reduced motion, the moment before the 3D body arrives, and wherever there is no WebGL.
import React from 'react';
import { Image, View } from 'react-native';
import { MOVES } from '../data';
import { useForm } from '../store';
import { useLight, wash } from '../theme';
import type { FigureProps } from './contract';
import { STILLS } from './stills';

/** A picture leaves the same margin round the body as the live figure, so nothing jumps when that arrives. Thumbnails use all they have. */
const ROOM = 0.9, SMALL = 140;
export function Still({ move, width, height, skin, air }: Pick<FigureProps, 'move' | 'width' | 'height' | 'skin' | 'air'>) {
  const room = width < SMALL ? 1 : ROOM, l = useLight(), { skin: chosen } = useForm(), worn = skin ?? chosen, name = MOVES[move]?.name ?? move, all = STILLS[`${l.id}-${worn}`];
  return <View accessible accessibilityRole="image" accessibilityLabel={`${name}, ${worn === 'muscle' ? 'showing the muscles that work' : 'shown by a person in training clothes'}`} style={[{ width, height, alignItems: 'center', justifyContent: 'center' }, air === 'stage' && wash(l.stage)]}>
    {all?.[move] != null && <Image source={all[move]} resizeMode="contain" fadeDuration={0} style={{ width: width * room, height: height * room }} />}
  </View>;
}
