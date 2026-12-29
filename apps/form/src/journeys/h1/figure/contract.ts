import type { Skin } from '../theme';
export type FigureProps = {
  move: string; width: number; height: number; /** Leave out to use the finish this person has chosen. */ skin?: Skin;
  /** Let a finger or the arrow keys turn it. */ turn?: boolean; /** Hold still at the most telling moment. */ still?: boolean;
  /** Counts up when a set is logged, for a short answer from the figure. */ beat?: number;
};
