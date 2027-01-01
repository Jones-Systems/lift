// Someone's own cues. Tap the words to change them right there. The open one can move, or go.
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../../variants/a/theme';
import { cuesFor, nameOf, setCues } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Cue, Params } from '../../core/types';
import { Button, IconButton, SheetBody, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';

export function Cues({ p }: { p: Params }) {
  const { s, change, set, back } = useForm(), styles = useStyles(), { roomy } = useLook(), [words, setWords] = useState(''), [open, setOpen] = useState<number | null>(null), was = useRef(''), list = cuesFor(s, p.id), edited = !!s.cues[p.id], shown = list.filter((x) => !x.hidden).length;
  const save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), put = (i: number, next: Partial<Cue>) => save(list.map((x, n) => (n === i ? { ...x, ...next } : x)));
  const shift = (i: number, by: -1 | 1) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next); setOpen(i + by); };
  const add = () => { const text = words.trim(); if (!text) return; if (!list.some((x) => x.text === text)) save([...list, { text, own: true }]); setWords(''); };
  const out = (i: number) => change('Cue deleted.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i)));
  // A cue left empty goes back to what it said, and one of your own goes away.
  const left = (i: number) => { const x = list[i]; if (!x) return; if (x.text.trim()) { if (x.text !== x.text.trim()) put(i, { text: x.text.trim() }); } else if (x.own) out(i); else put(i, { text: was.current }); };
  return <SheetBody testID="cues-sheet" footer={<Button label="Done" testID="cues-done" onPress={back} />}>
    <Txt tone="soft">{`What you read during ${nameOf(p.id).toLowerCase()}. Tap one to change its words or move it.`}</Txt>
    <View style={styles.list}>{list.map((cue, i) => { const on = open === i, n = i + 1; return <View key={i} testID={`cue-${i}`} style={[styles.cue, i > 0 && styles.hair, on && styles.open]}>
      <View style={styles.row}><Words label={`Cue ${n}`} testID={`cue-words-${i}`} value={cue.text} faint={!!cue.hidden} onChangeText={(text) => put(i, { text })} onFocus={() => { was.current = cue.text; setOpen(i); }} onBlur={() => left(i)} />
        <IconButton bare icon={cue.hidden ? 'eye-off' : 'eye'} tone={cue.hidden ? 'soft' : 'action'} testID={`cue-show-${i}`} label={cue.hidden ? `Cue ${n} is hidden. Show it` : `Hide cue ${n}`} onPress={() => put(i, { hidden: !cue.hidden })} /></View>
      {on ? <View style={[styles.tools, roomy && styles.toolsTall]}><Button small kind="quiet" icon="arrow-up" label="Earlier" testID={`cue-up-${i}`} disabled={!i} onPress={() => shift(i, -1)} /><Button small kind="quiet" icon="arrow-down" label="Later" testID={`cue-down-${i}`} disabled={i === list.length - 1} onPress={() => shift(i, 1)} />{cue.own ? <Button small kind="stop" icon="trash-2" label="Delete" testID={`cue-out-${i}`} onPress={() => { setOpen(null); out(i); }} /> : null}</View> : cue.hidden ? <Txt role="caption" tone="soft" style={styles.note}>Hidden</Txt> : null}</View>; })}
      <View style={[styles.cue, list.length > 0 && styles.hair]}><View style={styles.row}><Words label="Add your own cue" testID="cue-new" placeholder="Add your own" value={words} onChangeText={setWords} onFocus={() => setOpen(null)} onSubmitEditing={add} />{words.trim() ? <Button small label="Add" testID="cue-add" onPress={add} /> : null}</View></View>
    </View>
    {shown ? null : <Txt tone="soft">Nothing will show during the set. Tap an eye to bring one back.</Txt>}
    {edited ? <Button kind="plain" icon="rotate-ccw" label="Back to the originals" testID="original-cues" onPress={() => { setOpen(null); change('The original cues are back.', (f) => setCues(f, p.id, null)); }} /> : null}
  </SheetBody>;
}
/** Words you can change where they stand. It grows with what is in it. */
function Words({ label, faint, ...rest }: { label: string; faint?: boolean; testID: string; value: string; placeholder?: string; onChangeText: (text: string) => void; onFocus?: () => void; onBlur?: () => void; onSubmitEditing?: () => void }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('bodyStrong'), [tall, setTall] = useState(0);
  return <TextInput accessibilityLabel={label} multiline numberOfLines={1} submitBehavior="blurAndSubmit" placeholderTextColor={c.soft} {...type.scaling} {...rest} onContentSizeChange={(e) => setTall(Math.ceil(e.nativeEvent.contentSize.height))} style={[type.style, styles.words, faint && styles.faint, tall ? { height: Math.max(size.target, tall) } : null]} />;
}
const useStyles = makeStyles(({ c }) => ({
  list: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, overflow: 'hidden' }, cue: { paddingLeft: space.s16, paddingRight: space.s8, paddingVertical: space.s4 }, hair: { borderTopWidth: size.line, borderTopColor: c.line }, open: { backgroundColor: c.chosen },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, words: { flex: 1, minHeight: size.target, color: c.ink, paddingVertical: space.s12, paddingHorizontal: 0 }, faint: { color: c.soft }, tools: { flexDirection: 'row', gap: space.s8, paddingBottom: space.s8 }, toolsTall: { flexDirection: 'column' }, note: { paddingBottom: space.s8 },
}));
