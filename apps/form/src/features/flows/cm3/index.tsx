// Gallery page `flow-cm3`: do it together. `&state=<name>` opens a main state directly; see STATES in model.ts.
import { useEffect, useReducer, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { warmFigure } from './Figure';
import { reduce, stateAt, type State } from './model';
import { Finish, Home, Invite, Invited, Leave, PlanPage, Ready } from './Pages';
import { small, styles } from './tokens';
import { Away, useClock, Workout } from './Workout';

const asked = (): string | null => { if (Platform.OS !== 'web') return null; try { return new URLSearchParams(window.location.search).get('state'); } catch { return null; } };
/** The name of what is on screen, for a page that frames this one. */
const screenName = (s: State): string => (s.screen === 'workout' ? { set: 'Your set', rest: 'Rest', meet: 'Meet after the movement' }[s.you.stage]
  : { home: 'Train together', invite: 'Ask someone', plan: 'The plan', invited: 'Invitation', declined: 'Not this time', ready: 'Get ready', leave: 'Need to stop', away: 'Stepped away', finish: 'Finish' }[s.screen]);

export function DoItTogether() {
  const [state, send] = useReducer(reduce, null, () => stateAt(asked())), insets = useSafeAreaInsets(), calm = useReduceMotion(), [height, setHeight] = useState(0);
  const short = height > 0 && height < small.height, inset = short ? { top: small.top, bottom: small.bottom } : { top: insets.top, bottom: insets.bottom };
  const name = screenName(state), props = { state, send, inset };
  useClock(send, state.plan !== null);
  useEffect(() => { if (state.plan) warmFigure(); }, [state.plan !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    // After the gallery has named the page, so this name is the one that stays.
    const id = setTimeout(() => window.parent.postMessage({ type: 'form-preview:screen', screen: name }, '*'), 0);
    return () => clearTimeout(id);
  }, [name]);
  return (
    <View style={styles.page} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {state.screen === 'home' ? <Home {...props} /> : state.screen === 'invite' ? <Invite {...props} /> : state.screen === 'plan' ? <PlanPage {...props} />
        : state.screen === 'invited' || state.screen === 'declined' ? <Invited {...props} /> : state.screen === 'ready' ? <Ready {...props} /> : state.screen === 'leave' ? <Leave {...props} />
        : state.screen === 'away' ? <Away {...props} /> : state.screen === 'finish' ? <Finish {...props} /> : <Workout {...props} calm={calm} />}
    </View>
  );
}
