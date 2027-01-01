// Five versions of the whole app in the Daylight colors. `v` names one; `at`, `state`, `first` and `text` work as in the shared app.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { screens } from '../whole/areas';
import { launch } from '../whole/core/store';
import { Host } from './shared/Host';
import { wearDaylight } from './shared/skin';
import { versions } from './versions';

const OURS = ['gallery', 'page', 'chrome', 'capture', 'text', 'at', 'state', 'first', 'v'];
export function DaylightPage() {
  const { version, start } = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), version = versions[query.get('v') ?? ''] ?? versions.words;
    // One version runs for the life of the page, so its screens can simply take their names over.
    wearDaylight(); Object.assign(screens, version.screens);
    const p = Object.fromEntries([...query].filter(([key]) => !OURS.includes(key))), text = query.get('text');
    return { version, start: () => { const s = launch(query.get('at'), query.get('state'), query.has('first') || query.get('at') === 'first', p); return text && text !== 'standard' ? { ...s, prefs: { ...s.prefs, text: text === 'ax1' ? 'large' as const : 'largest' as const } } : s; } };
  }, []);
  return <Host version={version} start={start} />;
}
