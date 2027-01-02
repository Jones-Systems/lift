// Step by step. A course on one body: each lesson starts from one you know, adds its part to the same person, and ends with how they
// fit together.   Lesson   the steps, the try and the finish      Panel   what rises over Today      Lessons   the whole course
//   Actor, body, seats   the one person and every way from one moment to another      course   what builds on what, and the joining words
import { open } from '../../daylight/open';
import { teach } from '../base';
import { Lessons } from './Lessons';
import { LessonPage } from './Lesson';
import { Movement } from './Movement';
import { Panel } from './Panel';
import { moments } from './stories';

const todays = open.screens.today.states ?? {};
const version = teach({
  name: 'Step by step', line: 'Each lesson adds a part to what you know, on one body that carries on.', Panel,
  screens: {
    lesson: { title: 'Lesson', place: 'cover', Component: LessonPage, sample: { lesson: 'hips' }, states: { ...moments, start: moments.hips } },
    lessons: { title: 'How you move', place: 'page', Component: Lessons, tab: 'more', states: moments },
    movement: { ...open.screens.movement, Component: Movement, states: { ...open.screens.movement.states, ...moments, start: moments.midway } },
  },
});
version.screens.today = { ...version.screens.today, states: { ...version.screens.today.states, all: moments.all, hips: moments.hips, time: moments.time, done: version.screens.today.states?.done ?? todays.done } };
export const path = version;
