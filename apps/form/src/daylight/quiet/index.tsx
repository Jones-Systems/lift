// Quiet pages. Large type on thin lines, and pages you slide through one at a time. Addresses: `at` names a screen, `state` one of its moments,
// the same ones the shared app has.
import { START as ACCOUNT } from '../../whole/areas/account/facts';
import { screens as account } from '../../whole/areas/account';
import { screens as body } from '../../whole/areas/body';
import { screens as library } from '../../whole/areas/library';
import { screens as snacks } from '../../whole/areas/snacks';
import { first as KEPT } from '../../whole/areas/snacks/keep';
import { screens as learn } from '../../whole/areas/learn';
import { screens as people } from '../../whole/areas/people';
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import { addDays, TODAY } from '../../whole/core/dates';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { serif, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Body } from './Body';
import { First } from './First';
import { Finish } from './Finish';
import { Frame } from './Frame';
import { CheckIn, Goal, Goals } from './Goals';
import { Group, People } from './Group';
import { Article, Learn } from './Learn';
import { Library } from './Library';
import { CancelPlan, ChangePlan, Membership } from './Member';
import { More } from './More';
import { Movement } from './Movement';
import { DayPage, Plan } from './Plan';
import { History, MovementsDone, Progress, SessionPage, Trend } from './Progress';
import { Ready } from './Ready';
import { Reminders } from './Reminders';
import { Settings } from './Settings';
import { Change, Cues, Pause } from './Sheets';
import { Short } from './Short';
import { Today } from './Today';
import { AddMove, AddWorkout, MoveDay, Week } from './Week';
import { WeekBody } from './WeekBody';
import { Workout } from './Workout';

/** The shared app's addresses and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, ...more, Component });
const { floor, sore, rather } = today.today.states!;
const screens: Screens = {
  today: as(today.today, Today), ready: { title: 'Before you begin', Component: Ready, place: 'page', tab: 'today', sample: { id: 'w1-full' }, states: { floor, sore, rather } },
  plan: as(today.plan, Plan, { states: { ...today.plan.states, month: (f) => ({ ...f, areas: { ...f.areas, quietPlan: { month: true } } }) } }), day: as(today.day, DayPage), week: { title: 'Your week', Component: Week, place: 'sheet', tab: 'plan', under: 'plan' }, 'move-day': as(today['move-day'], MoveDay, { title: 'Another day' }), 'add-move': as(today['add-move'], AddMove, { title: 'A movement' }), 'add-workout': as(today['add-workout'], AddWorkout),
  workout: as(workout.workout, Workout), pause: as(workout.pause, Pause), change: as(workout.change, Change, { title: 'The whole workout' }), cues: as(workout.cues, Cues), finish: as(workout.finish, Finish),
  progress: as(learn.progress, Progress), trend: as(learn.trend, Trend), session: as(learn.session, SessionPage), history: as(learn.history, History), 'movements-done': as(learn['movements-done'], MovementsDone),
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' }, states: { floor, sore, rather } },
  more: { title: 'More', Component: More, place: 'tab', states: { sore, alone: people.people.states!.none } },
  snacks: as(snacks.snacks, Short), 'week-body': as(snacks['week-body'], WeekBody), reminders: as(snacks.reminders, Reminders), library: as(library.library, Library),
  goals: as(learn.goals, Goals), goal: as(learn.goal, Goal), 'check-in': as(learn['check-in'], CheckIn), learn: as(learn.learn, Learn), article: as(learn.article, Article), people: as(people.people, People, { place: 'page', tab: 'more' }), group: as(people.group, Group, { tab: 'more' }),
  body: as(body.body, Body), settings: as(account.settings, Settings), membership: as(account.membership, Membership), 'change-plan': as(account['change-plan'], ChangePlan), 'cancel-plan': as(account['cancel-plan'], CancelPlan),
};
/** Everyone has Form Plus, and reminders on days with a workout start on. */
const before = () => { wearCalm(); wearLetters(serif); ACCOUNT.plus = { kind: 'on', pay: 'year', date: addDays(TODAY, 288) }; Object.assign(KEPT, { workout: true, workoutAt: 450 }); };
export const quiet: Version = { name: 'Quiet pages', line: 'Large type on thin lines, and pages you slide through one at a time.', Frame, screens, First, before, shares: true, rich: true, standIns: [] };
