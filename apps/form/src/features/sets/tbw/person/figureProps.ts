import type { Figure as MoveId } from '../model';
import type { Person } from './person';

export type Place = 'shoulders' | 'hips' | 'knees' | 'elbows' | 'hands' | 'feet' | 'chest' | 'middle' | 'spine' | 'upperArms';

/** Where the camera stands and how close. `part` looks at one part of the body instead of the whole movement. */
export type Camera = { yaw?: number; pitch?: number; zoom?: number; shift?: number; rise?: number; part?: Place };
/** One of several moments drawn side by side in a single picture. */
export type Moment = { at: number; /** Middle of the picture, 0 to 1 across. */ x: number; strength: number };
export type FigureProps = {
  move: MoveId; /** The moment of the rep the person comes to rest in, 0 to 1. */ at: number;
  person: Person; camera?: Camera;
  /** Draws these moments side by side and does not move. */ plate?: readonly Moment[];
  /** Goes up when the movement should be shown once more. */ again?: number;
  /** Shows no movement when it first appears. */ quiet?: boolean;
  /** Stands with nothing in the hands. */ bare?: boolean;
  /** Where each part of the body is in the picture, as shares of its width and height, once the person stands still. */ onPlaces?: (at: Record<Place, readonly [number, number]>) => void;
  still: boolean; label: string;
};
