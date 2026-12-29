// What happened to the report: received, not confirmed, or not sent. One plain sentence, what comes next and the way on. The report
// itself stays one tap away in every case.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, semanticIcon } from '../../shared/icons';
import { haptic, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Dock, MainButton, TextAction, W } from '../calm/controls';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { useFlowEnv } from '../kit';
import type { HeadingRef } from './MarginNote';
import { aboutTitle, DETAILS, type NoteDraft } from './noteModel';
import { report } from './report-tokens';

type State = 'sent' | 'failed' | 'offline';
/** For a second try of a report that may have arrived the first time. */
const STILL_UNSURE = 'This try didn’t go, and we still don’t know if the first one arrived. Your report is kept on this phone.';
const SAYS: Record<State, { title: string; text: string }> = {
  sent: { title: 'Your report arrived', text: 'Thank you. Not every report leads to a fix.' },
  failed: { title: 'We’re not sure it arrived', text: 'The connection dropped before we heard back. You can send the same report again; it won’t be counted twice.' },
  offline: { title: 'You’re offline', text: 'Nothing was sent. Your report is kept on this phone, exactly as you wrote it.' },
};

/** For a report whose words were changed after a try that may have arrived. */
const CHANGED = 'You’ve changed it since the first try, and we don’t know if that one arrived. Sending it again sends what you see here.';

export function Outcome({ state, unsure, changed, note, heading, onRetry, onKeep, onDone, onReports }: {
  state: State;
  /** An earlier try may have arrived. */
  unsure: boolean;
  /** Its words were changed since then. */
  changed: boolean;
  note: NoteDraft; heading: HeadingRef; onRetry: () => void; onKeep: () => void; onDone: () => void; onReports: () => void;
}) {
  const { gutter, compact, large, height } = useFlowEnv();
  const insets = useSafeAreaInsets();
  const says = SAYS[state];
  useEffect(() => { haptic(state === 'sent' ? 'success' : 'warning'); }, [state]);
  return (
    <>
      <ScrollView style={s.fill} contentContainerStyle={[s.content, { paddingHorizontal: gutter, paddingTop: insets.top + (state !== 'sent' && !large && height >= report.letter.tallPage ? report.outcomeTop : calm.space.far) }]} testID={`margin-${state}`}>
        <Arrive style={s.words}>
          {state === 'sent' ? null : <Mark state={state} />}
          <View ref={heading}><W role={compact || large ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header" aria-level={1} aria-live="polite">{says.title}</W></View>
          <W shade="soft">{state === 'offline' && unsure ? STILL_UNSURE : state === 'failed' && changed ? CHANGED : says.text}</W>
          {state === 'sent' ? <W role="meta" shade="soft" testID="margin-preview">This is a preview, so nothing left your phone.</W> : null}
        </Arrive>
        {state === 'sent' ? <NextSteps /> : null}
        <Arrive order={3}><TheReport note={note} opened={!large && (state !== 'sent' || height >= report.letter.tallPage)} /></Arrive>
      </ScrollView>
      <Dock testID="margin-dock">
        {state === 'sent' ? (
          <>
            <MainButton label="Done" testID="margin-done" onPress={onDone} />
            <TextAction label="Your reports" testID="margin-sent-notes" onPress={onReports} style={s.centre} />
          </>
        ) : (
          <>
            <MainButton label={state === 'failed' ? 'Send again' : 'Try again'} icon={semanticIcon.retry} testID={state === 'failed' ? 'margin-retry' : 'margin-offline-retry'} onPress={onRetry} />
            <TextAction label="Keep it for later" testID={state === 'failed' ? 'margin-keep' : 'margin-offline-keep'} onPress={onKeep} style={s.centre} />
          </>
        )}
      </Dock>
    </>
  );
}

function Mark({ state }: { state: 'failed' | 'offline' }) {
  return <Icon name={state === 'offline' ? semanticIcon.offline : semanticIcon.syncFailed} size="large" color={calm.color.amber} />;
}

/** The person's own words. Open while the report hasn't gone, so they can see nothing was lost. */
function TheReport({ note, opened }: { note: NoteDraft; opened: boolean }) {
  const tone = useTone();
  const [open, setOpen] = useState(opened);
  const words = note.words.trim();
  return (
    <View style={s.report}>
      <TextAction label={open ? 'Hide the report' : 'Read the report'} trailing={open ? 'chevron-up' : 'chevron-down'} expanded={open} testID="margin-outcome-note" onPress={() => setOpen(!open)} style={s.start} />
      {open ? (
        <Arrive testID="margin-outcome-body" style={[s.reportBody, { backgroundColor: tone.lift }]}>
          <W role="bodyStrong">{aboutTitle(note)}</W>
          {words ? <W>{words}</W> : null}
          <W role="meta" shade="soft">{note.details ? `With app details: ${DETAILS.map((row) => `${row.label.toLowerCase()} ${row.value}`).join(', ')}.` : 'Without app details.'}</W>
        </Arrive>
      ) : null}
    </View>
  );
}

const now = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Where a report goes from here. The line grows from what is done towards what comes next. */
function NextSteps() {
  const tone = useTone();
  const reduce = useReduceMotion();
  const [time] = useState(now);
  const line = useSharedValue(0);
  useEffect(() => {
    line.value = withDelay(reduce ? 0 : calm.arrive.ms, withTiming(1, timingConfig(report.motion.lineMs, reduce, motionEasing.inOut)));
    return () => { cancelAnimation(line); line.value = 1; };
  }, [line, reduce]);
  const grown = useAnimatedStyle(() => ({ transform: [{ scaleY: line.value }] }));
  const steps = [
    { name: 'Received', text: `Today at ${time}` },
    { name: 'With the team', text: 'Next. You can follow it in Your reports.' },
    { name: 'Fix ready', text: 'If there is one.' },
  ];
  return (
    <Arrive order={1} style={s.steps}>
      {steps.map((step, index) => (
        <View key={step.name} style={[s.step, index < steps.length - 1 && s.stepTall]} accessible accessibilityLabel={`${step.name}. ${step.text}${index ? ' Not yet.' : ''}`}>
          <View style={s.rail}>
            <View style={[s.dot, index === 0 ? { backgroundColor: tone.main } : { borderWidth: report.path.line, borderColor: tone.edge }]} />
            {index < steps.length - 1 ? (
              <View style={[s.line, { backgroundColor: tone.lift }]}>{index === 0 ? <Reanimated.View style={[s.lineFill, { backgroundColor: tone.main }, grown]} /> : null}</View>
            ) : null}
          </View>
          <View style={s.stepWords}>
            <W role="bodyStrong">{step.name}</W>
            <W role="meta" shade="soft">{step.text}</W>
          </View>
        </View>
      ))}
    </Arrive>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: calm.space.wide, paddingBottom: calm.dock.fade + calm.space.near },
  words: { gap: calm.space.near },
  centre: { alignSelf: 'center' },
  start: { alignSelf: 'flex-start' },
  report: { gap: calm.space.tight },
  reportBody: { gap: calm.space.small, padding: calm.space.wide, borderRadius: calm.radius.sheet, borderCurve: 'continuous' },
  steps: { gap: 0 },
  step: { flexDirection: 'row', gap: report.path.gap },
  stepTall: { minHeight: report.path.minRow },
  rail: { width: report.path.dot, alignItems: 'center', paddingTop: calm.space.tight },
  dot: { width: report.path.dot, height: report.path.dot, borderRadius: calm.radius.pill },
  line: { flex: 1, width: report.path.line, marginVertical: calm.space.hair, overflow: 'hidden' },
  lineFill: { width: '100%', height: '100%', transformOrigin: 'top', opacity: report.opacity.passed },
  stepWords: { flex: 1, minWidth: 0, paddingBottom: calm.space.near },
});
