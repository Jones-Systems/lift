import type { StyleProp, ViewStyle } from 'react-native';
import type { MoveId } from './model';

export type PersonProps = {
  move: MoveId; /** Seconds one rep takes. */ rep: number; playing: boolean; /** Goes up each time the person says "this is the bottom", and the body joins them there. */ bottom?: number;
  /** The colour it stands on, the same as the screen round it. */ ground: string; label: string; style?: StyleProp<ViewStyle>;
};
