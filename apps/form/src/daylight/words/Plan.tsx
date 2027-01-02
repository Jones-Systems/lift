// The plan in one sentence, and the two weeks it makes. A day opens to its own sentence, with every movement and every set.
import { useState } from 'react';
import { View } from 'react-native';
import { whyNot } from '../../whole/core/care';
import { addDays, longDay, monday, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { countSets, cuesFor, nameOf, plural, removeMove, sayMove, setSets, shiftMove, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, PlannedMove, Workout } from '../../whole/core/types';
import { Button, Empty, Icon, IconButton, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { byHand, coming, heavyDays, misfits, onDay, sayDays, sayHeavy, suit, trainingDays, usualMinutes } from './facts';
import { DoneLog } from './Around';
import { sayMisfits } from './Today';
import { Lines, Page, Part } from './page';
import { capital, low, numberWord, Sentence, Word, type Bit } from './say';
import { k } from './tokens';

export function Plan() {
  const { s, go, change } = useForm(), days = trainingDays(s), off = s.profile.onHold ? [] : coming(s).filter((w) => misfits(s, w).length), word = (kind: string, text: string): Bit => ({ id: kind, text, onPress: () => go('word', { kind }) });
  const bits: Bit[] = days.length ? ['I train', word('days', days.length === 7 ? 'every day' : sayDays(days)), ',', word('usual', `about ${usualMinutes(s)} minutes`), ',', word('heavy', sayHeavy(heavyDays(s))), '.'] : ['My plan is empty.'];
  return <Page testID="plan" title="My plan"><Sentence bits={bits} testID="plan-sentence" />{off.length ? <Sentence role="sectionTitle" testID="plan-off" bits={[`${capital(numberWord(off.length))} ${off.length === 1 ? 'workout has' : 'workouts have'} something that doesn’t suit me right now. Please`, { id: 'suit', text: off.length === 1 ? 'swap it' : 'swap them', hint: 'Puts in the closest movements that suit you', onPress: () => change('Your plan suits you now.', suit) }, '.']} /> : null}{s.workouts.length ? [0, 7].map((w) => <Week key={w} start={addDays(monday(TODAY), w)} title={w ? 'Next week' : 'This week'} />) : <Empty title="Start from Today" action="Go to Today" onAction={() => go('today')}>Your first workouts make this page.</Empty>}</Page>;
}
/** Workouts are large lines and rest days small ones, so the rhythm of the week can be seen. */
function Week({ start, title }: { start: string; title: string }) {
  const { s, go } = useForm(), styles = useStyles(), { narrow, roomy } = useLook();
  return <View style={styles.week}><Txt role="bodyStrong" tone="soft" accessibilityRole="header" style={styles.weekName}>{title}</Txt>{Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => {
    const w = workoutOn(s, d), today = d === TODAY, past = d < TODAY; if (!w) return past ? null : <View key={d} style={styles.rest}><Txt role="meta" tone="soft" style={roomy ? undefined : styles.day}>{today ? 'Today' : shortDay(d)}</Txt><Txt role="meta" tone="soft">rest</Txt></View>;
    return <Tap key={d} testID={`plan-${w.id}`} label={`${longDay(d)}, ${shortDate(d)}. ${w.name}, ${w.done ? 'done' : `${w.minutes} minutes${w.time ? `, ${w.time}` : ''}`}`} onPress={() => go('day', { id: w.id })} style={[styles.line, roomy && styles.tall]} down={styles.down}>
      <View style={roomy ? undefined : styles.day}><Txt role="bodyStrong" tone={today ? 'action' : 'ink'}>{today ? 'Today' : shortDay(d)}</Txt><Txt role="caption" tone="soft">{shortDate(d)}</Txt></View>
      <View style={styles.grow}><Txt role="sectionTitle" tone={w.done ? 'soft' : 'ink'}>{w.name}</Txt><Txt role="meta" tone="soft">{w.done ? 'Done' : [w.time, `${w.minutes} minutes`, heavyDays(s).some((h) => longDay(d).toLowerCase().startsWith(h)) ? 'heavier' : ''].filter(Boolean).join(', ')}</Txt></View>
      {w.done ? <View style={styles.tick}><Icon name="check" tone="onAction" box={size.iconSmall} /></View> : narrow || roomy ? null : <View style={styles.pics}>{w.moves.slice(0, 3).map((m, n) => <View key={m.key} style={n ? styles.lap : undefined}><Pic id={m.id} box={k.mini + space.s8} plain start /></View>)}</View>}</Tap>; })}</View>;
}

export function Day({ p }: { p: Params }) {
  const { s, go, change } = useForm(), { start } = useWorkout(), w = s.workouts.find((x) => x.id === p.id), [open, setOpen] = useState<string | null>(p.open ?? null), x = w?.done ? s.sessions.find((y) => y.id === w.done) : undefined;
  if (!w) return <Page testID="day" title="My plan"><Empty title="This workout isn’t in your plan any more" action="Open my plan" onAction={() => go('plan')} /></Page>;
  const word = (kind: string, text: string): Bit => ({ id: kind, text, onPress: () => go('word', { kind, id: w.id }) }), when = capital(onDay(w.date, shortDate));
  if (x) return <Page testID="day" title={`${longDay(w.date)}, ${shortDate(w.date)}`}><Sentence bits={[`${longDay(w.date)} was ${w.name}: ${plural(countSets(x.moves), 'set')} in ${plural(x.minutes, 'minute')}.`]} /><DoneLog session={x} /></Page>;
  return <Page testID="day" title={shortDate(w.date)} action={s.profile.onHold || s.live ? undefined : misfits(s, w).length ? <Button testID="suit" label={misfits(s, w).length === 1 ? 'Swap it for me' : 'Swap them for me'} onPress={() => change('Your plan suits you now.', suit)} /> : <Button icon="play" testID="day-start" kind={w.date === TODAY ? 'main' : 'quiet'} label={w.date === TODAY ? 'Start' : 'Do it now'} onPress={() => start(w)} />}>
    <Sentence testID="day-sentence" bits={[word('when', when), 'is', word('kind', w.name), ',', word('minutes', `${w.minutes} minutes`), ',', word('time', w.time ? `at ${w.time}` : 'any time'), '.']} />
    {!s.profile.onHold && misfits(s, w).length ? <Sentence role="sectionTitle" bits={[sayMisfits(misfits(s, w).length)]} /> : null}<Lines label="Movements">{w.moves.map((m, i) => <Move key={m.key} w={w} m={m} at={i} open={open === m.key} onOpen={() => setOpen(open === m.key ? null : m.key)} />)}</Lines>
    <Part><Word role="sectionTitle" mark={{ id: 'moves', text: `Add or take out movements`, onPress: () => go('word', { kind: 'moves', id: w.id }) }} /></Part></Page>;
}
/** Closed, a line. Open, every set as a small sentence whose numbers can be changed. */
function Move({ w, m, at, open, onOpen }: { w: Workout; m: PlannedMove; at: number; open: boolean; onOpen: () => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), name = nameOf(m.id), units = s.profile.units, edit = (said: string, make: (f: Facts) => Facts) => change(said, byHand(w.id, make)), part = (i: number, what: string) => go('word', { kind: 'set', id: w.id, key: m.key, i: `${i}`, part: what });
  return <View style={styles.move}><Tap testID={`move-${m.id}`} open={open} label={`${name}. ${sayMove(m, units)}`} onPress={onOpen} style={styles.moveTop} down={styles.down}>{open && !narrow ? null : <Pic id={m.id} box={k.pic} plain />}<View style={styles.grow}><Txt role={open ? 'sectionTitle' : 'bodyStrong'}>{name}</Txt>{open ? null : <Txt role="meta" tone={whyNot(s, m.id) ? 'care' : 'soft'} digits>{whyNot(s, m.id) ?? sayMove(m, units)}</Txt>}</View><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>
    {open ? <View style={styles.open}><View style={narrow || roomy ? styles.stack : styles.beside}>{narrow ? null : <Pic id={m.id} box={k.picBig} plain />}<View style={styles.sets}>{m.sets.map((x, i) => <View key={i} style={styles.set}><Txt role="meta" tone="soft">{`Set ${i + 1}`}</Txt><Word mark={{ id: `${m.id}-${i}-count`, text: x.secs !== undefined ? `${x.secs} seconds` : `${x.reps} reps`, onPress: () => part(i, 'count') }} />{x.load ? <Word mark={{ id: `${m.id}-${i}-load`, text: `${units === 'kg' ? Math.round(x.load / 2.205) : x.load} ${units}`, onPress: () => part(i, 'load') }} /> : null}</View>)}
      <View style={styles.tools}><IconButton icon="minus" label={`One set fewer of ${name}`} disabled={m.sets.length < 2} onPress={() => edit(`${name} has ${numberWord(m.sets.length - 1)} ${m.sets.length === 2 ? 'set' : 'sets'} now.`, (f) => setSets(f, w.id, m.key, m.sets.slice(0, -1)))} /><Txt role="meta">{plural(m.sets.length, 'set')}</Txt><IconButton icon="plus" label={`One more set of ${name}`} disabled={m.sets.length > 5} onPress={() => edit(`${name} has ${numberWord(m.sets.length + 1)} sets now.`, (f) => setSets(f, w.id, m.key, [...m.sets, { ...m.sets[m.sets.length - 1] }]))} /></View></View></View>
      {m.find ? <Txt role="meta" tone="soft">You find this weight in the workout itself.</Txt> : null}{m.why ? <Txt tone="soft">{m.why}</Txt> : null}<Txt>{cuesFor(s, m.id).find((c) => !c.hidden)?.text}</Txt>
      <View style={styles.acts}><Button small kind="quiet" icon="repeat" testID={`swap-${m.id}`} label="Swap" onPress={() => go('word', { kind: 'swap', id: w.id, key: m.key })} /><Button small kind="quiet" label="See it" spoken={`See how to do ${low(name)}`} onPress={() => go('movement', { id: m.id })} />
        <IconButton icon="arrow-up" label={`${name} earlier`} disabled={!at} onPress={() => edit(`${name} comes earlier now.`, (f) => shiftMove(f, w.id, m.key, -1))} /><IconButton icon="arrow-down" label={`${name} later`} disabled={at === w.moves.length - 1} onPress={() => edit(`${name} comes later now.`, (f) => shiftMove(f, w.id, m.key, 1))} /><IconButton icon="trash-2" label={`Take out ${name}`} testID={`out-${m.id}`} disabled={w.moves.length < 2} onPress={() => edit(`${capital(low(name))} is out.`, (f) => removeMove(f, w.id, m.key))} /></View></View> : null}</View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  grow: { flex: 1, minWidth: 0 }, week: { gap: 0 }, weekName: { paddingBottom: space.s4 }, day: { width: k.dayWord }, rest: { flexDirection: 'row', alignItems: 'center', minHeight: k.restLine }, line: { flexDirection: 'row', alignItems: 'center', minHeight: short ? k.rowTight : k.row, paddingVertical: space.s8, borderTopWidth: k.hair, borderTopColor: wash.leaf }, tall: { flexDirection: 'column', alignItems: 'flex-start' }, down: { backgroundColor: wash.leafPale },
  tick: { width: k.tick, height: k.tick, borderRadius: k.tick / 2, backgroundColor: c.action, alignItems: 'center', justifyContent: 'center' }, pics: { flexDirection: 'row' }, lap: { marginLeft: k.miniLap },
  move: { borderBottomWidth: k.hair, borderBottomColor: wash.leaf }, moveTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: k.row, paddingVertical: space.s4 }, open: { gap: space.s16, paddingBottom: space.s20 }, beside: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, stack: { gap: space.s12 }, sets: { flexShrink: 1, gap: space.s12 }, set: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, tools: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
}));
