// One movement, learned by watching: turn the person, see what works, read the cues, step to an easier or a harder one.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { muscles } from '../../movements/data/muscles';
import { bodyCredit, figureCredit } from '../../movements/figure/body/credits';
import { gearLine } from '../../movements/find';
import { useInputType } from '../../variants/a/theme';
import { answerFor } from '../../whole/core/care';
import { shortDate } from '../../whole/core/dates';
import { addMove, cuesFor, nameOf, setCues, timesDone, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Cue, Params } from '../../whole/core/types';
import { Button, Chip, Chips, IconButton, Note, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Board, Part } from './Board';
import { Whole } from './whole';
import { Line, Lines, SetTable } from './parts';
import { sizes } from './tokens';

export function CueList({ id, lit, most }: { id: string; /** The one Coach is talking about. */ lit?: string; /** How far the words may grow. */ most?: number }) {
  const { s } = useForm(), styles = useStyles(), list = cuesFor(s, id).filter((x) => !x.hidden);
  return list.length ? <View style={styles.cues}>{list.map((cue) => <Whole key={cue.text} style={styles.cue}><View style={styles.dot} /><Txt role="button" maxFontSizeMultiplier={most} tone={lit && lit !== cue.text ? 'soft' : lit ? 'action' : 'ink'} style={styles.grow}>{cue.text}</Txt></Whole>)}</View> : <Txt tone="soft">You’ve hidden every cue for this one.</Txt>;
}
export function Movement({ p }: { p: Params }) {
  const { s, go, back, change, set } = useForm(), styles = useStyles(), { place } = useSpot(), { short, roomy } = useLook(), m = movementById[p.id], [works, setWorks] = useState(false), during = place === 'cover' && !!s.live, w = todays(s);
  if (!m) return <Board testID="movement" title="Not in the library" foot={<Button kind="quiet" label="Go back" onPress={back} />} />;
  const star = s.favorites.includes(m.id), answer = answerFor(s, m.id), [last, ...before] = timesDone(s, m.id), first = before.at(-1), inToday = !!w?.moves.some((x) => x.id === m.id), open = !!w && !w.done && !s.live && !s.profile.onHold;
  const say = (list: typeof m.main) => list.map((x, i) => (i ? muscles[x].short.toLowerCase() : muscles[x].short)).join(', ');
  return <Board testID={`movement-${m.id}`} start="half" title={m.name} line={m.everyday}
    aside={<IconButton bare icon="star" on={star} tone={star ? 'action' : 'ink'} testID="favorite" label={star ? 'Take out of favorites' : 'Add to favorites'} onPress={() => set((f) => ({ ...f, favorites: star ? f.favorites.filter((x) => x !== m.id) : [m.id, ...f.favorites] }))} />}
    scene={{ id: m.id, title: m.name, line: gearLine(m.gear), paint: works ? { main: m.main, also: m.also, steady: m.steady, focus: null } : undefined }}
    foot={during ? <Button testID="back-to-set" label="Back to your set" onPress={back} /> : inToday ? <Button kind="quiet" testID="see-today" label={short && roomy ? 'In today' : 'In today’s workout'} onPress={() => go('day', { id: w!.id })} /> : open && answer.is !== 'never' ? <Button icon="plus" testID="add" label="Add to today" onPress={() => change(`${m.name} is in today’s workout.`, (f) => addMove(f, w!.id, m.id))} /> : last ? <Button kind="quiet" label="See it over time" onPress={() => go('trend', { id: m.id })} /> : undefined}>
    {answer.is === 'yes' ? null : <Note kind="care" icon="shield-check">{answer.is === 'help' ? answer.help! : answer.is === 'never' ? `${answer.why}, so Form leaves this one out for you.` : `${answer.why}, so Form doesn’t suggest this one. It’s still yours to choose.`}</Note>}
    <Part title="Keep in mind" action="Change the words" actionID="edit-cues" onAction={() => go('cues', { id: m.id })}><CueList id={m.id} /></Part>
    <Part title="Step by step"><View style={styles.cues}>{m.steps.map((x, i) => <View key={x} style={styles.cue}><Txt role="button" tone="action" digits style={styles.number}>{`${i + 1}`}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}</View></Part>
    <Part title="What it works"><Chips label="Muscles"><Chip testID="muscles" icon={works ? 'check' : 'eye'} on={works} label={works ? 'Showing on the person' : 'Show on the person'} onPress={() => setWorks(!works)} /></Chips>
      <Txt>{`Most of the work: ${say(m.main)}.`}</Txt>{m.also.length ? <Txt tone="soft">{`Helping: ${say(m.also)}.`}</Txt> : null}</Part>
    {last ? <Part title="Your sets" action="Over time" onAction={() => go('trend', { id: m.id })}><SetTable id={m.id} sets={last.sets} title={`Last time, ${shortDate(last.date)}`} then={first ? { title: `First time, ${shortDate(first.date)}`, sets: first.sets } : null} /></Part> : null}
    {during || (answer.is !== 'yes' && answer.is !== 'help') ? null : <Lines><Line testID="to-alignment" title="Your alignment" sub="Check how you line up, or practice it" onPress={() => go('alignment', { id: m.id })} /></Lines>}
    {m.easier || m.harder ? <Part title="Easier and harder"><Lines>{m.easier ? <Line testID="easier" left={<Pic id={m.easier.id} plain />} title={nameOf(m.easier.id)} sub={`Easier. ${m.easier.how}`} onPress={() => go('movement', { id: m.easier!.id })} /> : null}{m.harder && answerFor(s, m.harder.id).is !== 'never' ? <Line testID="harder" left={<Pic id={m.harder.id} plain />} title={nameOf(m.harder.id)} sub={`Harder. ${m.harder.how}`} onPress={() => go('movement', { id: m.harder!.id })} /> : null}</Lines></Part> : null}
    <Note kind="care" icon="shield-check">{m.care}</Note>
    <Txt role="caption" tone="soft">{`The steps and muscle details have not been checked by a trainer or a clinician yet. ${bodyCredit}. ${figureCredit}.`}</Txt>
  </Board>;
}
/** Someone's own cues. Tap the words and change them where they stand. */
export function Cues({ p }: { p: Params }) {
  const { s, set, change } = useForm(), styles = useStyles(), { c } = useLook(), type = useInputType('button'), list = cuesFor(s, p.id), [added, setAdded] = useState('');
  const save = (cues: Cue[]) => set((f) => setCues(f, p.id, cues)), swap = (i: number) => { const next = [...list]; [next[i], next[i - 1]] = [next[i - 1], next[i]]; save(next); };
  const add = () => { const text = added.trim(); if (!text || list.some((x) => x.text === text)) return; save([...list, { text, own: true }]); setAdded(''); };
  return <Board testID="cues-sheet" start="full" levels={['half', 'full']} title="Your cues" line="Tap the words to change them." foot={s.cues[p.id] ? <Button kind="quiet" testID="original-cues" label="Back to the first ones" onPress={() => change('The first cues are back.', (f) => setCues(f, p.id, null))} /> : undefined}>
    <View>{list.map((cue, i) => <View key={i} style={[styles.edit, i > 0 && styles.top, cue.hidden && styles.hidden]}>
      <TextInput testID={`cue-${i}`} accessibilityLabel={`Cue ${i + 1}`} multiline value={cue.text} {...type.scaling} placeholderTextColor={c.soft} onChangeText={(text) => save(list.map((x, n) => (n === i ? { ...x, text } : x)))} style={[type.style, styles.words]} />
      <View style={styles.tools}>{i ? <IconButton bare icon="arrow-up" testID={`cue-up-${i}`} label={`Move cue ${i + 1} up`} onPress={() => swap(i)} /> : null}{cue.own ? <IconButton bare icon="trash-2" label={`Delete cue ${i + 1}`} onPress={() => change('Cue deleted.', (f) => setCues(f, p.id, list.filter((_, n) => n !== i)))} /> : <IconButton bare icon={cue.hidden ? 'eye-off' : 'eye'} testID={`cue-hide-${i}`} label={cue.hidden ? `Show cue ${i + 1}` : `Hide cue ${i + 1}`} onPress={() => save(list.map((x, n) => (n === i ? { ...x, hidden: !x.hidden } : x)))} />}</View></View>)}
      <View style={[styles.edit, styles.top]}><TextInput testID="cue-new" accessibilityLabel="Add your own cue" value={added} {...type.scaling} placeholder="Add your own" placeholderTextColor={c.soft} onChangeText={setAdded} onSubmitEditing={add} style={[type.style, styles.words]} /><IconButton icon="plus" label="Add this cue" testID="cue-add" disabled={!added.trim()} onPress={add} /></View></View>
  </Board>;
}
const useStyles = makeStyles(({ c, roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, cues: { gap: short ? space.s12 : space.s16 }, cue: { flexDirection: 'row', gap: space.s12 }, dot: { ...sizes.cueDot, ...(roomy ? sizes.cueDotLow : null), backgroundColor: c.action }, number: { minWidth: space.s16 },
  edit: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: space.s4, paddingVertical: space.s4 }, top: { borderTopWidth: size.line, borderTopColor: c.line }, hidden: sizes.faded, words: { flex: roomy ? undefined : 1, ...sizes.cueField, color: c.ink, textAlignVertical: 'center', paddingVertical: space.s12 }, tools: { flexDirection: 'row' },
}));
