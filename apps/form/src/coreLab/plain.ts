import { createContext } from 'react';
import type { Direction } from './contract';

/** Set for shared screens by a design that shows no drawn art. Groups then wear a quiet mark and people their initial. */
export const Plain = createContext<Direction | undefined>(undefined);
