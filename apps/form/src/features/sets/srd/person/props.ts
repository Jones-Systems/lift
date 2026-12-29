import type { StyleProp, ViewStyle } from 'react-native';

export type PersonProps = {
  /** The moment of the hinge to stand in, 0 to 1. A new one is moved to, once. */ at: number;
  /** Goes up by one to do five slow hinges. 0 stands still. */ go?: number; onRep?: (done: number) => void;
  /** With the bar in the hands. */ bar?: boolean; /** Quarter turns from the side view. */ turn?: number; /** No travel between moments. */ still: boolean;
  label: string; testID?: string; style?: StyleProp<ViewStyle>; /** Whether the live person could be drawn. */ onLive?: (live: boolean) => void;
};
/** Standing, soft knees, half way back, all the way down, standing again. */
export const MOMENTS = [0, 0.2, 0.32, 0.55, 0.995] as const;
