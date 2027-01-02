// Cues to read from a step away. A tap on the words changes them right where they stand.
import { useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { cuesFor, nameOf, setCues } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Cue, Params } from '../../whole/core/types';
import { Arrive, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useCues } from '../shared/training/useCues';
import { Big, Word } from './parts';
import { k, sizes, tone } from './tokens';

export function CueList({ id, lit, plain }: { id: string; /** The one Coach is on. */ lit?: string; /** Smaller, for a page that is not a set. */ plain?: boolean }) {
  const { s, set, change } = useForm(), styles = useStyles(), { c, short, roomy } = useLook(), type = useInputType('body'), [open, setOpen] = useState<number | null>(null), [fresh, setFresh] = useState<string | null>(null), was = useRef(''), list = cuesFor(s, id);
  const save = (cues: Cue[]) => set((f) => setCues(f, id, cues)), put = (i: number, patch: Partial<Cue>) => save(list.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const close = () => { const i = open; setOpen(null); if (i === null || !list[i]) return; const text = list[i].text.trim(); if (!text) { if (list[i].own) save(list.filter((_, n) => n !== i)); else put(i, { text: was.current }); } else if (text !== list[i].text) put(i, { text }); };
  const add = () => { const text = (fresh ?? '').trim(); if (text && !list.some((x) => x.text === text)) save([...list, { text, own: true }]); setFresh(null); };
  const first = (i: number) => { save([list[i], ...list.filter((_, n) => n !== i)]); setOpen(null); };
  return <View testID="cue-list">{list.map((cue, i) => open === i ? <View key={i} style={[styles.cue, i > 0 && styles.hair]}>
    <TextInput autoFocus multiline testID={`cue-words-${i}`} accessibilityLabel={`Cue ${i + 1}`} value={cue.text} onChangeText={(text) => put(i, { text })} placeholderTextColor={c.soft} {...type.scaling} style={[type.style, styles.input]} />
    <View style={styles.tools}><Word testID="cue-save" icon="check" label="Done" onPress={close} />{i ? <Word testID={`cue-first-${i}`} tone="ink" label="Put first" onPress={() => first(i)} /> : null}{cue.own ? <Word testID={`cue-out-${i}`} tone="stop" label="Delete" onPress={() => { setOpen(null); change('Cue deleted.', (f) => setCues(f, id, list.filter((_, n) => n !== i))); }} /> : <Word testID={`cue-hide-${i}`} tone="ink" label={cue.hidden ? 'Show it' : 'Hide it'} onPress={() => { setOpen(null); change(cue.hidden ? 'Cue is back.' : 'Cue hidden.', (f) => setCues(f, id, list.map((x, n) => (n === i ? { ...x, hidden: !x.hidden } : x)))); }} />}</View></View>
    : <Tap key={i} testID={`cue-${i}`} label={`${cue.text}${cue.hidden ? ' Hidden.' : ''}`} hint="Tap to change the words" onPress={() => { close(); was.current = cue.text; setOpen(i); }} down={styles.down} style={[styles.cue, i > 0 && styles.hair, (cue.hidden || (!!lit && lit !== cue.text)) && sizes.dim]}>
      {plain ? <Txt>{cue.text}</Txt> : <Big as={short ? sizes.cueNarrow : sizes.cue} cap={short ? 1.2 : roomy ? k.cue : k.words} style={sizes.half}>{cue.text}</Big>}</Tap>)}
    {fresh === null ? <View style={styles.tools}><Word testID="cue-new" icon="plus" label="Add your own" onPress={() => setFresh('')} />{s.cues[id] ? <Word testID="original-cues" tone="soft" label="Back to the originals" onPress={() => { setOpen(null); change('The original cues are back.', (f) => setCues(f, id, null)); }} /> : null}</View>
      : <View style={[styles.cue, styles.hair]}><TextInput autoFocus testID="cue-new-words" accessibilityLabel="Your own cue" value={fresh} onChangeText={setFresh} onSubmitEditing={add} placeholder="What helps you?" placeholderTextColor={c.soft} {...type.scaling} style={[type.style, styles.input]} /><View style={styles.tools}><Word testID="cue-add" icon="check" label="Add it" onPress={add} /><Word tone="soft" label="Cancel" onPress={() => setFresh(null)} /></View></View>}
  </View>;
}
/** Hardly any room: one whole cue at a time. They take turns, and a tap brings the next. */
export function OneCue({ id, lit }: { id: string; lit?: string }) {
  const cues = useCues(id), text = lit ?? cues.text; if (!text) return null;
  return <Tap testID="one-cue" label={text} hint="Shows the next cue" onPress={() => cues.pick((cues.at + 1) % cues.list.length)}><Arrive key={text} fast rise={0} side={14}><Txt role="bodyStrong" accessibilityLiveRegion="polite">{text}</Txt></Arrive></Tap>;
}
/** The same list as a sheet, opened from elsewhere. */
export const CuesSheet = ({ p }: { p: Params }) => <SheetBody testID="cues-sheet"><View><Txt role="bodyStrong" tone="soft">{nameOf(p.id)}</Txt><CueList id={p.id} plain /></View></SheetBody>;

const useStyles = makeStyles(({ c }) => ({
  cue: { paddingVertical: space.s12 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, down: { backgroundColor: tone.control }, input: { ...sizes.input, color: c.ink, backgroundColor: tone.control, paddingHorizontal: space.s14, paddingVertical: space.s12 }, tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s20, minHeight: size.target },
}));
