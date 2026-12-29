import type { MoveId } from '../../../variants/d/moves';
import type { BodyLook } from './theme';

export type BodyHandle = { turn: () => void };
export type BodyProps = {
  move: MoveId; look: BodyLook; /** Repeats a few times, then holds the working position. */ playing: boolean; /** Shade the working muscles. */ marks: boolean;
  top?: number; bottom?: number; /** 1 fills the room; less leaves air round the figure. */ near?: number; label: string; onStopped: () => void; onLive: (live: boolean) => void; handle: { current: BodyHandle | null };
};
