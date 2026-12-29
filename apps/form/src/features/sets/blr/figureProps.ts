import type { StyleProp, ViewStyle } from 'react-native';
import type { Side } from './model';

export type FigureProps = {
  /** `lunge` steps back from the working leg; `stand` lifts the other foot. */ pose: 'lunge' | 'stand'; /** The leg that does the work. */ side: Side;
  /** Shows the movement twice, then holds still. */ playing?: boolean; bg: string; label: string; zoom?: number; style?: StyleProp<ViewStyle>;
};
