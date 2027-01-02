// Version 1. The person leads and you move along, one thing at a time.
//   Begin   two ways on, what is asked first, all seven      Follow  the checks, each as one take
//   After   results, the plan, the next check, a body scan   extras  Today, Plan and Progress afterwards
//   Scene   what every step stands on                        Lead    the person      script  what they say and for how long
import { crisp, wearLetters } from '../../daylight/shared/lettering/tokens';
import type { Screens } from '../../whole/core/screen';
import { palettes } from '../../whole/look';
import { wardrobe } from '../../movements/figure/body/cast';
import type { CheckVersion } from '../version';
import { Again, PlanChange, Results, Scan } from './After';
import { Before, List, Start } from './Begin';
import { OnPlan, OnProgress, OnToday } from './extras';
import { Follow } from './Follow';
import { around, fresh } from './tokens';

/** Runs once, before anything is drawn: the lettering, livelier quiet colors, and green instead of gray beside the person. */
function before() { wearLetters(crisp); Object.assign(palettes.day, fresh); wardrobe.things = around.map((x) => parseInt(x.slice(1), 16)); }
const cover = { place: 'cover', tab: 'today' } as const;
const screens: Screens = {
  'check-start': { title: 'Your first check', Component: Start, ...cover }, 'check-before': { title: 'Before you start', Component: Before, ...cover }, 'check-list': { title: 'The seven checks', Component: List, ...cover },
  'check-do': { title: 'A check', Component: Follow, ...cover }, 'check-results': { title: 'What you did', Component: Results, ...cover }, 'check-plan': { title: 'What changes in your plan', Component: PlanChange, ...cover },
  'check-again': { title: 'The next check', Component: Again, ...cover }, 'check-scan': { title: 'Body scan', Component: Scan, ...cover },
};
export const one: CheckVersion = { name: 'Follow along', line: 'The person leads and you move along, one thing at a time.', entry: 'check-start', screens, extras: { today: OnToday, plan: OnPlan, progress: OnProgress }, before };
