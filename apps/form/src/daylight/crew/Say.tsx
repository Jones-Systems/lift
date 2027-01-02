// Writing and talking, the same everywhere: type it, or talk and watch the line move. What was heard can be tapped and put right before it goes anywhere.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Field, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Wave } from './Live';
import { box, round, wash } from './tokens';

/** While someone talks. This preview plays and records nothing: the words are samples, and it says so. */
export function Hearing({ sample, onDone, send = 'Send', testID }: { sample: string; onDone: (text: string | null) => void; send?: string; testID: string }) {
  const styles = useStyles(), { roomy } = useLook(), all = sample.split(' '), [heard, setHeard] = useState(0), [edit, setEdit] = useState<string | null>(null), text = edit ?? all.slice(0, heard).join(' '), done = heard >= all.length;
  useEffect(() => { if (edit !== null) return undefined; const timer = setInterval(() => setHeard((n) => Math.min(all.length, n + 1)), 420); return () => clearInterval(timer); }, [all.length, edit]);
  return <View testID={`${testID}-hearing`} style={styles.hearing}>
    <View style={styles.top}><Wave still={done || edit !== null || !heard} /><Txt role="meta" tone="soft" accessibilityLiveRegion="polite" style={styles.grow}>{edit !== null ? 'Waiting while you change it.' : done ? 'Got it. Tap the words to change them.' : heard ? 'We can hear you.' : 'We are not hearing anything yet.'}</Txt></View>
    {edit !== null ? <Field hideLabel autoFocus multiline label="What we heard" value={edit} onChangeText={setEdit} testID={`${testID}-words`} /> : <Tap testID={`${testID}-fix`} label={`Change these words: ${text}`} disabled={!done} onPress={() => setEdit(text)}><Txt role={roomy ? 'bodyStrong' : 'sectionTitle'}>{text || ' '}</Txt></Tap>}
    <View style={styles.pair}><Button fill small label={send} testID={`${testID}-heard`} disabled={!text.trim() || !done} onPress={() => onDone(text.trim())} /><Button fill small kind="quiet" label="Type instead" onPress={() => onDone(null)} /></View>
    <Txt role="caption" tone="soft">Sample words. Nothing is recorded.</Txt></View>;
}
/** One line to write in, with a way to talk. */
export function Write({ label, hint, sample, onSend, testID, send = 'Send', add, left }: { label: string; hint?: string; /** What this preview pretends to hear. */ sample: string; onSend: (text: string) => void; testID: string; send?: string; /** Something is added to a list, not sent. */ add?: boolean; left?: React.ReactNode }) {
  const styles = useStyles(), { roomy } = useLook(), [words, setWords] = useState(''), [talking, setTalking] = useState(false), go = (text: string) => { const said = text.trim(); if (!said) return; onSend(said); setWords(''); setTalking(false); };
  if (talking) return <Hearing testID={testID} sample={sample} send={send} onDone={(text) => { if (text) go(text); else setTalking(false); }} />;
  return <View style={styles.write}>{left}<View style={styles.grow}><Field hideLabel label={label} placeholder={roomy ? (add ? 'Add' : 'Write') : hint ?? label} value={words} onChangeText={setWords} onSubmitEditing={() => go(words)} testID={testID} /></View>{words.trim() ? <IconButton icon={add ? 'plus' : 'send'} label={send} testID={`${testID}-send`} onPress={() => go(words)} /> : <IconButton icon="mic" label={`Talk. ${label}`} testID={`${testID}-mic`} onPress={() => setTalking(true)} />}</View>;
}
const useStyles = makeStyles(() => ({
  grow: { flex: 1, minWidth: 0 }, write: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, hearing: { backgroundColor: wash.leafPale, borderRadius: round.field, padding: space.s16, gap: space.s12 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: box.ticks }, pair: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, minHeight: size.buttonSmall },
}));
