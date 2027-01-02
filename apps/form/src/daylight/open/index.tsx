// The person leads. Large wherever there is a movement to see; every other page has a layout and a color of its own. Addresses: `at`
// names a screen, `state` one of its moments.
//   Frame   tabs, pages, sheets and Undo      Leads   pages the person leads, on `Mat`: Today, Workout, Movement, Short
//   Top     pages without them, on a color: Plan, Ready, Finish, Progress, Past, More, Library, Member, Learn      For   what a workout helps with
//   The rest are the shared app's, in this lettering and these colors.
import { START as ACCOUNT } from '../../whole/areas/account/facts';
import { first as KEPT } from '../../whole/areas/snacks/keep';
import { addDays, TODAY } from '../../whole/core/dates';
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { EditWeek } from './EditWeek';
import { Finish } from './Finish';
import { First } from './First';
import { Frame } from './Frame';
import { Article, Learn } from './Learn';
import { Filters, Library } from './Library';
import { CancelPlan, ChangePlan, Membership } from './Member';
import { More, Reasons } from './More';
import { Movement } from './Movement';
import { SessionPage } from './Past';
import { DayPage, Plan } from './Plan';
import { Progress, Trend } from './Progress';
import { Ready } from './Ready';
import { Reminders } from './Reminders';
import { Short } from './Short';
import { Today } from './Today';
import { Workout } from './Workout';

/** The same place, name and sample states as in the shared app, with this version's own page. */
const wear = (pages: Record<string, Screens[string]['Component']>): Screens => Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, { ...shared[name], Component }]));
const screens: Screens = {
  ...wear({ today: Today, plan: Plan, day: DayPage, workout: Workout, finish: Finish, progress: Progress, trend: Trend, session: SessionPage, movement: Movement, more: More, membership: Membership, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, library: Library, snacks: Short, reminders: Reminders, learn: Learn, article: Article }),
  ready: { title: 'Workout', Component: Ready, place: 'page', tab: 'today', states: { hold: shared.today.states!.hold, off: shared.today.states!.off, empty: shared.today.states!.empty } },
  'edit-week': { title: 'Change your week', Component: EditWeek, place: 'sheet', tab: 'plan', under: 'plan' },
  'library-filter': { title: 'Filters', Component: Filters, place: 'sheet', tab: 'more', under: 'library' },
  reasons: { title: 'What you train for', Component: Reasons, place: 'sheet', tab: 'more', under: 'more' },
};
/** Everyone has Form Plus, and reminders on workout days start on. */
const before = () => { wearCalm(); ACCOUNT.plus = { kind: 'on', pay: 'year', date: addDays(TODAY, 288) }; Object.assign(KEPT, { workout: true, workoutAt: 450 }); };
export const open: Version = { name: 'The person leads', line: 'The person is large wherever there is a movement to see. Every other page has a layout and a color of its own.', Frame, screens, First, before, shares: true, rich: true, standIns: [] };
