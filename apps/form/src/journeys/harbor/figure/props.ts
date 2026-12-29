import type { Movement } from '../../athlete/contract';
import type { Place } from './place';

export type FigureProps = {
  movement: Movement;
  /** True repeats the movement. False holds `at`, or the moment it reached when `at` is not given. */
  playing: boolean; at?: number;
  place: Place;
  /** Reduced motion: changes of place happen at once. */
  calm: boolean;
  /** Dragging sideways turns the person. Off while the small view is a button. */
  turnable: boolean;
  label: string;
  /** Called each time the movement has played through, with how often that has happened since it appeared. */
  onRep?: (count: number) => void;
  /** Called when a drag starts to turn the person. */
  onTurn?: () => void;
  /** 'none' where the device cannot draw the person live, so nothing waits for a movement that never plays. */
  onReady?: (state: 'live' | 'none') => void;
};
