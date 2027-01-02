// Cues as the main thing to read, and the same cues changed right where they stand.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { cuesFor, originalCues, setCues } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Cue } from '../../whole/core/types';
import { IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { Act, Big, Link } from './parts';
import { sizes } from './tokens';

/** One cue. Tapping the words starts changing them. */
export function CueLine({ text, onPress, plain, dim }: { text: string; /** Coach is on another one. */ dim?: boolean; onPress?: () => void; /** Smaller, for a row that is not under way. */ plain?: boolean }) {
  const styles = useStyles(), { short, roomy } = useLook();
  const words = <><View style={[styles.dot, plain && styles.dotPlain]} />{plain ? <Txt style={styles.grow}>{text}</Txt> : <Big as={short ? sizes.cueShort : sizes.cue} cap={short ? 1.22 : roomy ? 1.35 : 1.5} tone={dim ? 'soft' : 'ink'} style={[styles.grow, dim && styles.dim]}>{text}</Big>}</>;
  return onPress ? <Tap label={`${text} Change this cue`} onPress={onPress} style={styles.cue}>{words}</Tap> : <View style={styles.cue}>{words}</View>;
}
export function EditCues({ id, onDone }: { id: string; onDone: () => void }) {
  const { s, set, change } = useForm(), styles = useStyles(), { c } = useLook(), type = useInputType('body'), list = cuesFor(s, id), [fresh, setFresh] = useState('');
  const save = (cues: Cue[]) => set((f) => setCues(f, id, cues)), put = (i: number, patch: Partial<Cue>) => save(list.map((x, n) => (n === i ? { ...x, ...patch } : x))), first = (i: number) => save([list[i], ...list.filter((_, n) => n !== i)]);
  const add = () => { const text = fresh.trim(); if (!text || list.some((x) => x.text === text)) return; save([...list, { text, own: true }]); setFresh(''); };
  return <View testID="edit-cues-open" style={styles.edit}>
    {list.map((cue, i) => <View key={i} style={styles.editing}>
      <TextInput accessibilityLabel={`Cue ${i + 1}`} testID={`cue-${i}`} value={cue.text} multiline onChangeText={(text) => put(i, { text })} placeholderTextColor={c.soft} {...type.scaling} style={[type.style, styles.input, cue.hidden && styles.hidden]} />
      {i ? <IconButton bare icon="arrow-up" label={`Read cue ${i + 1} first`} onPress={() => first(i)} /> : null}
      {cue.own ? <IconButton bare icon="trash-2" label={`Delete cue ${i + 1}`} onPress={() => change('Cue deleted.', (f) => setCues(f, id, list.filter((_, n) => n !== i)))} /> : <IconButton bare icon={cue.hidden ? 'eye-off' : 'eye'} label={cue.hidden ? `Show cue ${i + 1}` : `Hide cue ${i + 1}`} onPress={() => put(i, { hidden: !cue.hidden })} />}
    </View>)}
    <View style={styles.editing}><TextInput accessibilityLabel="Add a cue of your own" testID="cue-new" value={fresh} placeholder="Add your own" placeholderTextColor={c.soft} onChangeText={setFresh} onSubmitEditing={add} {...type.scaling} style={[type.style, styles.input]} /><IconButton bare icon="plus" label="Add it" disabled={!fresh.trim()} onPress={add} /></View>
    <View style={styles.row}><Act testID="cues-done" icon="check" label="Done" onPress={() => { add(); onDone(); }} />{s.cues[id] ? <Link label="Back to the originals" testID="original-cues" onPress={() => change('The original cues are back.', (f) => setCues(f, id, originalCues(id).length ? null : []))} /> : null}</View>
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, dim: sizes.dim, cue: { flexDirection: 'row', gap: space.s12 }, dot: { ...sizes.dot, backgroundColor: c.action, marginTop: short ? space.s8 : sizes.cueDotTop }, dotPlain: { marginTop: space.s8 },
  edit: { gap: space.s8 }, editing: { flexDirection: 'row', alignItems: 'center' }, input: { flex: 1, minWidth: 0, color: c.ink, backgroundColor: wash.leafPale, borderRadius: size.small, paddingHorizontal: space.s12, paddingVertical: space.s12 }, hidden: { color: c.soft, textDecorationLine: 'line-through' }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s16, flexWrap: 'wrap' },
}));
