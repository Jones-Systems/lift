import type { RefObject } from 'react';
import type { Animated } from 'react-native';
import type { MovementItem, Muscle } from '../contract';
import type { Turn } from './figure';

/** The color of a muscle at work, where a page gives none of its own. */
export const HEAT = '#C4512F';
export type MoverProps = {
  item: MovementItem;
  /** Off holds the still pose, or `phase` when given. */
  playing: boolean;
  /** The person also moves over to a new movement while `playing` is off, for a page that leads the movement itself. */
  glide?: boolean;
  phase?: number;
  /** Degrees added to the movement's own best view. */
  turn?: Turn;
  /** Paint the working muscles, 0 to 1. */
  warm?: number;
  heat?: string;
  /** Paint this muscle alone. */
  focus?: Muscle | null;
  /** Set to a function that names the muscle at a point of the picture, in pixels from its top left corner. */
  pick?: RefObject<((x: number, y: number) => Muscle | null) | null>;
  /** Set to a function that says where each of these muscles is in the picture right now, in pixels from its top left corner. */
  spots?: RefObject<((muscles: readonly Muscle[]) => ([x: number, y: number] | null)[] | null) | null>;
  /** Follows the rep from 0 to 1 and back. */
  beat?: Animated.Value;
  /** The one large figure on a page draws every frame. Small ones take turns. */
  hero?: boolean;
  label: string;
};
