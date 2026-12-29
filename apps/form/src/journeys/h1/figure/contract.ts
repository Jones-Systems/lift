import type { Skin } from '../theme';
import type { Reel } from './engine';
export type FigureProps = {
  move: string; width: number; height: number; /** Leave out to use the finish this person has chosen. */ skin?: Skin;
  /** Let a finger or the arrow keys turn it. */ turn?: boolean; /** Hold still at the most telling moment. */ still?: boolean;
  /** Counts up when a set is logged, for a short answer from the figure. */ beat?: number;
  /** 'none' leaves everything round the figure clear, but for its soft shadow on the floor, so the screen's own colour shows. 'stage' paints the light's stage behind it. */ air?: 'none' | 'stage';
  /** A clock this screen holds, to pause the rep or move it by hand. */ reel?: { current: Reel }; /** Light only these muscles. */ only?: string[] | null;
};
