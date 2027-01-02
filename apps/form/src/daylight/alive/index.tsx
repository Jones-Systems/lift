// Comes alive. Each part of a page starts moving as you reach it, with big, sporty numbers. Open `?page=daylight&v=alive`; any
// screen with `&at=` and a moment with `&state=`, such as `&at=workout&state=rest`.
import { screens as today } from '../../whole/areas/today';
import { screens as workout } from '../../whole/areas/workout';
import type { ScreenDef, Screens } from '../../whole/core/screen';
import { sporty, wearLetters } from '../shared/lettering/tokens';
import { wearCalm } from '../shared/person/wear';
import type { Version } from '../shared/version';
import { Finish } from './Finish';
import { Frame } from './Frame';
import { Amount, Change, HandsFree, Last, Pause, WholeLine } from './Panels';
import { Today } from './Today';
import { Workout } from './Workout';

/** The shared app's address and ready-made moments for a screen, drawn here. */
const as = (def: ScreenDef, Component: ScreenDef['Component'], more: Partial<ScreenDef> = {}): ScreenDef => ({ ...def, ...more, Component });
const later = workout.change.states!.start;
const screens: Screens = {
  today: as(today.today, Today),
  workout: as(workout.workout, Workout), finish: as(workout.finish, Finish),
  pause: as(workout.pause, Pause), change: as(workout.change, Change, { title: 'Change it' }), line: { title: 'Your workout', Component: WholeLine, place: 'sheet', under: 'workout', states: { start: later } }, last: { title: 'Every time', Component: Last, place: 'sheet', under: 'workout', sample: { id: 'goblet-squat' }, states: { start: later } },
  weight: as(workout.weight, () => <Amount what="load" />), reps: as(workout.reps, () => <Amount what="reps" />), seconds: as(workout.seconds, () => <Amount what="secs" />), 'hands-free': as(workout['hands-free'], HandsFree, { title: 'Coach me by voice' }),
};
export const alive: Version = { name: 'Comes alive', line: 'Each part of a page starts moving as you reach it, with big, sporty numbers.', Frame, screens, before: () => { wearCalm(); wearLetters(sporty); }, standIns: [] };
