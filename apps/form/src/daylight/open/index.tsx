// The person leads. The person fills the top of every main page, and the page rises up under them. Addresses: `at` names a screen, `state` one of its moments.
//   Frame   tabs, pages, sheets and Undo      Leads   the page every main screen stands on      Mat   the person, turning, named and shrinking
//   Today, Plan, EditWeek, Ready, Workout, Finish, Progress, Past, Movement   its own pages. The rest are the shared app's, in this lettering and these colors.
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { EditWeek } from './EditWeek';
import { Finish } from './Finish';
import { Frame } from './Frame';
import { Movement } from './Movement';
import { SessionPage } from './Past';
import { DayPage, Plan } from './Plan';
import { Progress, Trend } from './Progress';
import { Ready } from './Ready';
import { Today } from './Today';
import { Workout } from './Workout';

/** The same place, name and sample states as in the shared app, with this version's own page. */
const wear = (pages: Record<string, Screens[string]['Component']>): Screens => Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, { ...shared[name], Component }]));
const screens: Screens = {
  ...wear({ today: Today, plan: Plan, day: DayPage, workout: Workout, finish: Finish, progress: Progress, trend: Trend, session: SessionPage, movement: Movement }),
  ready: { title: 'Workout', Component: Ready, place: 'page', tab: 'today', states: { hold: shared.today.states!.hold, off: shared.today.states!.off, empty: shared.today.states!.empty } },
  'edit-week': { title: 'Change your week', Component: EditWeek, place: 'sheet', tab: 'plan', under: 'plan' },
};
export const open: Version = { name: 'The person leads', line: 'The person fills the top of every main page, and the page rises up under them.', Frame, screens, before: wearCalm, shares: true, standIns: [] };
