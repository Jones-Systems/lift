// What moves in each movement, and the few words of this version's own. None of them say anything about bodies: that is in `core/words.ts`.
import type { Joint, Side } from '../figure/Teacher';
import { showsBoth, type Show } from '../figure/clips';
import type { Beat, Lesson, Pull } from '../core/lessons';
import { sayAnswer } from '../core/lessons';
import type { NoteOf } from '../core/keep';
import { gentle, gentleBoth } from './gentle';

const head: readonly Show[] = ['line-tall', 'line-held', gentle.sitTall], knee: readonly Show[] = ['ankle-wall', 'ankle-stiff', 'hip-lift', 'one-leg'], ankle: readonly Show[] = ['hip-turn', 'side-foot', gentle.footBack, gentle.kneeStraight], heel: readonly Show[] = ['side-heels', 'side-heels-even', 'calf-raise'], hands: readonly Show[] = ['arms-up', 'arms-up-left', 'overhead-press'], chest: readonly Show[] = ['push-up', 'wall-push-up', 'incline-push-up', 'knee-push-up'];
/** The place on the body a finger takes hold of. */
export const jointOf = (show: Show): Joint => (head.includes(show) ? 'head' : knee.includes(show) ? 'knee' : ankle.includes(show) ? 'ankle' : heel.includes(show) ? 'heel' : hands.includes(show) ? 'grip' : chest.includes(show) ? 'shoulder' : 'pelvis');
/** What to do with it, for a movement the lesson has no words for. */
export const wordOf = (show: Show): string => {
  if (show === 'hip-bend' || show === 'dumbbell-hinge') return 'Send the hips back'; if (show === 'ankle-wall') return 'Slide the knee toward the wall'; if (show === 'side-weight') return 'Move the weight across'; if (show === 'hip-turn') return 'Swing the foot out'; if (show === gentle.kneeStraight) return 'Straighten the knee'; if (show === gentle.footBack) return 'Slide the foot back'; if (['hip-stand', 'side-shift', 'side-even'].includes(show)) return 'Bring the hips up'; if (show === 'side-hold') return 'Lift the hips';
  return { head: 'Draw the head up', knee: 'Lift the knee', ankle: 'Lift the foot', heel: 'Lift the heel', grip: 'Raise the arms', shoulder: 'Lower the chest', pelvis: 'Send the hips back and down' }[jointOf(show) as 'head'];
};
export const isBoth = (show: Show) => gentleBoth.has(show) || showsBoth(show);
/** What to move first. Lessons without words for it use their main movement. */
export function pullOf(l: Lesson, chair: boolean): Pull {
  if (chair && l.gentler) return { show: l.gentler.show, at: jointOf(l.gentler.show), word: wordOf(l.gentler.show), low: 'Standing', mid: 'On the way down', high: 'Sitting', marks: l.gentler.marks, face: l.gentler.face };
  return l.pull ?? { show: l.main.show, at: jointOf(l.main.show), word: wordOf(l.main.show), low: 'The start', mid: 'On the way', high: 'All the way', marks: l.main.marks, face: l.main.face };
}
/** The easier way, done by the person. */
export const gentlerOf = (l: Lesson): Beat => l.gentler ?? (l.id === 'ankles' ? { show: gentle.footBack, marks: [{ kind: 'spot', at: 'heel', good: true }] } : l.id === 'sides' ? { show: gentle.kneeStraight } : l.id === 'lineup' ? { show: gentle.sitTall } : l.tryIt);
/** How far along the person goes to show what someone said about themselves. Not a measure of anyone. */
export function poseOf(answer: string | undefined): { share: number; side?: Side } | null {
  if (!answer) return null; const share: Record<string, number> = { touch: 1, close: 0.74, far: 0.42, yes: 1, all: 1, most: 0.7, little: 0.5, lot: 1, no: 0.3, none: 0.12 };
  return answer === 'right' || answer === 'left' ? { share: 1, side: answer } : answer in share ? { share: share[answer] } : { share: 0 };
}
/** What someone noticed, in the words they chose. */
export function sayNote(l: Lesson, n: NoteOf): string[] {
  if (n.onRight || n.onLeft) { if (n.onRight === n.onLeft) return [`Both: ${sayAnswer(l, n.onRight!).toLowerCase()}`]; return [n.onRight && `Right: ${sayAnswer(l, n.onRight).toLowerCase()}`, n.onLeft && `Left: ${sayAnswer(l, n.onLeft).toLowerCase()}`].filter(Boolean) as string[]; }
  return n.answer ? [sayAnswer(l, n.answer)] : [];
}
/** The parts of Learn, in the order people look for them. */
export const parts: readonly { id: string; label: string; lessons: readonly Lesson['id'][] }[] = [
  { id: 'ankles', label: 'Ankles', lessons: ['ankles'] }, { id: 'hips', label: 'Hips', lessons: ['hips', 'hinge'] }, { id: 'squat', label: 'Squat', lessons: ['squat', 'good-form'] }, { id: 'sides', label: 'Left and right', lessons: ['sides', 'sides-time'] },
  { id: 'lineup', label: 'Line-up', lessons: ['lineup'] }, { id: 'balance', label: 'Balance', lessons: ['balance'] }, { id: 'shoulders', label: 'Shoulders', lessons: ['shoulders', 'pushup'] }, { id: 'waist', label: 'Waist', lessons: ['side-hold'] }, { id: 'effort', label: 'Effort', lessons: ['effort-or-pain'] },
];
