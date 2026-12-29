import type { BodyMove } from './moves';

export type LiveProps = {
  move: BodyMove; playing: boolean; calm: boolean; tone: { back: string; floor: string };
  /** Told when the live body arrives here and when it leaves for another place. */ onLive: (live: boolean) => void;
  /** Filled with a way to turn the body a quarter round. */ turn: { current: (() => void) | null };
};
