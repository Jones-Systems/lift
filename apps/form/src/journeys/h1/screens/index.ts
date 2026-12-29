import type { ComponentType } from 'react';
import type { Screen } from '../store';
import { Today } from './Today';
export const SCREENS: Partial<Record<Screen, ComponentType>> = { today: Today };
