// Gallery page for the Trends screen: every state on synthetic data, through the same hook the app uses.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/client';
import type { AppMode, StatsBucket, Trends } from '../../api/domain';
import { t } from '../shared/tokens';
import { ChipChoice, ChipSet } from '../shared/ui';
import { trendExercises, trendsAnswer } from './fixtures';
import type { LoadUnit } from './model';
import { TrendsScreen } from './TrendsScreen';
import { useTrends } from './useTrends';

const STATES = ['full', 'one', 'none', 'loading', 'offline', 'stale'] as const;
type State = typeof STATES[number];
const LABELS: Record<State, string> = { full: 'Months of data', one: 'One workout', none: 'No workouts', loading: 'Loading', offline: 'Offline',
  stale: 'Offline after loading' };
const offline = () => new ApiError(0, 'network_unavailable', 'Offline');

function source(state: State) {
  const kind = state === 'one' || state === 'none' ? state : 'full'; let reads = 0;
  let favorites = { revision: 0, order: [] as string[] };
  return {
    saveFavorites: async (revision: number, order: string[]) => {
      if (state === 'stale') throw offline();
      favorites = { revision: revision + 1, order };
      return favorites;
    },
    trends: async ({ bucket, exercise }: { bucket: StatsBucket; exercise?: string | undefined }): Promise<Trends> => {
      if (state === 'loading') return new Promise(() => undefined);
      if (state === 'offline' || (state === 'stale' && reads++ > 0)) throw offline();
      return { ...trendsAnswer({ kind, bucket, exercise }), favorites };
    },
  };
}
const nothing = () => undefined;

export function TrendsGallery() {
  // `&state=&mode=&unit=` open one state directly, without the picker, for screenshots.
  const query = typeof window !== 'undefined' && window.location ? new URLSearchParams(window.location.search) : null;
  const named = STATES.find(item => item === query?.get('state'));
  const [state, setState] = useState<State>(named ?? 'full');
  const [mode, setMode] = useState<AppMode>(query?.get('mode') === 'basic' ? 'basic' : 'advanced');
  const [unit, setUnit] = useState<LoadUnit>(query?.get('unit') === 'lb' ? 'lb' : 'kg');
  return (
    <View style={s.fill}>
      {named ? null : (
        <View style={s.controls}>
          <ChipSet>
            {STATES.map(item => <ChipChoice key={item} label={LABELS[item]} selected={state === item} onPress={() => setState(item)} />)}
            <ChipChoice label="Advanced" selected={mode === 'advanced'} onPress={() => setMode(mode === 'advanced' ? 'basic' : 'advanced')} />
            <ChipChoice label="Pounds" selected={unit === 'lb'} onPress={() => setUnit(unit === 'lb' ? 'kg' : 'lb')} />
          </ChipSet>
        </View>
      )}
      <Sample key={state} state={state} mode={mode} unit={unit} />
    </View>
  );
}

function Sample({ state, mode, unit }: { state: State; mode: AppMode; unit: LoadUnit }) {
  const resources = useMemo(() => source(state), [state]);
  const view = useTrends({ resources, shown: 'trends', isCurrent: () => true, onUnauthenticated: nothing, zone: () => 'America/New_York', now: () => new Date('2026-12-25T17:00:00.000Z') });
  return <TrendsScreen view={view} appMode={mode} exercises={trendExercises} loadUnit={unit}
    onBack={nothing} onOpenSession={nothing} onStartWorkout={nothing} />;
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  controls: { padding: t.space.s16 },
});
