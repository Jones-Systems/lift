import type { StyleProp, ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';

/** The 3D person doing one movement. Every use has a still picture for places that cannot draw 3D. */
export type PersonProps = {
  move?: MoveId; /** Repeats the movement. With Reduce Motion the caller passes false. */ playing?: boolean;
  /** The moment to hold while not playing, 0 to 1. */ at?: number;
  /** Which way the body is turned, in radians. */ yaw?: number; zoom?: number;
  /** The plain colour of the room, the same as the view round it. */ room: string;
  label: string; style?: StyleProp<ViewStyle>; testID?: string;
};
