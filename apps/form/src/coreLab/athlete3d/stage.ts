import type { MoveId } from './moves';

/** The model's licence asks for this wherever the body shows. */
export const BODY_CREDIT = 'Body: BodyParts3D © DBCLS, CC BY 4.0';

/** What the turnable person does now. The box it stands in decides the size (see frames.ts). */
export type StageProps = {
  move: MoveId;
  /** Repeats the movement. When false the person rests where they are. */ playing: boolean;
  /** Stop after this many full repeats and call `onDone`; 0 goes on for as long as it is on screen. */ rounds?: number;
  /** Reduced motion: the pose that explains the exercise, no turning by itself, no glide after a drag. */ calm: boolean;
  /** Takes over from a still picture, so it starts in the same pose from the same side. */ fromStill?: boolean;
  /** Let a finger turn the person. */ turnable?: boolean;
  label?: string; testID?: string;
  onLive?: (live: boolean) => void; onDone?: () => void; onTurn?: () => void;
  handle?: { current: StageHandle | null };
};
export type StageHandle = { /** Turns the person a quarter further round. */ turn: () => void };
