import type { Animated } from 'react-native';
import type { MoveId } from '../plan';
import type { Frames } from './frames';

export type StageProps = Readonly<{
  move: MoveId; playing: boolean; at: number | null; side: boolean; calm: boolean;
  frames: Frames; /** 0 large, 1 small. */ share: Animated.Value;
  /** Changes when the movement should begin again from its first moment. */ run: number;
  onReps: (reps: number) => void; onTurn: () => void; onTap: () => void; /** Whether a live person is on screen. */ onLive: (live: boolean) => void;
}>;
