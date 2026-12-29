import type { MoveId } from './moves';
import type { Age, Ground } from './tokens';

export type FigureProps = {
  move: MoveId;
  /** Repeats the movement at an easy pace. False holds its start. */ playing: boolean;
  /** The colour of the page behind: it only changes the shadow and the light on the edges. */ ground?: Ground;
  age?: Age;
  reduceMotion: boolean;
  /** What a screen reader hears. */ label: string;
  testID?: string;
  /** Whether the live person is on screen, so words about turning can hide when it is a picture. */ onLive?: (live: boolean) => void;
};
