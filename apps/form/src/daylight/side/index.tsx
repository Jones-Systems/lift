// Side by side: a person on one side of a straight seam and the words on the other, on every page where someone is shown.
//   Stand   the person, the field behind them and the line to the words      fit     who stands, who lies, and how large
//   Weeks   one week of days, and the month                                  Short   a few minutes
//   Beside  the person going through a list                                  Frame   the menu, sheets, Undo
//   Ready   the Workout page, before Start
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import { wardrobe } from '../../movements/figure/body/cast';
import { wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Change, Pause, Reps, Seconds, Weight } from './Change';
import { CuesSheet } from './Cues';
import { Finish } from './Finish';
import { First } from './First';
import { makeFrame } from './Frame';
import { More } from './More';
import { Movement } from './Movement';
import { AddMove, AddWorkout, DayPage, MoveDay, Plan } from './Plan';
import { History, MovementsDone, Progress, SessionPage, Trend } from './Progress';
import { Ready } from './Ready';
import { Short } from './Short';
import { Today } from './Today';
import { WeekEdit } from './WeekEdit';
import { Workout } from './Workout';
import { letters } from './tokens';
import { AboutYou } from './About';
import { Body, Health } from './Body';
import { Help, Sore } from './Care';
import { FindGroup, Manage, Trainer } from './Circle';
import { CheckIn, FeltPage, Goal, Goals, SortGoals } from './Goals';
import { Article, Learn, Practice } from './Learn';
import { Filters, Library } from './Library';
import { CancelPlan, ChangePlan, Membership } from './Member';
import { Group, People } from './People';
import { Reminders } from './Reminders';
import { Settings } from './Settings';
import { WeekBody } from './WeekBody';

/** The same place, name and sample states as in the shared app, with this version's own page. */
const wear = (pages: Record<string, Screens[string]['Component']>): Screens => Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, { ...shared[name], Component }]));
const screens: Screens = {
  ...wear({ goals: Goals, goal: Goal, 'sort-goals': SortGoals, 'check-in': CheckIn, felt: FeltPage, learn: Learn, article: Article, practice: Practice, library: Library, membership: Membership, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, reminders: Reminders, settings: Settings, 'week-body': WeekBody, people: People, group: Group, 'about-you': AboutYou, body: Body, health: Health, sore: Sore, 'get-help': Help, 'group-manage': Manage, 'find-group': FindGroup, trainer: Trainer }),
  'library-filter': { title: 'Filters', Component: Filters, place: 'sheet', tab: 'more', under: 'library' },
  today: { ...shared.today, Component: Today },
  ready: { title: 'Workout', Component: Ready, place: 'page', tab: 'today', states: { hold: shared.today.states!.hold, off: shared.today.states!.off, empty: shared.today.states!.empty, live: shared.today.states!.live } },
  plan: { ...shared.plan, Component: Plan }, day: { ...shared.day, Component: DayPage }, 'move-day': { ...shared['move-day'], Component: MoveDay }, 'add-move': { ...shared['add-move'], Component: AddMove }, 'add-workout': { ...shared['add-workout'], Component: AddWorkout },
  'week-edit': { title: 'Your week', Component: WeekEdit, place: 'sheet', tab: 'plan', under: 'plan' },
  progress: { ...shared.progress, Component: Progress }, trend: { ...shared.trend, Component: Trend }, session: { ...shared.session, Component: SessionPage }, history: { ...shared.history, Component: History }, 'movements-done': { title: 'Then and now', Component: MovementsDone, place: 'page', tab: 'progress' },
  snacks: { ...shared.snacks, Component: Short }, more: { ...shared.more, Component: More }, movement: { ...shared.movement, Component: Movement },
  workout: { ...shared.workout, Component: Workout }, cues: { ...shared.cues, Component: CuesSheet }, finish: { ...shared.finish, Component: Finish }, change: { ...shared.change, Component: Change }, pause: { ...shared.pause, Component: Pause },
  weight: { ...shared.weight, Component: Weight }, reps: { ...shared.reps, Component: Reps }, seconds: { ...shared.seconds, Component: Seconds },
};
/** Screens that set their own top row. */
const own = new Set(Object.keys(screens).filter((name) => screens[name].place !== 'sheet'));
export const side: Version = { name: 'Side by side', line: 'The person stands beside the words, so you read and watch at the same time.', Frame: makeFrame(own), screens, First, rich: true, shares: true, before: () => { wearCalm(); /* The field is the mat. */ wardrobe.mat = undefined; wearLetters(letters); }, standIns: [] };
