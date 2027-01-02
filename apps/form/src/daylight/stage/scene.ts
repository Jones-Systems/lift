// What a screen tells the stage: what the person does, what it is called, how high the panel stands, and what a swipe means.
import { createContext, useContext } from 'react';
import type { Muscle } from '../../movements/contract';
import type { Where } from './joints';

export type Level = 'low' | 'half' | 'full';
export const LEVELS: readonly Level[] = ['low', 'half', 'full'];
export type Scene = {
  /** The movement the person does. */ id: string;
  /** What it says at the top left: what the person is doing, or one big number. */ title: string; line?: string; number?: boolean;
  /** `plays` by itself, `settles` and breathes at the start, or only `stands`. */ pose?: 'plays' | 'settles' | 'stands';
  /** From aqua, 0, to full sun, 1. */ warm?: number;
  /** Paints the muscles at work, in up to three strengths. */ paint?: { main: Muscle[]; also: Muscle[]; steady: Muscle[]; focus: Muscle | null };
  /** Which way to face, in degrees. */ face?: number;
  /** The part that was tapped, pointed out beside the person. */ tag?: { part: Muscle; name: string; count: string };
  /** Ringed places on the standing person. `on` is the one being talked about. */ marks?: (Where & { on?: boolean })[]; /** Comes close to the ringed place. Keep the title short. */ near?: boolean;
  /** The app's name above the title. */ brand?: boolean;
};
export type Post = { scene?: Scene; level: Level; levels: readonly Level[]; low: number; /** The person may sit small beside the title. */ square: boolean; /** Movements of the workout under way, on the panel's edge. */ trail?: boolean; /** Every set of a workout that just ended, filling in where its trail was. */ marks?: { counts: number[]; filled: number } };
export type Acts = {
  setLevel: (level: Level) => void;
  /** Swiping the stage goes to the next or the one before. Without it, a swipe turns the person. */ walk?: (by: 1 | -1) => void;
  /** Swiping the panel, before it changes the place. True when it was used. */ swipe?: (by: 1 | -1) => boolean;
  tap?: () => void; tapLabel?: string; /** A muscle under the finger. */ pick?: (m: Muscle) => void; /** Any place on the standing person, joints too. */ point?: (where: Where) => void; /** Turned by hand, in degrees. */ turned?: (degrees: number) => void;
  trail?: { at: number | null; go: (i: number) => void };
};
export type Slot = 'main' | 'sheet';
export type Stage = {
  post: (slot: Slot, id: string, post: Post, acts: Acts, showing: boolean) => void;
  /** Spreads on anything that pulls the panel up and down. */ grip: object;
  /** How far the panel is between half and full, 0 to 1. */ up: import('react-native').Animated.AnimatedInterpolation<number>;
  /** 0 while only the title and the button show, 1 once there is room to read more. */ open: import('react-native').Animated.AnimatedInterpolation<number>;
};
export const StageContext = createContext<Stage | null>(null);
export const useStage = () => { const stage = useContext(StageContext); if (!stage) throw new Error('This screen needs the stage around it'); return stage; };
