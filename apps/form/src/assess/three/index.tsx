// Version 3. Your body is the page. Tap a part, try it, and it fills in, in any order.
import type { Screens } from '../../whole/core/screen';
import type { CheckVersion } from '../version';
import { Before } from './Before';
import { stand } from './body';
import { unlessHeld } from './Held';
import { Agreed, Again } from './Agreed';
import { ChangePage } from './Change';
import { Do } from './Do';
import { OnPlan, OnProgress, OnToday } from './extras';
import { ListPage } from './List';
import { moments } from './moments';
import { Scan } from './Scan';
import { MapPage } from './MapPage';
import { Start } from './Start';

const cover = { place: 'cover', tab: 'today' } as const;
const screens: Screens = {
  'check-start': { title: 'How would you like to start?', Component: unlessHeld(Start), ...cover },
  'check-before': { title: 'Before you start', Component: unlessHeld(Before), ...cover },
  'check-map': { title: 'A map of you', Component: unlessHeld(MapPage), ...cover },
  'check-do': { title: 'Try it', Component: unlessHeld(Do), ...cover, under: 'check-map' },
  'check-list': { title: 'What happened', Component: unlessHeld(ListPage), ...cover, under: 'check-map' },
  'check-change': { title: 'What changes in your plan', Component: unlessHeld(ChangePage), ...cover, under: 'check-map' },
  'check-agreed': { title: 'Your plan starts where you are', Component: unlessHeld(Agreed), ...cover },
  'check-again': { title: 'When to check again', Component: Again, place: 'sheet', tab: 'plan', under: 'plan' },
  'check-scan': { title: 'Two lengths', Component: unlessHeld(Scan), ...cover, under: 'check-list' },
};
export const three: CheckVersion = { name: 'A map of you', line: 'Your body is the page. Tap a part, try it, and it fills in, in any order.', entry: 'check-start', screens, extras: { today: OnToday, plan: OnPlan, progress: OnProgress }, moments, before: stand };
