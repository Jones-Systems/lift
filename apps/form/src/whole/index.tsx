// The whole Form app as one gallery page. `at` names a screen, `state` a ready-made moment, `first` a first launch; `id` and the like go to the screen.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { announceScreen } from '../gallery/announce';
import { launch } from './core/store';
import { WholeApp } from './Shell';

const OURS = ['gallery', 'page', 'chrome', 'capture', 'text', 'at', 'state', 'first'];
export function WholeAppPage() {
  const asked = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), p = Object.fromEntries([...query].filter(([key]) => !OURS.includes(key)));
    const begin = () => { const s = launch(query.get('at'), query.get('state'), query.has('first') || query.get('at') === 'first', p), text = query.get('text'); return text && text !== 'standard' ? { ...s, prefs: { ...s.prefs, text: text === 'ax1' ? 'large' as const : 'largest' as const } } : s; };
    return { first: query.get('first') ?? undefined, start: begin };
  }, []);
  return <WholeApp start={asked.start} first={asked.first} onScreen={announceScreen} />;
}
