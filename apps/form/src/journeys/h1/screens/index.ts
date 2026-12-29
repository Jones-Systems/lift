import type { ComponentType } from 'react';
import type { Screen } from '../store';
import { Choose } from './Choose';
import { Today } from './Today';
import { Confirm } from './workout/Confirm';
import { WorkSet } from './workout/WorkSet';
import { Rest } from './workout/Rest';
import { Finish } from './workout/Finish';
import { Coach } from './workout/Coach';
import { Movement } from './Movement';
import { Progress } from './record/Progress';
import { History } from './record/History';
import { Plan } from './record/Plan';
import { Settings } from './Settings';

export const SCREENS: Record<Screen, ComponentType> = { choose: Choose, today: Today, confirm: Confirm, set: WorkSet, rest: Rest, finish: Finish, coach: Coach, movement: Movement, progress: Progress, history: History, plan: Plan, settings: Settings };
