import type { StyleProp, ViewStyle } from 'react-native';
import type { MoveId } from '../../../../variants/d/moves';
import type { Tone } from '../tokens';

export type FigureProps = {
  move: MoveId; /** Leaves the weights out, for a movement done with bodyweight. */ free?: boolean; tone: Tone;
  /** Plays this many reps, then stands still at the start. 0 never moves. Change `take` to play again. */ reps: number; take?: number;
  /** Which way the person faces, in radians, instead of the movement's own view. */ turn?: number;
  label: string; onRest?: () => void; /** Points at the foot that words cover. */ bottom?: number; top?: number; style?: StyleProp<ViewStyle>;
};
