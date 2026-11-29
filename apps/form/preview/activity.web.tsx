import { registerRootComponent } from 'expo';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import type { ActivityRuntimeContext } from '../src/FormRuntime';
import type { ActivityCalendar, ActivityCatalog, ActivityEntry, ActivityPage, ActivityWrite, Adherence } from '../src/activity/contracts';
import { ActivitySlot } from '../src/activity/presentation/ActivitySlot';
import { FormResources } from '../src/api/resources';
import { FormTransport } from '../src/api/transport';
import { t } from '../src/features/shared/tokens';
import { PlainAction, Txt } from '../src/features/shared/ui';
import { createActivitySession } from '../src/integration/activitySession';

const fonts = {
  Bricolage700: require('../assets/fonts/Bricolage700.ttf'),
  AtkinsonNext400: require('../assets/fonts/AtkinsonNext400.ttf'),
  AtkinsonNext600: require('../assets/fonts/AtkinsonNext600.ttf'),
  AtkinsonNext700: require('../assets/fonts/AtkinsonNext700.ttf'),
};

// Happy-path data from the Activity renderer fixture, with all transport handled in memory.
const catalog: ActivityCatalog = {
  items: [{
    ref: { source: 'global', id: 'press' }, name: 'Press', description: 'Synthetic exercise', movement: null,
    measurementType: 'repetitions', kind: 'resistance', loadApplicability: 'applicable', loadLabel: 'Weight',
    guidance: 'globalReference', cueStatus: 'globalReference', safetyAssessment: 'notEstablished',
  }],
  selectionUses: ['manual'],
};
const calendar: ActivityCalendar = {
  timeZone: 'America/New_York', activationDate: '2026-11-01', revision: 1,
  calendarPolicy: 'activity-calendar-intl-v1', createdAt: '2026-11-01T05:30:00Z',
};
const account: ActivityRuntimeContext['account'] = {
  accountId: 'synthetic-activity', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
  profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
    trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'direct', communication: 'detailed', trainingDaysPerWeek: 3, sessionMinutes: 30,
    equipment: ['dumbbell'], remindersEnabled: false },
};

const entriesPath = '/v1/activity/entries';

function createPreviewContext(sessionGeneration: string, close: () => void): ActivityRuntimeContext {
  const entries = new Map<string, ActivityEntry>();
  const receipts = new Map<string, ActivityEntry>();
  let keyCount = 0;
  let current = true;
  const request = async <T,>(url: string, method = 'GET', body?: unknown, key?: string): Promise<T> => {
    const { pathname, searchParams } = new URL(url, 'http://127.0.0.1:9');
    const from = searchParams.get('from') ?? calendar.activationDate;
    const to = searchParams.get('to') ?? from;
    const [id, operation] = pathname.startsWith(entriesPath + '/') ? pathname.slice(entriesPath.length + 1).split('/') : [];
    const prior = id ? entries.get(id) : undefined;
    let result: ActivityCalendar | ActivityCatalog | Adherence | ActivityPage<ActivityEntry> | ActivityEntry;
    if (method === 'GET') {
      if (pathname === '/v1/activity/calendar') result = calendar;
      else if (pathname === '/v1/activity/catalog') result = catalog;
      else if (pathname === entriesPath) {
        result = { items: [...entries.values()].filter(entry => entry.date.localDate >= from && entry.date.localDate <= to), nextCursor: null };
      } else if (pathname === '/v1/activity/adherence') {
        result = {
          policyVersion: 'activity-adherence-v1', asOf: '2026-11-13T10:00:00Z', timeZone: calendar.timeZone,
          coverageStart: null, throughDate: to, currentPlanDays: 0, longestPlanDays: 0,
          satisfiedDaysInCurrentStreak: 0, protectedDaysInCurrentStreak: 0,
          monthlyAllowance: { month: to.slice(0, 7), protectedDate: null, remaining: 1 }, days: [],
          sourceGeneration: { activity: entries.size, projectionRevision: 1, legacyAvailable: false, legacy: [] },
        };
      } else if (prior && !operation) result = prior;
      else throw new Error('Unsupported synthetic Activity read');
    } else {
      if (!key) throw new Error('Missing synthetic command key');
      const receipt = receipts.get(key);
      if (receipt) return receipt as T;
      const now = new Date().toISOString();
      if (method === 'POST' && operation === 'void' && prior) {
        result = { ...prior, status: 'voided', revision: prior.revision + 1, updatedAt: now };
      } else if ((method === 'POST' && pathname === entriesPath) || (method === 'PATCH' && prior && !operation)) {
        const { expectedRevision: _expected, ...write } = body as ActivityWrite & { expectedRevision?: number };
        result = {
          ...write, id: prior?.id ?? `synthetic-entry-${entries.size + 1}`, revision: (prior?.revision ?? 0) + 1, status: 'recorded',
          items: write.items.map(item => ({ ...item, snapshot: catalog.items[0] })),
          createdAt: prior?.createdAt ?? now, updatedAt: now,
        };
      } else throw new Error('Unsupported synthetic Activity write');
      entries.set(result.id, result);
      receipts.set(key, result);
    }
    return result as T;
  };
  const isCurrentSession = () => current;
  const activity = createActivitySession({ sessionGeneration, isCurrentSession, api: { request } },
    () => `preview-key-${String(++keyCount).padStart(12, '0')}`);
  const disabledTransport = new FormTransport('http://127.0.0.1:9', {
    load: async () => null, save: async () => {}, clear: async () => {},
  }, async () => { throw new Error('Network disabled for Activity browser review'); });
  return {
    activity, account, appMode: 'basic', sessionGeneration, isCurrentSession,
    resources: new FormResources(disabledTransport),
    close: () => {
      current = false;
      close();
    },
  };
}

function PreviewSession({ run, reset }: { run: number; reset: () => void }) {
  const [context] = useState(() => createPreviewContext(`activity-preview-${run}`, reset));
  useEffect(() => () => { void context.activity.dispose(); }, [context]);
  return <ActivitySlot context={context} />;
}

function ActivityPreview() {
  const [run, setRun] = useState(1);
  const [ready, error] = useFonts(fonts);
  const reset = () => setRun(previous => previous + 1);
  return <SafeAreaProvider initialMetrics={initialWindowMetrics ?? undefined} style={{ backgroundColor: t.color.canvas }}>
    <View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
      <View style={{ padding: t.space.s16, gap: t.space.s8, backgroundColor: t.color.selection }}>
        <Txt role="sectionTitle">Activity browser review</Txt>
        <Txt role="body">Synthetic session. Save and void affect this tab only. Use manual entry.</Txt>
        <PlainAction label="Reset synthetic session" onPress={reset} chevron={null} />
      </View>
      {error ? <Txt role="body">Activity review fonts could not load.</Txt>
        : ready ? <PreviewSession key={run} run={run} reset={reset} /> : <Txt role="body">Loading Activity review…</Txt>}
    </View>
  </SafeAreaProvider>;
}

registerRootComponent(ActivityPreview);
