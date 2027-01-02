// Plan: one week in one straight row, the day you tap opened right below, and a whole month only when someone asks for it.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type ScrollView } from 'react-native';
import { helpFor, mayChoose } from '../../whole/core/care';
import { addDays, dateNumber, daysBetween, longDay, monday, monthName, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, nameOf, nextWorkout, plural, removeMove, saySet, setSets, shiftMove, workoutOn } from '../../whole/core/facts';
import { useWorkout } from '../../whole/core/live';
import { useForm } from '../../whole/core/store';
import type { Params, PlannedMove, SetGoal, Workout } from '../../whole/core/types';
import { Arrive, Button, Icon, IconButton, Note, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { canGo, edit, keepAnyway, leaveOut, loggedOn, modeOf, openDay, place, sayShifts, setMode, shiftsFor, SHORT, swapsFor, todayStart, workAround } from '../../whole/areas/today/changes';
import { SetDials } from '../stage/parts';
import { heavyDays, trainingDays, usualMinutes } from '../words/facts';
import { dayTitle, Days } from './Days';
import { lifeFor, lifeOf } from '../shared/training/life';
import { For } from './For';
import { Part } from './Leads';
import { Month } from './Month';
import { Top } from './Top';
import { Cues } from './Movement';
import { MoveRow, partsOf, SetDots, sizeWords } from './parts';
import { SAFE, sizes } from './tokens';

/** "This week", "Next week", "Jan 18 to 24" */
const sayWeek = (from: string) => { const n = daysBetween(monday(TODAY), from) / 7, to = addDays(from, 6); return n === 0 ? 'This week' : n === 1 ? 'Next week' : n === -1 ? 'Last week' : `${shortDate(from)} to ${monthName(from) === monthName(to) ? dateNumber(to) : shortDate(to)}`; };
export function Plan(_: { p: Params }) {
  const { s, set, go, mine } = useForm(), styles = useStyles(), [kept] = mine('today', todayStart), day = kept.day || (workoutOn(s, TODAY) ? TODAY : nextWorkout(s)?.date ?? TODAY), from = monday(day), [open, setOpen] = useState<string | null>(null), [month, setMonth] = useState<string | null>(null), days = trainingDays(s), heavy = heavyDays(s), cap = (d: string) => d[0].toUpperCase() + d.slice(1), pick = (d: string) => set((f) => openDay(f, d));
  // While the week is being changed, it stays in plain view above the panel.
  const scroller = useRef<ScrollView>(null), [at, setAt] = useState(0), editing = s.nav.sheet?.name === 'edit-week', was = useRef(editing), rest = s.workouts.filter((w) => w.date >= from && w.date <= addDays(from, 6) && w.date !== day).sort((a, b) => a.date.localeCompare(b.date));
  useEffect(() => { setOpen(null); }, [day]);
  useEffect(() => { if (editing) setMonth(null); if (!at || (!editing && !was.current)) return undefined; was.current = editing; const timer = setTimeout(() => scroller.current?.scrollTo({ y: editing ? at - SAFE.top : 0, animated: true }), 60); return () => clearTimeout(timer); }, [at, editing]);
  return <Top testID="plan" tone="aqua" scroller={scroller} title="Your plan" sub={days.length ? `${days.map(cap).join(', ')} · about ${usualMinutes(s)} min${heavy.length ? ` · heavier ${heavy.map(cap).join(', ')}` : ''}` : 'No days chosen yet'} end={<Button small kind="quiet" icon="calendar-days" testID="edit-week" label="Change" spoken="Change your week" style={styles.white} onPress={() => go('edit-week')} />}
    head={<View onLayout={(e) => setAt(e.nativeEvent.layout.y)} style={styles.week}>
      {month ? <Arrive fast rise={0}><Month month={month} at={day} onMonth={setMonth} onDay={pick} /></Arrive> : <><View style={styles.weekHead}><Txt role="bodyStrong" accessibilityLiveRegion="polite" testID="week-name" style={styles.grow}>{sayWeek(from)}</Txt><IconButton icon="chevron-left" label="The week before" testID="week-back" onPress={() => pick(addDays(day, -7))} /><IconButton icon="chevron-right" label="The week after" testID="week-next" onPress={() => pick(addDays(day, 7))} /></View>
        <View style={styles.row7}><Days from={from} at={day} onDay={pick} /></View></>}
      <Button small kind="plain" icon={month ? 'chevron-up' : 'chevron-down'} testID="see-month" label={month ? 'Just the week' : 'Whole month'} style={styles.start} onPress={() => setMonth(month ? null : day)} /></View>}>
    <OneDay day={day} open={open} onOpen={setOpen} />
    {rest.length ? <Part testID="rest-of-week" title={from === monday(TODAY) ? 'Also this week' : 'Also that week'}><View>{rest.map((w) => { const life = lifeOf(s, w), done = loggedOn(s, w.date); return <Tap key={w.id} testID={`also-${w.date}`} label={`${w.name}, ${dayTitle(w.date)}${done ? ', done' : ''}`} onPress={() => { pick(w.date); scroller.current?.scrollTo({ y: 0, animated: true }); }} style={styles.also}><View style={styles.alsoDay}><Txt role="caption" tone="soft">{longDay(w.date).slice(0, 3)}</Txt><Txt role="sectionTitle" digits>{dateNumber(w.date)}</Txt></View><View style={styles.grow}><Txt role="bodyStrong">{w.name}</Txt><Txt role="meta" tone="soft">{done ? 'Done' : life ? life.title : `${w.minutes} min`}</Txt></View>{done ? <Icon name="circle-check" tone="action" /> : <Icon name="chevron-right" tone="action" box={size.iconSmall} />}</Tap>; })}</View></Part> : null}
  </Top>;
}
/** A workout opened from somewhere else, as a page of its own. */
export function DayPage({ p }: { p: Params }) {
  const { s, back } = useForm(), w = s.workouts.find((x) => x.id === p.id), [open, setOpen] = useState<string | null>(null);
  if (!w) return <Top testID="day" tone="leaf" title="This one is out of your plan"><Button label="Go back" onPress={back} /></Top>;
  return <Top testID="day" tone="leaf" title={w.name} sub={`${dayTitle(w.date)} · ${w.minutes} min`}><OneDay day={w.date} open={open} onOpen={setOpen} named /></Top>;
}
function OneDay({ day, open, onOpen, named }: { /** The page already says which one. */ named?: boolean; day: string; open: string | null; onOpen: (key: string | null) => void }) {
  const { s, go, change, set } = useForm(), { start } = useWorkout(), styles = useStyles(), w = workoutOn(s, day), log = loggedOn(s, day), hold = s.profile.onHold, going = !!w && s.live?.workoutId === w.id, next = nextWorkout(s, day);
  const title = log?.name ?? w?.name ?? (day < TODAY ? 'Nothing that day' : 'Nothing planned'), name = dayTitle(day), when = name.includes(',') ? name : `${name}, ${shortDate(day)}`;
  const head = (facts: string, main?: ReactNode) => <View style={styles.dayHead}><View style={styles.headWords}>{named ? <Txt role="sectionTitle" accessibilityRole="header">What’s in it</Txt> : <><Txt role="meta" tone={log ? 'action' : 'soft'}>{log ? `${when}, done` : when}</Txt><Txt role="sectionTitle" accessibilityRole="header">{title}</Txt></>}{facts ? <Txt role="meta" tone="soft" digits>{facts}</Txt> : null}</View>{main}</View>;
  if (log) return <Part testID="one-day">{head(sizeWords(log))}{log.moves.map((m, i) => <View key={`${m.id}-${i}`}><MoveRow m={m} done onPress={() => go('movement', { id: m.id })} /></View>)}<Button kind="quiet" testID="see-log" label="See every set" onPress={() => go('session', { id: log.id })} /></Part>;
  if (!w) return <Part testID="one-day">{head(next ? `Next is ${next.name}, ${dayTitle(next.date)}` : '')}{day >= TODAY ? <View style={styles.acts}><Button small kind="quiet" icon="plus" testID="add-workout" label="Add a workout" onPress={() => go('add-workout', { date: day })} />{next && !hold && canGo(s, next.id, day) ? <Button small kind="quiet" testID="move-here" label={`Move ${next.name} here`} onPress={() => { const x = shiftsFor(s, next.id, day); change(sayShifts(x), (f) => place(f, x)); }} /> : null}</View> : null}</Part>;
  const mode = modeOf(s, w.id), swaps = swapsFor(s, w), bring = () => { const x = shiftsFor(s, w.id, TODAY); change(sayShifts(x), (f) => openDay(place(f, x), TODAY)); };
  return <Part testID="one-day">
    {head([w.time, sizeWords(w)].filter(Boolean).join(', '), hold ? null : going ? <Button icon="play" testID="day-start" label="Keep going" onPress={() => start()} style={styles.go} /> : day === TODAY ? <Button icon="play" testID="day-start" label="Start" onPress={() => start(w)} style={styles.go} /> : canGo(s, w.id, TODAY) ? <Button kind="quiet" testID="day-today" label="Do it today" onPress={bring} style={styles.go} /> : null)}
    <For w={w} />
    {hold ? <Note kind="care" icon="shield-check" title="Check with a doctor first">You can read your plan and move days in the meantime.</Note> : null}
    {swaps.length && !going ? <Note kind="care" icon="shield-check" title={`${plural(swaps.length, 'movement')} may not suit you now`}><View style={styles.care}>{swaps.map((x) => <Txt key={x.m.key} tone="care">{`${nameOf(x.m.id)}: ${x.why.toLowerCase()}.${x.to ? ` ${nameOf(x.to)} instead?` : ''}`}</Txt>)}<View style={styles.acts}><Button small testID="work-around" label={swaps.some((x) => x.to) ? 'Swap' : 'Leave out'} onPress={() => change(`${w.name} works around that now.`, (f) => edit(f, w.id, (x) => workAround(x, w.id)))} />{swaps.every((x) => mayChoose(s, x.m.id)) ? <Button small kind="quiet" testID="keep-all" label="Keep as it is" onPress={() => change('Your plan stays as it is.', (f) => keepAnyway(f, swaps.map((x) => x.m.id)))} /> : null}</View></View></Note> : null}
    <View>{w.moves.map((m, i) => <Opens key={m.key} w={w} m={m} at={i} open={open === m.key} locked={going} onOpen={() => onOpen(open === m.key ? null : m.key)} />)}</View>
    {going ? <Txt tone="soft">This one is under way, so change it from the workout.</Txt> : <View style={styles.acts}><Button small kind="quiet" testID="day-move" label="Move" spoken={`Move ${w.name} to another day`} onPress={() => go('move-day', { id: w.id })} />{w.minutes > SHORT || mode === 'short' ? <Button small kind="quiet" testID="day-short" label={mode === 'short' ? 'Full length' : `${SHORT} min`} onPress={() => change(mode === 'short' ? `${w.name} is full length again.` : `${w.name} is now ${SHORT} minutes.`, (f) => setMode(f, w.id, mode === 'short' ? 'plan' : 'short'))} /> : null}<Button small kind="quiet" testID="day-light" label={mode === 'light' ? 'As planned' : 'Lighter'} onPress={() => change(mode === 'light' ? `${w.name} is back as planned.` : `${w.name} is lighter now.`, (f) => setMode(f, w.id, mode === 'light' ? 'plan' : 'light'))} />
      <Button small kind="quiet" icon="plus" testID="day-add" label="Add" spoken="Add a movement" onPress={() => go('add-move', { id: w.id })} /><Button small kind="plain" testID="leave-out" label="Take it out" spoken={`Take ${w.name} out of your plan`} onPress={() => { change(`${w.name} is out of your plan.`, (f) => leaveOut(f, w.id)); set((f) => openDay(f, day)); }} /></View>}
  </Part>;
}
/** One movement: a short row that opens to its sets, its cues and every way to change it. */
function Opens({ w, m, at, open, locked, onOpen }: { w: Workout; m: PlannedMove; at: number; open: boolean; locked: boolean; onOpen: () => void }) {
  const { s, go, change } = useForm(), styles = useStyles(), [fix, setFix] = useState<number | null>(null), name = nameOf(m.id), units = s.profile.units, save = (sets: SetGoal[], words: string) => change(words, (f) => edit(f, w.id, (x) => setSets(x, w.id, m.key, sets))), help = helpFor(s, m.id), one = fix === null ? undefined : m.sets[fix];
  useEffect(() => { setFix(null); }, [open]);
  return <View style={[styles.move, open && styles.moveOn]}><MoveRow m={m} playing={open} testID={`move-${m.id}`} onPress={onOpen} sub={open ? `${partsOf(m.id)} · ${lifeFor(s, m.id).words.toLowerCase()}` : undefined} right={<View />} />
    {open ? <View style={styles.inside}>
      <SetDots id={m.id} sets={m.sets} now={fix ?? undefined} onPress={locked ? undefined : (i) => setFix(fix === i ? null : i)} />
      {one && fix !== null ? <View style={styles.dials}><SetDials testID="edit-" id={m.id} set={one} onChange={(next) => save(m.sets.map((x, i) => (i === fix ? next : x)), `${name}, set ${fix + 1}: ${saySet(next, m.id, units)}.`)} /><Button small kind="quiet" testID="save-all" label="Use for every set" style={[styles.start, styles.white]} onPress={() => { save(m.sets.map(() => ({ ...one })), `${name}: every set is ${saySet(one, m.id, units)}.`); setFix(null); }} /></View> : null}
      {locked ? null : <View style={styles.acts}><Button small kind="quiet" icon="minus" style={styles.white} testID="fewer" label="Set" spoken={`One set fewer of ${name}`} disabled={m.sets.length < 2} onPress={() => save(m.sets.slice(0, -1), `${name}: ${plural(m.sets.length - 1, 'set')}.`)} /><Button small kind="quiet" icon="plus" style={styles.white} testID="more" label="Set" spoken={`One more set of ${name}`} disabled={m.sets.length > 5} onPress={() => save([...m.sets, { ...m.sets[m.sets.length - 1] }], `${name}: ${plural(m.sets.length + 1, 'set')}.`)} /><Button small kind="quiet" icon="repeat" style={styles.white} testID={`swap-${m.id}`} label="Swap" spoken={`Swap ${name}`} onPress={() => go('add-move', { id: w.id, key: m.key })} /></View>}
      {help ? <Txt tone="care" role="bodyStrong">{help}</Txt> : null}<Cues id={m.id} /><Button small kind="quiet" icon="person-standing" style={[styles.start, styles.white]} testID="see-it" label="See it done" spoken={`See ${name} done`} onPress={() => go('movement', { id: m.id })} />
      {locked ? null : <View style={styles.acts}><IconButton icon="arrow-up" label={`Move ${name} up`} testID="up" disabled={at === 0} onPress={() => change(`${name} comes earlier.`, (f) => shiftMove(f, w.id, m.key, -1))} /><IconButton icon="arrow-down" label={`Move ${name} down`} testID="down" disabled={at === w.moves.length - 1} onPress={() => change(`${name} comes later.`, (f) => shiftMove(f, w.id, m.key, 1))} />{countSets(w.moves) > m.sets.length ? <Button small kind="plain" testID={`out-${m.id}`} label="Take it out" onPress={() => { onOpen(); change(`${name} is out of this workout.`, (f) => edit(f, w.id, (x) => removeMove(x, w.id, m.key))); }} /> : null}</View>}
    </View> : null}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, start: { alignSelf: 'flex-start' }, week: { gap: space.s8 }, weekHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, row7: { marginHorizontal: -space.s8 }, dayHead: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'stretch' : 'center', gap: space.s12 }, headWords: roomy ? {} : { flex: 1, minWidth: 0 }, go: { ...sizes.go, paddingHorizontal: space.s24 }, also: { flexDirection: 'row', alignItems: 'center', gap: space.s16, ...sizes.cell }, alsoDay: { width: size.target, alignItems: 'center' },
  acts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s8 }, care: { gap: space.s8 }, white: { backgroundColor: c.panel }, move: { marginHorizontal: -space.s12, paddingHorizontal: space.s12, ...sizes.lit }, moveOn: { backgroundColor: c.quiet }, inside: { gap: space.s12, paddingTop: space.s8, paddingBottom: space.s16 }, dials: { gap: space.s8 },
}));
