// Five versions of the whole app in the Daylight colors. `v` names one; `at`, `state`, `first`, `hard`, `sore` and `text` work as in the shared app.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import type { InjuryArea } from '../features/onboarding/model';
import { screens } from '../whole/areas';
import { sayLimit, spotsFrom, type LimitId, type LimitWord } from '../whole/core/care';
import { launch } from '../whole/core/store';
import type { State } from '../whole/core/types';
import { Host } from './shared/Host';
import { wearDaylight } from './shared/skin';
import { versions } from './versions';

const OURS = ['gallery', 'page', 'chrome', 'capture', 'text', 'at', 'state', 'first', 'hard', 'sore', 'v'];
/** `hard=floor,balance:help,bend:rather` and `sore=knee`, as in the shared app: any screen for someone who said that in set-up. */
function withSaid(s: State, hard: string | null, sore: string | null): State {
  const profile = (hard ?? '').split(',').filter(Boolean).reduce((p, x) => { const [id, word = 'cant'] = x.split(':'); return sayLimit(p, id as LimitId, word as LimitWord); }, s.profile);
  return { ...s, profile, ...(sore ? { areas: { ...s.areas, body: { ...s.areas.body, sore: spotsFrom(sore.split(',') as InjuryArea[], false) } } } : null) };
}
/** The state an address asks for. Any page that hosts a version can use it. */
export const startOf = (query: URLSearchParams) => {
  const p = Object.fromEntries([...query].filter(([key]) => !OURS.includes(key))), text = query.get('text');
  return () => { const s = withSaid(launch(query.get('at'), query.get('state'), query.has('first') || query.get('at') === 'first', p), query.get('hard'), query.get('sore')); return text && text !== 'standard' ? { ...s, prefs: { ...s.prefs, text: text === 'ax1' ? 'large' as const : 'largest' as const } } : s; };
};
export function DaylightPage() {
  const { version, start } = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), version = versions[query.get('v') ?? ''] ?? versions.words;
    // One version runs for the life of the page, so its screens can simply take their names over.
    wearDaylight(version.rich); version.before?.(); Object.assign(screens, version.screens);
    return { version, start: startOf(query) };
  }, []);
  return <Host version={version} start={start} />;
}
