// The panels that come up over a question: urgent help, the microphone, why two days, and keeping something private.
import { StyleSheet, View } from 'react-native';
import { CDC_ADULTS, type Private } from './copy';
import { Fact } from './Insight';
import type { Trouble } from './mic';
import { Answer, Btn, Panel, T, useTalk } from './parts';
import { talkLayout as L, talkSpace as sp, topicColor } from './tokens';

const RED_FLAGS = [
  'Chest pain or pressure, severe or unusual shortness of breath, or fainting',
  'Sudden weakness or numbness in your face, arm or leg, or trouble speaking',
  'New numbness around your groin or buttocks, or new bladder or bowel problems',
  'Severe or unexpected muscle pain, marked weakness, or dark tea- or cola-colored urine',
  'A limb that looks deformed, or is cold, pale or numb',
] as const;
export function UrgentPanel({ onClose }: { onClose: () => void }) {
  const { c } = useTalk();
  return (
    <Panel title="Get help now" onClose={onClose} testID="talk-urgent">
      <T role="strong">Stop exercising and call 911 or go to an emergency department if you have any one of these:</T>
      {RED_FLAGS.map((flag) => <View key={flag} style={s.flag}><View style={[s.flagDot, { backgroundColor: c.carefulInk }]} /><T style={s.fill}>{flag}</T></View>)}
      <T role="small" color={c.soft}>form can’t assess symptoms. If you’re unsure, contact a clinician.</T>
    </Panel>
  );
}

export function MicPanel({ onOk, onClose }: { onOk: () => void; onClose: () => void }) {
  return (
    <Panel title="Answer out loud?" onClose={onClose} testID="talk-mic-consent"
      actions={<><Btn label="OK, listen" icon="mic" onPress={onOk} testID="talk-mic-ok" /><Btn kind="quiet" label="I’d rather type or tap" onPress={onClose} testID="talk-mic-no" /></>}>
      <T>Your phone will ask to use the microphone and speech recognition. When available, your words become text right on your device.</T>
      <T>form doesn’t keep a recording. You see the words, you can change them, and nothing is used until you tap Next.</T>
    </Panel>
  );
}

export function PrivatePanel({ about, onLeave, onClose }: { about: Private; onLeave: () => void; onClose: () => void }) {
  return (
    <Panel title={about.title} onClose={onClose} testID="talk-private-panel"
      actions={<><Btn label="Leave it out" onPress={onLeave} testID="talk-private-yes" /><Btn kind="second" label={about.back} onPress={onClose} testID="talk-private-no" /></>}>
      <T>{about.body}</T>
      <T>You can add it at any time.</T>
    </Panel>
  );
}

export function EnoughPanel({ onClose }: { onClose: () => void }) {
  const { c } = useTalk();
  return (
    <Panel title="How much is enough?" onClose={onClose} testID="talk-enough" actions={<Btn kind="second" label="Back to my days" onPress={onClose} testID="talk-enough-back" />}>
      <Fact text="Health guidelines for adults include strength work on at least two days a week." source={CDC_ADULTS} />
      <T>That’s a target to build towards, not a rule for starting. One day is better than none.</T>
      <T>More isn’t always better. Muscles recover between workouts, which is why we suggest at least two days of rest each week.</T>
      <T role="small" color={c.soft}>General information, not medical advice.</T>
    </Panel>
  );
}

const STATES: readonly (readonly [Trouble, string])[] = [['none', 'Working: the sample voice speaks'], ['silent', 'On, but nobody is heard'], ['muted', 'Muted by a call or another app'], ['refused', 'Turned off in Settings']];
/** Only in this preview: the real app reads these from the phone. */
export function MicStatesPanel({ trouble, onPick, onClose }: { trouble: Trouble; onPick: (t: Trouble) => void; onClose: () => void }) {
  return (
    <Panel title="Preview: microphone states" onClose={onClose} testID="talk-mic-states">
      <T>This preview uses a sample voice. Choose what the microphone should do, to see how each one looks.</T>
      <View style={s.states} accessibilityRole="radiogroup">{STATES.map(([id, label], i) => <Answer key={id} index={i} label={label} on={trouble === id} testID={`talk-mic-${id}`} onPress={() => onPick(id)} />)}</View>
    </Panel>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  flag: { flexDirection: 'row', gap: sp.md, alignItems: 'flex-start' },
  flagDot: { width: sp.sm, height: sp.sm, borderRadius: sp.xs, marginTop: sp.sm },
  states: { gap: sp.sm, maxWidth: L.maxWidth },
});
