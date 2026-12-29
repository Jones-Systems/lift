import type { Tone } from '../look';
import type { Move } from '../moves';

export type StageProps = {
  move: Move; /** Marks only the muscles this movement shares with that one. */ against: Move | null; marked: boolean; tone: Tone;
  /** Points at the top and bottom that words and controls cover. The person stands between them. */ top: number; bottom: number;
  /** Stop at the far end of the movement, which says more than standing does. */ endFar: boolean;
  /** Movements somebody may look at next, worked out ahead so a tap answers at once. */ soon: readonly Move[];
  /** Goes up each time somebody asks to see it. */ plays: number; reduceMotion: boolean; label: string; onMoving?: (moving: boolean) => void;
};
