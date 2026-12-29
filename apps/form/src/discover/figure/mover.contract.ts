import type { Animated } from 'react-native';
import type { MovementItem } from '../contract';
import type { Turn } from './figure';

export type MoverProps = {
  item: MovementItem;
  /** Off holds the still pose, or `phase` when given. */
  playing: boolean;
  phase?: number;
  /** Degrees added to the movement's own best view. */
  turn?: Turn;
  /** Paint the working muscles, 0 to 1. */
  warm?: number;
  /** Follows the rep from 0 to 1 and back. Give the same value to a Cutout. */
  beat?: Animated.Value;
  /** The one large figure on a page draws every frame. Small ones take turns. */
  hero?: boolean;
  label: string;
};
