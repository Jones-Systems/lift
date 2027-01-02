// What opens from below during a workout: pausing, changing what is left, correcting a set, and your own cues.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById, movements } from '../../movements/data/movements';
import { answerFor, insteadOf, suitable } from '../../whole/core/care';
import { correctSet, cuesFor, fewerNow, lighterNow, nameOf, originalCues, pause, plural, resume, sayLoad, saySet, setCues, setsDone, skipMove, stopWorkout, swapNow } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Cue, Live, Params } from '../../whole/core/types';
import { Button, Buttons, Field, IconButton, Icon, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Below, Line, Link, Links, Part, SetDials } from './parts';
import { useCrew } from './people';
import { box, fade, round } from './tokens';

const mark = (name: IconName, tone: 'action' | 'stop' = 'action') => <Icon name={name} tone={tone} />;
/** What works the same part and suits this person, closest first. */
function others(s: Parameters<typeof suitable>[0] & Parameters<typeof insteadOf>[0], id: string): string[] { const from = movementById[id], best = insteadOf(s, id), list = suitable(s).filter((m) => m.id !== id && m.family === from?.family && m.level <= from.level).map((m) => m.id); return [...new Set([...(best ? [best] : []), ...list])].slice(0, 5); }

export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), [swap, setSwap] = useState(p.part === 'swap'), live = s.live, m = live?.moves[live.at];
  if (!live) return <Below><Txt tone="soft">No workout is open.</Txt></Below>;
  if (p.part === 'sets' || !m) return <Below testID="change-sheet"><Logged live={live} />{m ? null : <Button label="Finish" onPress={finish} />}</Below>;
  const name = nameOf(m.id), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); };
  if (swap) { const list = others(s, m.id); return <Below testID="change-sheet"><Txt tone="soft">{`In place of ${name}. Sets you have done stay as they are.`}</Txt><View>{list.map((id, i) => <Line key={id} last={i === list.length - 1} testID={`now-${id}`} left={<Pic id={id} box={box.pic} plain />} title={nameOf(id)} sub={answerFor(s, id).help ?? movementById[id]?.everyday} onPress={() => act(`${nameOf(id)} instead of ${name}.`, (f) => swapNow(f, id))} />)}</View><Links><Link icon="dumbbell" testID="all-moves" label="All movements" onPress={() => go('library', { live: '1' })} /><Link label={`Keep ${name}`} onPress={() => setSwap(false)} /></Links></Below>; }
  return <Below testID="change-sheet">
    <View>
      {live.draft.load ? <Line left={mark('weight')} testID="lighter" title="Make it lighter" sub={`It is ${sayLoad(live.draft, m.id, s.profile.units)} now`} onPress={() => act(`${name} is lighter now.`, (f) => lighterNow(f))} /> : null}
      <Line left={mark('repeat')} testID="swap" title={`Swap ${name}`} sub="For one that works the same part" onPress={() => setSwap(true)} />
      <Line left={mark('minus')} testID="fewer" title="One set fewer" onPress={() => act('One set fewer.', fewerNow)} />
      <Line left={mark('chevrons-right')} testID="skip" title={`Skip ${name}`} onPress={() => act(`Skipped ${name}.`, skipMove)} />
      <Line last left={mark('shield-check', 'stop')} testID="hurts" tone="stop" title="Something hurts" sub="Stop first. Then decide what to do." onPress={() => go('sore', { from: 'workout', id: m.id })} />
    </View>
    {setsDone(live) ? <Logged live={live} /> : null}
    <Button kind="quiet" testID="finish-early" label="Finish here" onPress={finish} />
  </Below>;
}
function Logged({ live }: { live: Live }) {
  const { s, change } = useForm(), styles = useStyles(), [fix, setFix] = useState<string | null>(null), units = s.profile.units;
  return <Part title="Logged so far"><Txt role="meta" tone="soft">Tap a set to correct it.</Txt>{live.moves.filter((m) => live.done[m.key]?.length).map((m) => { const sets = live.done[m.key], at = sets.findIndex((_, i) => fix === `${m.key}-${i}`); return <View key={m.key} style={styles.done}><Txt role="bodyStrong">{nameOf(m.id)}</Txt>
    <View style={styles.sets}>{sets.map((x, i) => <Tap key={i} testID={`fix-${m.id}-${i + 1}`} chosen={i === at} label={`Correct set ${i + 1}, ${saySet(x, m.id, units)}`} onPress={() => setFix(i === at ? null : `${m.key}-${i}`)} style={[styles.set, i === at && styles.on]}><Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="meta" digits style={styles.strong}>{saySet(x, m.id, units)}</Txt></Tap>)}</View>
    {at > -1 ? <SetDials name="fix-" low id={m.id} set={sets[at]} onChange={(d) => { const next = { ...sets[at], ...d }; change(`Set ${at + 1} is ${saySet(next, m.id, units)}.`, (f) => correctSet(f, m.key, at, next)); }} /> : null}</View>; })}</Part>;
}
export function Pause() {
  const { s, set, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), { now } = useCrew(), live = s.live; if (!live) return <Below><Txt tone="soft">No workout is open.</Txt></Below>;
  const on = () => { set((f) => resume(f, Date.now())); back(); }, done = setsDone(live);
  return <Below testID="pause-sheet" footer={<Button icon="play" label="Keep going" testID="resume" onPress={on} />}>
    <Txt tone="soft">{done ? `${plural(done, 'set')} logged, and your place is kept.` : 'Your place is kept.'}</Txt>
    <View>
      <Line left={mark('heart')} title="I don't feel well" onPress={() => go('unwell', { from: 'workout' })} />
      <Line left={mark('settings-2')} title="This workout isn't working for me" sub="Lighter, shorter, or something else" onPress={() => go('change')} />
      <Line left={mark('sparkles')} title="Ask Coach" onPress={() => coach(true)} />
      {now ? <Line left={mark('message-square')} title={`Write to ${now.name}`} sub="Training now too" onPress={() => { home('today'); go('friend', { id: now.id }); }} /> : null}
      <Line last left={mark('house')} testID="leave" title="Look around the app" sub="Your workout waits at the bottom of every page" onPress={() => home('today')} />
    </View>
    <Buttons>{done ? <Button fill kind="quiet" label="Finish and save" testID="end-save" onPress={() => { set((f) => resume(f, Date.now())); finish(); }} /> : null}<Button fill kind="stop" label="Leave, save nothing" testID="end-drop" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Buttons>
  </Below>;
}
/** Tap the words and change them. */
export function Cues({ p }: { p: Params }) {
  const { s, change, set } = useForm(), styles = useStyles(), [words, setWords] = useState(''), list = cuesFor(s, p.id);
  const save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), shift = (i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next); };
  const add = () => { const said = words.trim(); if (!said || list.some((x) => x.text === said)) return; save([...list, { text: said, own: true }]); setWords(''); };
  if (!movements.some((m) => m.id === p.id)) return null;
  return <Below testID="cues-sheet"><Txt tone="soft">{`What you read during ${nameOf(p.id)}. Tap the words to change them.`}</Txt>
    <View style={styles.cues}>{list.map((x, i) => <View key={i} style={[styles.cue, x.hidden && styles.dim]}><Field hideLabel label={`Cue ${i + 1}`} value={x.text} multiline onChangeText={(next) => save(list.map((y, n) => (n === i ? { ...y, text: next } : y)))} style={styles.words} />
      <View style={styles.tools}><Link icon={x.hidden ? 'eye' : 'eye-off'} tone="soft" label={x.hidden ? 'Show it' : 'Hide it'} onPress={() => save(list.map((y, n) => (n === i ? { ...y, hidden: !y.hidden } : y)))} /><View style={styles.grow} /><IconButton bare icon="arrow-up" label={`Cue ${i + 1} earlier`} disabled={!i} onPress={() => shift(i, -1)} /><IconButton bare icon="arrow-down" label={`Cue ${i + 1} later`} disabled={i === list.length - 1} onPress={() => shift(i, 1)} />{x.own ? <IconButton bare icon="trash-2" label={`Delete cue ${i + 1}`} onPress={() => change('Cue deleted.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i)))} /> : null}</View></View>)}</View>
    <View style={styles.add}><View style={styles.grow}><Field hideLabel label="Add your own cue" placeholder="Add your own" value={words} onChangeText={setWords} onSubmitEditing={add} /></View><IconButton icon="plus" label="Add this cue" disabled={!words.trim()} onPress={add} /></View>
    {s.cues[p.id] ? <Links><Link icon="undo-2" label="Back to the originals" testID="original-cues" onPress={() => change('The original cues are back.', (f) => setCues(f, p.id, originalCues(p.id).length ? null : []))} /></Links> : null}
  </Below>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, done: { gap: space.s4, paddingBottom: space.s8 }, sets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s4, marginLeft: -space.s12 }, set: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: space.s12, borderRadius: round.small }, on: { backgroundColor: c.chosen },
  cues: { gap: space.s8 }, cue: { gap: 0 }, dim: { opacity: fade.dim }, words: { minHeight: size.target }, tools: { flexDirection: 'row', alignItems: 'center' }, add: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
}));
