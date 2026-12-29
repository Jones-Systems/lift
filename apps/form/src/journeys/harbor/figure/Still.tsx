import React from 'react';
import { Image } from 'react-native';
import type { Movement } from '../../athlete/contract';
import type { Place } from './place';
import { stills } from './stills';

/** One clear moment of the movement, drawn from the same 3D person. */
export function Still({ movement, place }: { movement: Movement; place: Place }) {
  const source = stills[movement];
  if (!source) return null;
  return <Image accessible={false} source={source} resizeMode="contain"
    style={{ position: 'absolute', left: place.x - place.w / 2, top: place.y - place.h / 2, width: place.w, height: place.h }} />;
}
