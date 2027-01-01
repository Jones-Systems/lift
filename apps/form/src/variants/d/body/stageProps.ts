import type { WorldId } from '../tokens';
import type { MoveId } from '../moves';

export type StageHandle = { /** Turns the body a quarter further round. */ turn: () => void };
/** The 3D body on its mat. Every size and mode has a still version, so a screen never depends on live 3D. */
export type StageProps = {
  move: MoveId; world?: WorldId;
  /** `play` repeats the movement, `rest` finishes the rep and stands and breathes, `still` holds the moment `at`, or pauses where it is when `at` is null. */ mode: 'play' | 'rest' | 'still';
  at?: number | null;
  /** Muscle colours and names. */ marks?: boolean; /** How a hard-working muscle stands out; see body/looks.ts. */ show?: string | null;
  /** Points at the top and bottom that words or a panel cover. */ top?: number; bottom?: number;
  /** How much of a rest is left, 1 to 0. Null outside a rest. */ sun?: number | null;
  /** Hills, trees and a sun behind the figure. */ scene?: boolean;
  reduceMotion: boolean; label: string; testID?: string;
  /** The part of the rep, or `in` and `out` while a resting body breathes. */ onPhase?: (phase: string) => void; /** The first time a finger turns the body. */ onTurn?: () => void; handle?: { current: StageHandle | null };
  /** Whether the live body is on screen, so controls for it can hide when it is not. */ onLive?: (live: boolean) => void;
};
