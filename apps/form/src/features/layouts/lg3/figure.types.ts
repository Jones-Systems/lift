import type { MoveId } from '../../../variants/d/moves';

export type PersonProps = {
  move: MoveId; /** The color behind the person. It must be the color of the page, so no edge shows. */ bg: string;
  /** `once` shows one rep and stops. `hold` goes to one moment and stays. `pair` shows two still moments, the start and the far end. */ run: 'once' | 'hold' | 'pair'; at?: number; /** A new number shows the rep once more. */ again?: number;
  /** Points at the top and bottom of the box that words cover. */ top?: number; bottom?: number; /** Moves the person sideways, as a share of the width. */ shift?: number; zoom?: number; /** Turns the camera from its usual place, in radians. */ turn?: number;
  /** Moments of the rep to call out as they pass, 0 to 1. */ marks?: readonly number[]; onMark?: (i: number) => void; calm: boolean; label: string;
};
