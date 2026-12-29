import type { FigureLook, FigureTone } from './looks';
export type MovementFigureProps = {
  /** One of the ids in catalog.ts. An unknown id draws nothing. */ move: string; height: number;
  /** Shows the movement without dumbbells: empty hands, the same path. */ bodyweight?: boolean;
  /** Which of the four people: a in the forties, d in the fifties, b in the sixties, c in the seventies. */ look?: FigureLook;
  /** The colour of the screen behind: a light paper or a deep green. */ tone?: FigureTone;
  /** Leave out to let a tap pause and go on. Set it to take that over; `onTap` then reports the tap. */ playing?: boolean; onTap?: () => void;
  /** Shows one held moment of the movement instead. It can still be turned. */ reduceMotion?: boolean;
  accessibilityLabel?: string; testID?: string;
  /** The live figure cannot be drawn here, so a screen may show something else. */ onUnavailable?: () => void;
};
