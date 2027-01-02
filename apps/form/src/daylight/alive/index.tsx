// Comes alive. Each part of a page starts moving as you reach it, with big, sporty numbers. Open `?page=daylight&v=alive`; any
// screen with `&at=` and a moment with `&state=`, such as `&at=workout&state=rest`.
import { screens as learn } from '../../whole/areas/learn';
import { screens as library } from '../../whole/areas/library';
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { sporty, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Finish } from './Finish';
import { Frame } from './Frame';
import { Amount, Change, HandsFree, Last, Pause, WholeLine } from './Panels';
import { Movement } from './Movement';
import { AddMove, AddWorkout, MoveDay } from './Moving';
import { History, MovementsDone, SessionPage, Trend } from './Past';
import { DayPage, Plan } from './Plan';
import { ChooseMovement, Progress } from './Progress';
import { Ready } from './Ready';
import { Today } from './Today';
import { WeekPanel } from './Week';
import { Workout } from './Workout';

/** The shared app's address and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, ...more, Component });
const later = workout.change.states!.start;
const screens: Screens = {
  today: as(today.today, Today),
  workout: as(workout.workout, Workout), finish: as(workout.finish, Finish),
  pause: as(workout.pause, Pause), change: as(workout.change, Change, { title: 'Change it' }), line: { title: 'Your workout', Component: WholeLine, place: 'sheet', under: 'workout', states: { start: later } }, last: { title: 'Every time', Component: Last, place: 'sheet', under: 'workout', sample: { id: 'goblet-squat' }, states: { start: later } },
  weight: as(workout.weight, () => <Amount what="load" />), reps: as(workout.reps, () => <Amount what="reps" />), seconds: as(workout.seconds, () => <Amount what="secs" />), 'hands-free': as(workout['hands-free'], HandsFree, { title: 'Coach me by voice' }),
  ready: { title: 'Workout', Component: Ready, place: 'page', tab: 'today', states: { hold: today.today.states!.hold, off: today.today.states!.off, empty: today.today.states!.empty } },
  plan: as(today.plan, Plan), day: as(today.day, DayPage), week: { title: 'Change your week', Component: WeekPanel, place: 'sheet', tab: 'plan', under: 'plan', states: { done: today.today.states!.done } }, 'move-day': as(today['move-day'], MoveDay), 'add-move': as(today['add-move'], AddMove), 'add-workout': as(today['add-workout'], AddWorkout),
  movement: as(library.movement, Movement),
  progress: as(learn.progress, Progress), history: as(learn.history, History), session: as(learn.session, SessionPage), trend: as(learn.trend, Trend), 'movements-done': as(learn['movements-done'], MovementsDone), 'choose-movement': as(learn['choose-movement'], ChooseMovement),
};
export const alive: Version = { name: 'Comes alive', line: 'Each part of a page starts moving as you reach it, with big, sporty numbers.', Frame, screens, rich: true, before: () => { wearCalm(); wearLetters(sporty); }, standIns: [] };
