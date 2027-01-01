// First launch. Each design gives `FirstLaunch({ onDone })` and hands over the same result. Choose one with `&first=<name>`.
import type { ComponentType } from 'react';
import type { FirstResult } from '../core/types';
import { FirstLaunch as On4 } from './on4';
import { Simple } from './Simple';
import { FirstLaunch as Why } from './why/FirstLaunch';

export type FirstLaunchProps = { onDone: (result: FirstResult) => void };
export const firstLaunches: Record<string, ComponentType<FirstLaunchProps>> = { simple: Simple, on4: On4, on6: Why };
