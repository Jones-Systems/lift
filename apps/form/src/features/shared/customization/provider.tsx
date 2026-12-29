import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { AppMode } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import { defaultAppearance, freeTrainingLayout } from './defaults';
import { freeRelease } from '../../../api/client';
import type { Appearance, CustomScreen, UiCustomizationConfig } from '../../../api/uiCustomization';
import { resolveTheme, type ResolvedTheme } from './resolver';
import { customizationSession } from './session';

type Customization = {
  appearance: Appearance;
  screens: CustomScreen[];
  config: UiCustomizationConfig | null;
  theme: ResolvedTheme | null;
  setWorkoutOpen(open: boolean): void;
};
const Context = createContext<Customization>({ appearance: defaultAppearance, screens: [], config: null, theme: null, setWorkoutOpen: () => undefined });
export const useUiCustomization = () => useContext(Context);
const CueVisibility = createContext(true);
export const useShowWorkoutCues = () => useContext(CueVisibility);

type Props = {
  scopeKey: string;
  resources: Pick<FormResources, 'uiCustomization'>;
  isCurrentSession(): boolean;
  appMode: AppMode;
  children: ReactNode;
};
export function UiCustomizationProvider({ scopeKey, ...props }: Props) {
  return <AccountCustomization key={scopeKey} {...props} />;
}

function AccountCustomization({ resources, isCurrentSession, appMode, children }: Omit<Props, 'scopeKey'>) {
  const [saved, setConfig] = useState<UiCustomizationConfig | null>(null);
  const config = useMemo(() => saved && freeRelease ? freeTrainingLayout(saved, appMode) : saved, [saved, appMode]);
  const [showCues, setShowCues] = useState(true);
  const owner = useMemo(() => customizationSession(resources, isCurrentSession, setConfig, setShowCues), [resources, isCurrentSession]);
  useEffect(() => {
    void owner.refresh(appMode);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void owner.refresh(appMode);
    });
    return () => { subscription.remove(); owner.cancel(); };
  }, [owner, appMode]);
  const value = useMemo(() => ({ config, appearance: config?.appearance ?? defaultAppearance, screens: config?.screens ?? [],
    theme: config && resolveTheme(config.theme, config.appearance?.experience), setWorkoutOpen: owner.setWorkoutOpen }), [config, owner]);
  return <Context.Provider value={value}>
    <CueVisibility.Provider value={showCues}>{children}</CueVisibility.Provider>
  </Context.Provider>;
}

/** The queue stays mounted across tabs, including while a pushed screen covers the workout. */
export function WorkoutLayoutGuard({ open, hasPending }: { open: boolean; hasPending?: () => Promise<boolean> }) {
  const { setWorkoutOpen } = useUiCustomization();
  useLayoutEffect(() => {
    if (open || !hasPending) { setWorkoutOpen(open); return; }
    // After a restart the active workout may have changes on this device that the server cannot see.
    let generation = 0;
    const check = async () => {
      const mine = ++generation;
      setWorkoutOpen(true);
      try {
        const pending = await hasPending();
        if (mine === generation) setWorkoutOpen(pending);
      } catch {
        // Keep the layout stable with locked storage. The next foreground event retries the read.
      }
    };
    void check();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void check(); });
    return () => { generation++; subscription.remove(); };
  }, [open, hasPending, setWorkoutOpen]);
  useLayoutEffect(() => () => setWorkoutOpen(false), [setWorkoutOpen]);
  return null;
}
