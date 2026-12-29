import type { MoveId } from '../../../variants/d/moves';
import type { ToneId } from './to3tokens';

export type PersonProps = {
  move: MoveId; /** Nothing in the hands. */ bare: boolean; tone: ToneId;
  /** Points at the top and bottom that words cover. The person stands between them, or steps out when there is no room. */ top: number; bottom: number; hidden: boolean;
  /** Each new number plays the movement once. It never repeats by itself. */ play: number; reduceMotion: boolean; label: string;
  /** There is no person to show here: no WebGL, or not on web. The words then take the middle of the screen. */ onNone: () => void;
};
