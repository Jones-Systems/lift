import type { Direction } from '../contract';
import { theme } from './common';
import { Recap } from './Recap';
import { Scene } from './Scene';
import { Today } from './Today';
import { Welcome } from './Welcome';

export const dawn = { theme, Scene, Welcome, Today, Recap } satisfies Direction;
