// One workout in your plan, open for changes: another day, other movements, and every set with its own reps and weight. Each change can be undone.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import type { Family } from '../../movements/contract';
import { answerFor, helpFor, insteadOf, mayChoose, suitable } from '../../whole/core/care';
import { addDays, longDay, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { addMove, countSets, cuesFor, moveWorkout, nameOf, plural, removeMove, saySet, setSets, shiftMove, swapMove, workoutOn } from '../../whole/core/facts';
import { addWorkout as addWorkoutTo, canGo, kinds as workouts, place as placeDays, shiftsFor } from '../../whole/areas/today/changes';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove } from '../../whole/core/types';
import { Button, Field, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { FaceStack } from './Faces';
import { Below, bigTitle, Line, Link, Links, Paper, Part, SetDials, Sets, Words } from './parts';
import { together, trainsOn, useCrew } from './people';
import { box, round } from './tokens';
import { Suit, useStart } from './Suit';

export function Day({ p }: { p: Params }) {
  const { s, go } = useForm(), start = useStart(), { pals } = useCrew(), styles = useStyles(), { roomy } = useLook(), w = s.workouts.find((x) => x.id === p.id), [open, setOpen] = useState<string | null>(p.open ?? null);
  if (!w) return <Paper testID="day" back><Txt role="pageTitle">This workout isn't in your plan any more</Txt><Links><Link label="Open your plan" onPress={() => go('plan')} /></Links></Paper>;
  const too = pals.filter((x) => trainsOn(x, w.date)), mayStart = !w.done && !s.live && !s.profile.onHold;
  return <Paper testID="day" back footer={mayStart ? <Button icon="play" testID="day-start" label={w.date === TODAY ? 'Start' : 'Do it today instead'} onPress={() => start(w)} /> : undefined}>
    <View style={styles.head}><Txt tone="soft">{[sayDay(w.date), w.time].filter(Boolean).join(', ')}</Txt><Txt role="display" accessibilityRole="header" style={bigTitle(roomy)}>{w.name}</Txt><Txt tone="soft">{`${w.minutes} min, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}`}</Txt>
      {too.length ? <View style={styles.too}><FaceStack pals={too} all={pals} /><Txt role="meta" tone="soft" style={styles.grow}>{`${together(too.slice(0, 3).map((x) => x.name))} ${too.length > 1 ? 'train' : 'trains'} that day too`}</Txt></View> : null}
      {w.done ? null : <Links><Link icon="calendar-days" testID="day-move" label="Another day" onPress={() => go('move-day', { id: w.id })} />{pals.length ? <Link icon="users-round" testID="day-suggest" label="Ask someone to join" onPress={() => go('suggest', { id: w.id })} /> : null}</Links>}</View>
    {w.done ? null : <Suit of={[w]} />}
    <View>{w.moves.map((m, i) => <Move key={m.key} workout={w.id} m={m} at={i} of={w.moves.length} open={open === m.key} locked={!!w.done} onOpen={() => setOpen(open === m.key ? null : m.key)} />)}</View>
    {w.done ? null : <Links><Link icon="plus" testID="day-add" label="Add a movement" onPress={() => go('add-move', { id: w.id })} /></Links>}
  </Paper>;
}
function Move({ workout, m, at, of, open, locked, onOpen }: { workout: string; m: PlannedMove; at: number; of: number; open: boolean; locked: boolean; onOpen: () => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), { roomy } = useLook(), [pick, setPick] = useState(0), name = nameOf(m.id), i = Math.min(pick, m.sets.length - 1), help = helpFor(s, m.id), limit = answerFor(s, m.id);
  const save = (words: string, sets: PlannedMove['sets']) => change(words, (f) => setSets(f, workout, m.key, sets));
  return <View style={styles.move}>
    <Tap testID={`move-${m.id}`} open={open} label={`${name}, ${plural(m.sets.length, 'set')}`} hint={open ? 'Closes it' : 'Opens it for changes'} onPress={onOpen} style={styles.moveHead}><Pic id={m.id} box={open ? box.now : box.pic} plain /><View style={styles.grow}><Txt role={open ? 'sectionTitle' : 'bodyStrong'}>{name}</Txt>{open ? <Txt role="meta" tone="soft">{movementById[m.id]?.everyday}</Txt> : <Sets plain id={m.id} sets={m.sets} />}</View></Tap>
    {open ? <View style={styles.open}>
      {m.why ? <Txt tone="soft">{m.why}</Txt> : null}{help ? <Txt tone="soft">{help}</Txt> : limit.why ? <Txt tone="care">{`${limit.why}. You can swap it below.`}</Txt> : null}
      {locked ? <Sets id={m.id} sets={m.sets} /> : <>
        <View accessibilityRole="radiogroup" accessibilityLabel="Which set to change" style={[styles.tabs, roomy && styles.tall]}>{m.sets.map((x, n) => <Tap key={n} role="radio" testID={`set-${m.id}-${n + 1}`} chosen={n === i} label={`Set ${n + 1}, ${saySet(x, m.id, s.profile.units)}`} onPress={() => setPick(n)} style={[styles.tab, n === i && styles.tabOn]}><Txt role="caption" tone="soft">{`Set ${n + 1}`}</Txt><Txt role="meta" digits style={styles.strong}>{saySet(x, m.id, s.profile.units).split(', ')[0]}</Txt><Txt role="meta" tone="soft" digits>{saySet(x, m.id, s.profile.units).split(', ')[1]?.replace(' each', '') ?? ' '}</Txt></Tap>)}</View>
        <SetDials name={`${m.id}-`} id={m.id} set={m.sets[i]} find={m.find} onChange={(d) => { const next = { ...m.sets[i], ...d }; save(`${name}, set ${i + 1}: ${saySet(next, m.id, s.profile.units)}.`, m.sets.map((x, n) => (n === i ? next : x))); }} />
        {m.find ? <Txt role="meta" tone="soft">Not sure of the weight? Leave it, and find it in the workout.</Txt> : null}
        <Links><Link icon="plus" testID={`more-sets-${m.id}`} label="Add a set" disabled={m.sets.length >= 6} onPress={() => { save(`${name} has ${m.sets.length + 1} sets.`, [...m.sets, { ...m.sets[m.sets.length - 1] }]); setPick(m.sets.length); }} /><Link icon="minus" testID={`less-sets-${m.id}`} label={`Take out set ${i + 1}`} disabled={m.sets.length <= 1} onPress={() => save(`${name} has ${plural(m.sets.length - 1, 'set')}.`, m.sets.filter((_, n) => n !== i))} />
          <Link icon="repeat" testID={`swap-${m.id}`} label="Swap it" onPress={() => go('add-move', { id: workout, key: m.key })} /><Link icon="person-standing" label="How to do it" onPress={() => go('movement', { id: m.id })} />
          <Link icon="arrow-up" label="Earlier" spoken={`Move ${name} earlier`} disabled={at === 0} onPress={() => change(`${name} comes earlier now.`, (f) => shiftMove(f, workout, m.key, -1))} /><Link icon="arrow-down" label="Later" spoken={`Move ${name} later`} disabled={at === of - 1} onPress={() => change(`${name} comes later now.`, (f) => shiftMove(f, workout, m.key, 1))} />
          <Link icon="trash-2" tone="stop" testID={`out-${m.id}`} label="Take it out" spoken={`Take out ${name}`} disabled={of <= 1} onPress={() => change(`${name} is out of this workout.`, (f) => removeMove(f, workout, m.key))} /></Links></>}
      <Txt role="meta" tone="soft">{cuesFor(s, m.id).filter((x) => !x.hidden).map((x) => x.text).join(' ')}</Txt>
    </View> : null}</View>;
}
export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), { pals } = useCrew(), w = s.workouts.find((x) => x.id === p.id); if (!w) return null;
  const days = Array.from({ length: 12 }, (_, i) => addDays(TODAY, i)).filter((d) => d !== w.date && !workoutOn(s, d)?.done);
  return <Below testID="move-day"><Txt tone="soft">{`${w.name} is on ${longDay(w.date)}. If the new day already has a workout, the two change places.`}</Txt>
    <View>{days.map((d, i) => { const there = workoutOn(s, d), too = pals.filter((x) => trainsOn(x, d)); return <Line key={d} last={i === days.length - 1} testID={`to-${d}`} title={d === TODAY ? 'Today' : `${longDay(d)}, ${shortDate(d)}`} sub={[there ? `Changes places with ${there.name}` : 'Free', too.length ? `${together(too.slice(0, 3).map((x) => x.name))} ${too.length > 1 ? 'train' : 'trains'} then` : ''].filter(Boolean).join('. ')} right={<FaceStack pals={too} all={pals} />}
      onPress={() => { back(); change(`${w.name} is now on ${d === TODAY ? 'today' : longDay(d)}.`, (f) => moveWorkout(f, w.id, d)); }} />; })}</View></Below>;
}
/** A free day: bring a workout that is already planned, or do one more. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change } = useForm(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3), more = workouts(s), name = sayDay(day), size = (w: { minutes: number; moves: readonly { id: string }[] }) => `${w.minutes} min, ${plural(w.moves.length, 'movement')}`;
  if (s.profile.onHold) return <Below testID="add-workout"><Txt>Check with a doctor first. Your plan waits for you.</Txt></Below>;
  return <Below testID="add-workout"><Txt tone="soft">{`${name} is free.`}</Txt>{move.length ? <Part title="Bring one here"><View>{move.map((w, i) => <Line key={w.id} last={i === move.length - 1} testID={`bring-${w.id}`} left={<Pic id={w.moves[0]?.id ?? ''} box={box.pic} plain />} title={w.name} sub={`Now on ${sayDay(w.date)}`} onPress={() => { back(); change(`${w.name} is now on ${name}.`, (f) => placeDays(f, shiftsFor(f, w.id, day))); }} />)}</View></Part> : null}
    <Part title={move.length ? 'Or do one more' : 'Choose a workout'}><View>{more.map((w, i) => <Line key={w.name} last={i === more.length - 1} testID={`add-${w.name}`} left={<Pic id={w.moves[0]?.id ?? ''} box={box.pic} plain />} title={w.name} sub={size(w)} onPress={() => { back(); change(`${w.name} is on ${name} too.`, (f) => addWorkoutTo(f, w, day)); }} />)}</View></Part></Below>;
}
const kinds: readonly { id: Family | 'all'; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'arms', label: 'Arms' }, { id: 'middle', label: 'Core' }];
/** Adds a movement, or swaps the one named by `key`. What does not suit this person is never offered; what they would rather skip only shows when they look for it by name. */
export function AddMove({ p }: { p: Params }) {
  const { s, go, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id), from = w?.moves.find((m) => m.key === p.key), [query, setQuery] = useState(''), [kind, setKind] = useState<Family | 'all'>(movementById[from?.id ?? '']?.family ?? 'all');
  const have = (w?.moves ?? []).map((m) => m.id), best = from ? insteadOf(s, from.id, have) : null, fine = useMemo(() => suitable(s), [s]); if (!w) return null;
  const found = query.trim() ? searchMovements(movements, { query }).filter((m) => mayChoose(s, m.id)) : fine.filter((m) => kind === 'all' || m.family === kind), list = found.filter((m) => !have.includes(m.id)).sort((a, b) => Number(b.id === best) - Number(a.id === best)), hidden = query.trim() ? searchMovements(movements, { query }).length - found.length : 0;
  const pick = (id: string) => { back(); if (from) change(`${nameOf(id)} instead of ${nameOf(from.id)}.`, (f) => swapMove(f, w.id, from.key, id)); else change(`${nameOf(id)} is in ${w.name}.`, (f) => addMove(f, w.id, id)); };
  return <Below testID="add-move">{from ? <Txt tone="soft">{`In place of ${nameOf(from.id)}.`}</Txt> : null}<Field label="Search movements" hideLabel placeholder="Search by name or body part" value={query} onChangeText={setQuery} />
    {query.trim() ? null : <Words testID="kind" label="Part of the body" options={kinds} value={kind} onChange={setKind} />}
    <View>{list.map((m, i) => { const a = answerFor(s, m.id); return <Line key={m.id} last={i === list.length - 1} testID={`pick-${m.id}`} left={<Pic id={m.id} box={box.pic} plain />} title={m.name} sub={m.id === best ? 'Closest to what you had' : a.help ?? a.why ?? m.everyday} onPress={() => pick(m.id)} />; })}</View>
    {from ? <Links><Link icon="dumbbell" testID="all-moves" label="Look through all movements" onPress={() => go('library', { id: w.id, key: from.key })} /></Links> : null}
    {list.length ? null : <Txt tone="soft">{hidden ? 'Those movements ask for something you said is hard or sore, so they are left out.' : 'Nothing by that name. Try a part of the body, like legs or back.'}</Txt>}</Below>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, strong: { fontWeight: '700' as const }, head: { gap: space.s4 }, too: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingTop: space.s4 },
  move: { borderTopWidth: box.hair, borderTopColor: c.line }, moveHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s12 }, open: { gap: space.s12, paddingBottom: space.s20 },
  tabs: { flexDirection: 'row', gap: space.s4 }, tall: { flexDirection: 'column' }, tab: { flex: 1, minHeight: size.button, borderRadius: round.small, paddingVertical: space.s8, paddingHorizontal: space.s12 }, tabOn: { backgroundColor: c.chosen },
}));
