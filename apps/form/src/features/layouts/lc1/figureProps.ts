import type { FigureMove } from './data';
export type FigureProps = {
  move: FigureMove; /** The moment of the movement to stand in, 0 to 1. */ at: number;
  /** Repeats the movement from the start to `at` and back while true. */ play: boolean;
  calm: boolean; label: string; /** Top and bottom of the backdrop. */ sky: readonly [string, string]; floor: string;
  /** Turn, height and closeness of the camera. */ view?: readonly [number, number, number]; /** Points at the foot that a panel covers. */ bottom?: number; top?: number; /** Points to the right of the middle. */ shift?: number;
};
