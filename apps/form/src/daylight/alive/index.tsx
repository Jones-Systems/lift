// Comes alive. Each part of a page starts moving as you reach it, with big, sporty numbers. Open `?page=daylight&v=alive`; any
// screen with `&at=` and a moment with `&state=`, such as `&at=workout&state=rest`.
import { START as ACCOUNT } from '../../whole/areas/account/facts';
import { screens as shared } from '../../whole/areas';
import { screens as learn } from '../../whole/areas/learn';
import { screens as library } from '../../whole/areas/library';
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import { first as KEPT } from '../../whole/areas/snacks/keep';
import { warmOver } from '../../whole/areas/workout/moves';
import { addDays, TODAY } from '../../whole/core/dates';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { sporty, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Body } from './Body';
import { BodyWeek } from './BodyWeek';
import { CheckIn, FeltPage } from './CheckIn';
import { Finish } from './Finish';
import { First } from './First';
import { Frame } from './Frame';
import { Amount, Change, HandsFree, Last, Pause, WholeLine } from './Panels';
import { Goal, Goals } from './Goals';
import { Group, People } from './Group';
import { Article, Learn } from './Learn';
import { Filters, Library } from './Library';
import { CancelPlan, ChangePlan, Membership } from './Member';
import { More, Reasons } from './More';
import { Movement } from './Movement';
import { AddMove, AddWorkout, MoveDay } from './Moving';
import { History, MovementsDone, SessionPage, Trend } from './Past';
import { DayPage, Plan } from './Plan';
import { ChooseMovement, Progress } from './Progress';
import { Ready } from './Ready';
import { Reminders } from './Reminders';
import { Settings } from './Settings';
import { Short } from './Short';
import { Sore } from './Sore';
import { Today } from './Today';
import { WeekPanel } from './Week';
import { Workout } from './Workout';

/** The shared app's address and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, ...more, Component });
/** The rest of the app, in this version's own pages. */
const pages: Record<string, ScreenDef['Component']> = { more: More, people: People, group: Group, library: Library, snacks: Short, 'week-body': BodyWeek, goals: Goals, goal: Goal, learn: Learn, article: Article, reminders: Reminders, membership: Membership, 'change-plan': ChangePlan, 'cancel-plan': CancelPlan, settings: Settings, body: Body, sore: Sore, 'check-in': CheckIn, felt: FeltPage };
const later = workout.change.states!.start;
const screens: Screens = {
  ...Object.fromEntries(Object.entries(pages).map(([name, Component]) => [name, as(shared[name], Component)])),
  'library-filter': { title: 'Filters', Component: Filters, place: 'sheet', tab: 'more', under: 'library' }, reasons: { title: 'What it’s for', Component: Reasons, place: 'sheet', tab: 'more', under: 'more' },
  today: as(today.today, Today),
  /* `move` is the first set, with the warm-up behind it. */ workout: as(workout.workout, Workout, { states: { ...workout.workout.states, move: (f) => warmOver(workout.workout.states!.start(f)) } }), finish: as(workout.finish, Finish),
  pause: as(workout.pause, Pause), change: as(workout.change, Change, { title: 'Change it' }), line: { title: 'Your workout', Component: WholeLine, place: 'sheet', under: 'workout', states: { start: later } }, last: { title: 'Every time', Component: Last, place: 'sheet', under: 'workout', sample: { id: 'goblet-squat' }, states: { start: later } },
  weight: as(workout.weight, () => <Amount what="load" />), reps: as(workout.reps, () => <Amount what="reps" />), seconds: as(workout.seconds, () => <Amount what="secs" />), 'hands-free': as(workout['hands-free'], HandsFree, { title: 'Coach me by voice' }),
  ready: { title: 'Workout', Component: Ready, place: 'page', tab: 'today', states: { hold: today.today.states!.hold, off: today.today.states!.off, empty: today.today.states!.empty } },
  plan: as(today.plan, Plan), day: as(today.day, DayPage), week: { title: 'Change your week', Component: WeekPanel, place: 'sheet', tab: 'plan', under: 'plan', states: { done: today.today.states!.done } }, 'move-day': as(today['move-day'], MoveDay), 'add-move': as(today['add-move'], AddMove), 'add-workout': as(today['add-workout'], AddWorkout),
  movement: as(library.movement, Movement),
  progress: as(learn.progress, Progress), history: as(learn.history, History), session: as(learn.session, SessionPage), trend: as(learn.trend, Trend), 'movements-done': as(learn['movements-done'], MovementsDone), 'choose-movement': as(learn['choose-movement'], ChooseMovement),
};
/** Everyone has Form Plus, and reminders on workout days start on. */
const before = () => { wearCalm(); wearLetters(sporty); ACCOUNT.plus = { kind: 'on', pay: 'year', date: addDays(TODAY, 288) }; Object.assign(KEPT, { workout: true, workoutAt: 450 }); };
export const alive: Version = { name: 'Comes alive', line: 'Each part of a page starts moving as you reach it, with big, sporty numbers.', Frame, screens, First, shares: true, rich: true, before, standIns: [] };
