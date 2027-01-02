// What moves in each movement, and the few words of this version's own. None of them say anything about bodies: that is in `core/words.ts`.
import type { Joint, Side } from '../figure/Teacher';
import { showsBoth, type Show } from '../figure/clips';
import type { Beat, Lesson, Pull } from '../core/lessons';
import { sayAnswer } from '../core/lessons';
import type { NoteOf } from '../core/keep';
import { gentle, gentleBoth } from './gentle';

const head: readonly Show[] = ['line-tall', 'line-held', gentle.sitTall, gentle.tip], knee: readonly Show[] = ['ankle-wall', 'ankle-stiff', 'hip-lift', 'one-leg'], ankle: readonly Show[] = ['hip-turn', 'side-foot', gentle.footBack, gentle.kneeStraight], heel: readonly Show[] = ['side-heels', 'side-heels-even', 'calf-raise'], hands: readonly Show[] = ['arms-up', 'arms-up-left', 'arms-slide', 'overhead-press', gentle.armUp], chest: readonly Show[] = ['push-up', 'wall-push-up', 'incline-push-up', 'knee-push-up'];
/** The place on the body a finger takes hold of. */
export const jointOf = (show: Show): Joint => (head.includes(show) ? 'head' : knee.includes(show) ? 'knee' : ankle.includes(show) ? 'ankle' : heel.includes(show) ? 'heel' : hands.includes(show) ? 'grip' : chest.includes(show) ? 'shoulder' : 'pelvis');
/** What to do with it, for a movement the lesson has no words for. */
export const wordOf = (show: Show): string => {
  if (show === 'hip-bend' || show === 'hip-held' || show === 'dumbbell-hinge') return 'Send the hips back'; if (show === 'ankle-wall') return 'Slide the knee toward the wall'; if (show === 'side-weight') return 'Move the weight across'; if (show === 'hip-turn') return 'Swing the foot out'; if (show === gentle.kneeStraight) return 'Straighten the knee'; if (show === gentle.footBack) return 'Slide the foot back'; if (['hip-stand', 'side-shift', 'side-even'].includes(show)) return 'Bring the hips up'; if (show === 'side-wall') return 'Lean in on the forearm'; if (show === 'arms-slide') return 'Slide the arms up';
  return { head: 'Draw the head up', knee: 'Lift the knee', ankle: 'Lift the foot', heel: 'Lift the heel', grip: 'Raise the arms', shoulder: 'Lower the chest', pelvis: 'Send the hips back and down' }[jointOf(show) as 'head'];
};
export const isBoth = (show: Show) => gentleBoth.has(show) || showsBoth(show);
/** What to move first. Lessons without words for it use their main movement. */
export function pullOf(l: Lesson, chair: boolean): Pull {
  if (chair && l.gentler) return { show: l.gentler.show, at: jointOf(l.gentler.show), word: wordOf(l.gentler.show), low: 'Standing', mid: 'On the way down', high: 'Sitting', marks: l.gentler.marks, face: l.gentler.face };
  return l.pull ?? { show: l.main.show, at: jointOf(l.main.show), word: l.id === 'effort-or-pain' ? 'Move the person' : wordOf(l.main.show), low: 'The start', mid: 'On the way', high: 'All the way', marks: l.main.marks, face: l.main.face };
}
/** The easier way, done by the person: the same thing the words ask for. */
const easier: Partial<Record<Lesson['id'], Beat>> = { ankles: { show: gentle.footBack, marks: [{ kind: 'spot', at: 'heel', good: true }] }, sides: { show: gentle.kneeStraight }, 'good-form': { show: gentle.kneeStraight }, lineup: { show: gentle.sitTall }, 'sides-time': { show: gentle.sitTall }, hinge: { show: gentle.tip }, shoulders: { show: gentle.armUp } };
export const gentlerOf = (l: Lesson): Beat => easier[l.id] ?? l.gentler ?? l.tryIt;
/** How far along the person goes to show what someone said about themselves. Not a measure of anyone. */
export function poseOf(answer: string | undefined): { share: number; side?: Side } | null {
  if (!answer) return null; const share: Record<string, number> = { touch: 1, close: 0.74, far: 0.42, yes: 1, all: 1, most: 0.7, little: 0.5, lot: 1, no: 0.3, none: 0.12, almost: 0.7, down: 1, unsure: 0.5, work: 1, arm: 1, waist: 1, hip: 1 };
  return answer === 'right' || answer === 'left' ? { share: 1, side: answer } : answer in share ? { share: share[answer] } : { share: 0 };
}
/** What someone noticed, in the words they chose. */
export function sayNote(l: Lesson, n: NoteOf): string[] {
  if (n.onRight || n.onLeft) { if (n.onRight === n.onLeft) return [`Both: ${sayAnswer(l, n.onRight!).toLowerCase()}`]; return [n.onRight && `Right: ${sayAnswer(l, n.onRight).toLowerCase()}`, n.onLeft && `Left: ${sayAnswer(l, n.onLeft).toLowerCase()}`].filter(Boolean) as string[]; }
  return n.answer ? [sayAnswer(l, n.answer)] : [];
}
/** When to stop, one thing on each line, in the lesson's own words. A question stays with its answer. */
export const stopLines = (l: Lesson) => l.stop.split(/(?<=\.)\s+/);

/** Where the person is, and how close: filling the screen, close on one place, full height at one side, standing under the words. */
export type Seen = { is: 'full' | 'right' | 'left' | 'under' | 'pair' | 'corner' | 'end' | 'none' } | { is: 'close'; at: Joint; by: number };
const right: Seen = { is: 'right' }, left: Seen = { is: 'left' }, under: Seen = { is: 'under' }, close = (at: Joint, by: number): Seen => ({ is: 'close', at, by });
/** One for each step. No two in a row are seen from the same place. */
const seen: Record<Lesson['id'], readonly Seen[]> = {
  'effort-or-pain': [right, close('ankle', 1.7), under], ankles: [under, close('ankle', 2.1), right], hips: [right, under, close('hip', 1.7)], 'good-form': [right, under, close('knee', 1.7), left],
  squat: [right, close('knee', 1.6), under], sides: [close('heel', 1.7), under, right], 'sides-time': [right, under, close('heel', 1.7)], hinge: [right, close('hip', 1.7), under], lineup: [left, under, close('knee', 1.5)],
  balance: [close('grip', 1.8), right, close('ankle', 2), under], shoulders: [under, close('shoulder', 1.7), left], pushup: [right, under, close('elbow', 1.7), under], 'side-hold': [right, under, close('shoulder', 1.7)],
};
export const seenIn = (l: Lesson, step: number): Seen => seen[l.id][step] ?? [right, under][step % 2];
/** The parts of Learn, in the order people look for them. */
export const parts: readonly { id: string; label: string; lessons: readonly Lesson['id'][] }[] = [
  { id: 'ankles', label: 'Ankles', lessons: ['ankles'] }, { id: 'hips', label: 'Hips', lessons: ['hips', 'hinge'] }, { id: 'squat', label: 'Squat', lessons: ['squat', 'good-form'] }, { id: 'sides', label: 'Left and right', lessons: ['sides', 'sides-time'] },
  { id: 'lineup', label: 'Line-up', lessons: ['lineup'] }, { id: 'balance', label: 'Balance', lessons: ['balance'] }, { id: 'shoulders', label: 'Shoulders', lessons: ['shoulders', 'pushup'] }, { id: 'waist', label: 'Waist', lessons: ['side-hold'] }, { id: 'effort', label: 'Effort', lessons: ['effort-or-pain'] },
];
