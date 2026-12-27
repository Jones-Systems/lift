import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Athlete } from '../athlete/Athlete';
import type { AthleteProps } from '../athlete/contract';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { kit } from './tokens';

/**
 * The moving figure. Drag sideways (or use the arrow keys) to turn it; it settles like a band and stays
 * where you leave it. Vertical drags still scroll the page. Reduced motion shows one still pose (`phase`).
 */
export function Figure({ name, playing = true, phase, turn = true, enter = turn, style, ...athlete }: {
  name: string; playing?: boolean; turn?: boolean; style?: StyleProp<ViewStyle>;
} & Pick<AthleteProps, 'movement' | 'phase' | 'speed' | 'enter' | 'onLap' | 'onFail'>) {
  const quiet = useReduceMotion();
  return <View style={[kit.figure, style]}>
    <Athlete {...athlete} variant="tempo" playing={playing && !quiet} phase={phase ?? (quiet ? 0.5 : undefined)}
      turnable={turn} enter={enter} label={turn ? name + ' figure. Drag sideways to turn it.' : name + ' demonstration'} />
  </View>;
}
