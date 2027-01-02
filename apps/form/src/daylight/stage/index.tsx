// On the mat: one person fills the screen and acts out whatever you look at. Everything else is on one panel you pull up.
// Nothing here has tabs, pages from the side or floating sheets. See README.md one folder up for how it differs from the others.
//   Frame  the stage, the panel, and what fingers do      Board  what every screen stands on
//   scene  what a screen tells the stage                  fit    keeps the person on the floor and out of the words
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import type { Version } from '../shared/version';
import { BodyWeek } from './Body';
import { Change, Pause } from './Change';
import { Finish } from './Finish';
import { Frame as Stage } from './Frame';
import { More } from './More';
import { Cues, Movement } from './Movement';
import { Now } from './Now';
import { Progress, SessionPage, Trend } from './Progress';
import { AddMove, DayPage, MoveDay, Week } from './Week';
import { Workout } from './Workout';

const totals = (f: Parameters<NonNullable<NonNullable<Screens[string]['states']>[string]>>[0]) => ({ ...f, areas: { ...f.areas, stage: { ...f.areas.stage, totals: true } } });
const sore = (f: Parameters<typeof totals>[0]) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: ['knee'] } } });
const screens: Screens = {
  today: { ...shared.today, title: 'Now', Component: Now, states: { ...shared.today.states, sore } }, plan: { ...shared.plan, title: 'Week', Component: Week }, day: { ...shared.day, Component: DayPage }, 'move-day': { ...shared['move-day'], Component: MoveDay }, 'add-move': { ...shared['add-move'], Component: AddMove },
  workout: { ...shared.workout, Component: Workout }, change: { ...shared.change, Component: Change }, pause: { ...shared.pause, Component: Pause }, cues: { ...shared.cues, Component: Cues }, finish: { ...shared.finish, Component: Finish },
  progress: { ...shared.progress, Component: Progress, states: { ...shared.progress.states, totals } }, trend: { ...shared.trend, Component: Trend }, session: { ...shared.session, Component: SessionPage },
  movement: { ...shared.movement, Component: Movement }, 'week-body': { ...shared['week-body'], Component: BodyWeek }, more: { ...shared.more, Component: More },
};
const own = new Set(Object.keys(screens)), Frame = () => <Stage own={own} />;
export const stage: Version = { name: 'On the mat', line: 'One person fills the screen and acts out whatever you look at, with everything else on a panel you pull up.', Frame, screens, standIns: [] };
