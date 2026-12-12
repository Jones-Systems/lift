import { tokens as v3 } from '../../features/shared/editions.tokens';
import { View } from 'react-native';
import type { OnboardingDraft } from '../../features/onboarding/draft';
import type { BuildRow } from '../../features/onboarding/v3/BuildingRows';
import { readyStartActions } from '../../features/onboarding/v3/firstWorkout';
import { DEFAULT_FEATURES } from '../../features/onboarding/v3/flags';
import { OnboardingV3 } from '../../features/onboarding/v3/OnboardingV3';
import { readySummary } from '../../features/onboarding/v3/readyModel';
import { blankDraft } from '../../features/onboarding/v3/route';
import { ReadyScreen } from '../../features/onboarding/v3/screens/ReadyScreen';
import type { Direction } from '../contract';
import { Back, Type } from '../kit';
import { Frame } from '../live/onboarding/Frame';
import { LiveStage } from '../live/onboarding/Scene';
import { exercises, name, now, plan, weekdays } from './fixtures';

const noop = () => {};
const emptyStore = { load: async () => null, save: async () => {}, clear: async () => {} };
const rows: BuildRow[] = (['answers', 'complete', 'plan', 'schedule'] as const).map(stage => ({ stage, status: 'done' }));

// The real signed-out flow ends at Save. Inspect its post-build presentation separately,
// without a sign-in surface, a simulated account or any commit operations.
function Ready({ design }: { design: Direction }) {
  const summary = readySummary({ plan, name, exercises: Object.values(exercises), weekdays, scheduled: true });
  const { primary, secondary } = readyStartActions(true, { status: 'idle' });
  return (
    <View style={{ flex: 1, backgroundColor: design.theme.paper }}>
      <Frame theme={design.theme} screen="ready" direction="forward" onBack={noop}
        actions={{ primary: { ...primary, onPress: noop }, secondary: secondary && { ...secondary, onPress: noop } }}
        art={() => <LiveStage design={design} screen="ready" size="hero" movement="squat" drive={{ kind: 'celebrate' }}
          ribbon={null} features={DEFAULT_FEATURES} paused={false} rows={rows} />}
        render={() => <ReadyScreen name={name} view={{ kind: 'ready', summary, unfold: DEFAULT_FEATURES.readyHingeUnfold }} />} />
    </View>
  );
}

function draft(at: string): OnboardingDraft {
  const initial = blankDraft(now);
  switch (at) {
    case 'practice': return { ...initial, screen: 'try' };
    case 'goals': return { ...initial, screen: 'goals', answers: { name, goals: ['stronger'] } };
    case 'week': case 'commit': return {
      ...initial, screen: at, weekdays: [...weekdays], answers: { name, goals: ['stronger'], trainingBackground: 'returning' },
      preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35 },
    };
    default: return initial;
  }
}

export function InspectOnboarding({ design, at }: { design: Direction; at: string }) {
  if (at === 'ready') return <Ready design={design} />;
  return (
    <OnboardingV3 mode="fresh" account={null} resources={null} now={() => now} isCurrentSession={() => false}
      drafts={{ ...emptyStore, load: async () => draft(at) }} commitments={emptyStore} handoffs={emptyStore}
      onDone={noop} onSignInInstead={noop} renderSave={({ onBack }) => (
        <View style={{ padding: v3.space.s24 }}>
          <Back theme={design.theme} onPress={onBack} />
          <Type theme={design.theme}>Inspection ends before sign-in. No answers were saved.</Type>
        </View>
      )} />
  );
}
