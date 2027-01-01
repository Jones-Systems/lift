// One workout in the plan: every movement with every set, and everything that can change.
import { useState } from 'react';
import { View } from 'react-native';
import { movements, searchMovements } from '../../../movements/data/movements';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../core/dates';
import { addMove, countSets, cuesFor, moveWorkout, nameOf, plural, removeMove, sayMove, setSets, shiftMove, swapMove, workoutOn } from '../../core/facts';
import { useWorkout } from '../../core/live';
import { useForm } from '../../core/store';
import type { Params, PlannedMove } from '../../core/types';
import { Button, Buttons, Empty, Field, IconButton, Page, Row, Rows, Section, SetLines, SheetBody, Stack, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { Pic } from '../../person';

export function Day({ p }: { p: Params }) {
  const { s, go } = useForm(), { start } = useWorkout(), w = s.workouts.find((x) => x.id === p.id), [open, setOpen] = useState<string | null>(p.open ?? null);
  if (!w) return <Page title="Workout"><Empty title="This workout isn't in your plan any more" action="Open your plan" onAction={() => go('plan')} /></Page>;
  const today = w.date === TODAY;
  return <Page testID="day" kicker={[sayDay(w.date), w.time].filter(Boolean).join(', ')} title={w.name}>
    <Stack gap="s16"><Txt tone="soft">{`${w.minutes} minutes, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}`}</Txt>
      {s.profile.onHold ? null : <Buttons>{w.done ? <Button fill kind="quiet" label="See what you did" onPress={() => go('session', { id: w.done! })} /> : <><Button fill icon="play" testID="day-start" label={today ? 'Start' : 'Do it now'} onPress={() => start(w)} /><Button fill kind="quiet" icon="calendar-days" testID="day-move" label="Move" onPress={() => go('move-day', { id: w.id })} /></>}</Buttons>}</Stack>
    <Section title="Movements"><Rows>{w.moves.map((m, i) => <Move key={m.key} workout={w.id} m={m} at={i} of={w.moves.length} open={open === m.key} locked={!!w.done} onOpen={() => setOpen(open === m.key ? null : m.key)} />)}</Rows>
      {w.done ? null : <Button kind="quiet" icon="plus" testID="day-add" label="Add a movement" onPress={() => go('add-move', { id: w.id })} />}</Section>
  </Page>;
}
function Move({ workout, m, at, of, open, locked, onOpen }: { workout: string; m: PlannedMove; at: number; of: number; open: boolean; locked: boolean; onOpen: () => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), name = nameOf(m.id);
  return <View><Row testID={`move-${m.id}`} left={<Pic id={m.id} />} title={name} sub={sayMove(m, s.profile.units)} open={open} onPress={onOpen} />
    {open ? <View style={styles.open}>
      <View style={roomy || narrow ? styles.stack : styles.beside}><Pic id={m.id} box={140} /><View style={styles.grow}><SetLines tight={!narrow} id={m.id} sets={m.sets} />{m.find ? <Txt role="meta" tone="soft">You'll find your weight in your first workout.</Txt> : null}</View></View>
      {m.why ? <Txt tone="soft">{m.why}</Txt> : null}
      <Txt>{cuesFor(s, m.id).filter((x) => !x.hidden).slice(0, 2).map((x) => x.text).join(' ')}</Txt>
      {locked ? null : <><Buttons><Button fill small kind="quiet" icon="repeat" testID={`swap-${m.id}`} label="Swap" onPress={() => go('add-move', { id: workout, key: m.key })} /><Button fill small kind="quiet" icon="person-standing" label="How to do it" onPress={() => go('movement', { id: m.id })} /></Buttons>
        <View style={styles.tools}>
          <IconButton icon="arrow-up" label={`Move ${name} earlier`} disabled={at === 0} onPress={() => change(`${name} is now earlier.`, (f) => shiftMove(f, workout, m.key, -1))} />
          <IconButton icon="arrow-down" label={`Move ${name} later`} disabled={at === of - 1} onPress={() => change(`${name} is now later.`, (f) => shiftMove(f, workout, m.key, 1))} />
          <IconButton icon="plus" label={`One more set of ${name}`} disabled={m.sets.length >= 6} onPress={() => change(`${name}: ${plural(m.sets.length + 1, 'set')}.`, (f) => setSets(f, workout, m.key, [...m.sets, { ...m.sets[m.sets.length - 1] }]))} />
          <IconButton icon="minus" label={`One set fewer of ${name}`} disabled={m.sets.length <= 1} onPress={() => change(`${name}: ${plural(m.sets.length - 1, 'set')}.`, (f) => setSets(f, workout, m.key, m.sets.slice(0, -1)))} />
          <IconButton icon="trash-2" label={`Take out ${name}`} disabled={of <= 1} onPress={() => change(`${name} is out of this workout.`, (f) => removeMove(f, workout, m.key))} />
        </View></>}
    </View> : null}</View>;
}

export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id); if (!w) return null;
  return <SheetBody testID="move-day"><Txt tone="soft">{`${w.name} is on ${longDay(w.date)}. If the day you pick has a workout, the two change places.`}</Txt>
    <Rows>{Array.from({ length: 10 }, (_, i) => addDays(TODAY, i)).filter((d) => d !== w.date && !workoutOn(s, d)?.done).map((d) => { const there = workoutOn(s, d); return <Row key={d} testID={`to-${d}`} title={d === TODAY ? 'Today' : longDay(d)} sub={there ? `${shortDate(d)}. Changes places with ${there.name}` : `${shortDate(d)}. Free`} plain
      onPress={() => { back(); change(`${w.name} is now on ${d === TODAY ? 'today' : longDay(d)}.`, (f) => moveWorkout(f, w.id, d)); }} />; })}</Rows>
  </SheetBody>;
}
/** Adds a movement to a planned workout, or swaps the one named by `key`. */
export function AddMove({ p }: { p: Params }) {
  const { s, back, change } = useForm(), [query, setQuery] = useState(''), w = s.workouts.find((x) => x.id === p.id); if (!w) return null;
  const from = w.moves.find((m) => m.key === p.key), family = movements.find((m) => m.id === from?.id)?.family, have = new Set(w.moves.map((m) => m.id));
  const list = (query.trim() ? searchMovements(movements, { query }) : family ? movements.filter((m) => m.family === family) : movements).filter((m) => !have.has(m.id));
  const pick = (id: string) => { back(); if (from) change(`${nameOf(id)} instead of ${nameOf(from.id)}.`, (f) => swapMove(f, w.id, from.key, id)); else change(`${nameOf(id)} is in ${w.name}.`, (f) => addMove(f, w.id, id)); };
  return <SheetBody testID="add-move">{from ? <Txt tone="soft">{`Instead of ${nameOf(from.id)}. These work the same part of the body.`}</Txt> : null}<Field label="Search movements" hideLabel placeholder="Search movements" value={query} onChangeText={setQuery} />
    {list.length ? <Rows>{list.map((m) => <Row key={m.id} testID={`pick-${m.id}`} left={<Pic id={m.id} />} title={m.name} sub={m.everyday} plain onPress={() => pick(m.id)} />)}</Rows> : <Empty title="No movement by that name">Try a part of the body, like legs or back.</Empty>}</SheetBody>;
}
const useStyles = makeStyles(() => ({ open: { paddingHorizontal: space.s16, paddingBottom: space.s16, gap: space.s16 }, beside: { flexDirection: 'row', gap: space.s16, alignItems: 'center' }, stack: { gap: space.s12 }, grow: { flex: 1 }, tools: { flexDirection: 'row', justifyContent: 'space-between' } }));
