import type { Screens } from '../../core/screen';
import { Alignment, Article, Learn } from './Learn';
import { Progress, SessionPage, Trend } from './Progress';

export const screens: Screens = {
  progress: { title: 'Progress', Component: Progress, place: 'tab', states: { empty: (f) => ({ ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })) }) } },
  session: { title: 'Past workout', Component: SessionPage, place: 'page', tab: 'progress', sample: { id: 's-0-0' } },
  trend: { title: 'Over time', Component: Trend, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } },
  learn: { title: 'Learn', Component: Learn, place: 'page', tab: 'more' },
  article: { title: 'Article', Component: Article, place: 'page', tab: 'more', sample: { id: 'start' } },
  alignment: { title: 'Alignment', Component: Alignment, place: 'page', tab: 'progress', sample: { id: 'goblet-squat' } },
};
