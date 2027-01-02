// What this version calls each place on the body, and the few words on screen while someone is moving.
import { standing, type CheckId, type Side } from '../checks';
import type { LessonId, Said } from '../results';
import { shortAnswer } from '../results';
import type { Facts } from '../../whole/core/types';

export const placeName: Record<CheckId, string> = { shoulders: 'Shoulders', pushup: 'Arms and chest', side: 'Middle', hips: 'Hips', chair: 'Legs', ankles: 'Ankles', balance: 'Balance' };
/** The same beside the map, broken where it reads best. */
export const mapName = { ...placeName, pushup: 'Arms and\nchest' };
/** Top of the body to the floor. */
export const downward: readonly CheckId[] = ['shoulders', 'pushup', 'side', 'hips', 'chair', 'ankles', 'balance'];
/** One line to read from across the room. */
export function callOf(f: Pick<Facts, 'areas' | 'profile'>, id: CheckId, side: Side): string {
  return { shoulders: 'Raise both arms', hips: `Lift your ${side} knee`, ankles: `${side === 'left' ? 'Left' : 'Right'} knee to the wall`, balance: `Stand on your ${side} leg`, chair: 'Stand up, sit down', pushup: 'Chest to the counter', side: standing(f) ? `Lean on your ${side} arm` : `Lie on your ${side} side` }[id];
}
/** "My left side is done", on the button. */
export const doneOf = (id: CheckId, side: Side) => (id === 'shoulders' ? 'My arms are up' : id === 'pushup' || id === 'chair' ? 'I’m finished' : `I’ve tried my ${side} ${id === 'hips' || id === 'ankles' ? 'knee' : 'side'}`);
export const NOT_YET = 'Not yet';
export const has = (said?: Said) => said?.state === 'done';
/** What a place says in a word or two, for one side. */
export function wordFor(id: CheckId, said: Said | undefined, side: Side): string {
  if (!said) return ''; if (said.state === 'hurt') return 'Left alone'; if (said.state !== 'done') return 'Starts easy';
  if (id === 'chair' || id === 'pushup') return typeof said.count === 'number' ? `${said.count} ${said.count === 1 ? 'time' : 'times'}` : 'Not sure';
  return shortAnswer(id, said[side]);
}
export const lessonOf: Partial<Record<LessonId, readonly CheckId[]>> = { ankles: ['ankles'], hips: ['hips'], shoulders: ['shoulders'], balance: ['balance'], squat: ['chair'], pushup: ['pushup'], 'side-hold': ['side'] };
export const cap = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);
