// True while the app is in the foreground. The workout uses it to hold haptics, beats and announcements while the
// app is backgrounded or inactive (D3 I4); reads AppState once and then follows its `change` events.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useAppActive(): boolean {
  const [active, setActive] = useState(() => AppState.currentState === 'active');
  useEffect(() => {
    setActive(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}
