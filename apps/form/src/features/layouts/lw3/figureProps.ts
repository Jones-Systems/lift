import type { MoveId } from '../../../variants/d/moves';

export type FigureProps = {
  move: MoveId; /** The one colour behind the body; match it to what the figure stands on. */ tone: string;
  /** Plays while true, and calls `onDone` after two reps at the far end of the movement. */ playing: boolean; onDone?: () => void; onTap?: () => void;
  /** Closeness: 1 fits the whole movement. */ zoom?: number; label: string;
};
