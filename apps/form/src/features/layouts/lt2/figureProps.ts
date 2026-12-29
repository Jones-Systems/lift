import type { StyleProp, ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';

export type FigureProps = {
  move: MoveId; /** The page colour behind the figure, so it stands on the page and not in a box. */ ground: string;
  /** Without weights in the hands. */ bodyweight?: boolean;
  /** `show` plays two repetitions and stops. `still` holds the far end of the movement. */ mode?: 'show' | 'still';
  zoom?: number; /** Shares of the width and height the figure is moved by. */ shift?: number; rise?: number; /** Turn in radians, from the movement's own best view. */ turn?: number;
  /** A button that plays the movement once more. Off where a tap would compete with the page. */ again?: boolean;
  calm: boolean; label: string; style?: StyleProp<ViewStyle>;
};
