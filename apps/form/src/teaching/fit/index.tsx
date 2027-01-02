// When you need it: one thing to look for before a set, and the reason right where you train.
//   looks.ts    what to look for, the one question and how an answer reads     match.ts   which lesson goes with which movement, and the ready-made moments
//   person.tsx  the person doing your own movement                              Panel, Moment (inside Workout), Lesson, Lessons   the screens
import { open } from '../../daylight/open';
import { teach } from '../base';
import { moments } from '../core/keep';
import { Finish } from './Finish';
import { Lesson } from './Lesson';
import { Lessons } from './Lessons';
import { atFinish, inWorkout, kinds } from './match';
import { Movement } from './Movement';
import { Panel } from './Panel';
import { Workout } from './Workout';

const made = teach({
  name: 'When you need it', line: 'One thing to look for before a set, and the reason right where you train.', Panel,
  screens: {
    lesson: { title: 'Lesson', place: 'cover', Component: Lesson, sample: { lesson: 'ankles' }, states: { ...kinds, start: moments.ankles } },
    lessons: { title: 'Lessons', place: 'page', Component: Lessons, tab: 'more', states: { ...kinds, start: moments.start } },
    workout: { ...open.screens.workout, Component: Workout, states: { ...open.screens.workout.states, ...inWorkout } },
    finish: { ...open.screens.finish, Component: Finish, states: { ...open.screens.finish.states, ...atFinish } },
    movement: { ...open.screens.movement, Component: Movement, states: { ...open.screens.movement.states, ...kinds, start: kinds.midway } },
  },
});
const { done, ...days } = made.screens.today.states!;
/** Today also has a day without a workout, and a lesson that waits. */
export const fit = { ...made, screens: { ...made.screens, today: { ...made.screens.today, states: { ...days, ...kinds, done } } } };
