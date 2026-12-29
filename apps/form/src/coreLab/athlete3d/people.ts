// The people who show the exercises. Each exercise keeps one person, so a movement always looks the same.
import type { MoveId } from './moves';
import { wear, type Wear } from './tokens';

export type Build = {
  /** Leaner arms, neck and waist, 0 to 1. */ lean: number; /** A softer middle, 0 to 1. */ belly: number; /** A fuller chest under the tee, 0 to 1. */ chest: number;
  /** How thick the hair lies, in metres. */ hair: number; /** How far the hairline has drawn back, 0 to 1. */ recede: number; /** How much the years show in the face, 0 to 1. */ age: number;
  /** A finer frame and face, 0 to 1: narrower shoulders, neck and jaw, a smoother brow, a wider pelvis. */ fine: number; /** How broad the jaw and the nose are, -1 to 1. */ broad: number;
  /** Hair to the jaw instead of cut short. */ bob?: boolean;
};
export type Person = { id: string; build: Build; wear: Wear };
export const PEOPLE: readonly Person[] = [
  { id: 'first', build: { lean: 0.45, belly: 0.35, chest: 0, hair: 0.013, recede: 0.3, age: 0.65, fine: 0, broad: 0 }, wear: wear.first },
  { id: 'second', build: { lean: 0.8, belly: 0.55, chest: 0.75, hair: 0.017, recede: 0, age: 0.8, fine: 0, broad: 0.6 }, wear: wear.second },
  { id: 'third', build: { lean: 1, belly: 0.4, chest: 0.48, hair: 0.002, recede: 0.3, age: 0.6, fine: 1, broad: 0, bob: true }, wear: wear.third },
];
const WHO: Record<MoveId, 0 | 1 | 2> = {
  squat: 0, goblet: 0, wallpush: 1, press: 2, row: 2, bridge: 1, calf: 0, deadbug: 2, hinge: 1, curl: 0, push: 2, split: 1, overhead: 0, plank: 2, breathe: 0, cheer: 1, stand: 0, chair: 2,
};
/** The person who shows this exercise, always the same one. */
export const personFor = (move: MoveId): Person => PEOPLE[WHO[move]];
