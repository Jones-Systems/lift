import type { StyleProp, ViewStyle } from 'react-native';
export type FigureProps = {
  /** One of the movements in shared/figure3d. */ move: string; /** Where we look from, in turns of the body (radians). */ yaw: number; playing: boolean;
  /** Which moment to stand still in, 0 to 1. */ at?: number | null; bg: string; label: string; zoom?: number; /** Without the weights the movement file puts in the hands. */ bare?: boolean; style?: StyleProp<ViewStyle>;
};
