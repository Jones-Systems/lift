import type { Direction } from '../contract';
import { Recap } from './Recap';
import { Scene } from './Scene';
import { theme } from './theme';
import { Today } from './Today';
import { Welcome } from './Welcome';

export const grove = { theme, Scene, Welcome, Today, Recap } satisfies Direction;
