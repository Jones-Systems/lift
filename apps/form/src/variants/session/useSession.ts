// Runs the shared state inside a screen: the rest clock, one haptic per logged set, and the screen name for a page that
// frames this preview. Both designs use it, and neither design's look is decided here.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { VariantProps } from '../../types';
import { launchState, reduce, screenName, type Action, type State } from './model';

export type Act = (action: Action) => void;

/** Tells the framing page which screen is showing. A page that is not framed has nobody to tell. */
function announce(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

export function useSession({ initialScreen = 'today', initialState, onScreenChange }: Pick<VariantProps, 'initialScreen' | 'initialState' | 'onScreenChange'>) {
  const [state, setState] = useState<State>(() => launchState(initialScreen, initialState, Date.now()));
  const current = useRef(state);
  const act = useCallback<Act>((action) => {
    const previous = current.current;
    const next = reduce(previous, action);
    if (next === previous) return;
    current.current = next;
    setState(next);
    if (Platform.OS !== 'web') {
      const finished = next.session?.status === 'complete' && previous.session?.status !== 'complete';
      if (finished) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else if ((next.session?.beat ?? 0) > (previous.session?.beat ?? 0)) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (next.tab !== previous.tab) onScreenChange?.(next.tab);
  }, [onScreenChange]);

  const name = screenName(state);
  useEffect(() => { announce(name); }, [name]);

  // Rest ends by the clock, and is checked again when the app comes back to the front.
  const restEndsAt = state.session?.status === 'resting' ? state.session.restEndsAt : null;
  useEffect(() => {
    if (restEndsAt === null) return undefined;
    const check = () => { if (Date.now() >= restEndsAt) act({ type: 'rest-done' }); };
    const timer = setTimeout(check, Math.max(0, restEndsAt - Date.now()) + 20);
    const subscription = AppState.addEventListener('change', (status) => { if (status === 'active') check(); });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [restEndsAt, act]);

  return { state, act, name };
}

/** The current time, refreshed every `every` ms while `running`. Use it in the smallest component that shows a clock. */
export function useNow(running: boolean, every = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [running, every]);
  return now;
}
