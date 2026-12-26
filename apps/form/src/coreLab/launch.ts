import type { Edition } from './contract';

const entries = ['welcome', 'practice', 'quick', 'today', 'plan', 'workout', 'recap', 'partial', 'groups', 'progress', 'body', 'coach', 'profile'] as const;
export type Visit = typeof entries[number];
export type Launch = {
  edition: Edition; at: Visit; still: boolean;
  /** Basic shows the essentials. Advanced adds trends and per-set detail. */
  mode?: 'basic' | 'advanced';
  /** Rehearses one failed save so its recovery can be reviewed. The walkthrough never contacts a service. */
  fault?: 'save';
  /** Pace only: opens one part of a screen, such as the rest between sets. */
  view?: string;
};

// Authenticated editions are build choices. A studio URL can open sample
// content but can never change the edition of a signed-in account.
export function liveEdition(): Edition | null {
  const edition = process.env.EXPO_PUBLIC_FORM_EDITION;
  if (process.env.EXPO_PUBLIC_FORM_VARIANT || process.env.EXPO_PUBLIC_FORM_STUDIO) return null;
  return edition === 'dawn' || edition === 'pace' || edition === 'grove' ? edition : null;
}

export function launchOptions(query: URLSearchParams | null): Launch | null {
  const edition = query?.get('studio') ?? process.env.EXPO_PUBLIC_FORM_STUDIO;
  if (edition !== 'dawn' && edition !== 'pace' && edition !== 'grove') return null;
  const at = entries.find(key => key === query?.get('at')) ?? 'welcome';
  return {
    edition, at, still: query?.get('motion') === 'reduce',
    mode: query?.get('mode') === 'advanced' ? 'advanced' : 'basic',
    ...(query?.get('fault') === 'save' ? { fault: 'save' as const } : {}),
    ...(edition === 'pace' && query?.get('view') ? { view: query.get('view')! } : {}),
  };
}
