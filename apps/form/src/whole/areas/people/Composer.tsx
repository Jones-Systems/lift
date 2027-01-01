// Writing and talking, the same everywhere someone can answer in their own words: Coach, a group, a trainer, first launch.
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, ScrollView, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Button, Buttons, Field, Icon, Tap, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useInputType } from '../../../variants/a/theme';
import { sizes } from './tokens';

/** One line to type in. The microphone becomes Send as soon as there are words. */
export function Composer({ value, onChange, onSend, onTalk, label, placeholder = label, testID = 'composer', leading, focus }: {
  value: string; onChange: (words: string) => void; onSend: (words: string) => void; /** Opens the talking view. Left out, there is no microphone. */ onTalk?: () => void;
  label: string; placeholder?: string; testID?: string; /** A control before the words. */ leading?: ReactNode; /** Ready to type at once. */ focus?: boolean;
}) {
  const styles = useStyles(), words = value.trim(), send = () => { if (words) onSend(words); };
  return <View style={styles.composer}>{leading}
    <View style={styles.grow}><Field hideLabel label={label} placeholder={placeholder} value={value} onChangeText={onChange} onSubmitEditing={send} submitBehavior="submit" returnKeyType="send" autoFocus={focus} testID={`${testID}-input`} style={styles.input} /></View>
    {words || !onTalk ? <Tap testID={`${testID}-send`} label="Send" disabled={!words} onPress={send} style={[styles.round, !words && styles.off]}><Icon name="send" tone="onAction" /></Tap> : <Tap testID={`${testID}-mic`} label="Talk" hint="Opens the talking view" onPress={onTalk} style={styles.round}><Icon name="mic" tone="onAction" /></Tap>}
  </View>;
}

const BARS = 32, TICK = 90;
/**
 * The talking view. It says in words whether someone is heard, shows their voice as it comes in and the words as they are
 * picked up. Tap the words to fix them; listening waits until that is done. Nothing is sent until someone taps Send.
 * In this prototype no microphone opens and nothing is recorded: `sample` stands in for a voice, and no sample means silence.
 */
export function Talking({ sample, onSend, onClose, sendLabel = 'Send', testID = 'composer' }: { sample: string; onSend: (words: string) => void; onClose: () => void; sendLabel?: string; testID?: string }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), snug = roomy || narrow, said = sample.split(' ').filter(Boolean);
  const [heard, setHeard] = useState(0), [words, setWords] = useState(''), [fixing, setFixing] = useState(false), [silent, setSilent] = useState(false), [round, setRound] = useState(0), input = useRef<TextInput>(null), room = useRef<ScrollView>(null);
  const done = heard >= said.length, listening = !fixing && !silent;
  useEffect(() => { if (!listening || !said.length || done) return undefined; const timer = setTimeout(() => { setWords((was) => `${was}${was ? ' ' : ''}${said[heard]}`); setHeard(heard + 1); }, heard ? 330 : 1300); return () => clearTimeout(timer); }, [done, heard, listening, said]);
  useEffect(() => { if (!listening || said.length) return undefined; const timer = setTimeout(() => setSilent(true), 2600); return () => clearTimeout(timer); }, [listening, round, said.length]);
  const title = silent ? 'We are not hearing anything' : fixing ? 'Paused while you fix it' : heard ? 'We can hear you' : 'Listening';
  const help = silent ? 'Hold the phone closer, and check that nothing covers the microphone.' : fixing ? 'Type over any word.' : heard ? 'Tap your words to fix them.' : 'Say what you need, in your own words.';
  const sampleNote = <Txt role="caption" tone="soft">Sample words in this preview. Nothing is recorded.</Txt>;
  return <View testID={`${testID}-talking`} style={styles.talking}>
    <View accessibilityLiveRegion="polite" style={styles.status}><View style={[styles.dot, heard > 0 && listening && styles.dotOn, silent && styles.dotCare]} /><View style={styles.grow}><Txt role="bodyStrong" tone={silent ? 'care' : heard && listening ? 'action' : 'ink'}>{title}</Txt></View></View>
    <ScrollView ref={room} style={styles.room} contentContainerStyle={styles.inside} keyboardShouldPersistTaps="handled" onContentSizeChange={() => { if (heard) room.current?.scrollToEnd({ animated: false }); }}><Txt role="meta" tone="soft" accessibilityLiveRegion="polite">{help}</Txt>{roomy ? sampleNote : null}
    <Wave level={listening && heard > 0 && !done ? 1 : 0} heard={said.length ? heard / said.length : 0} />
    {silent ? null : <Words ref={input} testID={`${testID}-words`} label="Your words" role="sectionTitle" least={sizes.talkWords} editable={heard > 0 || fixing} value={words} onChange={setWords} onFocus={() => setFixing(true)} onBlur={() => setFixing(false)} placeholder="Your words show here" />}
      {roomy ? null : sampleNote}</ScrollView>
    {silent ? <Buttons><Button fill label="Try again" testID={`${testID}-again`} onPress={() => { setSilent(false); setRound(round + 1); }} /><Button fill kind="quiet" label={snug ? 'Type' : 'Type instead'} testID={`${testID}-type`} onPress={onClose} style={styles.light} /></Buttons>
      : <View style={styles.talkEnd}>{fixing ? <Button fill kind="quiet" icon={snug ? undefined : 'mic'} label={snug ? 'Talk' : 'Keep talking'} testID={`${testID}-keep`} onPress={() => input.current?.blur()} style={styles.light} /> : <Button fill kind="quiet" label={snug ? 'Type' : 'Type instead'} testID={`${testID}-type`} onPress={onClose} style={styles.light} />}<Button fill icon={snug ? undefined : 'send'} label={sendLabel} testID={`${testID}-heard`} disabled={!words.trim()} onPress={() => onSend(words.trim())} /></View>}
  </View>;
}
/** Words that can be changed right where they are read. The box is as tall as the words. */
export function Words({ value, onChange, label, role = 'body', least, ref, ...rest }: Omit<TextInputProps, 'value' | 'onChange' | 'role' | 'ref'> & { value: string; onChange: (words: string) => void; label: string; role?: 'body' | 'sectionTitle'; least?: ViewStyle; ref?: Ref<TextInput> }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType(role);
  return <View style={[styles.wordsBox, least]}><Txt aria-hidden accessibilityElementsHidden importantForAccessibility="no" role={role} style={styles.twin}>{`${value || rest.placeholder || ' '}\u200b`}</Txt>
    <TextInput ref={ref} accessibilityLabel={label} multiline value={value} onChangeText={onChange} placeholderTextColor={c.soft} {...type.scaling} {...rest} style={[type.style, styles.words]} /></View>;
}
/** The voice as it comes in, newest at the right. With less motion it fills from the left as words are heard. */
function Wave({ level, heard }: { level: number; heard: number }) {
  const styles = useStyles(), { calm } = useLook(), [bars] = useState(() => Array.from({ length: BARS }, () => new Animated.Value(0))), past = useRef<number[]>(Array.from({ length: BARS }, () => 0));
  useEffect(() => {
    if (calm) return undefined; let n = 0;
    const timer = setInterval(() => {
      n += 1; const now = level ? 0.2 + Math.abs(Math.sin(n * 0.9) * Math.sin(n * 0.37 + 1)) * 0.8 : 0;
      if (!now && past.current.every((x) => !x)) return;
      past.current = [...past.current.slice(1), now]; bars.forEach((bar, i) => bar.setValue(past.current[i]));
    }, TICK);
    return () => clearInterval(timer);
  }, [bars, calm, level]);
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.wave}>{bars.map((bar, i) => calm
    ? <View key={i} style={[styles.bar, { height: sizes.waveLow + (i / BARS < heard ? Math.abs(Math.sin(i * 1.7)) * (sizes.waveHigh - sizes.waveLow) * 0.8 : 0) }]} />
    : <Animated.View key={i} style={[styles.bar, { height: bar.interpolate({ inputRange: [0, 1], outputRange: [sizes.waveLow, sizes.waveHigh] }) }]} />)}</View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, composer: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, input: { minHeight: sizes.mic.height, borderRadius: size.radius, paddingHorizontal: space.s20 }, round: { ...sizes.mic, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, off: { backgroundColor: c.soft, ...sizes.off },
  talking: { backgroundColor: c.stage, borderRadius: size.radius, padding: short ? space.s16 : space.s20, gap: space.s12, flexShrink: 1 }, room: { flexGrow: 0, flexShrink: 1 }, inside: { gap: space.s12 }, status: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, dot: { ...sizes.dot, backgroundColor: c.soft, marginTop: space.s8 }, dotOn: { backgroundColor: c.action }, dotCare: { backgroundColor: c.care },
  wordsBox: { justifyContent: 'center' }, twin: { opacity: 0 }, words: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, color: c.ink, padding: 0, textAlignVertical: 'top' as const, overflow: 'hidden' }, light: { backgroundColor: c.panel }, talkEnd: { flexDirection: 'row', gap: space.s12 },
  wave: { flexDirection: 'row', alignItems: 'center', ...sizes.wave }, bar: { flex: 1, ...sizes.waveBar, backgroundColor: c.action },
}));
