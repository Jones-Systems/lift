import type { Direction } from '../contract';
import { theme } from './print';
import { Recap } from './Recap';
import { Scene } from './Scene';
import { Today } from './Today';
import { Welcome } from './Welcome';

export const pace = { theme, Scene, Welcome, Today, Recap } satisfies Direction;
