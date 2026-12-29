import type { StyleProp, ViewStyle } from 'react-native';
import type { Move } from '../model';

export type PersonProps = {
  move: Move; label: string; /** Goes up by one each time the movement should be shown. 0 stands still. */ showing: number; still: boolean;
  /** Points at the top and bottom that words cover. */ top?: number; bottom?: number; style?: StyleProp<ViewStyle>; onStopped?: () => void;
};
