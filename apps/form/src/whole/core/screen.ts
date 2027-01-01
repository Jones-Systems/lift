import type { ComponentType } from 'react';
import type { Facts, Params, TabId } from './types';

/** How a screen shows: a tab's home, a page on top of a tab, a full-screen moment without tabs, or a sheet. */
export type Place = 'tab' | 'page' | 'cover' | 'sheet';
export type ScreenDef = {
  title: string; Component: ComponentType<{ p: Params }>; place: Place;
  /** The tab it belongs to, for links that open straight on it. */ tab?: TabId;
  /** Points the Coach button rises by, for a screen with something pinned above the tabs. Null leaves it out, where Coach’s own box is already on the page. */ lift?: number | null;
  /** The screen that lies under it, when an address opens it. */ under?: string;
  /** What it shows when an address opens it without details. */ sample?: Params;
  /** Ready-made moments for `&state=`. `start` applies when none is named. */ states?: Record<string, (facts: Facts) => Facts>;
};
export type Screens = Record<string, ScreenDef>;
