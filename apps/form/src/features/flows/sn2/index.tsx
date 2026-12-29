// Fit it into the day: short sessions placed around a real day. See README.md for the flow.
import { useEffect, useReducer } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { Day } from './Day';
import { launch, reducer, screenName } from './model';
import { preparePerson } from './Person';
import { Hand, Pick } from './Setup';
import { Snack } from './Snack';
import { Week } from './Week';

const PREPARE_MS = 600;
/** Tells a page that frames this one which screen shows: its name and nothing else. */
function announce(screen: string) { if (Platform.OS === 'web' && window.parent !== window) window.parent.postMessage({ type: 'form-preview:screen', screen }, '*'); }

export function FitTheDay({ initialState }: { initialState?: string | null }) {
  const [s, act] = useReducer(reducer, initialState, launch), still = useReduceMotion(), { top, bottom } = useSafeAreaInsets(), name = screenName(s);
  // After the frame round this page has said its own name.
  useEffect(() => { const later = setTimeout(() => announce(name), 0); return () => clearTimeout(later); }, [name]);
  useEffect(() => { const later = setTimeout(preparePerson, PREPARE_MS); return () => clearTimeout(later); }, []);
  const on = { s, act, still, top, bottom };
  if (s.screen === 'pick') return <Pick {...on} />;
  if (s.screen === 'hand') return <Hand {...on} />;
  if (s.screen === 'snack') return <Snack {...on} />;
  if (s.screen === 'week') return <Week {...on} />;
  return <Day {...on} />;
}
