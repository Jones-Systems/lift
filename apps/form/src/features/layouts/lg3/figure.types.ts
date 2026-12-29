import type { MoveId } from '../../../variants/d/moves';

export type PersonProps = {
  move: MoveId; /** The color behind the person. It must be the color of the page, so no edge shows. */ bg: string;
  /** `once` shows one rep and stops. `hold` goes to one moment and stays. `loop` keeps going. */ run: 'once' | 'hold' | 'loop'; at?: number; /** A new number shows the rep once more. */ again?: number;
  /** Points at the top and bottom of the box that words cover. */ top?: number; bottom?: number; /** Moves the person sideways, as a share of the width. */ shift?: number; zoom?: number; /** Turns the camera from its usual place, in radians. */ turn?: number;
  /** Light falling from above: 0 is one flat color, 1 is strongest. Only where the box fills the screen. */ glow?: number; calm: boolean; label: string;
};
