import type { MoveId } from '../../../variants/d/moves';
export type PersonProps = {
  move: MoveId; tone: 'quiet' | 'deep'; label: string; /** Nothing moves by itself; `turn` still plays it on request. */ calm: boolean;
  /** Goes up by one each time someone asks to see it again. */ turn: number;
  /** Tells the screen whether there is a movement to replay. */ onLive?: (live: boolean) => void;
};
