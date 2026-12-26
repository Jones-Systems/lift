// The live app state behind both designs: one reducer, one clock, haptics and the preview's screen messages.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { VariantProps } from '../../types';
import { initialState, reducer, restLeft, type Action, type Screen, type State } from './model';

/** How long the coach "thinks" before a canned reply arrives. Nothing waits on it. */
const ANSWER_MS = 900;
const TICK_MS = 250;

export type Act = (action: Action) => void;

/** What the preview is showing, in the words its screen list uses. */
export function previewName(s: State): string {
  if (s.finished) return 'Finish';
  if (s.screen === 'workout') {
    if (!s.session) return 'Workout';
    if (s.session.pausedAt !== null) return 'Paused';
    return s.session.phase === 'rest' ? 'Rest' : 'In a workout';
  }
  return { today: 'Today', plan: 'Plan', coach: 'Coach', progress: 'Progress', history: 'History' }[s.screen];
}

/** Tells the page that frames this preview which screen is showing. Only a name is ever sent. */
function announceScreen(screen: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || window.parent === window) return;
  window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
}

function feel(prev: State, next: State) {
  if (Platform.OS === 'web') return;
  if (next.finished && !prev.finished) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else if ((next.session?.beat ?? 0) > (prev.session?.beat ?? 0)) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else if (next.day !== prev.day || next.range !== prev.range || next.metric !== prev.metric) void Haptics.selectionAsync();
  else if (next.cheered.length > prev.cheered.length) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function useLab({ initialScreen = 'today', initialState: launch, onScreenChange }: VariantProps): { state: State; act: Act } {
  const [state, setState] = useState<State>(() => initialState(initialScreen, launch, Date.now()));
  const latest = useRef(state);
  const act = useCallback<Act>((action) => {
    const prev = latest.current;
    const next = reducer(prev, action);
    if (next === prev) return;
    latest.current = next;
    setState(next);
    feel(prev, next);
    if (next.screen !== prev.screen) onScreenChange?.(next.screen satisfies Screen);
  }, [onScreenChange]);

  const name = previewName(state);
  useEffect(() => announceScreen(name), [name]);

  // A rest ends itself at zero, and at once when the app comes back from the background. It never records a set.
  const rest = state.session?.pausedAt === null ? state.session.rest : null;
  useEffect(() => {
    if (!rest) return undefined;
    const check = () => { const session = latest.current.session; if (session && restLeft(session, Date.now()) === 0) act({ type: 'rest-end' }); };
    const timer = setTimeout(check, Math.max(0, rest.endsAt - Date.now()) + 20);
    const subscription = AppState.addEventListener('change', (status) => { if (status === 'active') check(); });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [rest, act]);

  const { asking } = state;
  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => act({ type: 'answer' }), ANSWER_MS);
    return () => clearTimeout(timer);
  }, [asking, act]);

  return { state, act };
}

/** The time, re-read a few times a second while `running`. Use it in the smallest component that shows a clock. */
export function useNow(running: boolean, everyMs: number = TICK_MS): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [running, everyMs]);
  return now;
}
