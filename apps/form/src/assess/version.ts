import type { ComponentType } from 'react';
import type { Screens } from '../whole/core/screen';
import type { Facts } from '../whole/core/types';
import type { extras } from '../whole/extras';
import type { FirstLaunchProps } from '../whole/first';

/** One complete way to do the first check, from the end of first launch to the plan and the next check. The rest of the app is shared. */
export type CheckVersion = {
  name: string; /** One plain line: what makes it different. */ line: string;
  /** The screen that opens right after first launch. */ entry: string;
  /** Its own screens. Start every new name with `check`, such as `check-start`. A shared name, such as `today`, takes that screen's place. */ screens: Screens;
  /** What it adds to Today, Plan and Progress. */ extras: typeof extras;
  /** More moments for `&state=`. */ moments?: Record<string, (facts: Facts) => Facts>;
  /** Runs once before anything is drawn. */ before?: () => void; First?: ComponentType<FirstLaunchProps>;
};
