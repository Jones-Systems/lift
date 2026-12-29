import type { MotionId } from './motions';
import type { LookId } from './tokens';

export type PersonProps = {
  motion: MotionId; /** The moment to hold, 0 to 1 through the movement. */ at: number;
  /** Plays the movement this many times, then holds `at` again. 0 holds still. */ plays?: number; /** Changes to start playing again. */ playKey?: number;
  high: number; wide?: number | '100%'; look: LookId; /** What stands behind: the colour of the surface it is on. */ behind: string; label: string;
  zoom?: number; turn?: number; /** Colours the muscles that do the work. */ marks?: boolean; onDone?: () => void;
};
