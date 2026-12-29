import type { MoveId } from './moves';

export type FigureProps = {
  move: MoveId; /** The moment of the rep to stand in. */ at: number;
  /** Beside the words on the light tone, or on its own on the deep one. */ mode: 'aside' | 'front';
  /** Goes up each time one whole rep is asked for. */ rep: number;
  /** Where the person stands, in points inside this view. */ room: { x: number; y: number; w: number; h: number };
  visible: boolean; calm: boolean;
};
