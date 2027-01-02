// Quiet pages. White pages and large type that you slide through one at a time. Addresses: `at` names a screen, `state` one of its moments,
// the same ones the shared app has.
import { screens as learn } from '../../whole/areas/learn';
import { screens as people } from '../../whole/areas/people';
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { serif, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Finish } from './Finish';
import { Frame } from './Frame';
import { More } from './More';
import { Movement } from './Movement';
import { DayPage, Plan } from './Plan';
import { History, MovementsDone, Progress, SessionPage, Trend } from './Progress';
import { Ready } from './Ready';
import { Amount, Change, Cues, Pause } from './Sheets';
import { Today } from './Today';
import { AddMove, AddWorkout, MoveDay, Week } from './Week';
import { Workout } from './Workout';

/** The shared app's addresses and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, ...more, Component });
const { floor, sore, rather } = today.today.states!;
const screens: Screens = {
  today: as(today.today, Today), ready: { title: 'Before you begin', Component: Ready, place: 'page', tab: 'today', sample: { id: 'w1-full' }, states: { floor, sore, rather } },
  plan: as(today.plan, Plan), day: as(today.day, DayPage), week: { title: 'Your week', Component: Week, place: 'sheet', tab: 'plan', under: 'plan' }, 'move-day': as(today['move-day'], MoveDay, { title: 'Another day' }), 'add-move': as(today['add-move'], AddMove, { title: 'A movement' }), 'add-workout': as(today['add-workout'], AddWorkout),
  workout: as(workout.workout, Workout), pause: as(workout.pause, Pause), change: as(workout.change, Change, { title: 'The whole workout' }), cues: as(workout.cues, Cues), weight: as(workout.weight, () => <Amount what="load" />), reps: as(workout.reps, () => <Amount what="reps" />), seconds: as(workout.seconds, () => <Amount what="secs" />), finish: as(workout.finish, Finish),
  progress: as(learn.progress, Progress), trend: as(learn.trend, Trend), session: as(learn.session, SessionPage), history: as(learn.history, History), 'movements-done': as(learn['movements-done'], MovementsDone),
  movement: { title: 'Movement', Component: Movement, place: 'page', tab: 'today', sample: { id: 'goblet-squat' }, states: { floor, sore, rather } },
  more: { title: 'More', Component: More, place: 'tab', states: { sore, alone: people.people.states!.none } },
};
export const quiet: Version = { name: 'Quiet pages', line: 'White pages and large type that you slide through one at a time.', Frame, screens, before: () => { wearCalm(); wearLetters(serif); }, rich: true, standIns: [] };
