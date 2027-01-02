// Plan: two weeks in two straight rows, and the day you tap opened right below. Open a movement and the person above does it.
import { useEffect, useRef, useState } from 'react';
import { View, type ScrollView } from 'react-native';
import { helpFor, mayChoose } from '../../whole/core/care';
import { addDays, monday, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, removeMove, saySet, setSets, shiftMove, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Button, IconButton, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { canGo, edit, keepAnyway, leaveOut, loggedOn, modeOf, openDay, place, sayShifts, setMode, shiftsFor, SHORT, swapsFor, todayStart, workAround } from '../../whole/areas/today/changes';
import { SetDials } from '../stage/parts';
import { heavyDays, trainingDays, usualMinutes } from '../words/facts';
import { dayTitle, Days } from './Days';
import { Leads, Part } from './Leads';
import { Cues } from './Movement';
import { MoveRow, partsOf, SetDots, sizeWords, useStage } from './parts';
import { k, SAFE, sizes } from './tokens';

export function Plan(_: { p: Params }) {
  const { s, set, go, mine } = useForm(), styles = useStyles(), { roomy } = useLook(), h = useStage(k.ready), [kept] = mine('today', todayStart), day = kept.day || (workoutOn(s, TODAY) ? TODAY : nextWorkout(s)?.date ?? TODAY), w = workoutOn(s, day), from = monday(TODAY), log = loggedOn(s, day), [open, setOpen] = useState<string | null>(null), moves = log?.moves ?? w?.moves ?? [], first = moves[0]?.id ?? 'hip-hinge', shown = w?.moves.find((m) => m.key === open)?.id ?? first, days = trainingDays(s), heavy = heavyDays(s);
  // While the week is being changed, the two weeks sit in plain view above the panel.
  const scroller = useRef<ScrollView>(null), [at, setAt] = useState(0), editing = s.nav.sheet?.name === 'edit-week', was = useRef(editing);
  useEffect(() => { setOpen(null); }, [day]);
  useEffect(() => { if (!at || (!editing && !was.current)) return undefined; was.current = editing; const timer = setTimeout(() => scroller.current?.scrollTo({ y: editing ? h + at - SAFE.top - space.s8 : 0, animated: true }), 60); return () => clearTimeout(timer); }, [at, editing, h]);
  return <Leads testID="plan" scroller={scroller} mat={{ id: shown, h, top: SAFE.top - space.s8, warm: !!open, tags: !!open, quiet: true, onTap: () => go('movement', { id: shown }) }} onMat={roomy ? null : <View pointerEvents="none" style={styles.name}><Txt role="bodyStrong" maxFontSizeMultiplier={1.4}>{moves.length ? nameOf(shown) : 'A day to rest'}</Txt></View>}>
    <View style={styles.top}>
      <View style={styles.head}><View style={styles.grow}><Txt role="pageTitle" accessibilityRole="header">Your plan</Txt><Txt role="meta" tone="soft">{days.length ? `${days.map((d) => d[0].toUpperCase() + d.slice(1)).join(', ')} · about ${usualMinutes(s)} min${heavy.length ? ` · heavier ${heavy.map((d) => d[0].toUpperCase() + d.slice(1)).join(', ')}` : ''}` : 'No days chosen yet'}</Txt></View><Button small kind="quiet" icon="calendar-days" testID="edit-week" label="Change" spoken="Change your week" onPress={() => go('edit-week')} /></View>
      <View onLayout={(e) => { setAt(e.nativeEvent.layout.y); }} style={styles.weeks}><Days onPage from={from} at={day} onDay={(d) => set((f) => openDay(f, d))} /><Days onPage from={addDays(from, 7)} at={day} letters={false} onDay={(d) => set((f) => openDay(f, d))} /></View>
    </View>
    <OneDay day={day} open={open} onOpen={setOpen} />
  </Leads>;
}
/** A workout opened from somewhere else, as a page of its own. */
export function DayPage({ p }: { p: Params }) {
  const { s, back } = useForm(), w = s.workouts.find((x) => x.id === p.id), h = useStage(k.ready), [open, setOpen] = useState<string | null>(null);
  if (!w) return <Leads testID="day" mat={{ id: 'hip-hinge', h, top: SAFE.top }}><Txt role="pageTitle">This one is out of your plan</Txt><Button label="Go back" onPress={back} /></Leads>;
  const id = w.moves.find((m) => m.key === open)?.id ?? w.moves[0]?.id ?? 'hip-hinge';
  return <Leads testID="day" mat={{ id, h, top: SAFE.top - space.s8, warm: !!open, tags: !!open }}><OneDay day={w.date} open={open} onOpen={setOpen} /></Leads>;
}
function OneDay({ day, open, onOpen }: { day: string; open: string | null; onOpen: (key: string | null) => void }) {
  const { s, go, change, set } = useForm(), { start } = useWorkout(), styles = useStyles(), w = workoutOn(s, day), log = loggedOn(s, day), hold = s.profile.onHold, going = !!w && s.live?.workoutId === w.id, next = nextWorkout(s, day);
  const title = log?.name ?? w?.name ?? (day < TODAY ? 'Nothing that day' : 'Nothing planned'), name = dayTitle(day), when = name.includes(',') ? name : `${name}, ${shortDate(day)}`;
  const head = (facts: string) => <View style={styles.dayHead}><Txt role="meta" tone={log ? 'action' : 'soft'}>{log ? `${when}, done` : when}</Txt><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>{facts ? <Txt role="meta" tone="soft" digits>{facts}</Txt> : null}</View>;
  if (log) return <Part testID="one-day">{head(sizeWords(log))}{log.moves.map((m, i) => <View key={`${m.id}-${i}`}><MoveRow m={m} done onPress={() => go('movement', { id: m.id })} /></View>)}<Button kind="quiet" testID="see-log" label="See every set" onPress={() => go('session', { id: log.id })} /></Part>;
  if (!w) return <Part testID="one-day">{head(next ? `Next is ${next.name}, ${dayTitle(next.date)}` : '')}{day >= TODAY ? <View style={styles.acts}><Button small kind="quiet" icon="plus" testID="add-workout" label="Add a workout" onPress={() => go('add-workout', { date: day })} />{next && !hold && canGo(s, next.id, day) ? <Button small kind="quiet" testID="move-here" label={`Move ${next.name} here`} onPress={() => { const x = shiftsFor(s, next.id, day); change(sayShifts(x), (f) => place(f, x)); }} /> : null}</View> : null}</Part>;
  const mode = modeOf(s, w.id), swaps = swapsFor(s, w), bring = () => { const x = shiftsFor(s, w.id, TODAY); change(sayShifts(x), (f) => openDay(place(f, x), TODAY)); };
  return <Part testID="one-day">
    {head([w.time, sizeWords(w)].filter(Boolean).join(', '))}
    <View style={styles.acts}>{hold ? null : going ? <Button small icon="play" testID="day-start" label="Keep going" onPress={() => start()} /> : day === TODAY ? <Button small testID="day-start" label="Start" onPress={() => start(w)} /> : canGo(s, w.id, TODAY) ? <Button small testID="day-today" label="Do it today" onPress={bring} /> : null}{going ? null : <><Button small kind="quiet" testID="day-move" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} />{w.minutes > SHORT || mode === 'short' ? <Button small kind="quiet" testID="day-short" label={mode === 'short' ? 'Full length' : `${SHORT} min`} onPress={() => change(mode === 'short' ? `${w.name} is full length again.` : `${w.name} is now ${SHORT} minutes.`, (f) => setMode(f, w.id, mode === 'short' ? 'plan' : 'short'))} /> : null}<Button small kind="quiet" testID="day-light" label={mode === 'light' ? 'As planned' : 'Lighter'} onPress={() => change(mode === 'light' ? `${w.name} is back as planned.` : `${w.name} is lighter now.`, (f) => setMode(f, w.id, mode === 'light' ? 'plan' : 'light'))} /></>}</View>
    {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">You can read your plan and move days in the meantime.</Note> : null}
    {swaps.length && !going ? <Note kind="care" icon="shield-check" title={`${plural(swaps.length, 'movement')} may not suit you now`}><View style={styles.care}>{swaps.map((x) => <Txt key={x.m.key} tone="care">{`${nameOf(x.m.id)}: ${x.why.toLowerCase()}.${x.to ? ` ${nameOf(x.to)} instead?` : ''}`}</Txt>)}<View style={styles.acts}><Button small testID="work-around" label={swaps.some((x) => x.to) ? 'Swap' : 'Leave out'} onPress={() => change(`${w.name} works around that now.`, (f) => edit(f, w.id, (x) => workAround(x, w.id)))} />{swaps.every((x) => mayChoose(s, x.m.id)) ? <Button small kind="quiet" testID="keep-all" label="Keep as it is" onPress={() => change('Your plan stays as it is.', (f) => keepAnyway(f, swaps.map((x) => x.m.id)))} /> : null}</View></View></Note> : null}
    <View>{w.moves.map((m, i) => <Opens key={m.key} w={w} m={m} at={i} open={open === m.key} locked={going} onOpen={() => onOpen(open === m.key ? null : m.key)} />)}</View>
    {going ? <Txt tone="soft">This one is under way, so change it from the workout.</Txt> : <View style={styles.acts}><Button small kind="quiet" icon="plus" testID="day-add" label="Add a movement" onPress={() => go('add-move', { id: w.id })} /><Button small kind="plain" testID="leave-out" label="Take this workout out" onPress={() => { change(`${w.name} is out of your plan.`, (f) => leaveOut(f, w.id)); set((f) => openDay(f, day)); }} /></View>}
  </Part>;
}
/** One movement: a short row that opens to its sets, its cues and every way to change it. */
function Opens({ w, m, at, open, locked, onOpen }: { w: Workout; m: PlannedMove; at: number; open: boolean; locked: boolean; onOpen: () => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), [fix, setFix] = useState<number | null>(null), name = nameOf(m.id), units = s.profile.units, save = (sets: SetGoal[], words: string) => change(words, (f) => edit(f, w.id, (x) => setSets(x, w.id, m.key, sets))), help = helpFor(s, m.id), one = fix === null ? undefined : m.sets[fix];
  useEffect(() => { setFix(null); }, [open]);
  return <View style={[styles.move, open && styles.moveOn]}><MoveRow m={m} testID={`move-${m.id}`} onPress={onOpen} sub={open ? partsOf(m.id) : undefined} right={<View />} />
    {open ? <View style={styles.inside}>
      <SetDots id={m.id} sets={m.sets} now={fix ?? undefined} onPress={locked ? undefined : (i) => setFix(fix === i ? null : i)} />
      {one && fix !== null ? <View style={styles.dials}><SetDials testID="edit-" id={m.id} set={one} onChange={(next) => save(m.sets.map((x, i) => (i === fix ? next : x)), `${name}, set ${fix + 1}: ${saySet(next, m.id, units)}.`)} /><Button small kind="quiet" testID="save-all" label="Use for every set" style={[styles.start, styles.white]} onPress={() => { save(m.sets.map(() => ({ ...one })), `${name}: every set is ${saySet(one, m.id, units)}.`); setFix(null); }} /></View> : null}
      {locked ? null : <View style={styles.acts}><Button small kind="quiet" icon="minus" style={styles.white} testID="fewer" label="Set" spoken={`One set fewer of ${name}`} disabled={m.sets.length < 2} onPress={() => save(m.sets.slice(0, -1), `${name}: ${plural(m.sets.length - 1, 'set')}.`)} /><Button small kind="quiet" icon="plus" style={styles.white} testID="more" label="Set" spoken={`One more set of ${name}`} disabled={m.sets.length > 5} onPress={() => save([...m.sets, { ...m.sets[m.sets.length - 1] }], `${name}: ${plural(m.sets.length + 1, 'set')}.`)} /><Button small kind="quiet" icon="repeat" style={styles.white} testID={`swap-${m.id}`} label="Swap" spoken={`Swap ${name}`} onPress={() => go('add-move', { id: w.id, key: m.key })} /></View>}
      {help ? <Txt tone="care" role="bodyStrong">{help}</Txt> : null}<Cues id={m.id} />
      {locked ? null : <View style={styles.acts}><IconButton icon="arrow-up" label={`Move ${name} up`} testID="up" disabled={at === 0} onPress={() => change(`${name} comes earlier.`, (f) => shiftMove(f, w.id, m.key, -1))} /><IconButton icon="arrow-down" label={`Move ${name} down`} testID="down" disabled={at === w.moves.length - 1} onPress={() => change(`${name} comes later.`, (f) => shiftMove(f, w.id, m.key, 1))} />{countSets(w.moves) > m.sets.length ? <Button small kind="plain" testID={`out-${m.id}`} label="Take it out" onPress={() => { onOpen(); change(`${name} is out of this workout.`, (f) => edit(f, w.id, (x) => removeMove(x, w.id, m.key))); }} /> : null}</View>}
    </View> : null}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: roomy ? {} : { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, name: { position: 'absolute', left: size.gutter, bottom: k.curve + space.s16 }, top: { gap: space.s16 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: space.s12 }, weeks: { gap: space.s4, marginHorizontal: -space.s8 }, dayHead: { gap: space.s2 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, care: { gap: space.s8 }, white: { backgroundColor: c.panel }, move: { marginHorizontal: -space.s12, paddingHorizontal: space.s12, ...sizes.lit }, moveOn: { backgroundColor: c.quiet }, inside: { gap: space.s12, paddingTop: space.s8, paddingBottom: space.s16 }, dials: { gap: space.s8 },
}));
