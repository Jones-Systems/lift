import { AppState } from 'react-native';
import { monotonicRestTiming, type RestTiming } from './source-rest';

// Foreground reconciliation shares the controller's generation fence and cleanup.
export const foregroundRestTiming: RestTiming = {
  ...monotonicRestTiming,
  subscribe: tick => {
    const stop = monotonicRestTiming.subscribe(tick);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') tick(); });
    return () => { stop(); subscription.remove(); };
  },
};
