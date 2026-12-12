import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CommunityGroup, CommunityMatching } from '../../api/community';
import type { FormResources } from '../../api/resources';
import { FoundationProvider } from '../../features/shared/foundation';
import type { RangeId } from '../../features/training/progressModel';
import { IDLE } from '../../features/training/ResumeFeedback';
import { StatsScreen, TodayScreen } from '../../features/training/screens';
import { WorkoutScreen } from '../../features/training/WorkoutScreen';
import { TabBar } from '../../variants/a/frame';
import { AthleteEdition, studioAthlete } from '../athlete';
import type { Direction, Edition } from '../contract';
import { dawn } from '../dawn';
import { grove } from '../grove';
import { Back } from '../kit';
import { LiveDesign } from '../live/context';
import { Directory } from '../live/groups/Admission';
import { CommunityContext, type Session } from '../live/groups/session';
import { LiveRecap } from '../live/recap';
import { pace } from '../pace';
import { active, complete, exercises, history, name, now, partial, plan, schedule, stats } from './fixtures';
import { InspectOnboarding } from './onboarding';

const noop = () => {};
const directions = { dawn, grove, pace };
const renderers = [studioAthlete];
const training = { appMode: 'basic', loadUnit: 'kg', exercises } as const;

// Only the cue lookup is read by WorkoutScreen. No transport, command queue or write port.
const cues: Pick<FormResources, 'cues'> = {
  cues: async exerciseId => ({
    exerciseId, revision: 1, kept: [], rejected: [], order: [], replacementRequested: [], requiredConstraints: [], availableCues: [],
  }),
};

function Training({ design, at }: { design: Direction; at: string }) {
  const { bottom } = useSafeAreaInsets();
  const [range, setRange] = useState<RangeId>('all');
  const [date, setDate] = useState<string | null>(null);
  const today = at === 'today' || at === 'active';
  return <>
    {today ? (
      <TodayScreen {...training} name={name} schedule={schedule} legacyPlans={[plan]} activePlan={plan}
        active={at === 'active' ? active : null} history={history} stats={stats} start={null} resume={IDLE}
        entries={[{ label: 'Community', testID: 'a-entry-community', onPress: noop }]}
        selectedDate={date} onSelectDate={setDate} canReschedule onSettings={noop} onStart={noop}
        onRetryStart={noop} onResume={noop} onGoToWorkout={noop} onReschedule={noop} onDoToday={noop} onRestore={noop}
        onOpenWeek={noop} onChoosePlan={noop} onCreatePlan={noop} onRetrySchedule={noop} onRetryHistory={noop} />
    ) : at === 'workout' ? (
      <WorkoutScreen {...training} resources={cues as FormResources} stats={null} presented beat={null}
        onLeave={noop} onOpenCues={noop} workout={{
          session: active, commands: [], complete: null, notice: null, refresh: { state: 'idle', error: null },
          logSet: noop, editSet: noop, voidSet: noop, retryCommand: noop, dismissNotice: noop, resetFinish: noop,
          reconcile: async () => {}, finish: async () => {},
        }} />
    ) : at === 'progress' ? (
      <StatsScreen {...training} appMode="advanced" history={history} stats={stats} active={null} now={now}
        range={range} onRange={setRange} rangePages={0} more={{ state: 'idle', error: null }}
        onRetryStats={noop} onRetryHistory={noop} onLoadMore={noop} onOpenHistory={noop}
        onOpenSession={noop} onOpenMovement={noop} onStartWorkout={noop} />
    ) : (
      <LiveRecap {...training} design={design} session={at === 'partial' ? partial : complete}
        onViewWorkout={noop} onThisWeek={noop} onBack={noop} />
    )}
    <TabBar current={today ? 'today' : at === 'workout' ? 'workout' : 'progress'} bottomInset={bottom}
      onSelect={noop} register={false} />
  </>;
}

const groups: CommunityGroup[] = [{
  id: '00000000-0000-4000-8000-000000000001', memberId: '00000000-0000-4000-8000-000000000002',
  name: 'Weekend Walks', role: 'member', revision: 1,
}];
const match: CommunityMatching = {
  state: 'cancelled', assignedGroupId: null, revision: 0, generation: 0, preferences: null,
  queuedAt: null, cooldownUntil: null, missedBatches: 0, relaxation: [],
};
// Mount Directory directly. Only its two read methods and snapshot are needed, with no bound account.
const directory = {
  current: () => true,
  api: { listGroups: async () => groups },
  matching: {
    load: async () => {},
    getSnapshot: (): { read: { data: CommunityMatching | null } } => ({ read: { data: match } }),
  },
} as Session;

function Groups({ design }: { design: Direction }) {
  const { width, fontScale } = useWindowDimensions();
  const { theme } = design;
  const paddingHorizontal = width < 365 || fontScale > 1.3 ? 16 : theme.id === 'pace' ? 20 : 24;
  return (
    <SafeAreaView testID="live-groups" style={{ flex: 1, backgroundColor: theme.paper }}>
      <CommunityContext.Provider value={{ design, session: directory, go: noop, change: noop, lostAccess: () => false }}>
        <View style={{ paddingHorizontal, paddingVertical: v3.space.s4 }}><Back theme={theme} onPress={noop} /></View>
        <ScrollView contentContainerStyle={{ gap: v3.space.s20, paddingHorizontal, paddingTop: v3.space.s6, paddingBottom: v3.space.s48 }}>
          <Directory />
        </ScrollView>
      </CommunityContext.Provider>
    </SafeAreaView>
  );
}

// The opt-in web entry supplies the font, gesture and safe-area roots. Each selector starts fresh.
export function EditionInspection({ edition, at }: { edition: Edition; at: string }) {
  if (Platform.OS !== 'web') return null;
  const design = directions[edition];
  return (
    <LiveDesign.Provider key={`${edition}:${at}`} value={design}>
      <AthleteEdition.Provider value={edition}>
        <FoundationProvider reduceMotion renderers={renderers}>
          {at === 'groups' ? <Groups design={design} />
            : ['today', 'active', 'workout', 'recap', 'partial', 'progress'].includes(at) ? <Training at={at} design={design} />
              : <InspectOnboarding at={at} design={design} />}
        </FoundationProvider>
      </AthleteEdition.Provider>
    </LiveDesign.Provider>
  );
}
