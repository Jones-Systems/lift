// The panels behind Plan: another day for a workout, a movement in or in place of another, and one more workout.
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { addWorkout, canGo, canSwap, capital, clock, dayWord, edit, keepAnyway, kinds, minutesAt, near, nextFree, onDay, openDay, place, sayShifts, shiftsFor, type How } from '../../whole/areas/today/changes';
import { fits, helpFor, mayChoose, whyNot } from '../../whole/core/care';
import { addDays, dateNumber, longDay, monday, shortDay, TODAY } from '../../whole/core/dates';
import { addMove, countSets, nameOf, plural, setTime, swapMove, workoutOn } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import type { Family, MovementItem } from '../../movements/contract';
import { movementById, movements, searchMovements } from '../../movements/data/movements';

import { useInputType } from '../../variants/a/theme';
import { chart, wash } from '../shared/tokens';
import { Line } from './Lines';
import { Small } from './Panels';
import { partsOf } from './say';
import { sizes } from './tokens';
import { Act, Choose, Word } from './words';

const MORNING = 450, GAP = 15;
export function MoveDay({ p }: { p: Params }) {
  const { s, back, change } = useForm(), styles = useStyles(), w = s.workouts.find((x) => x.id === p.id), [to, setTo] = useState(() => (w ? p.to ?? nextFree(s, w.date < TODAY ? addDays(TODAY, -1) : w.date, w.id) : TODAY)), [how, setHow] = useState<How>('swap'), [time, setTimeTo] = useState(() => minutesAt(w?.time)), [at, setAt] = useState<'this' | 'next'>(() => (to >= addDays(monday(TODAY), 7) ? 'next' : 'this')); if (!w) return null;
  const swaps = canSwap(w.date), way = swaps ? how : 'along', stays = to === w.date, shifts = shiftsFor(s, w.id, to, way), there = stays ? undefined : workoutOn(s, to), after = place(s, shifts), close = stays ? null : near(after, w.id), words = time === null ? undefined : clock(time), timed = words !== w.time, from = monday(TODAY);
  const save = () => { back(); change(shifts.length ? `${sayShifts(shifts)}${timed && words ? ` At ${words}.` : ''}` : words ? `${w.name} is at ${words}.` : `${w.name} has no set time.`, (f) => { const next = place(f, shifts); return openDay(timed ? setTime(next, w.id, words) : next, to); }); };
  const week = (n: number) => <View key={n} style={styles.week}>{[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = addDays(from, n * 7 + i), here = workoutOn(after, d), mine = here?.id === w.id, ok = d === w.date || canGo(s, w.id, d); return <Tap key={d} role="radio" chosen={d === to} disabled={!ok} testID={`to-${d}`} label={`${longDay(d)} ${dateNumber(d)}. ${mine ? `${w.name} goes here` : here ? here.name : 'Free'}`} onPress={() => setTo(d)} style={[styles.day, d === to && styles.dayOn]}><Txt role="caption" maxFontSizeMultiplier={1.1} tone={d === to ? 'onAction' : 'soft'}>{shortDay(d)}</Txt><Txt role={ok ? 'bodyStrong' : 'body'} digits maxFontSizeMultiplier={1.2} tone={d === to ? 'onAction' : ok ? 'ink' : 'soft'}>{dateNumber(d)}</Txt><View style={[styles.dot, here && { backgroundColor: mine ? c.panel : chart.bar }]} /></Tap>; })}</View>, { c } = useLook();
  return <SheetBody testID="move-day" footer={<Act testID="move-save" disabled={stays && !timed} label={!stays ? `Move to ${dayWord(to)}` : timed ? 'Save the time' : 'Pick a day'} onPress={save} />}>
    <View style={styles.row}><Pic id={w.moves[0]?.id ?? ''} box={sizes.pic} plain /><View style={styles.grow}><Txt role="exerciseTitle">{w.name}</Txt><Txt tone="soft">{stays ? capital(dayWord(w.date)) : `${capital(dayWord(w.date))} to ${dayWord(to)}`}</Txt></View></View>
    <View><Choose testID="move-week" label="Which week" options={[{ id: 'this', label: 'This week' }, { id: 'next', label: 'Next week' }]} value={at} onChange={setAt} />{week(at === 'next' ? 1 : 0)}</View>
    {there ? <View><Txt>{`${there.name} is there now.`}</Txt>{swaps ? <Choose testID="how" label={`What happens to ${there.name}`} options={[{ id: 'swap', label: 'Trade days' }, { id: 'along', label: 'Move it along' }]} value={how} onChange={setHow} /> : null}<Txt tone="soft">{`${there.name} goes to ${dayWord(shifts[1]?.to ?? to)}.`}</Txt></View> : close ? <Txt tone="soft">{`${close.other.name} is the day ${close.other.date < to ? 'before' : 'after'}. Two days in a row is fine now and then.`}</Txt> : null}
    {time === null ? <Word testID="set-time" icon="clock" label="Set a time" onPress={() => setTimeTo(MORNING)} /> : <View style={styles.time}><Small testID="move-time" label={`start, ${clock(time).slice(-2)}`} value={clock(time).slice(0, -3)} less={() => setTimeTo(Math.max(240, time - GAP))} more={() => setTimeTo(Math.min(1380, time + GAP))} /><Word testID="no-time" tone="soft" label="No set time" onPress={() => setTimeTo(null)} /></View>}
  </SheetBody>;
}
const parts: { id: Family | 'near'; label: string }[] = [{ id: 'legs', label: 'Legs' }, { id: 'hips', label: 'Hips' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' }, { id: 'arms', label: 'Arms' }, { id: 'middle', label: 'Core' }];
/** Adds a movement to a planned workout, or puts one in place of the one named by `key`. Only what suits this person is offered. */
export function AddMove({ p }: { p: Params }) {
  const { s, back, change } = useForm(), styles = useStyles(), { c, roomy } = useLook(), type = useInputType('body'), [words, setWords] = useState(''), w = s.workouts.find((x) => x.id === p.id), from = w?.moves.find((m) => m.key === p.key), was = from && movementById[from.id], [part, setPart] = useState<Family | 'near'>(was ? 'near' : 'legs'); if (!w) return null;
  const have = new Set(w.moves.map((m) => m.id)), all = (words.trim() ? searchMovements(movements, { query: words }) : movements.filter((m) => m.family === (part === 'near' ? was?.family : part))).filter((m) => !have.has(m.id)), ok = all.filter((m) => fits(s, m.id)), own = words.trim() ? all.filter((m) => mayChoose(s, m.id) && !fits(s, m.id)) : [], close = part === 'near' && was && !words.trim() ? ([[was.easier, 'Easier'], [was.harder, 'Harder']] as const).flatMap(([x, word]) => { const m = x && movementById[x.id]; return m && !have.has(m.id) && fits(s, m.id) ? [{ m, why: `${word}. ${x.how}` }] : []; }) : [], out = all.length - ok.length - own.length;
  const mind = (f: Facts, id: string) => (mayChoose(f, id) && !fits(f, id) ? keepAnyway(f, [id]) : f), pick = (id: string) => { back(); if (from) change(`${nameOf(id)} in place of ${nameOf(from.id)}.`, (f) => edit(mind(f, id), w.id, (x) => swapMove(x, w.id, from.key, id))); else change(`${nameOf(id)} is in ${w.name}.`, (f) => edit(mind(f, id), w.id, (x) => addMove(x, w.id, id))); };
  const row = (m: MovementItem, sub?: string) => <Line key={m.id} testID={`pick-${m.id}`} left={<Pic id={m.id} box={sizes.pic} plain playing={false} />} title={m.name} sub={`${partsOf(m.id)}. ${sub ?? helpFor(s, m.id) ?? m.everyday}`} onPress={() => pick(m.id)} />;
  return <SheetBody testID="add-move">{was ? <Txt tone="soft">{`In place of ${was.name}`}</Txt> : null}
    <TextInput testID="find-move" accessibilityLabel="Search movements" placeholder={roomy ? 'Search' : 'Search by name, like squat'} placeholderTextColor={c.soft} value={words} onChangeText={setWords} {...type.scaling} style={[type.style, styles.field, { color: c.ink }]} />
    {words.trim() ? null : <Choose testID="part" label="Part of the body" options={was ? [{ id: 'near', label: 'Closest' }, ...parts] : parts} value={part} onChange={setPart} />}
    <View>{close.map((x) => row(x.m, x.why))}{ok.filter((m) => !close.some((x) => x.m.id === m.id)).map((m) => row(m))}</View>{own.length ? <View><Txt role="bodyStrong">Yours to choose</Txt>{own.map((m) => row(m, `${whyNot(s, m.id)}.`))}</View> : null}
    {ok.length || own.length ? null : <Txt>{s.profile.onHold ? 'On hold for now. Check with a doctor first.' : 'Nothing like that here. Try another name.'}</Txt>}{out > 0 && !s.profile.onHold ? <Txt testID="left-out" role="meta" tone="soft">{`${plural(out, 'movement')} left out because of what you told Form.`}</Txt> : null}</SheetBody>;
}
/** Puts a workout on a free day: one that is already planned, or one more. */
export function AddWorkout({ p }: { p: Params }) {
  const { s, back, change } = useForm(), day = p.date ?? TODAY, move = s.workouts.filter((w) => canGo(s, w.id, day) && w.date <= addDays(day, 13)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3), sub = (w: { minutes: number; moves: readonly { sets: readonly unknown[] }[] }) => `${w.minutes} min, ${plural(w.moves.length, 'movement')}, ${plural(countSets(w.moves), 'set')}`, pic = (w: { moves: readonly { id: string }[] }) => <Pic id={w.moves[0]?.id ?? ''} box={sizes.pic} plain playing={false} />;
  return <SheetBody testID="add-workout"><Txt tone="soft">{`For ${dayWord(day)}`}</Txt>
    <View>{kinds(s).map((w) => <Line key={w.name} testID={`add-${w.name}`} left={pic(w)} title={w.name} sub={sub(w)} onPress={() => { back(); change(`${w.name} is now ${onDay(day)}.`, (f) => openDay(addWorkout(f, w, day), day)); }} />)}</View>
    {move.length ? <View><Txt role="bodyStrong">Or move one here</Txt>{move.map((w) => <Line key={w.id} testID={`bring-${w.id}`} left={pic(w)} title={w.name} sub={`From ${dayWord(w.date)}`} onPress={() => { const shifts = shiftsFor(s, w.id, day); back(); change(sayShifts(shifts), (f) => openDay(place(f, shifts), day)); }} />)}</View> : null}</SheetBody>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, week: { flexDirection: 'row', gap: space.s4, paddingTop: space.s4 }, day: { flex: 1, minHeight: size.step, alignItems: 'center', justifyContent: 'center', gap: space.s2, borderRadius: size.step / 2 }, dayOn: { backgroundColor: c.action }, dot: { ...sizes.dot, ...sizes.clear }, time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s16 }, field: { ...sizes.field, backgroundColor: wash.leaf, paddingHorizontal: space.s20 } }));
