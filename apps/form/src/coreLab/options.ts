import { createContext, useContext } from 'react';

/**
 * Walkthrough settings chosen outside the journey. Basic keeps each screen to
 * the essentials. Advanced adds trends and per-set detail.
 */
export type StudioMode = 'basic' | 'advanced';
export const StudioOptions = createContext<{ mode: StudioMode }>({ mode: 'basic' });
export const useAdvanced = () => useContext(StudioOptions).mode === 'advanced';
