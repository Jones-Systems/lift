// The first check as four complete versions inside the whole app. `v` picks one (1 to 4), `at` a screen, `state` a moment from moments.ts,
// and `at=first` starts at first launch. Any other word in the address goes to the screen: `&at=check-do&id=ankles`.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { wearCalm } from '../daylight/shared/person/wear';
import { wearDaylight } from '../daylight/shared/skin';
import { announceScreen } from '../gallery/announce';
import { screens } from '../whole/areas';
import { launch, useForm } from '../whole/core/store';
import type { State } from '../whole/core/types';
import { extras } from '../whole/extras';
import { firstLaunches, type FirstLaunchProps } from '../whole/first';
import { WholeApp } from '../whole/Shell';
import { wearFresh } from './tokens';
import { lessonScreens, onlyWhenAsked, readyLessons } from './Lesson';
import { moments } from './moments';
import { four } from './four';
import { one } from './one';
import { three } from './three';
import { two } from './two';
import type { CheckVersion } from './version';

export const versions: Record<string, CheckVersion> = { 1: one, 2: two, 3: three, 4: four };
const OURS = ['gallery', 'page', 'chrome', 'capture', 'text', 'at', 'state', 'v', 'first'];

export function FirstCheckPage() {
  const start = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), version = versions[query.get('v') ?? ''] ?? one, asked = query.get('at'), at = asked ?? version.entry, state = query.get('state') ?? 'start', text = query.get('text');
    // One version runs for the life of the page, so its screens can simply take their names over.
    wearDaylight(true); wearCalm(); wearFresh(); readyLessons(); version.before?.(); Object.assign(screens, lessonScreens, version.screens); Object.assign(extras, { oneWeek: true, muscles: true }, version.extras);
    const First = version.First ?? firstLaunches.on6;
    // First launch ends where the first check begins, on the real app.
    firstLaunches.check = function ThenCheck({ onDone }: FirstLaunchProps) { const { go } = useForm(); return <First onDone={(result) => { onDone(result); go(version.entry); }} />; };
    const p = Object.fromEntries([...query].filter(([key]) => !OURS.includes(key)));
    return (): State => {
      const s = launch(at, null, at === 'first', p), moment = { ...moments, ...version.moments }[state], named = moment ? undefined : screens[at]?.states?.[state];
      const facts = (moment ?? moments.start)(s), ready = onlyWhenAsked({ ...s, ...facts, ...(named ? named(facts) : null) });
      return text && text !== 'standard' ? { ...ready, prefs: { ...ready.prefs, text: text === 'large' || text === 'ax1' ? 'large' : 'largest' } } : ready;
    };
  }, []);
  return <WholeApp start={start} first="check" onScreen={announceScreen} />;
}
