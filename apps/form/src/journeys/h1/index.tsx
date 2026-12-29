// H1: Same room, two lights. Opens with ?journey=h1. One sample person, one set of screens, two experiences.
import React, { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { FormStore, useForm, type State } from './store';
import { LightContext, lightOf } from './theme';
import { focusRing } from './tokens';
import { focusOn } from './ui';
import { SCREENS } from './screens';

const NAMES: Record<State['screen'], string> = { choose: 'First choice', today: 'Today', confirm: 'Before you start', set: 'Working set', rest: 'Rest', finish: 'Finish', movement: 'Movement', progress: 'Progress', history: 'History', plan: 'Plan', settings: 'Settings', coach: 'Pause and coach' };
export const screenName = (s: State) => `${s.as === 'friendly' ? 'Friendly' : 'Clinical'}: ${NAMES[s.screen]}${s.screen === 'today' && s.live ? ' during a workout' : ''}`;

function Room() {
  const { s } = useForm(), Now = SCREENS[s.screen], name = screenName(s), light = lightOf(s.as, s.night), first = useRef(s.screen);
  useEffect(() => { if (Platform.OS !== 'web') return; const ring = document.getElementById('h1-ring') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'h1-ring' })); ring.textContent = focusRing(light.action); }, [light]);
  // A new screen starts at its title for the keyboard and the screen reader, not back at the top of the page.
  useEffect(() => { if (first.current !== s.screen) focusOn('h1-title'); first.current = s.screen; }, [s.screen]);
  useEffect(() => { if (Platform.OS === 'web') { window.parent?.postMessage({ type: 'form-preview:screen', screen: name }, '*'); document.title = `form, ${name}`; } }, [name]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const q = new URLSearchParams(window.location.search); q.set('as', s.as); q.set('screen', s.screen); try { window.history.replaceState({ h1: s }, '', `?${q}`); } catch { /* Too many changes in a moment: the next one is kept. */ }
  }, [name, s]);
  return <LightContext.Provider value={light}><View testID={`h1-${s.as}-${s.screen}`} style={{ flex: 1, alignSelf: 'stretch' }}><Now key={s.screen} /></View></LightContext.Provider>;
}
export function H1() { return <FormStore><Room /></FormStore>; }
