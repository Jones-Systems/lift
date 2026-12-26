// What a screen may ask of the stage. The web draws it in 3D (Stage.web.tsx); everywhere else a still picture stands in (Stage.tsx).
import type { ReactNode } from 'react';
import type { MoveId } from '../moves';
import type { ShotKind } from './frame';
import type { LightId, OutfitId } from './looks';

/** Places on the body a person can point at. */
export type SpotId = 'neck' | 'shoulder' | 'upper-back' | 'lower-back' | 'elbow-wrist' | 'hip' | 'knee' | 'ankle-foot';
/** One moment of the host, for anything on the page that wants to move with it. */
export type Beat = { t: number; depth: number; rep: number; move: MoveId; yaw: number };
export type StageProps = {
  /** What the host does. Gestures play once or twice and go back to standing easy; exercises repeat. */
  act: MoveId;
  /** Change it to make the host do the same thing again. */ cue?: number;
  /** False holds the start position. */ playing?: boolean;
  /** Stop after this many reps and stand easy. */ reps?: number;
  /** How brisk the movement is; 1 is the pace it is taught at. */ pace?: number;
  /** Reduced motion: still poses, changed at once. */ still: boolean;
  /** Pixels of the page kept free above and below the host. The room itself always fills the page. */
  top: number; bottom: number;
  /** Moves the host sideways by this share of the width, to leave room for words beside it. */ side?: number;
  /** How near the camera stands. */ shot?: ShotKind;
  light: LightId; outfit: OutfitId; easy: boolean; /** The sun opens out behind the host, once, for something finished. */ glow?: boolean;
  /** Degrees; the best side of the current movement when left out. */ yaw?: number;
  /** Change it to send the host once round on the turntable. */ spin?: number;
  /** Show which muscles do the work. */ muscles?: boolean;
  /** Marked places on the body, and which of them can be tapped. */ spots?: readonly SpotId[]; onSpot?: (id: SpotId) => void; spotLabels?: Readonly<Record<SpotId, string>>;
  /** Called on every drawn frame. Must be cheap. */ onBeat?: (beat: Beat) => void;
  onRep?: (rep: number) => void;
  /** Said once the person has turned the host. */ onTurn?: () => void;
  /** Called when the 3D figure cannot be shown and the still picture takes over. */ onStill?: () => void;
  /** Movements likely to come next, worked out ahead of time. */ soon?: readonly MoveId[];
  /** What a screen reader says about the picture. */ label: string;
  children?: ReactNode;
};
