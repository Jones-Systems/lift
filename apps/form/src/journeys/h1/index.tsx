// H1: Same room, two lights. Opens with ?journey=h1. One sample person, one set of screens, two experiences.
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { FormStore, useForm, type State } from './store';
import { LightContext, lightOf } from './theme';
import { Today } from './screens/Today';
import { SCREENS } from './screens';

const NAMES: Record<State['screen'], string> = { choose: 'First choice', today: 'Today', confirm: 'Before you start', set: 'Working set', rest: 'Rest', finish: 'Finish', movement: 'Movement', progress: 'Progress', history: 'History', plan: 'Plan', settings: 'Settings', coach: 'Pause and coach' };
export const screenName = (s: State) => `${s.as === 'friendly' ? 'Friendly' : 'Clinical'}: ${NAMES[s.screen]}${s.screen === 'today' && s.live ? ' during a workout' : ''}`;

function Room() {
  const { s } = useForm(), Now = SCREENS[s.screen] ?? Today, name = screenName(s);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    window.parent?.postMessage({ type: 'form-preview:screen', screen: name }, '*'); document.title = `form, ${name}`;
    const q = new URLSearchParams(window.location.search); q.set('as', s.as); q.set('screen', s.screen); window.history.replaceState(null, '', `?${q}`);
  }, [name, s.as, s.screen]);
  return <LightContext.Provider value={lightOf(s.as, s.night)}><View testID={`h1-${s.as}-${s.screen}`} style={{ flex: 1, alignSelf: 'stretch' }}><Now key={s.screen} /></View></LightContext.Provider>;
}
export function H1() { return <FormStore><Room /></FormStore>; }
