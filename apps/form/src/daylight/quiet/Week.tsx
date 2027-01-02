// Sheets over the plan: what a usual week looks like, and moving, adding and swapping. Every change shows in the week at once, with Undo.
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { movementById, movements, searchMovements } from '../../movements/data/movements';
import type { Family } from '../../movements/contract';
import { addWorkout, canGo, capital, edit, kinds as kindsOf, place, shiftsFor } from '../../whole/areas/today/changes';
import { answerFor, insteadOf, mayChoose, suitable } from '../../whole/core/care';
import { addDays, dayIds, longDay, monday, shortDate, shortDay, TODAY } from '../../whole/core/dates';
import { addMove, moveWorkout, nameOf, plural, setTime, swapMove, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DayId, Params } from '../../whole/core/types';
import { Field, Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { Pic } from '../../whole/person';
import { clockAt, coming, dayName, heavyDays, minutesAt, sayDays, setDays, setHeavy, setUsualMinutes, trainingDays, usualMinutes } from '../words/facts';
import { Act, Link, Links, Row, Rule, Steady, Words } from './parts';
import { Inside } from './Sheets';
import { clear, k, line } from './tokens';

const onDay = (d: string) => (d === TODAY ? 'today' : d === addDays(TODAY, 1) ? 'tomorrow' : `on ${longDay(d)}`);
export function Week() {
  const { s, back, change } = useForm(), styles = useStyles(), days = trainingDays(s), heavy = heavyDays(s), minutes = usualMinutes(s), next = coming(s), times = [...new Set(next.map((w) => w.time))], time = times.length === 1 && times[0] ? `${minutesAt(times[0])}` : 'any', list = [...new Set([15, 20, 25, 30, 35, 40, 45, 50, 60, minutes])].sort((a, b) => a - b);
  const train = (d: DayId) => { const on = days.includes(d), to = on ? days.filter((x) => x !== d) : dayIds.filter((x) => x === d || days.includes(x)); if (to.length) change(`You train on ${sayDays(to)} now.`, (f) => setDays(f, to)); }, lift = (d: DayId) => { const to = heavy.includes(d) ? heavy.filter((x) => x !== d) : [...heavy, d]; change(to.length ? `A little heavier on ${sayDays(to)}.` : 'Every day is about the same.', (f) => setHeavy(f, to)); };
  const from = addDays(monday(TODAY), 7), shown = next.filter((w) => w.date >= from && w.date < addDays(from, 7));
  return <Inside testID="week-sheet" footer={<Act testID="week-done" label="Done" onPress={back} />}>
    <View style={styles.result} accessibilityLiveRegion="polite"><Txt role="bodyStrong">Next week</Txt>{shown.map((w) => <Txt key={w.id} role="meta" digits>{`${shortDay(w.date)}, ${shortDate(w.date)}:  ${w.name}, ${w.minutes} min${w.time ? `, ${w.time}` : ''}`}</Txt>)}</View>
    <View><Txt role="bodyStrong">Which days</Txt><DayLine label="Days you train" on={days} all={dayIds} testID="train" onPick={train} /></View>
    <View><Txt role="bodyStrong">How long, in minutes</Txt><Words serif label="How long" testID="minutes" options={list.map((n) => ({ id: `${n}`, label: `${n}` }))} value={`${minutes}`} onChange={(n) => change(`About ${n} minutes each time.`, (f) => setUsualMinutes(f, Number(n)))} /></View>
    <View><Txt role="bodyStrong">What time</Txt><Words serif label="What time" testID="time" options={[{ id: 'any', label: 'Any time' }, ...Array.from({ length: 33 }, (_, i) => 300 + i * 30).map((n) => ({ id: `${n}`, label: clockAt(n).replace(':00', '') }))]} value={time} onChange={(n) => change(n === 'any' ? 'Any time suits now.' : `Your workouts are at ${clockAt(Number(n))}.`, (f) => coming(f).reduce((x, w) => setTime(x, w.id, n === 'any' ? undefined : clockAt(Number(n))), f))} /></View>
    <View><Txt role="bodyStrong">Heavier days</Txt><Txt role="meta" tone="soft">A little more weight, and two reps fewer</Txt><DayLine label="Heavier days" on={heavy} all={days} testID="heavy" onPick={lift} /></View></Inside>;
}
/** Days on a line. Each one that is on carries its own heavier piece. */
function DayLine({ label, on, all, onPick, testID }: { label: string; on: readonly DayId[]; all: readonly DayId[]; onPick: (d: DayId) => void; testID: string }) {
  const styles = useStyles();
  return <View accessibilityLabel={label} style={styles.days}><View style={styles.dayRule} />{all.map((d) => { const is = on.includes(d); return <Tap key={d} role="checkbox" testID={`${testID}-${d}`} chosen={is} label={dayName(d)} onPress={() => onPick(d)} style={styles.day}><Steady to={1.15}><Txt role={is ? 'bodyStrong' : 'body'} tone={is ? 'ink' : 'soft'}>{dayName(d).slice(0, 3)}</Txt></Steady><View style={[styles.piece, is && styles.pieceOn]} /></Tap>; })}</View>;
}

export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), w = s.workouts.find((x) => x.id === p.id); if (!w) return <Inside testID="move-day"><Txt tone="soft">This workout is not in your plan any more.</Txt></Inside>;
  const days = Array.from({ length: 12 }, (_, i) => addDays(TODAY, i)).filter((d) => d !== w.date && !workoutOn(s, d)?.done);
  return <Inside testID="move-day"><Txt tone="soft">{`${w.name} is ${w.date < TODAY ? `from ${longDay(w.date)}` : onDay(w.date)} now.`}</Txt><View><Rule ink />{days.map((d) => { const there = workoutOn(s, d); return <Row key={d} testID={`to-${d}`} title={d === TODAY ? 'Today' : longDay(d)} sub={there ? `${shortDate(d)}. Changes places with ${there.name.toLowerCase()}` : `${shortDate(d)}. Free`} onPress={() => { back(); change(`${w.name} is ${onDay(d)} now.`, (f) => moveWorkout(f, w.id, d)); }} />; })}</View></Inside>;
}
/** A free day: bring a workout that is already planned, or do one more. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change } = useForm(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3), more = kindsOf(s);
  if (s.profile.onHold) return <Inside testID="add-workout"><Txt>See a doctor first. Your plan waits for you.</Txt></Inside>;
  return <Inside testID="add-workout"><Txt tone="soft">{`${capital(day === TODAY ? 'today' : longDay(day))}, ${shortDate(day)}, is free.`}</Txt>{move.length ? <View><Txt role="bodyStrong">Bring one here</Txt><Rule ink />{move.map((w) => <Row key={w.id} testID={`bring-${w.id}`} left={<Pic id={w.moves[0]?.id ?? ''} box={k.pic} playing={false} plain />} title={w.name} sub={`Now ${onDay(w.date)}, ${w.minutes} min`} onPress={() => { back(); change(`${w.name} is ${onDay(day)} now.`, (f) => place(f, shiftsFor(f, w.id, day))); }} />)}</View> : null}
    <View><Txt role="bodyStrong">{move.length ? 'Or do one more' : 'Choose a workout'}</Txt><Rule ink />{more.map((w) => <Row key={w.name} testID={`add-${w.name}`} left={<Pic id={w.moves[0]?.id ?? ''} box={k.pic} playing={false} plain />} title={w.name} sub={`${w.minutes} min, ${plural(w.moves.length, 'movement')}`} onPress={() => { back(); change(`${w.name} is ${onDay(day)} too.`, (f) => addWorkout(f, w, day)); }} />)}</View></Inside>;
}
const families: readonly { id: Family | 'all'; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'arms', label: 'Arms' }, { id: 'middle', label: 'Core' }];
/** Adds a movement, or swaps the one named by `key`. What does not suit this person is never offered. */
export function AddMove({ p }: { p: Params }) {
  const { s, back, go, change } = useForm(), styles = useStyles(), w = s.workouts.find((x) => x.id === p.id), from = w?.moves.find((m) => m.key === p.key), [query, setQuery] = useState(''), [family, setFamily] = useState<Family | 'all'>(movementById[from?.id ?? '']?.family ?? 'all'), have = (w?.moves ?? []).map((m) => m.id), best = from ? insteadOf(s, from.id, have) : null, fine = useMemo(() => suitable(s), [s]); if (!w) return null;
  const asked = query.trim() ? searchMovements(movements, { query }) : null, list = (asked ? asked.filter((m) => mayChoose(s, m.id)) : fine.filter((m) => family === 'all' || m.family === family)).filter((m) => !have.includes(m.id)).sort((a, b) => Number(b.id === best) - Number(a.id === best)).slice(0, 24), hidden = asked ? asked.length - asked.filter((m) => mayChoose(s, m.id)).length : 0;
  const pick = (id: string) => { back(); change(from ? `${nameOf(id)} instead of ${nameOf(from.id).toLowerCase()}.` : `${nameOf(id)} is in ${w.name.toLowerCase()}.`, (f) => edit(f, w.id, (x) => (from ? swapMove(x, w.id, from.key, id) : addMove(x, w.id, id)))); };
  return <Inside testID="add-move">{from ? <Txt tone="soft">{`In place of ${nameOf(from.id).toLowerCase()}.`}</Txt> : null}<Field label="Find a movement" hideLabel placeholder="Name or body part" value={query} onChangeText={setQuery} testID="find" style={styles.field} />{asked ? null : <Words label="Part of the body" testID="family" options={families} value={family} onChange={setFamily} />}
    <View>{list.map((m) => { const a = answerFor(s, m.id); return <Row key={m.id} testID={`pick-${m.id}`} left={<Pic id={m.id} box={k.pic} playing={false} plain />} title={m.name} sub={m.id === best ? `Closest to what you had. ${m.everyday}` : a.help ?? a.why ?? m.everyday} onPress={() => pick(m.id)} />; })}</View>{list.length ? null : <Txt tone="soft">{hidden ? 'Those ask for something you said is hard or sore, so they are left out.' : 'Nothing by that name. Try a part of the body, like legs or back.'}</Txt>}
    <Links><Link testID="all-moves" label="Look through every movement" onPress={() => go('library', { id: w.id, ...(from ? { key: from.key } : null) })} /></Links></Inside>;
}
const useStyles = makeStyles(({ c }) => ({
  result: { borderLeftWidth: line.heavy, borderLeftColor: c.action, paddingLeft: space.s12 }, days: { flexDirection: 'row' }, dayRule: { position: 'absolute', left: 0, right: 0, bottom: 0, height: line.thin, backgroundColor: c.soft }, day: { flex: 1, minHeight: k.tap, alignItems: 'center', justifyContent: 'center' }, piece: { position: 'absolute', left: space.s4, right: space.s4, bottom: 0, height: line.heavy }, pieceOn: { backgroundColor: c.ink }, field: { backgroundColor: clear, borderWidth: 0, borderBottomWidth: line.mid, borderColor: c.ink, borderRadius: 0, paddingHorizontal: 0 },
}));
