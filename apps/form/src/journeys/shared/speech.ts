import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Speech from 'expo-speech';
import type { Journey } from '../model';

/** Speak a fixed sequence only after opt-in. Never record or ask for microphone access. */
export function useCuePlayer(rate: number, notify: (s: string) => void) {
  const epoch = useRef(0);
  const active = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [speaking, setSpeaking] = useState(false);
  const stop = useCallback(() => {
    ++epoch.current;
    clearTimeout(timer.current);
    if (!active.current) return;
    active.current = false;
    setSpeaking(false);
    void Speech.stop().catch(() => {});
  }, []);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => { if (state !== 'active') stop(); });
    const panel = Platform.OS === 'web' && typeof window !== 'undefined' ? window : undefined;
    panel?.addEventListener('form-panel-quiet', stop);
    return () => {
      panel?.removeEventListener('form-panel-quiet', stop);
      listener.remove();
      stop();
    };
  }, [stop]);
  const play = useCallback((words: string[], gap = 700) => {
    stop();
    if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
    if (Platform.OS === 'web' && typeof window !== 'undefined' &&
      (window.document.hidden || window.frameElement?.hasAttribute('data-quiet'))) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('form-panel-speaking'));
    }
    const current = ++epoch.current;
    const lines = words.filter(Boolean);
    const done = () => {
      if (current !== epoch.current) return;
      active.current = false;
      setSpeaking(false);
    };
    const fail = () => {
      if (current !== epoch.current) return;
      done();
      notify('Audio is unavailable. The cues are still here to read.');
    };
    function read(i: number) {
      if (current !== epoch.current) return;
      if (i >= lines.length) return done();
      try {
        Speech.speak(lines[i], {
          language: 'en-US', rate,
          onDone() {
            if (current !== epoch.current) return;
            if (i === lines.length - 1) done();
            else timer.current = setTimeout(() => read(i + 1), gap);
          },
          onError: fail, onStopped: done,
        });
      } catch { fail(); }
    }
    active.current = true;
    setSpeaking(true);
    read(0);
  }, [notify, rate, stop]);
  return { play, stop, speaking };
}

export function useWorkoutVoice(j: Journey) {
  const { prefs } = j.data;
  const { play, stop } = useCuePlayer(prefs.rate, j.notify);
  const move = j.run?.move;
  const key = j.route.page === 'workout' && j.run?.needsSet && !j.run.rest && !j.run.editing && prefs.speak
    ? j.run.session.id + '/' + j.run.move.key + '/' + j.run.number : null;
  const cue = j.run?.cue;
  const constraint = move?.constraints[0];
  const next = prefs.advanced && move?.cues.find(c => c !== cue);
  useEffect(() => {
    if (!key || !cue) return;
    const enter = setTimeout(() => play([cue, next || '', constraint && constraint !== cue ? constraint : '']), 500);
    return () => { clearTimeout(enter); stop(); };
  }, [key, cue, next, constraint, play, stop]);
}
