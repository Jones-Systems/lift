// What can change while a workout is open.
import { useState } from 'react';
import { View } from 'react-native';
import { movementById } from '../../../movements/data/movements';
import { correctSet, cuesFor, fewerNow, lighterNow, nameOf, originalCues, pause, plural, resume, sayLoad, setCues, setsDone, skipMove, stopWorkout, swapNow, perSide } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Cue, Live, Params } from '../../core/types';
import { Button, Buttons, Empty, Field, IconButton, Note, Row, Rows, Section, SetLines, SheetBody, Stack, Stepper, Toggle, Txt } from '../../kit';
import { makeStyles, space } from '../../look';
import { Pic } from '../../person';
import { sizes } from './tokens';

/** Movements that work the same part, the easier one first. */
const others = (id: string) => { const m = movementById[id]; return m ? [m.easier?.id, m.harder?.id, ...Object.values(movementById).filter((x) => x.family === m.family && x.level <= m.level).map((x) => x.id)].filter((x, i, all): x is string => !!x && x !== id && all.indexOf(x) === i).slice(0, 4) : []; };

export function Change({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), { finish } = useWorkout(), [swap, setSwap] = useState(p.part === 'swap'), live = s.live, m = live?.moves[live.at];
  if (!live) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  if (p.part === 'sets') return <SheetBody testID="change-sheet"><SetsSoFar live={live} /></SheetBody>;
  if (!m) return <SheetBody><Button label="Finish" onPress={finish} /></SheetBody>;
  const name = nameOf(m.id), act = (words: string, make: Parameters<typeof change>[1]) => { back(); change(words, make); };
  if (swap) return <SheetBody testID="change-sheet"><Txt tone="soft">{`Instead of ${name}. Sets you've done stay as they are.`}</Txt><Rows>{others(m.id).map((id) => <Row key={id} testID={`now-${id}`} left={<Pic id={id} />} title={nameOf(id)} sub={movementById[id]?.everyday} plain onPress={() => act(`${nameOf(id)} instead of ${name}.`, (f) => swapNow(f, id))} />)}</Rows><Button kind="plain" label={`Keep ${name}`} onPress={() => setSwap(false)} /></SheetBody>;
  return <SheetBody testID="change-sheet">
    <Rows label={name}>
      {live.draft.load ? <Row icon="weight" testID="lighter" title="Make it lighter" sub={`From ${sayLoad(live.draft, m.id, s.profile.units)}`} plain onPress={() => act(`${name} is lighter now.`, (f) => lighterNow(f))} /> : null}
      <Row icon="repeat" testID="swap" title="Swap this movement" sub="For one that works the same part" onPress={() => setSwap(true)} />
      <Row icon="minus" testID="fewer" title="One set fewer" plain onPress={() => act('One set fewer.', fewerNow)} />
      <Row icon="chevrons-right" testID="skip" title={`Skip ${name}`} plain onPress={() => act(`Skipped ${name}.`, skipMove)} />
    </Rows>
    <Rows><Row icon="shield-check" testID="hurts" tone="stop" title="Something hurts" sub="Stop first. We'll help you decide." onPress={() => go('sore', { from: 'workout', id: m.id })} /></Rows>
    {setsDone(live) ? <SetsSoFar live={live} /> : null}
    <Button kind="quiet" testID="finish-early" label="Finish early" onPress={finish} />
  </SheetBody>;
}
function SetsSoFar({ live }: { live: Live }) {
  const { set, s } = useForm(), [fix, setFix] = useState<{ key: string; i: number } | null>(null), moves = live.moves.filter((m) => live.done[m.key]?.length);
  return <Section title="Logged so far"><Txt role="meta" tone="soft">Tap a set to correct it.</Txt><Stack gap="s20">{moves.map((m) => { const sets = live.done[m.key]; return <Stack key={m.key} gap="s8"><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={sets} onPress={(i) => setFix(fix?.key === m.key && fix.i === i ? null : { key: m.key, i })} />
    {fix?.key === m.key ? <Fix id={m.id} units={s.profile.units} set={sets[fix.i]} index={fix.i} onChange={(next) => set((f) => correctSet(f, m.key, fix.i, next))} /> : null}</Stack>; })}</Stack></Section>;
}
function Fix({ id, set, index, units, onChange }: { id: string; units: 'lb' | 'kg'; set: Live['draft']; index: number; onChange: (set: Live['draft']) => void }) {
  const timed = set.secs !== undefined, styles = useStyles(); return <View style={styles.fix} accessibilityLabel={`Set ${index + 1}${perSide(id) ? ', each side' : ''}`}>
    <Stepper label={timed ? 'seconds' : 'reps'} unit={timed ? 'seconds' : 'reps'} value={`${timed ? set.secs : set.reps}`} onDown={() => onChange(timed ? { ...set, secs: Math.max(5, set.secs! - 5) } : { ...set, reps: Math.max(1, (set.reps ?? 1) - 1) })} onUp={() => onChange(timed ? { ...set, secs: set.secs! + 5 } : { ...set, reps: (set.reps ?? 0) + 1 })} />
    {set.load ? <Stepper label="weight" value={sayLoad(set, id, units).split(' ')[0]} unit={units} onDown={() => onChange({ ...set, load: Math.max(5, set.load! - 5) })} onUp={() => onChange({ ...set, load: set.load! + 5 })} /> : null}</View>;
}

export function Pause() {
  const { s, set, back, home, go, coach, change } = useForm(), { finish } = useWorkout(), live = s.live; if (!live) return <SheetBody><Empty title="No workout is open" /></SheetBody>;
  const on = () => { set((f) => resume(f, Date.now())); back(); }, done = setsDone(live);
  return <SheetBody testID="pause-sheet" footer={<Button icon="play" label="Keep going" testID="resume" onPress={on} />}>
    <Txt tone="soft">{done ? `${plural(done, 'set')} logged. Your place is kept.` : 'Your place is kept.'}</Txt>
    <Rows><Row icon="house" testID="leave" title="Look around the app" sub="Come back from the strip above the tabs" onPress={() => home('today')} />
      <Row icon="message-circle" title="Ask Coach" onPress={() => coach(true)} /><Row icon="heart" title="I'm not feeling well" onPress={() => go('unwell', { from: 'workout' })} /></Rows>
    <Buttons>{done ? <Button fill kind="quiet" label="Finish and save" testID="end-save" onPress={() => { set((f) => resume(f, Date.now())); finish(); }} /> : null}<Button fill kind="stop" label="Leave without saving" testID="end-drop" onPress={() => { home('today'); change('Workout closed. Nothing was saved.', (f) => stopWorkout(pause(f, Date.now()))); }} /></Buttons>
  </SheetBody>;
}

export function Cues({ p }: { p: Params }) {
  const { s, change, set } = useForm(), styles = useStyles(), [words, setWords] = useState(''), list = cuesFor(s, p.id), edited = !!s.cues[p.id];
  const save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), shift = (i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by], next[i]]; save(next); };
  const add = () => { const text = words.trim(); if (!text || list.some((x) => x.text === text)) return; save([...list, { text, own: true }]); setWords(''); };
  return <SheetBody testID="cues-sheet"><Txt tone="soft">{`What you read during ${nameOf(p.id)}. Change the words, hide some, or add your own.`}</Txt>
    <Stack gap="s20">{list.map((cue, i) => <View key={i} style={styles.cue}><Field label={`Cue ${i + 1}`} value={cue.text} multiline onChangeText={(text) => save(list.map((x, n) => (n === i ? { ...x, text } : x)))} style={styles.words} />
      <View style={styles.tools}><View style={styles.grow}><Toggle title="Show it" on={!cue.hidden} onChange={(on) => save(list.map((x, n) => (n === i ? { ...x, hidden: !on } : x)))} /></View><IconButton icon="arrow-up" label={`Cue ${i + 1} earlier`} disabled={!i} onPress={() => shift(i, -1)} /><IconButton icon="arrow-down" label={`Cue ${i + 1} later`} disabled={i === list.length - 1} onPress={() => shift(i, 1)} />{cue.own ? <IconButton icon="trash-2" label={`Delete cue ${i + 1}`} onPress={() => change('Cue deleted.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i)))} /> : null}</View></View>)}</Stack>
    <Field label="Add your own" placeholder="Knees over toes" value={words} onChangeText={setWords} onSubmitEditing={add} /><Buttons><Button fill kind="quiet" icon="plus" label="Add" disabled={!words.trim()} onPress={add} />{edited ? <Button fill kind="plain" label="Back to the originals" testID="original-cues" onPress={() => change('The original cues are back.', (f) => setCues(f, p.id, originalCues(p.id).length ? null : []))} /> : null}</Buttons>
  </SheetBody>;
}
const useStyles = makeStyles(() => ({ fix: { flexDirection: 'row', gap: space.s24 }, cue: { gap: space.s4 }, tools: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, grow: { flex: 1 }, words: sizes.words }));
