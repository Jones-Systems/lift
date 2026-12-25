// Gallery page for starred cues on synthetic data: `&state=choose|unavailable&mode=basic|advanced`.
import { useMemo } from 'react';
import type { CuePreferences } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { CuesScreen } from './CuesScreen';

const cue = (id: string, text: string, required = false) => ({ id, text, required });
const sample = (stars: boolean): CuePreferences => ({
  revision: 1, exerciseId: 'goblet-squat', kept: ['setup', 'tempo', 'knees'], rejected: [], order: ['setup', 'tempo', 'knees'],
  replacementRequested: [], ...(stars ? { primary: ['tempo'] } : {}),
  requiredConstraints: [cue('range', 'Use a controlled range you can perform comfortably.', true)],
  availableCues: [cue('setup', 'Pause to check your setup between sets.'), cue('tempo', 'Move with control.'), cue('knees', 'Let your knees follow your toes.')],
});
const nothing = () => undefined;

export function CuesGallery() {
  const query = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const stars = query?.get('state') !== 'unavailable';
  const resources = useMemo(() => {
    let saved = sample(stars);
    return {
      cues: async () => saved,
      saveCues: async (base: CuePreferences, changes: Partial<CuePreferences>) => (saved = { ...base, ...changes, revision: base.revision + 1 }),
    } as unknown as FormResources;
  }, [stars]);
  return <CuesScreen resources={resources} exerciseId="goblet-squat" exerciseName="Goblet squat" backLabel="Workout"
    appMode={query?.get('mode') === 'basic' ? 'basic' : 'advanced'} onBack={nothing} onUnauthenticated={nothing} />;
}
