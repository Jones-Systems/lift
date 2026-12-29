import React from 'react';
import { Image } from 'react-native';
import { pictures } from './pictures';
import { kit } from './tokens';

/** Tempo's picture wherever the app shows one outside its own pages: the 3D person, standing on whatever is behind. */
export const Cover = () => <Image source={pictures['overhead-press']} resizeMode="contain" accessible={false} style={kit.figureStill} />;
