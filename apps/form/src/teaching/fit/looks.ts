// What to look for while training, the one question after it, and how an answer reads later. The lessons' own words stay in `core/words.ts`:
// this only turns a lesson's look-for into a question and says which of its lines speak to the answer.
import type { Mark } from '../figure/Teacher';
import type { Beat, Lesson } from '../core/lessons';
import { lessonOf, type LessonId } from '../core/lessons';
import type { NoteOf } from '../core/keep';

/** A line of the lesson: its point, one of its three steps, or what to remember. */
export type Line = 'point' | 0 | 1 | 2 | 'remember';
export type Said = { id: string; label: string; /** How it reads in a list. */ say: string; /** What to show after this answer. Two at most. */ why: readonly Line[] };
export type Look = { /** Where the camera stands, from the side at 0 to the front at 90. */ view?: number; marks?: readonly Mark[]; near?: Beat['near']; ask: string; answers: readonly Said[] };

const both = (mark: Mark): Mark[] => [{ ...mark, side: 'right' } as Mark, { ...mark, side: 'left', word: undefined } as Mark];
const heels: Mark[] = [{ kind: 'spot', at: 'heel', good: true }], hip: Mark[] = [{ kind: 'spot', at: 'hip', good: true }];
const knees = both({ kind: 'line', through: ['hip', 'knee', 'toe'], good: true }), long: Mark[] = [{ kind: 'line', through: ['head', 'shoulder', 'hip', 'ankle'], good: true }];
const level = (word: string, why: readonly Line[]): Said[] => [{ id: 'right', label: 'Right', say: `Right felt ${word}`, why }, { id: 'left', label: 'Left', say: `Left felt ${word}`, why }, { id: 'same', label: 'About the same', say: 'Both felt about the same', why }];
const heelsDown: Said[] = [{ id: 'yes', label: 'Yes', say: 'Your heels stayed down', why: ['point', 0] }, { id: 'little', label: 'They lifted a little', say: 'Your heels lifted a little', why: [1, 2] }, { id: 'unsure', label: 'Not sure', say: 'Not sure yet', why: ['point', 0] }];
const often = (yes: string, some: string, why: readonly Line[] = ['point', 0]): Said[] => [{ id: 'yes', label: 'Yes', say: yes, why }, { id: 'most', label: 'Most of the time', say: some, why }, { id: 'unsure', label: 'Not sure', say: 'Not sure yet', why }];

const looks: Partial<Record<LessonId, Look>> = {
  ankles: { view: 16, marks: heels, ask: 'Did your heels stay down?', answers: heelsDown },
  squat: { view: 16, marks: heels, ask: 'Did your heels stay down?', answers: [{ ...heelsDown[0], why: ['point', 2] }, { ...heelsDown[1], why: [2] }, { ...heelsDown[2], why: ['point', 2] }] },
  hips: { view: 12, marks: hip, ask: 'Did your hips go back first?', answers: often('Your hips went back first', 'Your hips went first most of the time') },
  hinge: { view: 12, marks: hip, ask: 'Did your hips go back first?', answers: often('Your hips went back first', 'Your hips went first most of the time') },
  lineup: { view: 74, marks: knees, ask: 'Did your knees point where your toes point?', answers: often('Your knees pointed where your toes point', 'Your knees did most of the time', [2]) },
  sides: { ask: 'Which side felt steadier?', answers: level('steadier', ['point', 2]) },
  'sides-time': { ask: 'Which side felt easier?', answers: level('easier', ['point', 'remember']) },
  balance: { ask: 'Which side felt steadier?', answers: level('steadier', ['point']) },
  shoulders: { ask: 'Could you stop where it stayed easy?', answers: often('You stopped where it stayed easy', 'You did most of the time') },
  pushup: { view: 10, marks: long, ask: 'Could you keep one straight line?', answers: often('You kept one straight line', 'You kept it most of the time') },
};
export const lookOf = (l: Lesson): Look => looks[l.id] ?? { ask: l.noticed.ask, answers: l.noticed.answers.map((a) => ({ id: a.id, label: a.label, say: a.label, why: ['point', a.step ?? 0] })) };
export const lineOf = (l: Lesson, line: Line) => (line === 'point' ? l.point : line === 'remember' ? l.remember : l.steps[line]);
/** The moment on the person that goes with a line. */
export const beatOf = (l: Lesson, line: Line): Beat => (typeof line === 'number' ? l.beats[line] : l.main);

const sides = (felt: string, same = 'Both felt about the same'): Record<string, string> => ({ ...Object.fromEntries((['right', 'left'] as const).map((x) => [x, `${x === 'right' ? 'Right' : 'Left'} ${felt}`])), same });
/** After the lesson's own try, which is not always the movement you train. */
const tried: Partial<Record<LessonId, Record<string, string>>> = {
  'effort-or-pain': { work: 'You felt muscles working', little: 'You didn’t feel much' }, ankles: { touch: 'touched the wall', close: 'came close', far: 'not close' },
  hips: sides('turned more easily', 'Both turned about the same'), 'good-form': { yes: 'You slowed it down and stopped where you chose', most: 'You did it most of the time', no: 'Not yet' },
  squat: { yes: 'Your heels stayed down', little: 'Your heels lifted a little', unsure: 'Not sure yet' }, sides: sides('felt steadier'), 'sides-time': sides('felt easier'),
  hinge: { legs: 'You felt the backs of your legs', hips: 'You felt your hips', none: 'You didn’t feel much' }, lineup: { lot: 'You could change it a lot', little: 'You could change it a little', none: 'You couldn’t change it much' }, balance: sides('felt steadier'),
  shoulders: { all: 'to the wall', close: 'close', far: 'not close' }, pushup: { yes: 'You kept one straight line', most: 'You kept it most of the time', no: 'Not yet' }, 'side-hold': sides('felt easier'),
};
/** What someone noticed in a lesson's own try, as they would say it. */
export function sayNote(n: Pick<NoteOf, 'lesson' | 'answer' | 'onRight' | 'onLeft'>): string {
  const l = lessonOf(n.lesson), say = (id: string) => tried[n.lesson]?.[id] ?? l.noticed.answers.find((a) => a.id === id)?.label ?? id;
  if (n.answer === 'skip') return 'Not tried yet'; if (n.onRight && n.onLeft) return n.onRight === n.onLeft ? `Right and left both ${say(n.onRight)}` : `Right ${say(n.onRight)}, left ${say(n.onLeft)}`; return n.answer ? say(n.answer) : 'Not tried yet';
}
