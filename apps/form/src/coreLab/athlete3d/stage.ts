import type { MoveId } from './moves';

/** The model's licence asks for this wherever the body shows. */
export const BODY_CREDIT = 'Body: BodyParts3D © DBCLS, CC BY 4.0';

/** What the turnable person does now. The box it stands in decides the size (see frames.ts). */
export type StageProps = {
  move: MoveId;
  /** Repeats the movement. When false the person rests where they are. */ playing: boolean;
  /** Stop after this many full repeats and call `onDone`; 0 goes on for as long as it is on screen. */ rounds?: number;
  /** Reduced motion: the pose that explains the exercise, no turning by itself, no glide after a drag. */ calm: boolean;
  /** Let a finger turn the person. */ turnable?: boolean;
  label?: string; testID?: string;
  onLive?: (live: boolean) => void; onDone?: () => void; onTurn?: () => void;
  /** Hears where the repeat is, 0 to 1, about four times a second while it plays. */ onPhase?: (share: number) => void;
  handle?: { current: StageHandle | null };
};
export type StageHandle = { /** Turns the person a quarter further round. */ turn: () => void };
