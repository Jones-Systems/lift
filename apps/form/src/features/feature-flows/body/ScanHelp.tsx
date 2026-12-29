// The pause sheet. Pausing puts the bar back and stops the clock, and it stays paused until "Carry on" is pressed:
// closing the sheet never goes on filming. It is also the moment to ask for help: feeling unwell, a set or a camera
// that is not working out, or a question for the coach. No medical advice: only stopping, sitting down and asking
// someone nearby. Anything that ends the set asks what to do with the reps filmed so far, and then does exactly that.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { coachAnswer, COACH_OPENERS, FILM, filmedText, repsText } from './scanModel';
import { ScanSheet, SheetChoice, VoiceRow } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, useGrown, W } from './ui';

const C = tone.color, G = tone.space;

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
  const back = upTo ? <Button kind="word" on="sheet" small label="Back" icon="arrow-left" onPress={() => onView(upTo)} testID="scan-help-back" style={s.back} /> : null;
  if (view === 'coach') return <Coach onDismiss={onDismiss} back={back} />;

  const close = (count: number) => { setKept(count); onView('closed'); };
  const them = reps === 1 ? 'it' : 'them';
  const keepText = `Stop and keep ${repsText(reps)}`;
  const carryOn = (label: string, kind: 'main' | 'quiet' | 'word' = 'main') => <Button on="sheet" kind={kind} label={label} onPress={onCarryOn} testID="scan-carry-on" />;
  /** The two honest ways to end a set part-way. `then` runs with the reps the person chose to keep. */
  const ends = (then: (count: number) => void, main = true) => (reps > 0 ? (
    <>
      <Button on="sheet" kind={main ? 'main' : 'quiet'} label={keepText} onPress={() => then(reps)} testID="scan-stop-keep" />
      <Button on="sheet" kind="word" label="Stop without keeping" onPress={() => then(0)} testID="scan-stop-drop" />
    </>
  ) : <Button on="sheet" kind={main ? 'main' : 'quiet'} label="Stop filming" onPress={() => then(0)} testID="scan-stop-drop" />);

  const footer: Record<Exclude<HelpView, 'coach'>, ReactNode> = {
    menu: carryOn('Carry on'),
    unwell: <>{ends(close)}{carryOn('Carry on when I’m ready', 'word')}</>,
    change: null,
    lighter: carryOn('Carry on'),
    box: carryOn('Carry on'),
    filming: (
      <>
        <Button on="sheet" label={reps > 0 ? `Keep ${repsText(reps)}, stop filming` : 'Go on without filming'} onPress={() => onLeave(reps)} testID="scan-without-film" />
        <Button on="sheet" kind="quiet" label="See the filming tips again" onPress={onGuide} testID="scan-to-guide" />
      </>
    ),
    stop: <>{ends(close)}{carryOn('Carry on', 'word')}</>,
    leave: <>{carryOn('Carry on')}{ends(onLeave, false)}</>,
    'none-yet': <>{carryOn('Carry on')}<Button on="sheet" kind="quiet" label="Stop filming" onPress={() => onLeave(0)} testID="scan-stop-drop" /></>,
    closed: <Button on="sheet" label="Close" onPress={() => onLeave(kept)} testID="scan-help-close" />,
  };
  return (
    <ScanSheet key={view} title={TITLES[view]} testID={`scan-help-${view}`}
      closeLabel={view === 'closed' ? 'Close' : 'Close this and stay paused'} onClose={view === 'closed' ? () => onLeave(kept) : onDismiss}
      footer={footer[view] ?? undefined}>
      {view === 'menu' ? (
        <>
          <W ink="inkSoft" cap={scan.sheet.leadCap}>{`${filmedText(reps)} Nothing is being filmed right now.`}</W>
          <View style={s.choices}>
            <SheetChoice icon="heart" label="I’m not feeling well" onPress={() => onView('unwell')} testID="scan-help-unwell-open" />
            <SheetChoice icon="circle-question-mark" label="This isn’t working for me" onPress={() => onView('change')} testID="scan-help-filming-open" />
            <SheetChoice icon="message-circle" label="Ask the coach" onPress={() => onView('coach')} testID="scan-help-coach-open" />
          </View>
          <VoiceRow voice={voice} on="sheet" />
        </>
      ) : null}
      {view === 'unwell' ? (
        <>
          <W ink="ink">Put the bar back and sit down for a while. If you need help, ask someone near you.</W>
          {reps > 0 ? <W ink="ink">{`You’ve filmed ${repsText(reps)}. Keep ${them} to look at another day, or let ${them} go. Either is fine.`}</W> : null}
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
      {view === 'lighter' ? <W ink="ink">With the bar on the stand, take the same amount off each side. A lighter set still counts.</W> : null}
      {view === 'box' ? <W ink="ink">Put a steady box or bench behind you. Lower until you just touch it, then stand up again. You always know how far to go.</W> : null}
      {view === 'filming' ? <W ink="ink">Filming is only there to help. You can do this set without it, and it counts just the same.</W> : null}
      {view === 'stop' ? <W ink="ink">{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'That’s fine. No reps have been filmed yet.'}</W> : null}
      {view === 'leave' ? <W ink="ink">{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'No reps have been filmed yet.'}</W> : null}
      {view === 'none-yet' ? <W ink="ink">{`Film at least one ${FILM.exercise.toLowerCase()} and your replay will be ready to watch.`}</W> : null}
      {view === 'closed' ? <W ink="ink">{kept > 0 ? 'What you filmed is in form review whenever you’d like to look. Take care of yourself.' : 'This film isn’t kept. Take care of yourself.'}</W> : null}
      {back}
    </ScanSheet>
  );
}

type Line = Readonly<{ id: number; from: 'you' | 'coach'; text: string }>;

/** Three ready questions and always a box for your own, which stays in reach at the foot of the sheet. */
function Coach({ back, onDismiss }: { back: ReactNode; onDismiss: () => void }) {
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [text, setText] = useState('');
  const [waiting, setWaiting] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const { emulated } = useFlowEnv(), grown = useGrown('body', 1.8);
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
        <TextInput testID="scan-coach-input" value={text} onChangeText={setText} placeholder="Ask anything" placeholderTextColor={C.inkSoft}
          accessibilityLabel="Your question for the coach" allowFontScaling={!emulated} selectionColor={C.pine} returnKeyType="send"
          onSubmitEditing={() => ask(text)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[s.input, emulated && { fontSize: tone.type.body.size * grown }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send your question" accessibilityState={{ disabled: !ready }} disabled={!ready}
          onPress={() => ask(text)} testID="scan-coach-send" style={[s.send, !text.trim() && s.sendQuiet]}>
          <Icon name="send" color={text.trim() ? C.cream : C.inkSoft} />
        </Pressable>
      </View>
      {back}
    </View>
  );
  return (
    <ScanSheet title="Ask the coach" closeLabel="Close this and stay paused" onClose={onDismiss} testID="scan-help-coach" footer={field} follow={lines.length * 2 + (waiting ? 1 : 0)}>
      {openers.length && !waiting ? (
        <>
          {lines.length ? null : <W ink="inkSoft" cap={scan.sheet.leadCap}>Pick a question, or write your own.</W>}
          <View style={s.openers}>
            {openers.map((item) => (
              <Pressable key={item.ask} accessibilityRole="button" onPress={() => ask(item.ask)} style={({ pressed }) => [s.opener, pressed && s.openerPressed]} testID="scan-coach-opener">
                <W kind="strong" ink="ink">{item.ask}</W>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {lines.length ? (
        <View style={s.thread} accessibilityLiveRegion="polite" testID="scan-coach-lines">
          {lines.map((item) => (
            <View key={item.id} style={[s.bubble, item.from === 'you' ? s.mine : s.theirs]}>
              <W ink={item.from === 'you' ? 'cream' : 'ink'}>{item.text}</W>
              {item.from === 'coach' ? <W kind="label" ink="inkSoft">Sample answer</W> : null}
            </View>
          ))}
          {waiting ? <W kind="small" ink="inkSoft">The coach is writing…</W> : null}
        </View>
      ) : null}
    </ScanSheet>
  );
}

const s = StyleSheet.create({
  actions: { gap: G.s8 }, choices: { gap: G.s8 }, thread: { gap: G.s10 }, back: { alignSelf: 'flex-start', marginLeft: -G.s16 },
  bubble: { maxWidth: scan.sheet.bubbleMost, paddingHorizontal: G.s16, paddingVertical: G.s12, borderRadius: tone.radius.soft, borderCurve: 'continuous', gap: G.s4 },
  mine: { alignSelf: 'flex-end', backgroundColor: C.pine, borderBottomRightRadius: scan.sheet.tail }, theirs: { alignSelf: 'flex-start', backgroundColor: C.sheetLow, borderBottomLeftRadius: scan.sheet.tail },
  openers: { flexDirection: 'row', flexWrap: 'wrap', gap: G.s8 },
  opener: { maxWidth: scan.sheet.openerMost, minHeight: tone.target, justifyContent: 'center', paddingHorizontal: G.s16, paddingVertical: G.s10, borderRadius: tone.radius.sheet, borderCurve: 'continuous', borderWidth: tone.edge, borderColor: C.inkLine }, openerPressed: { opacity: tone.opacityPressed },
  field: { flexDirection: 'row', alignItems: 'center', gap: G.s8, minHeight: scan.sheet.field + G.s8, paddingLeft: G.s20, paddingRight: G.s4, borderRadius: tone.radius.sheet, borderWidth: tone.edge, borderColor: C.inkLine },
  fieldFocused: { borderColor: C.pine },
  input: { flex: 1, minWidth: 0, minHeight: scan.sheet.field, color: C.ink, fontFamily: tone.font.body, fontSize: tone.type.body.size, outlineWidth: 0 },
  send: { width: tone.round, height: tone.round, borderRadius: tone.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: C.pine }, sendQuiet: { backgroundColor: C.sheetLow },
});
