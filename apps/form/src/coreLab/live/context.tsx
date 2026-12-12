import { createContext, useContext } from 'react';
import type { Direction } from '../contract';

// Keep this boundary free of sample data and rendering dependencies. Existing
// account screens outside a selected edition see exactly the original defaults.
export const LiveDesign = createContext<Direction | null>(null);
export const useLiveDesign = () => useContext(LiveDesign);
