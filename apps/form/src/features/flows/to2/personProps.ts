import type { MoveId } from '../../../variants/d/moves';

export type PersonProps = {
  move: MoveId; /** The movement after this one. It is worked out ahead, so changing to it is instant. */ next?: MoveId; /** What the person stands on: the page, or the deep colour of a workout. */ tone: 'paper' | 'deep';
  /** Goes up each time someone asks to see the movement again. */ turnsAsked: number;
  reduceMotion: boolean; label: string;
  /** False where this device cannot draw the person. */ onLive?: (live: boolean) => void;
};
