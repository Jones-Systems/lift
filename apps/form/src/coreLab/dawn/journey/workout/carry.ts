// One sun shines over a set and the rest that follows it. As the page changes between the two, the new
// scene starts from where the old one stood and moves to its own place, so nothing is cut.
import { useState } from 'react';
import { Easing } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';

type Scene = 'set' | 'rest';
export type Box = { width: number; height: number; /** From the top of the page below the set path, as every place here. */ top: number };
export type Sky = { /** The sun's centre. */ sun: number; unit: number; water: number; /** 0 by day, 1 at dusk. */ dusk: number };
/** Where a figure stands, by its centre. */
export type Spot = { moveId: string; x: number; y: number; size: number };
export type Carry = {
  scene?: Scene; figure?: Spot;
  /** Reads the sky on show now, even in the middle of a move. */
  sky?(): Sky;
  /** The size each scene had last time, so it opens at the right size. */
  boxes: Partial<Record<Scene, Box>>;
};
export type From = Sky & { figure?: Spot };

export const glide = Easing.bezier(0.35, 0, 0.1, 1);
export function between(from: number, to: number, share: number) {
  'worklet';
  return from + (to - from) * share;
}

/** What the scene that is opening picks up from the other one. It is read once, and never under reduced motion. */
export function useFrom(scene: Scene, carry?: Carry): From | undefined {
  const reduced = useReduceMotion();
  const [from] = useState(() => reduced || !carry?.sky || carry.scene === scene ? undefined : { ...carry.sky(), figure: carry.figure });
  return from;
}
