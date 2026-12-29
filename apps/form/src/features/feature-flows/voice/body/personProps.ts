import type { StyleProp, ViewStyle } from 'react-native';
import type { PersonMove } from './moves';

export type PersonProps = {
  move: PersonMove;
  /** `play` repeats the movement, `rest` finishes the rep, stands and breathes, `still` holds the telling moment. */ mode: 'play' | 'rest' | 'still';
  /** Freezes the pose exactly where it is. */ paused?: boolean;
  /** What a screen reader says. */ label: string; testID?: string; style?: StyleProp<ViewStyle>;
  /** Points at the top and bottom that words or a panel cover. The person stands between them. */ top?: number; bottom?: number;
};
