// The pause sheet. Pausing puts the bar back and stops the clock, and it stays paused until "Carry on" is pressed:
// closing the sheet never goes on filming. It is also the moment to ask for help: feeling unwell, a set or a camera
// that is not working out, or a question for the coach. No medical advice: only stopping, sitting down and asking
// someone nearby. Anything that ends the set asks what to do with the reps filmed so far, and then does exactly that.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { typeStyles } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { LinkAction, T, useFlowEnv, useTextPoints } from '../kit';
import { coachAnswer, COACH_OPENERS, FILM, filmedText, repsText } from './scanModel';
import { Pill, Sheet, SheetChoice, VoiceRow } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';

export type HelpView = 'menu' | 'unwell' | 'change' | 'lighter' | 'box' | 'filming' | 'coach' | 'stop' | 'leave' | 'none-yet' | 'closed';

const TITLES: Record<Exclude<HelpView, 'coach'>, string> = {
  menu: 'Paused. Take your time.', unwell: 'Let’s stop here.', change: 'Let’s change something.', lighter: 'Use a lighter weight', box: 'Squat to a box or bench',
  filming: 'About the filming', stop: 'Stop here for now?', leave: 'Stop filming?', 'none-yet': 'No full rep yet', closed: 'That’s all for now.',
};
/** Where Back goes from each answer. */
const BACK: Partial<Record<HelpView, HelpView>> = { unwell: 'menu', change: 'menu', coach: 'menu', lighter: 'change', box: 'change', filming: 'change', stop: 'change' };

export function ScanHelp({ view, reps, voice, onView, onCarryOn, onDismiss, onLeave, onGuide }: {
  view: HelpView; reps: number; voice: ScanVoice; onView: (view: HelpView) => void; onCarryOn: () => void;
  /** Closes the sheet and leaves filming paused. */
  onDismiss: () => void;
  /** Ends the set and keeps this many reps of it. */
  onLeave: (kept: number) => void;
  onGuide: () => void;
}) {
  const [kept, setKept] = useState(0);
  const upTo = BACK[view];
  const back = upTo ? <LinkAction label="Back" icon="arrow-left" tone="ink" onPress={() => onView(upTo)} testID="scan-help-back" /> : null;
  if (view === 'coach') return <Coach onDismiss={onDismiss} back={back} />;

  const close = (count: number) => { setKept(count); onView('closed'); };
  const them = reps === 1 ? 'it' : 'them';
  const keepText = `Stop and keep ${repsText(reps)}`;
  const carryOn = (label: string, kind: 'main' | 'quiet' | 'bare' = 'main') => <Pill kind={kind} label={label} onPress={onCarryOn} testID="scan-carry-on" />;
  /** The two honest ways to end a set part-way. `then` runs with the reps the person chose to keep. */
  const ends = (then: (count: number) => void, main = true) => (reps > 0 ? (
    <>
      <Pill kind={main ? 'main' : 'quiet'} label={keepText} onPress={() => then(reps)} testID="scan-stop-keep" />
      <Pill kind="bare" label="Stop without keeping" onPress={() => then(0)} testID="scan-stop-drop" />
    </>
  ) : <Pill kind={main ? 'main' : 'quiet'} label="Stop filming" onPress={() => then(0)} testID="scan-stop-drop" />);

  const footer: Record<Exclude<HelpView, 'coach'>, React.ReactNode> = {
    menu: carryOn('Carry on'),
    unwell: <>{ends(close)}{carryOn('Carry on when I’m ready', 'bare')}</>,
    change: null,
    lighter: carryOn('Carry on'),
    box: carryOn('Carry on'),
    filming: (
      <>
        <Pill label={reps > 0 ? `Keep ${repsText(reps)}, stop filming` : 'Go on without filming'} onPress={() => onLeave(reps)} testID="scan-without-film" />
        <Pill kind="quiet" label="See the filming tips again" onPress={onGuide} testID="scan-to-guide" />
      </>
    ),
    stop: <>{ends(close)}{carryOn('Carry on', 'bare')}</>,
    leave: <>{carryOn('Carry on')}{ends(onLeave, false)}</>,
    'none-yet': <>{carryOn('Carry on')}<Pill kind="quiet" label="Stop filming" onPress={() => onLeave(0)} testID="scan-stop-drop" /></>,
    closed: <Pill label="Close" onPress={() => onLeave(kept)} testID="scan-help-close" />,
  };
  return (
    <Sheet key={view === 'menu' ? 'menu' : 'answer'} scrollKey={view} title={TITLES[view]} testID={`scan-help-${view}`}
      closeLabel={view === 'closed' ? 'Close' : 'Close this and stay paused'} onClose={view === 'closed' ? () => onLeave(kept) : onDismiss}
      footer={footer[view] ? <View style={s.actions}>{footer[view]}</View> : undefined}>
      {view === 'menu' ? (
        <>
          <T tone="secondary">{`${filmedText(reps)} Nothing is being filmed right now.`}</T>
          <View style={s.choices}>
            <SheetChoice icon="heart" label="I’m not feeling well" onPress={() => onView('unwell')} testID="scan-help-unwell-open" />
            <SheetChoice icon="circle-question-mark" label="This isn’t working for me" onPress={() => onView('change')} testID="scan-help-filming-open" />
            <SheetChoice icon="message-circle" label="Ask the coach" onPress={() => onView('coach')} testID="scan-help-coach-open" />
          </View>
          <VoiceRow voice={voice} />
        </>
      ) : null}
      {view === 'unwell' ? (
        <>
          <T>Put the bar back and sit down for a while. If you need help, ask someone near you.</T>
          {reps > 0 ? <T>{`You’ve filmed ${repsText(reps)}. Keep ${them} to look at another day, or let ${them} go. Either is fine.`}</T> : null}
        </>
      ) : null}
      {view === 'change' ? (
        <View style={s.choices}>
          <SheetChoice label="Use a lighter weight" onPress={() => onView('lighter')} testID="scan-help-lighter-open" />
          <SheetChoice label="Squat to a box or bench" onPress={() => onView('box')} testID="scan-help-box-open" />
          <SheetChoice label="It’s the filming" onPress={() => onView('filming')} testID="scan-help-camera-open" />
          <SheetChoice label="Stop here for now" onPress={() => onView('stop')} testID="scan-help-stop-open" />
        </View>
      ) : null}
      {view === 'lighter' ? <T>With the bar on the stand, take the same amount off each side. A lighter set still counts.</T> : null}
      {view === 'box' ? <T>Put a steady box or bench behind you. Lower until you just touch it, then stand up again. You always know how far to go.</T> : null}
      {view === 'filming' ? <T>Filming is only there to help. You can do this set without it, and it counts just the same.</T> : null}
      {view === 'stop' ? <T>{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'That’s fine. No reps have been filmed yet.'}</T> : null}
      {view === 'leave' ? <T>{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'No reps have been filmed yet.'}</T> : null}
      {view === 'none-yet' ? <T>{`Film at least one ${FILM.exercise.toLowerCase()} and your replay will be ready to watch.`}</T> : null}
      {view === 'closed' ? <T>{kept > 0 ? 'What you filmed is in form review whenever you’d like to look. Take care of yourself.' : 'This film isn’t kept. Take care of yourself.'}</T> : null}
      {back}
    </Sheet>
  );
}

type Line = Readonly<{ id: number; from: 'you' | 'coach'; text: string }>;

/** Three ready questions and always a box for your own, which stays in reach at the foot of the sheet. */
function Coach({ back, onDismiss }: { back: React.ReactNode; onDismiss: () => void }) {
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const points = useTextPoints('body');
  const { emulated } = useFlowEnv();
  const next = useRef(1);

  const ask = (question: string) => {
    const words = question.trim();
    if (!words || waiting) return;
    haptic('light');
    setText('');
    setLines((now) => [...now, { id: next.current++, from: 'you', text: words }]);
    setWaiting(coachAnswer(words));
  };
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => {
      setLines((now) => [...now, { id: next.current++, from: 'coach', text: waiting }]);
      setWaiting(null);
      haptic('selection');
    }, scan.motion.replyMs);
    return () => clearTimeout(timer);
  }, [waiting]);

  const asked = new Set(lines.map((item) => item.text));
  const openers = COACH_OPENERS.filter((item) => !asked.has(item.ask));
  const ready = !!text.trim() && !waiting;
  const field = (
    <View style={s.actions}>
      <View style={[s.field, focused && s.fieldFocused]}>
        <TextInput testID="scan-coach-input" value={text} onChangeText={setText} placeholder="Ask anything" placeholderTextColor={scan.color.secondary}
          accessibilityLabel="Your question for the coach" allowFontScaling={!emulated} selectionColor={scan.color.action} returnKeyType="send"
          onSubmitEditing={() => ask(text)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[typeStyles.body, s.input, points]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send your question" accessibilityState={{ disabled: !ready }} disabled={!ready}
          onPress={() => ask(text)} testID="scan-coach-send" style={[s.send, !text.trim() && s.sendQuiet]}>
          <Icon name="send" color={text.trim() ? scan.color.onAction : scan.color.secondary} />
        </Pressable>
      </View>
      {back}
    </View>
  );
  return (
    <Sheet key="coach" title="Ask the coach" closeLabel="Close this and stay paused" onClose={onDismiss} testID="scan-help-coach" footer={field} follow={lines.length * 2 + (waiting ? 1 : 0)}>
      {openers.length && !waiting ? (
        <>
          {lines.length ? null : <T tone="secondary">Pick a question, or write your own.</T>}
          <View style={s.openers}>
            {openers.map((item) => (
              <Pressable key={item.ask} accessibilityRole="button" onPress={() => ask(item.ask)} style={({ pressed }) => [s.opener, pressed && s.openerPressed]} testID="scan-coach-opener">
                <T role="bodyStrong">{item.ask}</T>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {lines.length ? (
        <View style={s.thread} accessibilityLiveRegion="polite" testID="scan-coach-lines">
          {lines.map((item) => (
            <View key={item.id} style={[s.bubble, item.from === 'you' ? s.mine : s.theirs]}>
              <T tone={item.from === 'you' ? 'onAction' : 'ink'}>{item.text}</T>
              {item.from === 'coach' ? <T role="caption" tone="secondary">Sample answer</T> : null}
            </View>
          ))}
          {waiting ? <T role="meta" tone="secondary">The coach is writing…</T> : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  actions: { gap: scan.sheet.tight },
  choices: { gap: scan.sheet.tight },
  thread: { gap: scan.sheet.tight },
  bubble: { maxWidth: scan.sheet.bubbleMax, padding: scan.sheet.bubblePad, borderRadius: scan.sheet.bubble, borderCurve: 'continuous', gap: scan.gap.hair },
  mine: { alignSelf: 'flex-end', backgroundColor: scan.color.mine, borderBottomRightRadius: scan.sheet.bubbleTail },
  theirs: { alignSelf: 'flex-start', backgroundColor: scan.color.theirs, borderBottomLeftRadius: scan.sheet.bubbleTail },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: scan.sheet.tight },
  opener: {
    maxWidth: scan.sheet.openerMax, minHeight: scan.control.round, justifyContent: 'center', paddingHorizontal: scan.sheet.rowPadX, paddingVertical: scan.sheet.tight,
    borderRadius: scan.sheet.rowRadius, backgroundColor: scan.color.selection,
  },
  openerPressed: { backgroundColor: scan.color.selectionPressed },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: scan.sheet.tight, minHeight: scan.sheet.field + scan.gap.tight, paddingLeft: scan.sheet.rowPadX, paddingRight: scan.gap.hair,
    borderRadius: scan.sheet.rowRadius, borderWidth: scan.control.edge, borderColor: scan.color.control, backgroundColor: scan.color.cut,
  },
  fieldFocused: { borderColor: scan.color.ink, boxShadow: scan.shadow.field },
  input: { flex: 1, minWidth: 0, minHeight: scan.sheet.field, color: scan.color.ink, paddingVertical: scan.gap.tight, ...scan.sheet.plainInput },
  send: { width: scan.sheet.send, height: scan.sheet.send, borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.action },
  sendQuiet: { backgroundColor: scan.color.selection },
});
