import type { MoveId, Part } from '../plan';
/** A movement, or simply standing with nothing in the hands. */
export type Pose = MoveId | 'stand';
export type LookId = 'calm' | 'night' | 'clay';
export type Points = Readonly<Partial<Record<Part, Readonly<{ x: number; y: number }>>>>;
export type PersonProps = {
  move: Pose; look?: LookId;
  /** The moment of the rep to stand still in, 0 to 1. */ rest?: number;
  /** Goes up each time someone asks to see the movement again. */ ask?: number;
  /** Shows two reps on arrival. Never with Reduce Motion. */ greet?: boolean;
  /** Brings the camera to one part of the body. */ focus?: Part | null;
  calm: boolean; /** Turn, height and closeness of the camera, when a version needs its own. */ view?: readonly [number, number, number];
  /** Where parts of the body are now, in points from the top left of the picture. */ onPoints?: (points: Points) => void; onMissing?: () => void;
};
