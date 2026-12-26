// Gallery page `?gallery=1&page=workout-controls`: every precision control, live and wired to fictional data,
// in the skin of the direction chosen in the review bar. `state` opens a specific moment for review
// (wheel, reschedule, retry, celebrate).
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arrive, Swap, useArriveScroll } from '../arrive';
import { Highlight } from '../motionFeedback';
import { ActionWithRetry, type SaveStatus } from './InlineToast';
import { CueSelector } from './CueSelector';
import { cuesFor, rescheduleWeek } from './fixtures';
import { DAY_KEYS, DAY_NAMES, describeTime, formatWeight, type DayKey } from './model';
import { ProgressLedger } from './ProgressLedger';
import { RescheduleSheet, useReschedule } from './RescheduleSheet';
import { ControlButton, ControlSkinProvider, CText, Overline, useControls } from './skin';
import { controlLayout as L, controlSkins, hairline, space, type SkinId } from './tokens';
import { RepsField, WeightField, WeightWheelSheet } from './WeightWheel';
import { WorkoutCelebration } from './WorkoutCelebration';

const SKIN_FOR_DIRECTION: Record<string, SkinId> = { a: 'open-mat', b: 'club-circuit', c: 'margin' };
/** Fictional review week (Mon Dec 14 – Sun Dec 20). */
const DATES: Record<DayKey, number> = { mon: 14, tue: 15, wed: 16, thu: 17, fri: 18, sat: 19, sun: 20 };
const TODAY = '2026-12-15';

export type WorkoutControlsGalleryProps = { direction?: string | null; state?: string };

export function WorkoutControlsGallery({ direction, state }: WorkoutControlsGalleryProps) {
  const skin = controlSkins[SKIN_FOR_DIRECTION[direction ?? 'a'] ?? 'open-mat'];
  return (
    <ControlSkinProvider skin={skin}>
      <Page state={state} />
    </ControlSkinProvider>
  );
}

function Page({ state }: { state?: string }) {
  const { skin } = useControls();
  const insets = useSafeAreaInsets();
  const arrivals = useArriveScroll();
  return (
    <ScrollView testID="workout-controls-page" style={{ backgroundColor: skin.color.canvas }} {...arrivals.scrollProps}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + space.s48 }]}>
      <arrivals.Provider>
      <View style={s.intro}>
        <Overline>{`Workout controls · ${skin.name}`}</Overline>
        <CText role="display" accessibilityRole="header">Between sets</CText>
        <CText role="body" tone="secondary">
          The parts of the app you touch while you train. Try them all; nothing here is saved.
        </CText>
      </View>
      <WeightSection openWheel={state === 'wheel'} />
      <CueSection />
      <RetrySection initial={state === 'retry' ? 'error' : 'idle'} />
      <RescheduleSection open={state === 'reschedule'} />
      <CelebrationSection />
      <LedgerSection />
      </arrivals.Provider>
    </ScrollView>
  );
}

function Section({ index, title, hint, children, testID }: { index: string; title: string; hint: string; children: ReactNode; testID: string }) {
  const { skin } = useControls();
  return (
    <View testID={testID} style={[s.section, { borderTopColor: skin.color.line }]}>
      <Arrive style={s.sectionHead}>
        <CText role="overline" tone="action">{index}</CText>
        <CText role="title" accessibilityRole="header">{title}</CText>
        <CText role="meta" tone="secondary">{hint}</CText>
      </Arrive>
      {children}
    </View>
  );
}

function WeightSection({ openWheel }: { openWheel: boolean }) {
  const { large } = useControls();
  const [weight, setWeight] = useState(25);
  const [reps, setReps] = useState(10);
  const [wheel, setWheel] = useState(openWheel);
  return (
    <Section index="01" title="Reps and weight" testID="controls-weight"
      hint="Tap the weight to dial it: 20 to 50 lb is one flick. The buttons change it by 5 lb.">
      <View style={[s.fields, large && s.fieldsLarge]}>
        <RepsField value={reps} onChange={setReps} testID="controls-reps" />
        <WeightField value={weight} unit="lb" onChange={setWeight} exercise="Goblet squat" previous={20} testID="controls-weight-field" />
      </View>
      <Swap value={`Draft set: ${reps} reps × ${formatWeight(weight, 'lb')}`} order={reps * weight}>{(text) => <CText role="meta" tone="secondary">{text}</CText>}</Swap>
      <WeightWheelSheet visible={wheel} unit="lb" value={weight} exercise="Goblet squat" previous={20}
        onClose={() => setWheel(false)} onCommit={(next) => { setWeight(next); setWheel(false); }} testID="controls-wheel-preview" />
    </Section>
  );
}

function CueSection() {
  const cues = cuesFor('Goblet squat');
  const [primary, setPrimary] = useState(cues[0].id);
  return (
    <Section index="02" title="One thing to think about" testID="controls-cue"
      hint="One cue leads the set. Change it whenever another one helps more.">
      <CueSelector cues={cues} primaryId={primary} onChange={setPrimary} testID="controls-cue-selector" />
    </Section>
  );
}

function RetrySection({ initial }: { initial: SaveStatus }) {
  const [status, setStatus] = useState<SaveStatus>(initial);
  const [attempts, setAttempts] = useState(initial === 'error' ? 1 : 0);
  const [undone, setUndone] = useState(false);
  const [weight, setWeight] = useState(45);
  const save = () => {
    setUndone(false);
    setStatus('saving');
    // The first attempt fails so the retry path can be reviewed; the second succeeds.
    setTimeout(() => {
      setAttempts((n) => n + 1);
      setStatus(attempts === 0 ? 'error' : 'saved');
    }, 650);
  };
  return (
    <Section index="03" title="If a save doesn’t go through" testID="controls-retry"
      hint="The first save fails on purpose, so you can see it. Your numbers stay put, and Retry is right there.">
      <ActionWithRetry
        label={status === 'saved' ? 'Save again' : 'Save set 2'}
        status={status}
        onPress={save}
        onRetry={save}
        errorTitle="Couldn’t save set 2. You’re offline."
        keptValue={`10 reps × ${formatWeight(weight, 'lb')}`}
        savedTitle="Set 2 saved"
        onUndo={() => { setUndone(true); setWeight(40); }}
        undoneTitle={undone ? 'Undone. Set 2 is back to 10 reps × 40 lb.' : undefined}
        testID="controls-retry-action"
      />
      {attempts > 0 && status !== 'saving' ? (
        <ControlButton kind="quiet" compact label="Reset demo" icon="rotate-ccw" onPress={() => { setStatus('idle'); setAttempts(0); setUndone(false); setWeight(45); }} />
      ) : null}
    </Section>
  );
}

function RescheduleSection({ open }: { open: boolean }) {
  const { skin } = useControls();
  const flow = useReschedule(rescheduleWeek, 'strength-fri');
  const [visible, setVisible] = useState(open);
  const item = flow.item;
  return (
    <Section index="04" title="Move a session" testID="controls-reschedule"
      hint="Pick a day, then a time or just a part of the day. Try Thursday at 7:30 to see a clash.">
      {flow.status}
      <View style={[s.week, { borderColor: skin.color.line, borderRadius: skin.radius.card, backgroundColor: skin.color.surface }]}>
        {DAY_KEYS.map((day) => {
          const items = flow.week.filter((entry) => entry.day === day);
          return (
            <View key={day} style={[s.weekRow, { borderBottomColor: skin.color.line, borderBottomWidth: day === 'sun' ? 0 : hairline }]}>
              <CText role="caption" tone="secondary" style={s.weekDay}>{`${DAY_NAMES[day].slice(0, 3)} ${DATES[day]}`}</CText>
              <View style={s.weekItems}>
                {items.length ? items.map((entry) => {
                  const ours = entry.id === 'strength-fri';
                  const line = <CText role={ours ? 'bodyStrong' : 'meta'} tone={ours ? 'action' : 'ink'}>{`${entry.title} · ${describeTime(entry.time)}`}</CText>;
                  // The moved session drops into its new day and stays lit for a moment, so the eye finds it.
                  return ours
                    ? <Arrive key={`${entry.id}:${day}`} from="card"><Highlight trigger={flow.ack} style={{ borderRadius: skin.radius.small }}>{line}</Highlight></Arrive>
                    : <View key={entry.id}>{line}</View>;
                }) : <CText role="meta" tone="secondary">Rest</CText>}
              </View>
            </View>
          );
        })}
      </View>
      <ControlButton icon="calendar-clock" label={item ? `Reschedule ${DAY_NAMES[item.day]}’s session` : 'Reschedule'} onPress={() => setVisible(true)}
        testID="controls-reschedule-open" />
      <RescheduleSheet visible={visible} week={flow.week} itemId="strength-fri" firstDay="tue" dates={DATES}
        onClose={() => setVisible(false)} onConfirm={(day, time) => { flow.confirm(day, time); setVisible(false); }} testID="controls-reschedule-sheet" />
    </Section>
  );
}

function CelebrationSection() {
  const [note, setNote] = useState<string | null>(null);
  return (
    <Section index="05" title="When you finish" testID="controls-celebration"
      hint="One happy moment, your numbers, and two places to go next.">
      <WorkoutCelebration detail="Full-body strength, all 15 sets. Steady work today." sets={15} minutes={34} volume={6150} previousVolume={5800} unit="lb"
        onViewWorkout={() => setNote('Opens the recorded workout.')} onThisWeek={() => setNote('Opens this week’s plan.')} testID="controls-celebrate" />
      {note ? <CText role="meta" tone="secondary" accessibilityLiveRegion="polite">{note}</CText> : null}
    </Section>
  );
}

function LedgerSection() {
  return (
    <Section index="06" title="What you’ve lifted" testID="controls-ledger"
      hint="Your total for each workout, month and year, with every session below it.">
      <ProgressLedger today={TODAY} unit="lb" testID="controls-ledger-view" />
    </Section>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: space.s20, paddingTop: space.s24, gap: space.s32, width: '100%', maxWidth: L.sheet.maxWidth, alignSelf: 'center' },
  intro: { gap: space.s8 },
  section: { gap: space.s16, paddingTop: space.s24, borderTopWidth: hairline },
  sectionHead: { gap: space.s4 },
  fields: { flexDirection: 'row', gap: space.s12 },
  fieldsLarge: { flexDirection: 'column' },
  week: { borderWidth: hairline, paddingHorizontal: space.s12 },
  weekRow: { flexDirection: 'row', gap: space.s12, paddingVertical: space.s8, alignItems: 'flex-start' },
  weekDay: { width: L.ledger.dateColumn },
  weekItems: { flex: 1, gap: space.s2 },
});
