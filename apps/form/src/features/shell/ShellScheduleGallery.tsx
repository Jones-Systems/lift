// Gallery page for the shell and schedule work (web: ?gallery=1&page=shell-schedule). Synthetic data only: every state of
// the Today card, the week strip, Resume feedback, the schedule toasts, the Reschedule sheet and the edit sheets, driven
// by an in-memory schedule so nothing here reaches a server.
//
// The page sits inside the shared preview column (`gallery/GalleryPreview`): a stand-in iPhone 17 or 17 Pro Max at
// Standard, AX2 or Large text, with Reduce Motion left to the system or forced on or off. Each choice is also a web
// URL parameter. What this does not prove: sheets (they are native Modals and open over the whole window), haptics,
// VoiceOver or native Dynamic Type.
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Account, Plan, Schedule, ScheduleChange, ScheduleDay, WorkoutSession } from '../../api/domain';
import {
  PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../../gallery/GalleryPreview';
import { PlainAction, Txt } from '../../variants/a/primitives';
import { ShellEditSheets, type ShellEditTarget } from '../account/EditSheets';
import { createScheduleController, type AcknowledgedChange } from '../schedule/controller';
import { RescheduleSheet } from '../schedule/RescheduleSheet';
import { describeChange, weekStrip, type TodayCard as TodayCardState } from '../schedule/today';
import { showScheduleOutcome, showScheduleReceipt, showScheduleUnknown } from '../schedule/toasts';
import { FoundationProvider } from '../shared/foundation';
import { LightBackdrop } from '../shared/light';
import { useToast } from '../shared/toast';
import { t } from '../shared/tokens';
import { IDLE } from '../training/ResumeFeedback';
import { ResumeFeedback } from '../training/ResumeFeedback';
import { TodayCard } from '../training/TodayCard';
import { WeekStrip } from '../training/WeekStrip';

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
  { label: 'Schedule unavailable', card: { kind: 'fallback', plan: PLANS[0], error: { status: 503, code: 'unavailable', message: 'Unavailable', effectUnknown: false } } },
  { label: 'Another day', card: { kind: 'preview', date: '2026-12-11', day: NEXT, plan: PLANS[2], isPast: false, reschedulable: true } },
];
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

type SectionId = 'all' | 'today' | 'week' | 'resume' | 'toasts' | 'sheets';
const SECTIONS: readonly { value: SectionId; label: string }[] = [
  { value: 'all', label: 'All sections' }, { value: 'today', label: 'Today card' }, { value: 'week', label: 'Week strip' },
  { value: 'resume', label: 'Resume feedback' }, { value: 'toasts', label: 'Schedule toasts' }, { value: 'sheets', label: 'Sheets' },
];
type Params = { section: SectionId; text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };
const DEFAULTS: Params = { section: 'all', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  section: SECTIONS.map(item => item.value), text: ['standard', 'ax2', 'large'], motion: ['system', 'reduced', 'full'],
  device: ['17', '17-pro-max'], chrome: ['1', '0'],
};
const LIMITS_NOTE = 'Synthetic schedule and inert handlers. Sheets open over the whole window, not the device. This page doesn’t prove haptics, VoiceOver or native Dynamic Type.';

export function ShellScheduleGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  /** Restart remounts the fixture, so its schedule, toasts and sheets begin again. */
  const [run, setRun] = useState(0);
  const label = SECTIONS.find(item => item.value === params.section)?.label ?? params.section;
  return (
    <PreviewPage id="shell-schedule" title="Shell and schedule" subtitle="Synthetic schedule · nothing is saved or sent" params={params}
      action={<PlainAction label="Restart" captureId="shell-schedule-gallery-restart" chevron={null} onPress={() => setRun(n => n + 1)} />}
      captionLead={label} limits={LIMITS_NOTE}
      controls={(
        <>
          <PreviewChips label="Section" value={params.section} options={SECTIONS} testIDPrefix="shell-schedule-gallery-section"
            onChange={section => setParams({ section })} />
          <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="shell-schedule-gallery" />
        </>
      )}>
      {/* Inside the column, so schedule toasts sit in the device frame at its stand-in insets. */}
      <FoundationProvider key={run} scopeKey="shell-schedule-gallery" reduceMotion={previewReduceMotion(params.motion)}>
        <ShellScheduleFixture section={params.section} />
      </FoundationProvider>
    </PreviewPage>
  );
}

function ShellScheduleFixture({ section }: { section: SectionId }) {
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
  const shows = (id: Exclude<SectionId, 'all'>) => section === 'all' || section === id;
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
                  onOpenWeekly={noop} onChoosePlan={noop} onCreatePlan={noop} onRetrySchedule={noop} />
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
