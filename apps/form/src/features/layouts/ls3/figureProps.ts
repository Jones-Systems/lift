import type { MoveId } from './moves';

export type FigureProps = {
  move: MoveId;
  /** The screen's own colour, so the figure stands on the page and not in a box. */ bg: string;
  /** Colour under the feet. */ mat?: string;
  /** Light and clothes: `day` on paper and tints, `night` on deep green. */ light?: 'day' | 'night';
  /** Goes up by one each time the movement should be shown. It plays twice, then stands still. 0 never plays. */ cue?: number;
  /** Which moment to hold while still: the start, or the far end of the movement. */ hold?: 'start' | 'far';
  yaw?: number; zoom?: number; /** Points covered by words or controls. */ top?: number; bottom?: number;
  label: string;
};
