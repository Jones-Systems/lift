// Runs the headless model for a themed app: state, a clock while it matters, haptics, and the current screen name for a
// page that frames the app. Themes only read `app` and call `app.act`.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform, useWindowDimensions } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useTextScale, useTypeStyle } from '../../variants/a/theme';
import type { VariantProps } from '../../types';
import { phoneInsets, smallInsets } from './tokens';
import { launchState, reducer, screenName, type Action, type State } from './model';

const TICK_MS = 250;
const ROOMY = 1.3;

export type FormApp = {
  state: State;
  act: (action: Action) => void;
  /** Wall clock, refreshed four times a second only while a workout is running. */
  now: number;
  reduceMotion: boolean;
};

/** Tells the framing preview page which screen is showing. Does nothing in the installed app or in a plain tab. */
export function announceScreen(screen: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

/** `?motion=reduced` shows the calm version in a browser without changing the system setting. */
function calmFromAddress(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('motion') === 'reduced';
}

export function useReducedMotionSetting(): boolean {
  const [reduced, setReduced] = useState(() => calmFromAddress()
    || (Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  useEffect(() => {
    if (calmFromAddress()) return undefined;
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

export function useFormApp({ initialScreen = 'today', initialState, onScreenChange }: VariantProps): FormApp {
  const [state, setState] = useState<State>(() => launchState(initialScreen, initialState, Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const current = useRef(state);
  const reduceMotion = useReducedMotionSetting();

  const act = useCallback((action: Action) => {
    const previous = current.current;
    const next = reducer(previous, action);
    if (next === previous) return;
    current.current = next;
    setNow(Date.now());
    setState(next);
    if (action.type === 'log-set' || action.type === 'start') haptic(next.session?.phase === 'finished' ? 'success' : 'medium');
    else if (action.type === 'nudge' || action.type === 'select-day' || action.type === 'plan-set') haptic('selection');
    if (next.tab !== previous.tab) onScreenChange?.(next.tab);
  }, [onScreenChange]);

  const phase = state.session?.phase;
  const running = phase === 'work' || phase === 'rest';
  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, TICK_MS);
    const subscription = AppState.addEventListener('change', (status) => { if (status === 'active') tick(); });
    return () => { clearInterval(id); subscription.remove(); };
  }, [running]);

  const screen = screenName(state);
  useEffect(() => announceScreen(screen), [screen]);

  return { state, act, now, reduceMotion };
}

/**
 * Text size for themed text. `scale` is what a style must multiply by itself: 1 on a device (which scales text natively)
 * and the emulated size in the web gallery. `large` asks for the roomier layout and is right in both places.
 */
export function useThemeText(): { scale: number; native: boolean; large: boolean } {
  const { fontScale } = useTextScale();
  // Side-by-side layouts stop fitting well before the app's own accessibility breakpoint.
  const large = fontScale >= ROOMY;
  const emulated = useTypeStyle('body').noNativeScaling;
  return { scale: emulated ? fontScale : 1, native: !emulated, large };
}

export type Chrome = { top: number; bottom: number; simulated: 'phone' | 'small' | null };
/** Safe-area insets: real ones on a device; on the web a drawn iPhone frame, or a plain status bar on a short screen. */
export function useChrome(insets: { top: number; bottom: number }): Chrome {
  const { height } = useWindowDimensions();
  if (Platform.OS !== 'web') return { top: insets.top, bottom: insets.bottom, simulated: null };
  return height >= 740 ? { ...phoneInsets, simulated: 'phone' } : { ...smallInsets, simulated: 'small' };
}
