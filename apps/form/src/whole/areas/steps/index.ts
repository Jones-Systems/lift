// "One step at a time": the same app with less on each screen. It takes the place of six screens when someone chooses it, and adds a few small ones.
import { createElement, type ComponentType } from 'react';
import { beginWorkout, todays } from '../../core/facts';
import type { ScreenDef, Screens } from '../../core/screen';
import { useForm } from '../../core/store';
import type { Facts, Params } from '../../core/types';
import { Finish } from './Finish';
import { HowMuchPage } from './HowMuch';
import { More } from './More';
import { stepsOn, turnSteps } from './on';
import { Progress } from './Progress';
import { Later, Today, TodayList } from './Today';
import { MyWeek } from './Week';
import { Numbers, Pause, Workout } from './Workout';

/** Today’s workout just begun, for a link that opens inside it. */
const begun = (f: Facts): Facts => { const w = todays(f); return f.live || !w ? f : beginWorkout(f, w, Date.now() - 60_000); };
type Screen = ComponentType<{ p: Params }>;
const instead: Record<string, Screen> = { today: Today, workout: Workout, pause: Pause, finish: Finish, progress: Progress, more: More };
const either = (Full: Screen, Steps: Screen): Screen => function Either({ p }) { return createElement(stepsOn(useForm().s) ? Steps : Full, { p }); };
/** Every screen as it was, except the six that have a shorter form. */
export const withSteps = (all: Screens): Screens => ({ ...all, ...Object.fromEntries(Object.entries(instead).map(([name, Steps]): [string, ScreenDef] => [name, { ...all[name], Component: either(all[name].Component, Steps) }])) });

export const screens: Screens = {
  'steps-list': { title: 'Today’s exercises', Component: TodayList, place: 'sheet', tab: 'today', under: 'today' },
  'steps-later': { title: 'Not today', Component: Later, place: 'sheet', tab: 'today', under: 'today' },
  'steps-week': { title: 'My week', Component: MyWeek, place: 'page', tab: 'more' },
  'steps-numbers': { title: 'Your numbers', Component: Numbers, place: 'sheet', under: 'workout', states: { start: begun } },
  'how-much': { title: 'How much on each screen?', Component: HowMuchPage, place: 'page', tab: 'more', states: { steps: (f) => turnSteps(f, true) } },
};
