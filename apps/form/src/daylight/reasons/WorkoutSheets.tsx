// What can change while a workout is open: this movement, the sets so far, a pause, and the words of the cues.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { suitable } from '../../whole/core/care';
import { correctSet, cuesFor, fewerNow, lighterNow, nameOf, originalCues, pause, plural, resume, sayLoad, setCues, setsDone, skipMove, stopWorkout, swapNow } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Cue, Facts, Live, Params } from '../../whole/core/types';
import { Button, Field, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Both, Inside, Line, MoveLine, Part, Pill, Pills, Sets, Slider } from './parts';
import { at } from './tokens';
import { adds, chapterAt, options } from './why';

/** What could stand in for this movement now: the same reason first, then the same part of the body, never harder. */
function insteadNow(f: Facts, live: Live) {
  const m = live.moves[live.at], from = movementById[m.id], taken = live.moves.map((x) => x.id), r = chapterAt(f, live, live.at)?.reason ?? null, same = r ? options(f, r, taken).filter((x) => x.level <= Math.max(2, from.level)).slice(0, 4) : [];
  return { r, same, part: suitable(f).filter((x) => x.family === from.family && x.level <= from.level && !taken.includes(x.id) && !same.includes(x)).slice(0, 3) };
}
export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), { live } = s, m = live?.moves[live.at], [swap, setSwap] = useState(p.part === 'swap');
  if (!live) return <Inside><Txt>No workout is open.</Txt></Inside>;
  if (p.part === 'sets' || !m) return <Inside testID="change-sheet"><SoFar live={live} />{m ? null : <Button label="Finish" onPress={finish} />}</Inside>;
  const name = nameOf(m.id), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); }, choice = swap ? insteadNow(s, live) : null;
  if (choice) return <Inside testID="change-sheet"><Txt>{`Instead of ${name.toLowerCase()}. Sets you’ve done stay as they are.`}</Txt>
    {choice.same.length ? <Part title={`Also for ${choice.r!.about}`}><View>{choice.same.map((x, i) => <MoveLine key={x.id} id={x.id} testID={`now-${x.id}`} sub={adds(choice.r!, x.id)} plain last={i === choice.same.length - 1} onPress={() => act(`${nameOf(x.id)} instead of ${name}.`, (f) => swapNow(f, x.id))} />)}</View></Part> : null}
    {choice.part.length ? <Part title="Works the same part of you"><View>{choice.part.map((x, i) => <MoveLine key={x.id} id={x.id} testID={`now-${x.id}`} sub={x.everyday} plain last={i === choice.part.length - 1} onPress={() => act(`${nameOf(x.id)} instead of ${name}.`, (f) => swapNow(f, x.id))} />)}</View></Part> : null}
    <Pills><Pill label={`Keep ${name.toLowerCase()}`} onPress={() => setSwap(false)} /></Pills></Inside>;
  return <Inside testID="change-sheet" foot={<Button kind="quiet" testID="finish-early" label="Finish here" onPress={finish} />}>
    <Part title={name}><View>
      {live.draft.load && live.draft.load > 5 ? <Line testID="lighter" title="Make it lighter" sub={`5 ${s.profile.units} less than ${sayLoad(live.draft, m.id, s.profile.units)}, for the sets left`} plain onPress={() => act(`${name} is lighter now.`, (f) => lighterNow(f))} /> : null}
      <Line testID="swap" title="Swap it" sub="For one that serves the same reason" onPress={() => setSwap(true)} />
      <Line testID="fewer" title="One set fewer" plain onPress={() => act('One set fewer.', fewerNow)} />
      <Line testID="skip" title="Skip it" plain onPress={() => act(`Skipped ${name}.`, skipMove)} />
      <Line testID="how" title="How to do it" onPress={() => go('movement', { id: m.id })} />
      <Line testID="hurts" title="Something hurts" sub="Stop first. Then choose what to do." tone="stop" last onPress={() => go('sore', { from: 'workout', id: m.id })} /></View></Part>
    {setsDone(live) ? <SoFar live={live} /> : null}
  </Inside>;
}
/** Every set so far. Tap one to put it right. */
function SoFar({ live }: { live: Live }) {
  const { s, set } = useForm(), styles = useStyles(), [on, setOn] = useState<{ key: string; i: number } | null>(null), units = s.profile.units;
  return <View style={styles.soFar}><Txt tone="soft">Tap a set to put it right.</Txt>{live.moves.filter((m) => live.done[m.key]?.length).map((m) => { const sets = live.done[m.key], i = on?.key === m.key ? on.i : undefined, x = i === undefined ? undefined : sets[i];
    return <View key={m.key}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><Sets id={m.id} sets={sets} now={i} onPick={(n) => setOn(i === n ? null : { key: m.key, i: n })} />
      {x && i !== undefined ? <View style={styles.fix}>{x.secs !== undefined ? <Slider testID="fix-secs" label="Seconds" unit="sec" value={x.secs} step={5} least={5} most={300} onChange={(secs) => set((f) => correctSet(f, m.key, i, { ...x, secs }))} /> : <Slider testID="fix-reps" label="Reps" unit="reps" value={x.reps ?? 0} step={1} least={1} most={60} onChange={(reps) => set((f) => correctSet(f, m.key, i, { ...x, reps }))} />}
        {x.load ? <Slider testID="fix-load" label="Weight" unit={units} value={x.load} step={5} least={5} most={300} onChange={(load) => set((f) => correctSet(f, m.key, i, { ...x, load }))} /> : null}</View> : null}</View>; })}</View>;
}
export function Pause() {
  const { s, set, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), { live } = s; if (!live) return <Inside><Txt>No workout is open.</Txt></Inside>;
  const done = setsDone(live), on = () => { set((f) => resume(f, Date.now())); back(); };
  return <Inside testID="pause-sheet" foot={<Button testID="resume" label="Keep going" onPress={on} />}>
    <Txt>{done ? `${plural(done, 'set')} logged. Your place is kept.` : 'Your place is kept.'}</Txt>
    <View><Line testID="pause-unwell" title="I don’t feel well" onPress={() => go('unwell', { from: 'workout' })} /><Line testID="pause-change" title="This workout isn’t right" sub="Lighter, shorter or something else" onPress={() => { set((f) => resume(f, Date.now())); go('change'); }} /><Line testID="pause-coach" title="Ask Coach" onPress={() => coach(true)} /><Line testID="leave" title="Look around" sub="Keep going from the button at the bottom" last onPress={() => home('today')} /></View>
    <Both>{done ? <Button fill kind="quiet" testID="end-save" label="Finish and save" onPress={() => { set((f) => resume(f, Date.now())); finish(); }} /> : null}<Button fill kind="stop" testID="end-drop" label="Leave, save nothing" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Both>
  </Inside>;
}
/** The words someone reads mid-set. Tap them to change them. */
export function Cues({ p }: { p: Params }) {
  const { s, set, change } = useForm(), styles = useStyles(), list = cuesFor(s, p.id), [on, setOn] = useState<number | null>(null), [words, setWords] = useState(''), save = (next: Cue[]) => set((f) => setCues(f, p.id, next)), add = () => { const text = words.trim(); if (text && !list.some((x) => x.text === text)) { save([...list, { text, own: true }]); setWords(''); } };
  return <Inside testID="cues-sheet"><Txt tone="soft">{`What you read during ${nameOf(p.id).toLowerCase()}. Tap the words to change them.`}</Txt>
    <View>{list.map((cue, i) => <View key={i} style={styles.cue}>{on === i ? <><Field hideLabel autoFocus label={`Cue ${i + 1}`} value={cue.text} multiline onChangeText={(text) => save(list.map((x, n) => (n === i ? { ...x, text } : x)))} style={at.inputTall} />
      <Pills><Pill label="Done" testID={`cue-done-${i}`} onPress={() => setOn(null)} /><Pill label={cue.hidden ? 'Show it' : 'Hide it'} onPress={() => save(list.map((x, n) => (n === i ? { ...x, hidden: !x.hidden } : x)))} />{i ? <Pill label="Move up" onPress={() => { const next = [...list]; [next[i], next[i - 1]] = [next[i - 1], next[i]]; save(next); setOn(i - 1); }} /> : null}{cue.own ? <Pill label="Take out" onPress={() => { setOn(null); change('Cue taken out.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i))); }} /> : null}</Pills></>
      : <Tap testID={`cue-${i}`} label={`${cue.text}${cue.hidden ? ', hidden' : ''}. Change`} onPress={() => setOn(i)} style={styles.cueTap}><Txt role="button" tone={cue.hidden ? 'soft' : 'ink'} style={styles.grow}>{cue.text}</Txt>{cue.hidden ? <Txt role="meta" tone="soft">Hidden</Txt> : null}<Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap>}</View>)}</View>
    <View style={styles.add}><View style={styles.grow}><Field hideLabel label="Add your own cue" placeholder="Add your own" value={words} onChangeText={setWords} onSubmitEditing={add} testID="cue-new" /></View><IconButton icon="plus" label="Add this cue" testID="cue-add" disabled={!words.trim()} onPress={add} /></View>
    {s.cues[p.id] ? <Pills><Pill testID="original-cues" label="Back to the first words" onPress={() => { setOn(null); change('The first words are back.', (f) => setCues(f, p.id, originalCues(p.id).length ? null : [])); }} /></Pills> : null}
  </Inside>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, soFar: { gap: space.s16 }, fix: { gap: space.s8, paddingVertical: space.s8 }, cue: { borderBottomWidth: at.line, borderBottomColor: c.line, paddingVertical: space.s8, gap: space.s8 }, cueTap: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, add: { flexDirection: 'row', alignItems: 'center', gap: space.s8 } }));
