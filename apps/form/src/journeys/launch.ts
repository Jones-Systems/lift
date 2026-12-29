import { Platform } from 'react-native';
import { API_BASE, buildConfig, isDisabledApiBase } from '../api/client';
import type { Direction } from './port';
import { screenOf, type ScreenName } from './preview';
import type { Scenario } from './sample/journal';

export type Launch = { variant: Direction | null; scenario: Scenario; local: boolean; embedded?: boolean; screen?: ScreenName };
export function resolveLaunch(key: unknown, web: URLSearchParams | null, apiBase: string): Launch | null {
  const selected = web?.get('journey');
  const direct = selected === 'harbor' || selected === 'tempo' ? selected : null;
  if (key !== 'form-journeys-v1' && !direct && selected !== 'compare') return null;
  const screen = direct === 'harbor' ? screenOf(web?.get('screen')) : undefined;
  return { variant: direct, scenario: web?.get('sample') === 'week' ? 'week' : 'fresh', local: isDisabledApiBase(apiBase), ...(screen ? { screen } : {}) };
}

export function journeyLaunch(query: URLSearchParams | null): Launch | null {
  const embedded = Platform.OS === 'web' && typeof document !== 'undefined'
    ? document.getElementById('root')?.getAttribute('data-form-journey') : null;
  const launch = resolveLaunch(buildConfig?.extra?.experimentKey, embedded ? new URLSearchParams(embedded) : query, API_BASE);
  return launch && embedded ? { ...launch, embedded: true } : launch;
}
