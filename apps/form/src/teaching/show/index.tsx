// You move the person yourself, see what changes, then try it.
//   hold    a finger's path turned into a movement      Body     the person with a handle on the joint that moves
//   Lesson  move, steps, two ways, your own turn         Panel    the first taste, over Today
//   Lessons past lessons on one large person             Movement a movement's page with its lesson      gentle  the easier ways, sitting
import { screens } from '../../whole/areas';
import { teach } from '../base';
import { moments } from '../core/keep';
import { keepGentle } from './gentle';
import { Lesson } from './Lesson';
import { Lessons } from './Lessons';
import { Movement } from './Movement';
import { Panel } from './Panel';

keepGentle();
export const show = teach({
  name: 'Try it on the person', line: 'You move the person yourself, see what changes, then try it.', Panel,
  screens: {
    lesson: { title: 'Lesson', place: 'cover', Component: Lesson, sample: { lesson: 'ankles' }, states: { ...moments, start: moments.ankles } },
    lessons: { title: 'Learn', place: 'page', Component: Lessons, tab: 'more', states: { ...moments, start: moments.start, some: moments.midway } },
    movement: { ...screens.movement, Component: Movement },
  },
});
