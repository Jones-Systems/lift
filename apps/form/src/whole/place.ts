// Where a screen is showing. The shell fills this in; `kit.tsx` and the person read it.
import { createContext, useContext } from 'react';
import type { Place } from './core/screen';

export type Spot = { place: Place; /** On top right now. */ showing: boolean; /** Something to go back to. */ canBack: boolean; top: number; /** Free space the last line needs: tabs, strip and the coach button. */ bottom: number; /** Tells the shell how tall something pinned above the tabs is, so Coach sits on top of it and not over it. */ pin?: (height: number) => void };
export const SpotContext = createContext<Spot>({ place: 'page', showing: true, canBack: false, top: 0, bottom: 0 });
export const useSpot = () => useContext(SpotContext);
/** How much of the window something above the app takes, such as the bar of an open report. */
export const RoomContext = createContext(0);
export const useRoom = () => useContext(RoomContext);
export const useShowing = () => useSpot().showing;
