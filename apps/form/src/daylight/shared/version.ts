import type { ComponentType } from 'react';
import type { Screens } from '../../whole/core/screen';
import type { FirstLaunchProps } from '../../whole/first';

/** One whole app. It brings its own frame (how people move around) and its own screens; the person, plan and history are shared. */
export type Version = {
  name: string; /** One plain line: what makes it different. */ line: string;
  /** Everything on screen: navigation, pages, full-screen moments, sheets, Coach, the workout under way and Undo. */ Frame: ComponentType;
  /** Its own screens. They take the place of the shared app's screens with the same name, and may add new names. */ screens: Screens;
  First?: ComponentType<FirstLaunchProps>; /** Runs once before anything is drawn, for what the people wear. */ before?: () => void;
  /** The Daylight colors with more life in them, and no gray. */ rich?: boolean;
  /** Uses the shared app's own screens, in the same colors, where it has none of its own. They are finished, so they hold no place. */ shares?: boolean;
  /** Its own screens that only hold a place so far. A screen borrowed from the shared app counts as one by itself. */ standIns: readonly string[];
};
export const holdsPlace = (v: Version, screen: string) => v.standIns.includes(screen) || (!v.shares && !v.screens[screen] && !['first', 'coach'].includes(screen));
