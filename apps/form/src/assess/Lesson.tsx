// Opens a short lesson from a result. The lessons live in `teaching/`; the one that starts with someone's own body comes first, because it
// can begin with what they just saw. Closing it comes back to where someone was.
import { useForm } from '../whole/core/store';
import type { Facts } from '../whole/core/types';
import type { Screens } from '../whole/core/screen';
import { HelpSheet } from '../teaching/base/parts';
import { find } from '../teaching/find';
import { keepOwnMoves } from '../teaching/find/moves';
import { keptOf } from './useCheck';
import { sawFor, type LessonId } from './results';

export const useLesson = () => {
  const { s, go } = useForm();
  // A lesson for everyone has no result to begin with, so it starts from its own question.
  return (id: LessonId) => { const saw = sawFor(id, keptOf(s).said); go('lesson', saw ? { lesson: id, from: 'check', saw } : { lesson: id }); };
};
/** The lesson and its sheet for when to get help. */
export const lessonScreens: Screens = { lesson: { ...find.screens.lesson, states: undefined }, 'lesson-help': { title: 'When to get help', place: 'sheet', Component: HelpSheet, sample: { lesson: 'ankles' }, under: 'lesson' } };
/** The movements the lessons show. Runs once, before anything is drawn. */
export const readyLessons = keepOwnMoves;
/** Here lessons open only from a result, so nothing offers one on its own. */
export const onlyWhenAsked = <F extends Facts>(f: F): F => ({ ...f, areas: { ...f.areas, teaching: { often: 'off', ...f.areas.teaching } } });
