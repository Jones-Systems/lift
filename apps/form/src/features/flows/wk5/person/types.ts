import type { MoveId } from '../model';
export type PersonProps = {
  move: MoveId; /** `n` goes up each time someone asks to see it again, or to stop. */ ask: Readonly<{ n: number; play: boolean }>; /** Nothing moves unless it is asked for. */ calm: boolean;
  onPlaying: (playing: boolean) => void; onMissing: () => void;
};
