import type { MuscleId, Side } from '../model';
import type { PoseId } from './poses';

/** One picture of the body inside the box, in shares of it. */
export type Shot = Readonly<{
  x?: number; y?: number; w?: number; h?: number; /** 0 is from the front, a quarter turn is from the side, half is from behind. */ yaw: number; pitch?: number; zoom?: number;
  /** A height on the body to look at, in metres from the floor, and how far to its left. */ at?: number; aside?: number; /** Moves the picture up by this share of its height. */ rise?: number;
  /** Holds one moment of the movement, 0 standing to 1 held, whatever the others do. */ moment?: number;
}>;
/** What someone noticed, drawn a little larger than life so it can be seen. */
export type Lean = Readonly<{ shoulders?: Side | null; hips?: Side | null; knees?: Side | null; forward?: boolean }>;
export type Joint = 'ear' | 'shoulder' | 'hip' | 'knee' | 'ankle';
/** Where joints are on screen, for one picture: left and right of the person, in points inside the box. */
export type Points = Readonly<Record<Joint, Readonly<Record<Side, readonly [number, number]>>>>;
export type Dress = 'steel' | 'cast' | 'field';
export type PersonProps = {
  pose: PoseId; shots: readonly Shot[]; /** Repeats the movement twice, then stands. */ play?: boolean; /** Goes up each time someone asks to see it again. */ again?: number;
  lean?: Lean; /** Small muscles to colour, and on which side. */ lit?: readonly MuscleId[]; side?: Side | 'both'; tint?: string;
  /** As in a mirror: your left is on the left. */ mirror?: boolean; /** Lets a close view end softly instead of at a hard edge. */ fade?: boolean; dress?: Dress; calm: boolean; onPoints?: (all: readonly Points[]) => void; onPlaying?: (playing: boolean) => void; label: string;
};
