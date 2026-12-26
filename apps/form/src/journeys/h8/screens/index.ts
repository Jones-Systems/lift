import type { ComponentType } from 'react';
import type { ScreenId } from '../routes';
import { Arrange } from './Arrange';
import { Choose } from './Choose';
import { Coach } from './Coach';
import { Confirm } from './Confirm';
import { EditWorkout } from './EditWorkout';
import { Entry } from './Entry';
import { Finish } from './Finish';
import { History } from './History';
import { Movement } from './Movement';
import { Pause } from './Pause';
import { Plan } from './Plan';
import { Progress } from './Progress';
import { Rest } from './Rest';
import { Settings } from './Settings';
import { Today } from './Today';
import { WorkingSet } from './WorkingSet';
/** One component per address. */
export const pages: Record<ScreenId, ComponentType> = {
  choose: Choose, today: Today, 'today-active': Today, confirm: Confirm, set: WorkingSet, rest: Rest, pause: Pause, finish: Finish,
  movement: Movement, progress: Progress, history: History, entry: Entry, plan: Plan, 'edit-workout': EditWorkout, arrange: Arrange, settings: Settings, coach: Coach,
};
