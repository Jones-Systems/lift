// One state for a version, its look, and the reader's settings.
import { createContext, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale } from '../../../variants/a/theme';
import { PRESETS, reduce, START, type Action, type State } from './model';
import { LOOKS, type Look } from './tokens';

type Api = { s: State; go: (a: Action) => void; look: Look; scale: number; calm: boolean; opening: string; top: number; bottom: number; w: number; h: number; /** A short phone. */ tight: boolean; /** Large text has its own order. */ large: boolean; tell: () => void };
const Ctx = createContext<Api | null>(null);
export const useX = (): Api => { const x = useContext(Ctx); if (!x) throw new Error('Outside a version'); return x; };

export function useCalm(asked: boolean | undefined): boolean {
  const [system, setSystem] = useState(false);
  useEffect(() => { let on = true; AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (on) setSystem(v); }).catch(() => undefined); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem); return () => { on = false; sub.remove(); }; }, []);
  return asked ?? system;
}
export function ApmProvider({ look, opening, calm, tell, children }: { look: Look['id']; opening: string; calm: boolean; tell: () => void; children: ReactNode }) {
  const [s, go] = useReducer(reduce, { ...START, ...(PRESETS[opening] ?? {}) } as State), { fontScale } = useTextScale(), inset = useSafeAreaInsets(), { width, height } = useWindowDimensions();
  const api = useMemo<Api>(() => ({ s, go, look: LOOKS[look], scale: fontScale, calm, opening, top: height < 720 ? Math.min(inset.top, 34) : inset.top, bottom: Math.max(16, height < 720 ? Math.min(inset.bottom, 20) : inset.bottom), w: Math.min(width, 480), h: height, tight: height < 720, large: fontScale >= 1.5, tell }), [s, look, fontScale, calm, opening, inset.top, inset.bottom, width, height, tell]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
/** Tells the page that holds this preview that another screen is showing. */
export function useScreen(name: string): void { const { tell } = useX(); useEffect(() => { tell(); }, [name, tell]); }
