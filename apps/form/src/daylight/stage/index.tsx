// On the mat: one person fills the screen and acts out whatever you look at. Everything else is on one panel you pull up.
// Nothing here has tabs, pages from the side or floating sheets. See README.md one folder up for how it differs from the others.
//   Frame  the stage, the panel, and what fingers do      Board  what every screen stands on
//   scene  what a screen tells the stage                  fit    keeps the person on the floor and out of the words
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import type { Version } from '../shared/version';
import { AboutYou } from './About';
import { AccountPage, Deleted, DeleteAccount, DeleteLast, SignedOut, SignInSet, SignInSheet, SignOut, YourData } from './Account';
import { Reps, Seconds, WarmUp, Weight } from './Amount';
import { BodyWeek } from './Body';
import { BodyHub, Sore, SpotPage, Unwell } from './Care';
import { Change, Pause } from './Change';
import { Finish } from './Finish';
import { First } from './First';
import { Frame as Stage } from './Frame';
import { CheckIn, CheckInLater, Clip, Felt1, Goal, Goals, OwnGoal, SortGoals } from './Goals';
import { BodyWeight, Health, Reads, Weigh } from './Health';
import { AskAlerts, AskCamera, AskHealth, AskMic, Broken, Help, OldVersion, Permissions, TellUs, Trouble, Waiting } from './Help';
import { AlignCheck, Alignment, Article, Learn, Practice } from './Learn';
import { Library, LibraryLevel, LibraryMuscle, LibrarySort } from './Library';
import { LiveGuide, LiveLock, LiveMic } from './Live';
import { More } from './More';
import { Cues, Movement } from './Movement';
import { Now } from './Now';
import { AddWorkout, ChooseMovement, History, MovementsDone } from './Past';
import { FindGroup, Group, Join, Manage, MessageSheet, People, Person } from './People';
import { CancelPlan, ChangePlan, Membership, PaySheet, PlusCode, Restore } from './Plus';
import { Progress, SessionPage, Trend } from './Progress';
import { GetHelp, Limits, Safety, Seen } from './Safe';
import { Settings, TodayParts } from './Settings';
import { ChatAdd, ChatLog, Share } from './Share';
import { HomeScreen, Reminders, Snacks } from './Short';
import { Trainer } from './Trainer';
import { AddMove, DayPage, MoveDay, Week } from './Week';
import { Workout } from './Workout';

const totals = (f: Parameters<NonNullable<NonNullable<Screens[string]['states']>[string]>>[0]) => ({ ...f, areas: { ...f.areas, stage: { ...f.areas.stage, totals: true } } });
/** The same place, name and sample states as in the shared app, with this version's own page. */
const wear = (pages: Record<string, Screens[string]['Component']>): Screens => Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, { ...shared[name], Component }]));
const screens: Screens = {
  today: { ...shared.today, title: 'Now', Component: Now, states: shared.today.states }, plan: { ...shared.plan, title: 'Week', Component: Week }, day: { ...shared.day, Component: DayPage }, 'move-day': { ...shared['move-day'], Component: MoveDay }, 'add-move': { ...shared['add-move'], Component: AddMove },
  workout: { ...shared.workout, Component: Workout }, change: { ...shared.change, Component: Change }, pause: { ...shared.pause, Component: Pause }, cues: { ...shared.cues, Component: Cues }, finish: { ...shared.finish, Component: Finish },
  progress: { ...shared.progress, Component: Progress, states: { ...shared.progress.states, totals } }, trend: { ...shared.trend, Component: Trend }, session: { ...shared.session, Component: SessionPage },
  movement: { ...shared.movement, Component: Movement }, 'week-body': { ...shared['week-body'], Component: BodyWeek }, more: { ...shared.more, Component: More },
  // The shared workout has its warm-up inside it. Here it is a page of its own, over an open workout.
  'warm-up': { title: 'Warm up', Component: WarmUp, place: 'cover', under: 'workout', states: { start: shared.workout.states!.start } },
  ...wear({ weight: Weight, reps: Reps, seconds: Seconds, 'hands-free': LiveMic, 'live-mic': LiveMic, 'live-guide': LiveGuide, 'live-lock': LiveLock }),
  ...wear({ body: BodyHub, sore: Sore, spot: SpotPage, unwell: Unwell, health: Health, weigh: Weigh, reads: Reads, 'body-weight': BodyWeight, safety: Safety, seen: Seen, limits: Limits, 'get-help': GetHelp }),
  ...wear({ library: Library, 'library-muscle': LibraryMuscle, 'library-level': LibraryLevel, 'library-sort': LibrarySort, snacks: Snacks, reminders: Reminders, 'home-screen': HomeScreen, history: History, 'choose-movement': ChooseMovement, 'movements-done': MovementsDone, 'add-workout': AddWorkout }),
  ...wear({ goals: Goals, goal: Goal, 'sort-goals': SortGoals, 'own-goal': OwnGoal, 'check-in': CheckIn, 'check-in-later': CheckInLater, felt: Felt1, clip: Clip, alignment: Alignment, 'align-check': AlignCheck, learn: Learn, article: Article, practice: Practice }),
  ...wear({ people: People, group: Group, 'group-manage': Manage, 'find-group': FindGroup, join: Join, person: Person, message: MessageSheet, 'chat-add': ChatAdd, 'chat-log': ChatLog, share: Share, trainer: Trainer, 'about-you': AboutYou }),
  ...wear({ account: AccountPage, 'your-data': YourData, 'sign-in': SignInSheet, 'sign-in-set': SignInSet, 'sign-out': SignOut, 'signed-out': SignedOut, 'delete-account': DeleteAccount, 'delete-last': DeleteLast, deleted: Deleted, membership: Membership, pay: PaySheet, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, restore: Restore, 'plus-code': PlusCode }),
  ...wear({ settings: Settings, 'today-parts': TodayParts, permissions: Permissions, 'ask-camera': AskCamera, 'ask-mic': AskMic, 'ask-health': AskHealth, 'ask-alerts': AskAlerts, help: Help, trouble: Trouble, 'tell-us': TellUs, waiting: Waiting, 'old-version': OldVersion, broken: Broken }),
};
const own = new Set(Object.keys(screens)), Frame = () => <Stage own={own} />;
export const stage: Version = { name: 'On the mat', line: 'One person fills the screen and acts out whatever you look at, with everything else on a panel you pull up.', Frame, screens, First, standIns: [] };
