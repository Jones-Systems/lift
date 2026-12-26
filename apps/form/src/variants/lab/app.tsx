// What every screen of either design can reach: the live state, the one way to change it, the motion setting, and a sheet.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { VariantProps } from '../../types';
import { useAccessibilityPrefs } from '../a/theme';
import { useLab, type Act } from './useLab';
import type { State } from './model';

/** A sheet's content is a component, so it reads live state through `useApp` like any screen. */
export type SheetSpec = { title: string; body: ReactNode; testID?: string };
export type App = {
  state: State;
  act: Act;
  reduceMotion: boolean;
  sheet: SheetSpec | null;
  openSheet: (spec: SheetSpec) => void;
  closeSheet: () => void;
};
const AppContext = createContext<App | null>(null);
export function useApp(): App {
  const app = useContext(AppContext);
  if (!app) throw new Error('useApp needs an AppProvider');
  return app;
}

export function AppProvider({ children, ...props }: VariantProps & { children: ReactNode }) {
  const { state, act } = useLab(props);
  const { reduceMotion } = useAccessibilityPrefs();
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const openSheet = useCallback((spec: SheetSpec) => setSheet(spec), []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const app = useMemo<App>(() => ({ state, act, reduceMotion, sheet, openSheet, closeSheet }), [state, act, reduceMotion, sheet, openSheet, closeSheet]);
  return <AppContext.Provider value={app}>{children}</AppContext.Provider>;
}
