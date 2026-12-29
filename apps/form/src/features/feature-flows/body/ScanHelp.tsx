// The pause sheet. Pausing puts the bar back and stops the clock, and it stays paused until "Carry on" is pressed:
// closing the sheet never goes on filming. It is also the moment to ask for help: feeling unwell, a set or a camera
// that is not working out, or a question for the coach. No medical advice: only stopping, sitting down and asking
// someone nearby. Anything that ends the set asks what to do with the reps filmed so far, and then does exactly that.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { coachAnswer, COACH_OPENERS, FILM, filmedText, kgText, LIGHTER, lighterThan, repsText, type Way } from './scanModel';
import { ScanSheet, SheetChoice, VoiceRow } from './ScanParts';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Button, Changed, RoundButton, useGrown, W } from './ui';

const C = tone.color, G = tone.space;

export type HelpView = 'menu' | 'unwell' | 'change' | 'lighter' | 'box' | 'filming' | 'coach' | 'stop' | 'leave' | 'none-yet' | 'closed';

const TITLES: Record<Exclude<HelpView, 'coach'>, string> = {
  menu: 'Paused. Take your time.', unwell: 'Let’s stop here.', change: 'Let’s change something.', lighter: 'Use a lighter weight', box: 'Squat to a box or bench',
  filming: 'About the filming', stop: 'Stop here for now?', leave: 'Stop filming?', 'none-yet': 'No full rep yet', closed: 'That’s all for now.',
};
/** Where Back goes from each answer. */
const BACK: Partial<Record<HelpView, HelpView>> = { unwell: 'menu', change: 'menu', coach: 'menu', lighter: 'change', box: 'change', filming: 'change', stop: 'change' };

export function ScanHelp({ view, reps, way, voice, onView, onCarryOn, onChange, onUnfilmed, onDismiss, onLeave, onGuide }: {
  view: HelpView; reps: number; way: Way; voice: ScanVoice; onView: (view: HelpView) => void; onCarryOn: () => void;
  /** Goes on with a lighter weight, or to a box. */
  onChange: (change: Partial<Pick<Way, 'kg' | 'box'>>) => void;
  /** Goes on with the set and counts it by hand. */
  onUnfilmed: () => void;
  /** Closes the sheet and leaves filming paused. */
  onDismiss: () => void;
  /** Ends the set and keeps this many reps of it. */
  onLeave: (kept: number) => void;
  onGuide: () => void;
}) {
  // On the smallest phone the largest text stops a little earlier, so that what it says and its buttons fit together.
  const { compact, large } = useFlowEnv(), cap = compact && large ? scan.sheet.choiceCap : undefined;
  const [kept, setKept] = useState(0), [kg, setKg] = useState(lighterThan(way.kg));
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
    lighter: kg < way.kg ? <Button on="sheet" label={`Carry on with ${kgText(kg)}`} onPress={() => onChange({ kg })} testID="scan-carry-on" /> : carryOn('Carry on as before'),
    box: way.box ? carryOn('Carry on') : <Button on="sheet" label="Carry on with a box" onPress={() => onChange({ box: true })} testID="scan-carry-on" />,
    filming: (
      <>
        <Button on="sheet" label="Go on without filming" onPress={onUnfilmed} testID="scan-without-film" />
        <Button on="sheet" kind="quiet" label="See the filming tips again" onPress={onGuide} testID="scan-to-guide" />
      </>
    ),
    stop: <>{ends(close)}{carryOn('Carry on', 'word')}</>,
    leave: <>{carryOn('Carry on')}{ends((count) => (count > 0 || reps === 0 ? onLeave(count) : close(0)), false)}</>,
    'none-yet': <>{carryOn('Carry on')}<Button on="sheet" kind="quiet" label="Stop filming" onPress={() => onLeave(0)} testID="scan-stop-drop" /></>,
    closed: <Button on="sheet" label="Close" onPress={() => onLeave(kept)} testID="scan-help-close" />,
  };
  return (
    <ScanSheet key={view} title={view === 'menu' && compact && large ? 'Paused.' : TITLES[view]} testID={`scan-help-${view}`}
      closeLabel={view === 'closed' ? 'Close' : 'Close this and stay paused'} onClose={view === 'closed' ? () => onLeave(kept) : onDismiss}
      footer={footer[view] ?? undefined}>
      {view === 'menu' ? (
        <>
          <W ink="inkSoft" cap={scan.sheet.leadCap}>{compact && large ? filmedText(reps) : `${filmedText(reps)} Nothing is being filmed right now.`}</W>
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
          <W ink="ink" cap={cap}>Put the bar back and sit down for a while. If you need help, ask someone near you.</W>
          {reps > 0 ? <W ink="ink" cap={cap}>{`You’ve filmed ${repsText(reps)}. Keep ${them} to look at another day, or let ${them} go. Either is fine.`}</W> : null}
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
      {view === 'lighter' ? <Weight kg={kg} was={way.kg} onKg={setKg} /> : null}
      {view === 'box' ? <W ink="ink" cap={cap}>Put a steady box or bench behind you. Lower until you just touch it, then stand up again. You always know how far to go.</W> : null}
      {view === 'filming' ? <W ink="ink" cap={cap}>{`Filming is only there to help. Without it you tap once for each rep, and the set counts just the same.${reps > 0 ? ` Your ${reps === 1 ? 'filmed rep is' : `${reps} filmed reps are`} kept.` : ''}`}</W> : null}
      {view === 'stop' ? <W ink="ink" cap={cap}>{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'That’s fine. No reps have been filmed yet.'}</W> : null}
      {view === 'leave' ? <W ink="ink" cap={cap}>{reps > 0 ? `You’ve filmed ${repsText(reps)}. Keep ${them} to look at, or stop without keeping ${them}.` : 'No reps have been filmed yet.'}</W> : null}
      {view === 'none-yet' ? <W ink="ink" cap={cap}>{`Film at least one ${FILM.exercise.toLowerCase()} and your replay will be ready to watch.`}</W> : null}
      {view === 'closed' ? <W ink="ink" cap={cap}>{kept > 0 ? `Your ${repsText(kept)} will be in form review whenever you’d like to look. Take care of yourself.` : reps > 0 ? 'Take care of yourself.' : 'Nothing was filmed. Take care of yourself.'}</W> : null}
      {view === 'closed' && reps > 0 && kept === 0 ? <Changed on="sheet" text={`Your film of ${repsText(reps)} isn’t kept.`} onUndo={() => setKept(reps)} testID="scan-drop-undo" /> : null}
      {back}
    </ScanSheet>
  );
}

/** The new weight, a pair of plates at a time, with what to do at the bar said under it. */
function Weight({ kg, was, onKg }: { kg: number; was: number; onKg: (kg: number) => void }) {
  const off = (was - kg) / 2, least = kg <= LIGHTER.bar, by = (step: number) => onKg(Math.min(was, Math.max(LIGHTER.bar, kg + step)));
  const said = off <= 0 ? 'The same weight as before.' : least ? 'That is the bar on its own.' : `With the bar on the stand, take ${kgText(off)} off each side.`;
  return (
    <>
      <View style={s.dial} testID="scan-weight" accessible={false}>
        <RoundButton icon="minus" on="sheet" label={`${LIGHTER.step} kilograms less`} onPress={() => by(-LIGHTER.step)} testID="scan-weight-less" />
        <W kind="number" ink="ink" center accessibilityLiveRegion="polite" accessibilityLabel={`${kg} kilograms`} style={s.dialNumber} testID="scan-weight-now">{kgText(kg)}</W>
        <RoundButton icon="plus" on="sheet" label={`${LIGHTER.step} kilograms more`} onPress={() => by(LIGHTER.step)} testID="scan-weight-more" />
      </View>
      <W ink="ink" cap={scan.sheet.choiceCap}>{`${said} A lighter set still counts.`}</W>
    </>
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
  // Where the newest question is, from the second one on: the first is already in view.
  const top = useRef(0), [newest, setNewest] = useState<number | undefined>(undefined), questions = lines.filter((item) => item.from === 'you');
  const asking = questions.length > 1 ? questions[questions.length - 1].id : null;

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
    <ScanSheet title="Ask the coach" closeLabel="Close this and stay paused" onClose={onDismiss} testID="scan-help-coach" footer={field} follow={newest}>
      {lines.length ? (
        <View onLayout={({ nativeEvent }) => { top.current = nativeEvent.layout.y; }} style={s.thread} accessibilityLiveRegion="polite" testID="scan-coach-lines">
          {lines.map((item) => (
            <View key={item.id} onLayout={item.id === asking ? ({ nativeEvent }) => setNewest(top.current + nativeEvent.layout.y) : undefined} style={[s.bubble, item.from === 'you' ? s.mine : s.theirs]}>
              <W ink={item.from === 'you' ? 'cream' : 'ink'}>{item.text}</W>
              {item.from === 'coach' ? <W kind="label" ink="inkSoft">Sample answer</W> : null}
            </View>
          ))}
          {waiting ? <W kind="small" ink="inkSoft">The coach is writing…</W> : null}
        </View>
      ) : null}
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
    </ScanSheet>
  );
}

const s = StyleSheet.create({
  dial: { flexDirection: 'row', alignItems: 'center', gap: G.s8 }, dialNumber: { minWidth: scan.dial.width },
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
