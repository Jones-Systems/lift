// Gallery page for the shell and schedule work (web: ?gallery=1&page=shell-schedule). Synthetic data only: every state of
// the Today card (the first-plan card included), the week strip, Resume feedback, the schedule toasts, the Reschedule
// sheet and the edit sheets, driven by an in-memory schedule so nothing here reaches a server. Full-screen sections show
// the tab bar over a live push/pop stack (the shell's own layers), Coach (scheduled, and with no plan yet) and Progress.
//
// The page sits inside the shared preview column (`gallery/GalleryPreview`): a stand-in iPhone 17 or 17 Pro Max at
// Standard, AX2 or Large text, with Reduce Motion left to the system or forced on or off. Each choice is also a web
// URL parameter. What this does not prove: sheets (they are native Modals and open over the whole window), haptics,
// VoiceOver or native Dynamic Type.
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Account, Exercise, History, Plan, Schedule, ScheduleChange, ScheduleDay, Stats, WorkoutSession } from '../../api/domain';
import {
  PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../../gallery/GalleryPreview';
import { TabBar } from '../../variants/a/frame';
import { PlainAction, Txt } from '../../variants/a/primitives';
import type { ScreenId } from '../../types';
import { ShellEditSheets, type ShellEditTarget } from '../account/EditSheets';
import { createScheduleController, type AcknowledgedChange } from '../schedule/controller';
import { RescheduleSheet } from '../schedule/RescheduleSheet';
import { describeChange, weekStrip, type TodayCard as TodayCardState } from '../schedule/today';
import { showScheduleOutcome, showScheduleReceipt, showScheduleUnknown } from '../schedule/toasts';
import { FoundationProvider } from '../shared/foundation';
import { LightBackdrop } from '../shared/light';
import { TabTransition } from '../shared/motionTransitions';
import { createFocusReturn, FocusReturnProvider } from '../shared/shellChrome';
import { useToast } from '../shared/toast';
import { t } from '../shared/tokens';
import { AccountRow, Gutter, Nav, RowGroup, Screen, Title } from '../shared/ui';
import { CoachHub } from '../training/CoachHub';
import type { Remote } from '../training/model';
import { IDLE } from '../training/ResumeFeedback';
import { ResumeFeedback } from '../training/ResumeFeedback';
import { StatsScreen } from '../training/screens';
import { TodayCard } from '../training/TodayCard';
import { WeekStrip } from '../training/WeekStrip';
import { HomeLayer, RouteLayer } from './ShellLayers';

// Wednesday 9 December 2026 is the schedule's today.
const TODAY = '2026-12-09';
const stamp = '2026-12-01T00:00:00.000Z';
const plan = (id: string, name: string, minutes: number, items: number): Plan => ({
  id, name, minutes, revision: 1, archived: false, createdAt: stamp, updatedAt: stamp,
  items: Array.from({ length: items }, (_, index) => ({ id: `${id}-${index}`, exerciseId: `exercise-${index}`, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 })),
});
const PLANS = [plan('pa', 'Full body A', 40, 5), plan('pb', 'Full body B', 35, 4), plan('pc', 'Upper', 30, 4)];
const day = (date: string, planId: string, extra: Partial<ScheduleDay> = {}): ScheduleDay => ({
  date, planId, planName: PLANS.find(item => item.id === planId)?.name ?? planId, status: 'planned', ...extra,
});
const WEEK: Schedule = {
  revision: 3, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }],
  changes: [],
  days: [day('2026-12-07', 'pa', { status: 'done' }), day(TODAY, 'pb', { time: { kind: 'evening' } }), day('2026-12-11', 'pc'),
    day('2026-12-14', 'pa'), day('2026-12-16', 'pb', { time: { kind: 'evening' } }), day('2026-12-18', 'pc'), day('2026-12-21', 'pa')],
};
const SESSION: WorkoutSession = {
  id: 'session-1', planId: 'pb', planRevision: 1, revision: 1, status: 'active', startedAt: '2026-12-09T22:05:00.000Z', completedAt: null,
  planSnapshot: { name: 'Full body B', minutes: 35, items: PLANS[1].items }, occurrences: [],
  sets: [{ id: 's1', occurrenceId: 'o1', setNumber: 1, reps: 8, weightKg: 20, status: 'confirmed', createdAt: stamp, updatedAt: stamp, revision: 1 }],
};
const ACCOUNT: Account = {
  accountId: 'gallery', appAccountToken: 'gallery',
  profile: { revision: 1, name: 'Sam', age: 34, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
  preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct',
    communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 40, equipment: ['dumbbells'], remindersEnabled: false },
  onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: stamp },
};
const NEXT = WEEK.days[2];
const CARDS: { label: string; card: TodayCardState }[] = [
  { label: 'Scheduled', card: { kind: 'scheduled', day: WEEK.days[1], plan: PLANS[1], next: NEXT } },
  { label: 'In progress', card: { kind: 'active', session: SESSION } },
  { label: 'Done', card: { kind: 'done', day: day(TODAY, 'pb', { status: 'done' }), next: NEXT } },
  { label: 'Skipped', card: { kind: 'skipped', day: day(TODAY, 'pb', { status: 'skipped', changeId: 'c1' }), restorable: true, next: NEXT } },
  { label: 'Rest day', card: { kind: 'rest', next: NEXT, templateEmpty: false } },
  { label: 'No week yet', card: { kind: 'rest', next: null, templateEmpty: true } },
  { label: 'No plan', card: { kind: 'noPlan' } },
  { label: 'First plan not built', card: { kind: 'firstPlan' } },
  { label: 'Schedule unavailable', card: { kind: 'fallback', plan: PLANS[0], error: { status: 503, code: 'unavailable', message: 'Unavailable', effectUnknown: false } } },
  { label: 'Another day', card: { kind: 'preview', date: '2026-12-11', day: NEXT, plan: PLANS[2], isPast: false, reschedulable: true } },
];
const EXERCISES: Record<string, Exercise> = Object.fromEntries(['exercise-0', 'exercise-1', 'exercise-2', 'exercise-3', 'exercise-4'].map((id, index) => [id, {
  id, name: ['Goblet squat', 'Dumbbell press', 'One-arm row', 'Romanian deadlift', 'Split squat'][index], loadLabel: 'kg', retired: false,
  provenance: {}, requiredConstraints: [], cues: [],
}]));
const ready = <T,>(value: T): Remote<T> => ({ status: 'ready', value, refreshing: false, refreshError: null });
/** Reps and weight per movement position for each workout, oldest first: the trend lines climb, hold and dip as real weeks do. */
const TREND: readonly { reps: readonly number[]; kg: readonly number[] }[] = [
  { reps: [8, 9, 10], kg: [16, 18, 20] },
  { reps: [8, 8, 9], kg: [18, 20, 20] },
  { reps: [10, 9, 10], kg: [20, 20, 22] },
  { reps: [8, 10, 10], kg: [22, 24, 26] },
  { reps: [8, 8, 8], kg: [24, 24, 24] },
];
/** `step` counts workouts from the oldest (0). */
const finished = (id: string, day: string, planIndex: number, step: number): WorkoutSession => {
  const source = PLANS[planIndex];
  return {
    id, planId: source.id, planRevision: 1, revision: 2, status: 'completed', startedAt: `${day}T22:05:00.000Z`, completedAt: `${day}T22:48:00.000Z`,
    planSnapshot: { name: source.name, minutes: source.minutes, items: source.items },
    occurrences: source.items.map((item, position) => ({ id: `${id}-o${position}`, itemId: item.id, exerciseId: item.exerciseId, position, target: item })),
    sets: source.items.flatMap((item, position) => [1, 2, 3].map(setNumber => ({
      id: `${id}-o${position}-s${setNumber}`, occurrenceId: `${id}-o${position}`, setNumber,
      reps: TREND[position % TREND.length].reps[step], weightKg: TREND[position % TREND.length].kg[step], status: 'confirmed' as const,
      createdAt: stamp, updatedAt: stamp, revision: 1,
    }))),
  };
};
const RECENT = [finished('w3', '2026-12-07', 0, 2), finished('w2', '2026-12-04', 2, 1), finished('w1', '2026-12-02', 1, 0)];
const HISTORY: Remote<History> = ready({ items: RECENT, nextBefore: null });
/** The totals are summed from those workouts, so the figures, the trend lines and the history rows agree. */
const LOGGED = RECENT.flatMap(session => session.sets.map(set => ({
  exerciseId: session.occurrences.find(occurrence => occurrence.id === set.occurrenceId)?.exerciseId ?? '', reps: set.reps ?? 0, kg: set.weightKg ?? 0,
})));
const tally = (sets: typeof LOGGED) => ({
  confirmedSets: sets.length, repetitions: sets.reduce((sum, set) => sum + set.reps, 0), volumeKg: sets.reduce((sum, set) => sum + set.reps * set.kg, 0),
});
const STATS: Remote<Stats> = ready({
  completedSessions: RECENT.length, ...tally(LOGGED), includesActiveConfirmedSets: false,
  units: { load: 'kg', volume: 'kg-repetitions' },
  byExercise: Object.keys(EXERCISES).map((exerciseId) => {
    const own = LOGGED.filter(set => set.exerciseId === exerciseId);
    return { exerciseId, ...tally(own), maxWeightKg: Math.max(...own.map(set => set.kg)) };
  }),
});
const COACH_TODAY = CARDS[0].card;

const GALLERY_EDITS: { target: ShellEditTarget; label: string }[] = [
  { target: 'name', label: 'Name' }, { target: 'age', label: 'Age' }, { target: 'goals', label: 'Goals' },
  { target: 'equipment', label: 'Equipment' }, { target: 'schedule', label: 'Weekly schedule' }, { target: 'coach', label: 'Coach style' },
];

const noop = () => undefined;
function fixtureController() {
  let revision = WEEK.revision;
  const resources = {
    schedule: async () => JSON.parse(JSON.stringify(WEEK)) as Schedule,
    changeSchedule: async (_current: unknown, change: Omit<ScheduleChange, 'id' | 'createdAt'>) => ({
      revision: ++revision, change: { id: `change-${revision}`, createdAt: stamp, ...change } as ScheduleChange,
    }),
    saveScheduleTemplate: async (_current: unknown, template: Schedule['template']) => ({ revision: ++revision, zone: WEEK.zone, template }),
    undoScheduleChange: async () => ({ revision: ++revision, removed: {} as ScheduleChange }),
  };
  let keys = 0;
  return createScheduleController({ resources: resources as never, isCurrent: () => true, onUnauthenticated: noop,
    newKey: () => `gallery-${++keys}`, zone: () => WEEK.zone, today: () => TODAY });
}

/* ---------------- the page's choices ---------------- */

type SectionId = 'all' | 'today' | 'week' | 'resume' | 'toasts' | 'sheets' | 'shell' | 'coach' | 'coach-empty' | 'progress';
/** Sections that are one whole screen each, shown instead of the scrolling list of cards. */
type ScreenSection = Extract<SectionId, 'shell' | 'coach' | 'coach-empty' | 'progress'>;
const SCREEN_SECTIONS: readonly SectionId[] = ['shell', 'coach', 'coach-empty', 'progress'];
const SECTIONS: readonly { value: SectionId; label: string }[] = [
  { value: 'all', label: 'All sections' }, { value: 'today', label: 'Today card' }, { value: 'week', label: 'Week strip' },
  { value: 'resume', label: 'Resume feedback' }, { value: 'toasts', label: 'Schedule toasts' }, { value: 'sheets', label: 'Sheets' },
  { value: 'shell', label: 'Tab bar and stack' }, { value: 'coach', label: 'Coach' }, { value: 'coach-empty', label: 'Coach, no plan yet' },
  { value: 'progress', label: 'Progress' },
];
/** The app's Basic or Advanced mode, as on the Body page. Progress is the section that changes with it. */
type Detail = 'basic' | 'advanced';
const DETAIL_OPTIONS: readonly { value: Detail; label: string }[] = [{ value: 'basic', label: 'Basic' }, { value: 'advanced', label: 'Advanced' }];
type Params = { section: SectionId; detail: Detail; text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };
const DEFAULTS: Params = { section: 'all', detail: 'basic', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  section: SECTIONS.map(item => item.value), detail: DETAIL_OPTIONS.map(item => item.value), text: ['standard', 'ax2', 'large'], motion: ['system', 'reduced', 'full'],
  device: ['17', '17-pro-max'], chrome: ['1', '0'],
};
const LIMITS_NOTE = 'Synthetic schedule and inert handlers. Sheets open over the whole window, not the device. This page doesn’t prove haptics, VoiceOver focus, native spring feel or native Dynamic Type.';
const SECTION_NOTES: Partial<Record<SectionId, string>> = {
  shell: 'Tap a tab to slide the indicator; Open Settings pushes over Today and Back pops. Settings keeps its scroll under Account. At AX sizes, long-press a tab for its large-content view.',
  'coach-empty': 'In the app, Create a plan and Plans here open the first-plan flow (the same one as Today’s Build my plan), not an empty Plans list.',
};

export function ShellScheduleGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  /** Restart remounts the fixture, so its schedule, toasts and sheets begin again. */
  const [run, setRun] = useState(0);
  const label = SECTIONS.find(item => item.value === params.section)?.label ?? params.section;
  return (
    <PreviewPage id="shell-schedule" title="Shell and schedule" subtitle="Synthetic schedule · nothing is saved or sent" params={params}
      action={<PlainAction label="Restart" captureId="shell-schedule-gallery-restart" chevron={null} onPress={() => setRun(n => n + 1)} />}
      captionLead={params.section === 'progress' ? `${label} · ${DETAIL_OPTIONS.find(item => item.value === params.detail)?.label}` : label} limits={LIMITS_NOTE}
      notes={SECTION_NOTES[params.section] ? <Txt role="meta" tone="secondary" testID="shell-schedule-gallery-note">{SECTION_NOTES[params.section]}</Txt> : undefined}
      controls={(
        <>
          <PreviewChips label="Section" value={params.section} options={SECTIONS} testIDPrefix="shell-schedule-gallery-section"
            onChange={section => setParams({ section })} />
          <PreviewChips label="Detail" value={params.detail} options={DETAIL_OPTIONS} testIDPrefix="shell-schedule-gallery-detail"
            onChange={detail => setParams({ detail })} />
          <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="shell-schedule-gallery" />
        </>
      )}>
      {/* Inside the column, so schedule toasts sit in the device frame at its stand-in insets. */}
      <FoundationProvider key={run} scopeKey="shell-schedule-gallery" reduceMotion={previewReduceMotion(params.motion)}>
        <ShellScheduleFixture section={params.section} detail={params.detail} />
      </FoundationProvider>
    </PreviewPage>
  );
}

function ShellScheduleFixture({ section, detail }: { section: SectionId; detail: Detail }) {
  if ((SCREEN_SECTIONS as readonly string[]).includes(section)) return <ScreenFixture section={section as ScreenSection} detail={detail} />;
  return <CardsFixture section={section} />;
}

function ScreenFixture({ section, detail }: { section: ScreenSection; detail: Detail }) {
  switch (section) {
    case 'shell': return <StackFixture />;
    case 'coach':
    case 'coach-empty': {
      const empty = section === 'coach-empty';
      return (
        <View style={s.fill} testID={`shell-schedule-gallery-${section}`}>
          <CoachHub today={empty ? { kind: 'noPlan' } : COACH_TODAY} exercises={EXERCISES} planForCues={empty ? null : PLANS[1]}
            weekSummary={empty ? '3 days' : 'Mon, Wed, Fri'} planCount={empty ? 0 : PLANS.length} equipmentSummary="Dumbbells"
            coachStyle="Direct" activePlan={empty ? null : PLANS[0]} onOpenToday={noop} onResume={noop} onReschedule={empty ? undefined : noop}
            onOpenCues={noop} onOpenCuesIndex={noop} onOpenWeekly={noop} onOpenPlans={noop} onEditPlan={noop}
            onOpenEquipment={noop} onOpenCoachStyle={noop} onCreatePlan={noop} />
        </View>
      );
    }
    // Basic draws reps per workout; Advanced the heaviest set and the weight-lifted ledger.
    case 'progress':
      return (
        <View style={s.fill} testID="shell-schedule-gallery-progress">
          <StatsScreen appMode={detail} stats={STATS} history={HISTORY} active={null} exercises={EXERCISES} loadUnit="kg" range="all"
            rangePages={0} more={{ state: 'idle', error: null }} now={new Date(`${TODAY}T18:00:00.000Z`)} onRange={noop}
            onRetryStats={noop} onRetryHistory={noop} onLoadMore={noop} onOpenHistory={noop} onOpenSession={noop}
            onOpenMovement={noop} onStartWorkout={noop} />
        </View>
      );
  }
}

/* ---------------- the tab bar over a live stack (the shell's own layers) ---------------- */

type DemoRoute = 'settings' | 'account';
const DEMO_TITLES: Record<DemoRoute, string> = { settings: 'Settings', account: 'Account' };
const TAB_TITLES: Record<ScreenId, string> = { today: 'Today', plan: 'Plan', workout: 'Workout', coach: 'Coach', progress: 'Progress' };

function StackFixture() {
  const insets = useSafeAreaInsets();
  const focusReturn = useMemo(createFocusReturn, []);
  const [tab, setTab] = useState<ScreenId>('today');
  const [routes, setRoutes] = useState<DemoRoute[]>([]);
  const top = routes[routes.length - 1];
  const covered = top !== undefined;
  const routeKey = `${top ?? 'home'}:${routes.length + 1}`;
  const push = (route: DemoRoute) => setRoutes(current => [...current, route]);
  const pop = () => setRoutes(current => current.slice(0, -1));
  return (
    <FocusReturnProvider value={focusReturn}>
      <View style={s.fill} testID="shell-schedule-gallery-shell">
        <HomeLayer covered={covered} testID="gallery-stack-home">
          <View style={s.fill}>
            <TabTransition activeKey={tab} style={s.fill}>
              <Screen testID={`gallery-stack-tab-${tab}`} footerInset="none" nav={<Nav leading={<Txt role="bodyStrong">{TAB_TITLES[tab]}</Txt>} />}>
                <Gutter><Title text={TAB_TITLES[tab]} /></Gutter>
                <RowGroup heading="Navigation">
                  <AccountRow label="Open Settings" testID="gallery-stack-open-settings" onPress={() => push('settings')} last />
                </RowGroup>
              </Screen>
            </TabTransition>
            <TabBar current={tab} bottomInset={insets.bottom} onSelect={setTab} register={false} haptics />
          </View>
        </HomeLayer>
        <RouteLayer covered={covered} routeKey={routeKey} depth={routes.length + 1} retain={top === 'settings'}>
          {top ? (
            <View key={routeKey} style={s.fill}>
              <Screen testID={`gallery-stack-${top}`} nav={<Nav back={routes.length > 1 ? DEMO_TITLES[routes[routes.length - 2]] : TAB_TITLES[tab]} onBack={pop} />}>
                <Gutter><Title text={DEMO_TITLES[top]} /></Gutter>
                <RowGroup heading="Rows">
                  {Array.from({ length: 12 }, (_, index) => (
                    <AccountRow key={index} label={top === 'settings' && index === 0 ? 'Account' : `Row ${index + 1}`}
                      testID={top === 'settings' && index === 0 ? 'gallery-stack-open-account' : undefined}
                      onPress={top === 'settings' && index === 0 ? () => push('account') : undefined} last={index === 11} />
                  ))}
                </RowGroup>
              </Screen>
            </View>
          ) : null}
        </RouteLayer>
      </View>
    </FocusReturnProvider>
  );
}

/* ---------------- the scrolling list of cards ---------------- */

function CardsFixture({ section }: { section: SectionId }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const controller = useMemo(() => {
    const created = fixtureController();
    void created.refresh();
    return created;
  }, []);
  const [source, setSource] = useState<ScheduleDay | null>(null);
  const [edit, setEdit] = useState<ShellEditTarget | null>(null);
  const [selected, setSelected] = useState<string>(TODAY);
  const receipt: AcknowledgedChange = useMemo(() => ({
    kind: 'change', revision: 4, change: { kind: 'skip', fromDate: TODAY, id: 'change-4', createdAt: stamp },
    summary: describeChange(WEEK, { scope: 'once', change: { kind: 'skip', fromDate: TODAY } }, []),
  }), []);
  const shows = (id: Exclude<SectionId, 'all' | ScreenSection>) => section === 'all' || section === id;
  return (
    <View style={s.fill} testID="shell-schedule-gallery-content">
      <LightBackdrop />
      <ScrollView contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
        {shows('today') ? (
          <Section title="Today card">
            {CARDS.map(({ label, card }) => (
              <View key={label} style={s.block} testID={`gallery-today-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
                <Txt role="meta" tone="secondary">{label}</Txt>
                <TodayCard card={card} start={null} resume={IDLE} canReschedule onStart={noop} onRetryStart={noop} onResume={noop}
                  onGoToWorkout={noop} onReschedule={day => setSource(day)} onDoToday={noop} onRestore={noop} onOpenWeek={noop}
                  onOpenWeekly={noop} onChoosePlan={noop} onCreatePlan={noop} onBuildFirstPlan={noop} onRetrySchedule={noop} />
              </View>
            ))}
          </Section>
        ) : null}
        {shows('week') ? (
          <Section title="Week strip">
            <WeekStrip cells={weekStrip(WEEK)} selected={selected} onSelect={setSelected} onToday={() => setSelected(TODAY)} />
          </Section>
        ) : null}
        {shows('resume') ? (
          <Section title="Resume feedback">
            <ResumeFeedback resume={{ status: 'error', id: 's', error: { status: 503, code: 'unavailable', message: 'Unavailable', effectUnknown: false } }}
              sessionId="s" onRetry={noop} />
            <ResumeFeedback resume={{ status: 'blocked', id: 's', openId: 'other' }} sessionId="s" onRetry={noop} onGoToWorkout={noop} />
          </Section>
        ) : null}
        {shows('toasts') ? (
          <Section title="Schedule toasts">
            <PlainAction label="Change saved, with Undo" chevron={null} captureId="gallery-toast-receipt"
              onPress={() => showScheduleReceipt(toast, controller, receipt, noop)} />
            <PlainAction label="Change not confirmed" chevron={null} captureId="gallery-toast-unknown"
              onPress={() => showScheduleUnknown(toast, controller, saved => showScheduleReceipt(toast, controller, saved, noop))} />
            <PlainAction label="Couldn’t change that" chevron={null} captureId="gallery-toast-error"
              onPress={() => showScheduleOutcome(toast, controller, { status: 'failed', error: { status: 422, code: 'schedule_date_in_past', message: '', effectUnknown: false } }, noop)} />
          </Section>
        ) : null}
        {shows('sheets') ? (
          <Section title="Sheets">
            <PlainAction label="Reschedule Wednesday" chevron={null} captureId="gallery-open-reschedule" onPress={() => setSource(WEEK.days[1])} />
            {GALLERY_EDITS.map(item => (
              <PlainAction key={item.target} label={`Edit: ${item.label}`} chevron={null} captureId={`gallery-open-${item.target}`} onPress={() => setEdit(item.target)} />
            ))}
          </Section>
        ) : null}
      </ScrollView>
      {/* The sheets stay mounted in every section, so a URL or a toast can open them from any view. */}
      <RescheduleSheet controller={controller} source={source} onClose={() => setSource(null)}
        onAcknowledged={saved => showScheduleReceipt(toast, controller, saved, noop)} onUnconfirmed={noop} onOpenWeekly={() => { setSource(null); setEdit('schedule'); }} />
      <ShellEditSheets target={edit} account={ACCOUNT} plans={PLANS} schedule={controller} onClose={() => setEdit(null)}
        onScheduleAcknowledged={saved => showScheduleReceipt(toast, controller, saved, noop)}
        savePreferences={async changes => ({ status: 'saved', value: { ...ACCOUNT.preferences, ...changes, revision: ACCOUNT.preferences.revision + 1 } })}
        saveProfile={async changes => ({ status: 'saved', value: { ...ACCOUNT.profile, ...changes, revision: ACCOUNT.profile.revision + 1 } })} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  content: { paddingHorizontal: t.space.s24, gap: t.space.s24 },
  section: { gap: t.space.s12 },
  block: { gap: t.space.s8 },
});
