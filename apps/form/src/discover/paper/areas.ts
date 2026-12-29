import type { Family } from '../contract';

/** The six body areas, in words. */
export const familyName: Record<Family, string> = {
  legs: 'Legs', hips: 'Hips', chest: 'Chest', back: 'Back', arms: 'Shoulders & arms', middle: 'Core',
};
export const families: Family[] = ['legs', 'hips', 'chest', 'back', 'arms', 'middle'];
