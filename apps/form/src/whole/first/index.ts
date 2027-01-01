// First launch. Each design gives `FirstLaunch({ onDone })` and hands over the same result. Choose one with `&first=<name>`.
import type { ComponentType } from 'react';
import type { FirstResult } from '../core/types';
import { FirstLaunch as On20 } from './on20';
import { SentenceFirst } from './Sentence';
import { EasyToSeeFirst } from './EasyToSee';
import { Simple } from './Simple';
import { FirstLaunch as Why } from './why/FirstLaunch';

export type FirstLaunchProps = { onDone: (result: FirstResult) => void };
export const firstLaunches: Record<string, ComponentType<FirstLaunchProps>> = { simple: Simple, on3: SentenceFirst, on6: Why, on7: EasyToSeeFirst, on20: On20 };
