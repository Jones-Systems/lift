import type { MoveId } from './model';

export type FigureProps = {
  move: MoveId; /** Plays the movement twice, then calls `onStop`. */ playing: boolean;
  /** Points at the top that words cover. The person is framed below them. */ top: number; label: string; onStop: () => void;
};
