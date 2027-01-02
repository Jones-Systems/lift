// Version 1. The person leads and you move along, one thing at a time.
//   Begin   two ways on, what is asked first, all seven      Follow  the checks, each as one take
//   After   results, the plan, the next check, a body scan   extras  Today, Plan and Progress afterwards
//   Scene   what every step stands on                        Lead    the person      script  what they say and for how long
import type { ComponentType } from 'react';
import { crisp, wearLetters } from '../../daylight/shared/lettering/tokens';
import type { Screens } from '../../whole/core/screen';
import type { Params } from '../../whole/core/types';
import { useForm } from '../../whole/core/store';
import type { CheckVersion } from '../version';
import { Again, PlanChange, Results, Scan } from './After';
import { Before, Held, List, Start } from './Begin';
import { OnPlan, OnProgress, OnToday } from './extras';
import { Follow } from './Follow';

/** Runs once, before anything is drawn. */
function before() { wearLetters(crisp); }
/** While workouts are on hold, no screen here shows an exercise or a way back in. */
const safe = (Shown: ComponentType<{ p: Params }>) => function Safe({ p }: { p: Params }) { return useForm().s.profile.onHold ? <Held /> : <Shown p={p} />; };
const cover = { place: 'cover', tab: 'today' } as const;
const screens: Screens = {
  'check-start': { title: 'Your first check', Component: safe(Start), ...cover }, 'check-before': { title: 'Before you start', Component: safe(Before), ...cover }, 'check-list': { title: 'The seven checks', Component: safe(List), ...cover },
  'check-do': { title: 'A check', Component: safe(Follow), ...cover }, 'check-results': { title: 'What you did', Component: safe(Results), ...cover }, 'check-plan': { title: 'What changes in your plan', Component: safe(PlanChange), ...cover },
  'check-again': { title: 'The next check', Component: safe(Again), ...cover }, 'check-scan': { title: 'Body scan', Component: safe(Scan), ...cover },
};
export const one: CheckVersion = { name: 'Follow along', line: 'The person leads and you move along, one thing at a time.', entry: 'check-start', screens, extras: { today: OnToday, plan: OnPlan, progress: OnProgress }, before };
