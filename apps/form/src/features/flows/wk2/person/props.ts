import type { Exercise } from '../model';

export type PersonProps = {
  exercise: Exercise;
  /** Goes up each time the movement should be shown again; 0 stands still. */ run: number;
  /** Goes up for each quarter turn to look from another side. */ quarter: number;
  resting: boolean; reduceMotion: boolean; label: string;
  onPlaying?: (playing: boolean) => void; onLive?: () => void;
};
