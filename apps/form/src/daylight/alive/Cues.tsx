// The cues as large words, with their number. The first ones stand beside the small person, the rest run under them. A tap on any
// of them edits it right there.
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { cuesFor, nameOf, originalCues, setCues } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Cue } from '../../whole/core/types';
import { Arrive, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { wash } from '../shared/tokens';
import { big, gutter, sizes } from './tokens';
import { Big, Word } from './words';

/** `beside` is the room the small person takes at the top left. */
export function CueList({ id, beside = 0, lit, large, tight, tools = true }: { /** Very little room: the first one stands beside the person, in smaller letters. */ tight?: boolean; /** Shows the ways to change them. */ tools?: boolean; id: string; beside?: number; /** In the workout, read from the floor. */ large?: boolean; /** The one Coach is talking about. */ lit?: string }) {
  const { s, change } = useForm(), styles = useStyles(), { c, calm, width, roomy } = useLook(), type = useInputType('body'), all = cuesFor(s, id), shown = all.map((x, i) => ({ ...x, i })).filter((x) => !x.hidden), [editing, setEditing] = useState<number | null>(null), [words, setWords] = useState(''), own = !!s.cues[id], [high, setHigh] = useState<number[]>([]);
  useEffect(() => { setEditing(null); }, [id]);
  const save = (next: Cue[] | null, text: string) => { setEditing(null); change(text, (f) => setCues(f, id, next)); };
  const done = () => { if (editing === null) return; const text = words.trim(), fresh = editing >= all.length; if (!text || text === all[editing]?.text) { setEditing(null); return; } save(fresh ? [...all, { text, own: true }] : all.map((x, i) => (i === editing ? { text, own: true } : x)), fresh ? 'Cue added.' : 'Cue changed.'); };
  // As many as fit beside the person, at least one.
  const narrowed = beside && (!roomy || tight) ? beside + space.s8 : 0; let used = 0;
  return <View testID="cue-list" style={{ minHeight: beside }}>{[...shown.map((x) => x.i), ...(editing !== null && editing >= all.length ? [editing] : [])].map((i, n) => {
    const cue = all[i], near = narrowed > 0 && used < beside - space.s16, big1 = editing === i; used += high[n] ?? size.target;
    const body = big1 ? <View style={styles.edit}><TextInput testID="cue-input" autoFocus accessibilityLabel={`Cue ${n + 1}`} value={words} multiline onChangeText={setWords} {...type.scaling} style={[type.style, styles.input, { color: c.ink }]} /><View style={styles.row}><Word testID="cue-save" label="Save" onPress={done} />{cue ? <Word testID="cue-hide" tone="soft" label="Take it out" onPress={() => save(all.map((x, k) => (k === i ? { ...x, hidden: true } : x)), 'Cue taken out.')} /> : null}</View></View>
      : <Tap testID={`cue-${n}`} label={`Cue ${n + 1}. ${cue.text}`} hint="Edits it" onPress={() => { setWords(cue.text); setEditing(i); }} style={styles.cue}><Big as={big.unit} cap={1.2} lead={1} tone="action" style={sizes.cueNumber}>{n + 1}</Big><Txt role={large ? 'sectionTitle' : 'bodyStrong'} maxFontSizeMultiplier={tight ? 1 : undefined} style={[styles.words, large || roomy ? null : sizes.cue]}>{cue.text}</Txt></Tap>;
    return <View key={`${i}-${cue?.text}`} onLayout={(e) => { const h = e.nativeEvent.layout.height; setHigh((was) => { if (was[n] === h) return was; const next = [...was]; next[n] = h; return next; }); }} style={[near ? { marginLeft: narrowed } : n === 0 && beside ? { marginTop: beside + space.s8 } : null, lit && lit === cue?.text && styles.lit, { maxWidth: width - gutter * 2 }]}>{calm ? body : <Arrive side={near ? 48 : 0} rise={near ? 0 : 24}>{body}</Arrive>}</View>;
  })}
    {!tools ? null : <View style={[styles.row, styles.foot]}>{editing === null ? <Word testID="cue-add" icon="plus" label="Add a cue" spoken={`Add a cue for ${nameOf(id)}`} onPress={() => { setWords(''); setEditing(all.length); }} /> : null}{own && JSON.stringify(all) !== JSON.stringify(originalCues(id)) && editing === null ? <Word testID="cue-reset" tone="soft" label="Form’s own cues" onPress={() => save(null, 'Back to Form’s own cues.')} /> : null}</View>}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  cue: { flexDirection: 'row', gap: space.s8, minHeight: size.target, paddingVertical: space.s8, alignItems: 'flex-start' }, words: { flex: 1, minWidth: 0 }, lit: { backgroundColor: wash.leafDeep }, row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, foot: { paddingTop: space.s4 },
  edit: { paddingVertical: space.s8, gap: space.s4 }, input: { backgroundColor: wash.leaf, borderRadius: space.s16, padding: space.s12, minHeight: size.target * 1.5, color: c.ink },
}));
