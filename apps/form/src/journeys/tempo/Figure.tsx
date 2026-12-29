import React, { createContext, useContext } from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Movement } from '../athlete/contract';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Live } from './body/Live';
import { shown } from './body/shown';
import { pictures, snackPictures } from './pictures';
import { kit } from './tokens';

/** Whether the 3D person can show this movement. Where not, a page uses the written steps alone. */
export const hasFigure = (movement?: Movement | null): movement is Movement => !!movement && shown.includes(movement);

/** Inside a snack one person shows every movement; workouts have another. */
export const InSnack = createContext(false);

/**
 * The 3D person showing one movement. Drag sideways (or use the arrow keys) to turn them; they stay where you leave them,
 * and dragging up or down still scrolls the page. `phase` holds one moment (0.5 is the far end of the rep), `breathe` lets
 * them stand at ease. Reduced motion shows one still pose.
 */
export function Figure({ movement, name, playing = true, phase, breathe = false, turn = true, enter = turn, style }: {
  movement: Movement; name: string; playing?: boolean; phase?: number; breathe?: boolean; turn?: boolean; enter?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const quiet = useReduceMotion(), snack = useContext(InSnack);
  if (!hasFigure(movement)) return null;
  return <View style={[kit.figure, style]}>
    <Live movement={movement} person={snack ? 'one' : undefined} name={name} playing={playing} phase={phase ?? (quiet && !breathe ? 0.5 : undefined)} breathe={breathe} turnable={turn} enter={enter} calm={quiet}
      still={<Image source={snack && snackPictures[movement] || pictures[movement]} resizeMode="contain" accessible={false} style={kit.figureStill} />} />
  </View>;
}
