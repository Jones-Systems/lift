import type { StyleProp, ViewStyle } from 'react-native';
import type { FigureMoveId } from './moves';

export type FigureProps = {
  /** The exact movement to show. */ move: FigureMoveId;
  /** `play` repeats the movement. `still` holds the moment `at`, or stops where it is when `at` is null. */ mode: 'play' | 'still';
  /** Where in one repetition to hold, 0 to 1. 0 is the start position. See `farOf` for the far end of each movement. */ at?: number | null;
  /** Reduced motion: nothing moves by itself. It holds `at`, or the far end of the movement when `at` is null, and can still be turned by dragging. */ calm: boolean;
  /** What a screen reader says. */ label: string;
  /** False holds the live body back: the picture of the same position stands there, and nothing is loaded or drawn yet. */ live?: boolean;
  /** Tints the main muscles in one quiet green tone. */ focus?: boolean;
  style?: StyleProp<ViewStyle>;
  /** True when the live body is on screen, false when a picture stands in for it. */ onLive?: (live: boolean) => void;
  testID?: string;
};
