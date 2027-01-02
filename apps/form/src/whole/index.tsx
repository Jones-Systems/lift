// The whole Form app as one gallery page. `at` names a screen, `state` a ready-made moment, `first` a first launch; `id` and the like go to the screen.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { announceScreen } from '../gallery/announce';
import type { TextSize } from './look';
import type { InjuryArea } from '../features/onboarding/model';
import { sayLimit, spotsFrom, type LimitId, type LimitWord } from './core/care';
import { launch } from './core/store';
import type { State } from './core/types';
import { WholeApp } from './Shell';

/** Text sizes an address can ask for: the app's own names, or the review page's. */
const SIZES: Record<string, TextSize> = { medium: 'medium', large: 'large', ax1: 'large', largest: 'largest', ax2: 'largest' };
const OURS = ['gallery', 'page', 'chrome', 'capture', 'text', 'at', 'state', 'first', 'hard', 'sore', 'told', 'report'];
/** `hard=floor,balance:help,bend:rather` and `sore=knee` show any screen for someone who said that in set-up. `told=<words>` is what a doctor said to avoid, before the first workout. */
function withSaid(s: State, hard: string | null, sore: string | null, told: string | null): State {
  const profile = (hard ?? '').split(',').filter(Boolean).reduce((p, x) => { const [id, word = 'cant'] = x.split(':'); return sayLimit(p, id as LimitId, word as LimitWord); }, s.profile);
  const body = { ...s.areas.body, ...(sore ? { sore: spotsFrom(sore.split(',') as InjuryArea[], false) } : null), ...(told ? { avoid: told } : null) };
  return { ...s, profile, ...(sore || told ? { areas: { ...s.areas, body } } : null), ...(told ? { sessions: [], workouts: s.workouts.map((w) => ({ ...w, done: undefined })) } : null) };
}
export function WholeAppPage() {
  const asked = useMemo(() => {
    const query = new URLSearchParams(Platform.OS === 'web' ? window.location.search : ''), reports = query.get('report') === '1', p = Object.fromEntries([...query].filter(([key]) => !OURS.includes(key) && !(reports && ['step', 'on'].includes(key))));
    const begin = () => { const s = withSaid(launch(query.get('at'), query.get('state'), query.has('first') || query.get('at') === 'first', p), query.get('hard'), query.get('sore'), query.get('told')), text = query.get('text'); return text && text !== 'standard' ? { ...s, prefs: { ...s.prefs, text: SIZES[text] ?? 'largest' } } : s; };
    return { first: query.get('first') ?? undefined, start: begin, report: reports ? { step: query.get('step') ?? undefined, on: query.get('on') ?? undefined } : undefined };
  }, []);
  return <WholeApp start={asked.start} first={asked.first} report={asked.report} onScreen={announceScreen} />;
}
