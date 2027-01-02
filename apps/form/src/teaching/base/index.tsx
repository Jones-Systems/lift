// What the four teaching versions share: the frame, Today, the sheets in the same words, and a marked stand-in for a check's result.
import type { ComponentType } from 'react';
import { wearCalm } from '../../daylight/shared/person/wear';
import type { Version } from '../../daylight/shared/version';
import { screens as shared } from '../../whole/areas';
import type { Screens } from '../../whole/core/screen';
import { moments } from '../core/keep';
import { CheckResult } from './CheckResult';
import { makeFrame } from './Frame';
import { HelpSheet, OftenSheet } from './parts';
import { Today } from './Today';

const todays = shared.today.states ?? {};
/** One way of teaching inside the whole app. `screens` has at least `lesson` (full screen) and `lessons` (where past lessons live). */
export function teach({ name, line, Panel, screens, standIns = [] }: { name: string; line: string; Panel: ComponentType; screens: Screens; standIns?: readonly string[] }): Version {
  const all: Screens = {
    today: { title: 'Today', place: 'tab', Component: Today, states: { ...todays, ...moments, /* A workout day's own moments keep the lesson panel away. */ done: (f) => moments.midway((todays.done ?? ((x) => x))(f)) } },
    'lesson-often': { title: 'How often', place: 'sheet', Component: OftenSheet, under: 'today', states: { ...moments, start: moments.away } },
    'lesson-help': { title: 'When to get help', place: 'sheet', Component: HelpSheet, sample: { lesson: 'ankles' }, under: 'lesson', states: { start: moments.midway } },
    'check-result': { title: 'What you saw', place: 'cover', Component: CheckResult, sample: { lesson: 'ankles' }, states: { start: moments.ankles } }, ...screens,
  };
  // Learn, in More, is where past lessons live.
  if (screens.lessons) all.learn = { ...screens.lessons, tab: 'more' };
  return { name, line, Frame: makeFrame(Panel), screens: all, before: wearCalm, shares: true, standIns: ['check-result', ...standIns] };
}
