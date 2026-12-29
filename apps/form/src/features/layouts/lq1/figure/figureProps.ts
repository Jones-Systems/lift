import type { MoveId, Spot } from '../model';
import type { Look } from './look';

/** Where each part of the body is on the picture, in points from its top left. */
export type Places = Partial<Record<Spot, readonly [x: number, y: number]>>;
export type FigureProps = {
  move: MoveId; /** The moment of the rep to stand at, 0 to 1. */ at: number;
  /** Goes up to show the whole rep once. */ run?: number; /** Follows `at` without travel, for a finger that slides. */ direct?: boolean;
  calm: boolean; look?: Look; label: string;
  /** Turn, height and closeness of the camera, instead of the movement's own. */ view?: readonly [number, number, number];
  /** Moves the person sideways and up inside the picture, in shares of it. */ shift?: number; rise?: number;
  /** Moves the camera in on one part of the body. */ near?: Spot | null; /** Three moments of the rep side by side, `at` being one of them. */ moments?: readonly number[];
  /** Several movements in one picture, one above the other, each at the moment that shows it best. */ lineup?: readonly MoveId[];
  /** A finger turns the person. */ turns?: boolean; onPlaces?: (places: Places) => void;
  /** The moment on screen while a whole rep plays. */ onMoment?: (t: number) => void; onEnd?: () => void;
};
