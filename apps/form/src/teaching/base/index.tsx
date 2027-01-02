// What the four teaching versions share: the whole app in Open Mat 3D (its frame, Today, Plan, workout and Progress), the sheets in the same
// words, and a marked stand-in for a check's result.
import type { ComponentType } from 'react';
import { open } from '../../daylight/open';
import type { Version } from '../../daylight/shared/version';
import type { Screens } from '../../whole/core/screen';
import { moments } from '../core/keep';
import { CheckResult } from './CheckResult';
import { makeFrame } from './Frame';
import { keepsShut } from './Left';
import { HelpSheet, OftenSheet } from './parts';

const base = open.screens, todays = base.today.states ?? {};
/** One way of teaching inside the whole app. `screens` has at least `lesson` (full screen) and `lessons` (where past lessons live). */
export function teach({ name, line, Panel, screens, standIns = [] }: { name: string; line: string; Panel: ComponentType; screens: Screens; standIns?: readonly string[] }): Version {
  const all: Screens = {
    ...base, today: { ...base.today, states: { ...todays, ...moments, /* A workout day's own moments keep the lesson panel away. */ done: (f) => moments.midway((todays.done ?? ((x) => x))(f)) } },
    'lesson-often': { title: 'How often', place: 'sheet', Component: OftenSheet, under: 'today', states: { ...moments, start: moments.away } },
    'lesson-help': { title: 'When to get help', place: 'sheet', Component: HelpSheet, sample: { lesson: 'ankles' }, under: 'lesson', states: { start: moments.midway } },
    'check-result': { title: 'What you saw', place: 'cover', Component: CheckResult, sample: { lesson: 'ankles' }, states: { start: moments.ankles } }, ...screens,
  };
  // After pain, the same page in every version, whatever its lesson does.
  if (screens.lesson) all.lesson = { ...screens.lesson, Component: keepsShut(screens.lesson.Component) };
  // Learn, in More, is where past lessons live.
  if (screens.lessons) all.learn = { ...screens.lessons, tab: 'more' };
  return { name, line, Frame: makeFrame(Panel), screens: all, before: open.before, First: open.First, rich: true, shares: true, standIns: ['check-result', ...standIns] };
}
