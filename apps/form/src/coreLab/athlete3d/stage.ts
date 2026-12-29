import type { Person } from './outfit';
import type { MoveId } from './moves';

/** The flat athlete's box is `size` points square. These shares put the turnable one at the same height on the same floor. */
export const FIGURE_METRE = 127 / 240, FIGURE_FLOOR = 14 / 240;
/** The model's licence asks for this wherever the body shows. */
export const BODY_CREDIT = 'Body: BodyParts3D © DBCLS, CC BY 4.0';

/** What the turnable athlete does now. Every screen that shows it also has a flat athlete to fall back on. */
export type StageProps = {
  move: MoveId;
  /** Draws no weights in the hands. */ empty?: boolean;
  /** Who stands there. Each movement has its own person when left out. */ person?: Person;
  /** Repeats the movement. When false it rests where it is. */ playing: boolean;
  /** Stop after this many repeats and call `onDone`; 0 goes on for as long as it is on screen. */ rounds?: number;
  /** Reduced motion: no turning by itself, no glide after a drag. */ calm: boolean;
  /** Layout pixels to a metre, and how far the floor lies above the bottom of the box. */ metre: number; lift: number;
  /** Let a finger turn the figure. */ turnable?: boolean;
  /** Starts from this angle instead of the movement's own, in degrees. */ facing?: number;
  label?: string; testID?: string;
  onLive?: (live: boolean) => void; onDone?: () => void; onTurn?: () => void;
  handle?: { current: StageHandle | null };
};
export type StageHandle = { /** Turns the athlete a quarter further round. */ turn: () => void };
