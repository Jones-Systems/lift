// The pause sheet. Pausing is always fine, and it is also the moment to ask for help: feeling unwell, filming that is
// not working, or a question for the coach. Each has a plain, kind answer in the same sheet. No medical advice: only
// stopping, sitting down and asking someone nearby.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { typeStyles } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { LinkAction, T, useFlowEnv, useTextPoints } from '../kit';
import { Land } from './motion';
import { COACH_OPENERS, COACH_OTHER, FILM } from './scanModel';
import { Pill, Sheet, SheetChoice } from './ScanParts';
import { scan } from './scan.tokens';

export type HelpView = 'menu' | 'unwell' | 'today-done' | 'filming' | 'coach' | 'leave' | 'none-yet';

const TITLES: Record<HelpView, string> = {
  menu: 'Paused. Take your time.', unwell: 'Let’s stop here.', 'today-done': 'That’s it for today.', filming: 'No problem.', coach: 'Ask the coach',
  leave: 'Stop filming?', 'none-yet': 'No full rep yet',
};

export function ScanHelp({ view, reps, onView, onCarryOn, onClose, onGuide }: {
  view: HelpView; reps: number; onView: (view: HelpView) => void; onCarryOn: () => void; onClose: () => void; onGuide: () => void;
}) {
  const back = <LinkAction label="Back" icon="arrow-left" tone="ink" onPress={() => onView('menu')} testID="scan-help-back" />;
  return (
    <Sheet key={view === 'menu' ? 'menu' : 'answer'} scrollKey={view} title={TITLES[view]} closeLabel="Carry on filming" onClose={onCarryOn} testID={`scan-help-${view}`}>
      {view === 'menu' ? (
        <>
          <Pill label="Carry on" onPress={onCarryOn} testID="scan-carry-on" />
          <View style={s.choices}>
            <SheetChoice icon="heart" label="I’m not feeling well" onPress={() => onView('unwell')} testID="scan-help-unwell-open" />
            <SheetChoice icon="circle-question-mark" label="The filming isn’t working for me" onPress={() => onView('filming')} testID="scan-help-filming-open" />
            <SheetChoice icon="message-circle" label="Ask the coach" onPress={() => onView('coach')} testID="scan-help-coach-open" />
          </View>
        </>
      ) : null}
      {view === 'unwell' ? (
        <>
          <T>Put the bar back and sit down for a while. If you need help, ask someone near you.</T>
          <T>Nothing is lost. The sets you’ve done are kept.</T>
          <Pill label="Finish for today" onPress={() => onView('today-done')} testID="scan-finish-today" />
          <Pill kind="quiet" label="Carry on when I’m ready" onPress={onCarryOn} />
        </>
      ) : null}
      {view === 'today-done' ? (
        <>
          <T>Your workout is kept as it is. Look after yourself, and come back whenever you like.</T>
          <Pill label="Close" onPress={onClose} testID="scan-today-close" />
        </>
      ) : null}
      {view === 'filming' ? (
        <>
          <T>You can do this set without filming it. It counts just the same.</T>
          <Pill label="Carry on without filming" onPress={onClose} testID="scan-without-film" />
          <Pill kind="quiet" label="See the filming tips again" onPress={onGuide} testID="scan-to-guide" />
          {back}
        </>
      ) : null}
      {view === 'coach' ? <Coach back={back} /> : null}
      {view === 'leave' ? (
        <>
          <T>{reps > 0 ? 'This film won’t be kept. Your set still counts, and you can film another one any time.' : 'Nothing is kept. You can film a set any time.'}</T>
          <Pill label="Keep filming" onPress={onCarryOn} testID="scan-keep-filming" />
          <Pill kind="quiet" label="Stop and close" onPress={onClose} testID="scan-leave" />
        </>
      ) : null}
      {view === 'none-yet' ? (
        <>
          <T>{`Film at least one ${FILM.exercise.toLowerCase()} and your replay will be ready to watch.`}</T>
          <Pill label="Keep filming" onPress={onCarryOn} />
          <Pill kind="quiet" label="Stop and close" onPress={onClose} />
        </>
      ) : null}
    </Sheet>
  );
}

type Line = Readonly<{ id: number; from: 'you' | 'coach'; text: string }>;

/** Three ready questions and always a box for your own. The answers here are samples and say so. */
function Coach({ back }: { back: React.ReactNode }) {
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
    setWaiting(COACH_OPENERS.find((item) => item.ask === words)?.answer ?? COACH_OTHER);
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
  return (
    <>
      {lines.length ? (
        <View style={s.thread} accessibilityLiveRegion="polite" testID="scan-coach-lines">
          {lines.map((item) => (
            <Land key={item.id} playKey={item.id} style={item.from === 'you' ? s.mineRow : s.theirsRow}>
              <View style={[s.bubble, item.from === 'you' ? s.mine : s.theirs]}>
                <T tone={item.from === 'you' ? 'onAction' : 'ink'}>{item.text}</T>
                {item.from === 'coach' ? <T role="caption" tone="secondary">Sample answer</T> : null}
              </View>
            </Land>
          ))}
          {waiting ? <T role="meta" tone="secondary">The coach is writing…</T> : null}
        </View>
      ) : <T tone="secondary">Pick a question, or write your own.</T>}
      {openers.length && !waiting ? (
        <View style={s.openers}>
          {openers.map((item) => (
            <Pressable key={item.ask} accessibilityRole="button" onPress={() => ask(item.ask)} style={({ pressed }) => [s.opener, pressed && s.openerPressed]} testID="scan-coach-opener">
              <T role="bodyStrong">{item.ask}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={[s.field, focused && s.fieldFocused]}>
        <TextInput testID="scan-coach-input" value={text} onChangeText={setText} placeholder="Ask anything" placeholderTextColor={scan.color.secondary}
          accessibilityLabel="Your question for the coach" allowFontScaling={!emulated} selectionColor={scan.color.action} returnKeyType="send"
          onSubmitEditing={() => ask(text)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[typeStyles.body, s.input, points]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send your question" accessibilityState={{ disabled: !text.trim() || !!waiting }} disabled={!text.trim() || !!waiting}
          onPress={() => ask(text)} testID="scan-coach-send" style={[s.send, !text.trim() && s.sendQuiet]}>
          <Icon name="send" color={text.trim() ? scan.color.onAction : scan.color.secondary} />
        </Pressable>
      </View>
      {back}
    </>
  );
}

const s = StyleSheet.create({
  choices: { gap: scan.sheet.tight },
  thread: { gap: scan.sheet.tight },
  mineRow: { alignItems: 'flex-end' },
  theirsRow: { alignItems: 'flex-start' },
  bubble: { maxWidth: scan.sheet.bubbleMax, padding: scan.sheet.bubblePad, borderRadius: scan.sheet.bubble, borderCurve: 'continuous', gap: scan.gap.hair },
  mine: { backgroundColor: scan.color.mine, borderBottomRightRadius: scan.sheet.bubbleTail },
  theirs: { backgroundColor: scan.color.theirs, borderBottomLeftRadius: scan.sheet.bubbleTail },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: scan.sheet.tight },
  opener: {
    minHeight: scan.control.round, justifyContent: 'center', paddingHorizontal: scan.sheet.rowPadX, paddingVertical: scan.sheet.tight,
    borderRadius: scan.sheet.rowRadius, backgroundColor: scan.color.selection,
  },
  openerPressed: { backgroundColor: scan.color.selectionPressed },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: scan.sheet.tight, minHeight: scan.sheet.field + scan.gap.tight, paddingLeft: scan.sheet.rowPadX, paddingRight: scan.gap.hair,
    borderRadius: scan.sheet.rowRadius, borderWidth: scan.control.edge, borderColor: scan.color.control, backgroundColor: scan.color.cut,
  },
  fieldFocused: { borderColor: scan.color.ink, boxShadow: scan.shadow.field },
  input: { flex: 1, minWidth: 0, color: scan.color.ink, paddingVertical: scan.gap.tight },
  send: { width: scan.sheet.send, height: scan.sheet.send, borderRadius: scan.control.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.action },
  sendQuiet: { backgroundColor: scan.color.selection },
});
