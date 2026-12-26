// The running demo app shared by the T3 and T4 previews: one state, one clock, one Reduce Motion reading and one text
// size. No visuals live here; each theme draws everything itself.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { ScreenId, VariantProps } from '../../types';
import { useAccessibilityPrefs, useTextScale } from '../../variants/a/theme';
import { openingState, reducer, restLeft, type Action, type Screen, type State } from './model';

export type DemoApp = { state: State; act: (action: Action) => void; go: (screen: Screen, focus?: string) => void; reduceMotion: boolean };
const DemoContext = createContext<DemoApp | null>(null);
export function useDemo(): DemoApp {
  const value = useContext(DemoContext);
  if (!value) throw new Error('useDemo needs a DemoProvider');
  return value;
}

/** Tells a page that frames this preview which screen is showing. Sends only the screen's own name. */
export function announceScreen(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

function feel(previous: State, next: State) {
  if (Platform.OS === 'web') return;
  if ((next.session?.beat ?? 0) > (previous.session?.beat ?? 0)) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else if (next.session?.phase === 'finished' && previous.session?.phase !== 'finished') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function DemoProvider({ initialScreen = 'today', initialState, onScreenChange, children }: Omit<VariantProps, 'showcase'> & { children: ReactNode }) {
  const { reduceMotion } = useAccessibilityPrefs();
  const [state, setState] = useState<State>(() => openingState(initialScreen as ScreenId, initialState, Date.now()));
  const current = useRef(state);
  const act = useCallback((action: Action) => {
    const previous = current.current;
    const next = reducer(previous, action);
    if (next === previous) return;
    current.current = next;
    setState(next);
    feel(previous, next);
  }, []);
  const go = useCallback((screen: Screen, focus?: string) => act({ type: 'open', screen, focus }), [act]);

  // The announced name says what is on screen, including the moments inside a workout.
  const { session } = state;
  const moment = state.screen !== 'workout' || !session ? state.screen
    : session.phase === 'finished' ? 'workout-finished' : session.pausedAt !== null ? 'workout-paused' : session.phase === 'resting' ? 'workout-rest' : 'workout-set';
  useEffect(() => { announceScreen(moment); }, [moment]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    onScreenChange?.(state.screen);
  }, [state.screen, onScreenChange]);

  // Rest ends by itself from its stored end time; it never logs a set.
  const endsAt = session?.pausedAt === null ? session.restEndsAt : null;
  useEffect(() => {
    if (!endsAt) return undefined;
    const check = () => { const live = current.current.session; if (live && live.phase === 'resting' && restLeft(live, Date.now()) <= 0) act({ type: 'rest-end' }); };
    const timer = setInterval(check, 250);
    const subscription = AppState.addEventListener('change', (status) => { if (status === 'active') check(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [endsAt, act]);

  const value = useMemo(() => ({ state, act, go, reduceMotion }), [state, act, go, reduceMotion]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

/** The current time, re-read while `active`. Use it in the smallest component that shows a clock. */
export function useNow(active: boolean, everyMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs]);
  return now;
}

/** Room on this device: `tall` phones show the simulated status bar in web previews; `compact` ones tighten spacing. */
export function useRoom() {
  const window = useWindowDimensions();
  const { fontScale, large } = useTextScale();
  const width = Math.min(window.width, Platform.OS === 'web' ? 402 : window.width);
  const height = Math.min(window.height, Platform.OS === 'web' ? 874 : window.height);
  return { width, height, tall: height >= 760, compact: height < 700 || width < 370, fontScale, large };
}
