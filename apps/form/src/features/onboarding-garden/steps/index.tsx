import type { Step } from '../model';
import { plan } from '../plan/PlanScreen';
import { firstWorkout } from '../plan/FirstWorkout';
import { firstSet } from '../plan/FirstSet';
import { body, care, careCheck, carePause, experience, goals, look, place, week } from './Questions';
import { save } from './Save';
import type { StepView } from './types';
import { welcome } from './Welcome';

export const stepViews: Readonly<Record<Step, StepView>> = {
  welcome, look, goals, experience, week, place, care, 'care-check': careCheck, 'care-pause': carePause, body,
  plan, 'first-workout': firstWorkout, 'first-set': firstSet, save,
};
