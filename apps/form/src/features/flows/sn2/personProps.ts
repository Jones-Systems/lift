import type { MoveId } from './model';

export type PersonProps = {
  move: MoveId; /** Which light: a little brighter while getting ready, settled in the minute, dim while paused. */ light: 'ready' | 'work' | 'rest';
  /** Points at the top and foot that words cover. The person stands between them. */ top: number; bottom: number;
  /** Goes up each time the person asks to see the move again. */ again: number;
  reduceMotion: boolean; label: string; onLive?: (live: boolean) => void;
};
